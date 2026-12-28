import type {
  AudioTelemetry,
  DrumTrack,
  FxModuleState,
  GranularParams,
  MixerBusId,
  MixerChannelState,
  SampleItem,
  SamplerParams,
  ScratchTelemetry,
  SynthParams,
  VisualGrain,
} from '../types/sonic';
import { createBuiltinSamples } from './sampleFactory';
import { ScratchDeckNode } from './scratchEngine';
import { triggerDrumVoice, triggerPianoSynthNote } from './drumEngine';
import { triggerSynthLabVoice } from './synthEngine';
import { createInitialFxModules, ModularFxRack } from './fxRackEngine';
import { GranularEngine } from './granularEngine';

interface ActiveVoice {
  source: AudioBufferSourceNode;
  gain: GainNode;
  chokeGroup: number;
  padIndex: number;
  startedAt: number;
  duration: number;
  stopLfo?: () => void;
}

function makeDriveCurve(amount: number): Float32Array<ArrayBuffer> {
  const k = 1 + amount * 28;
  const n = 512;
  const arr = new ArrayBuffer(n * 4);
  const curve = new Float32Array(arr);
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = Math.tanh(x * k) / Math.tanh(k);
  }
  return curve;
}

function makeImpulseResponse(ctx: AudioContext, duration = 2.1, decay = 2.8): AudioBuffer {
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * duration);
  const ir = ctx.createBuffer(2, len, sr);
  for (let ch = 0; ch < 2; ch++) {
    const data = ir.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      const t = i / len;
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, decay) * 0.65;
    }
  }
  return ir;
}

interface BusStripNodes {
  input: GainNode;
  eqLow: BiquadFilterNode;
  eqMid: BiquadFilterNode;
  eqHigh: BiquadFilterNode;
  panner: StereoPannerNode;
  gain: GainNode;
  analyser: AnalyserNode;
  buf: Float32Array<ArrayBuffer>;
}

const ALL_BUS_IDS: MixerBusId[] = [
  'sampler',
  'drums',
  'synth',
  'granular',
  'scratch',
  'looper',
  'fxret',
];

export const INITIAL_MIXER_CHANNELS: MixerChannelState[] = [
  { id: 'sampler', label: 'SAMPLER', color: '#2CE5D8', gain: 0.92, pan: 0, eqLow: 0, eqMid: 0, eqHigh: 0, muted: false, solo: false },
  { id: 'drums', label: 'DRUMS', color: '#F5A623', gain: 0.96, pan: 0, eqLow: 0, eqMid: 0, eqHigh: 0, muted: false, solo: false },
  { id: 'synth', label: 'SYNTH', color: '#7AD7FF', gain: 0.85, pan: 0, eqLow: 0, eqMid: 0, eqHigh: 0, muted: false, solo: false },
  { id: 'granular', label: 'GRANULAR', color: '#8C6BFF', gain: 0.82, pan: 0, eqLow: 0, eqMid: 0, eqHigh: 0, muted: false, solo: false },
  { id: 'scratch', label: 'SCRATCH', color: '#FF7B54', gain: 0.95, pan: 0, eqLow: 0, eqMid: 0, eqHigh: 0, muted: false, solo: false },
  { id: 'looper', label: 'LOOPER', color: '#2EE58A', gain: 0.82, pan: 0, eqLow: 0, eqMid: 0, eqHigh: 0, muted: false, solo: false },
  { id: 'fxret', label: 'FX RET', color: '#B49FFF', gain: 0.8, pan: 0, eqLow: 0, eqMid: 0, eqHigh: 0, muted: false, solo: false },
];

export class SonicAudioEngine {
  ctx: AudioContext | null = null;
  masterGain: GainNode | null = null;
  private driveNode: WaveShaperNode | null = null;
  private limiter: DynamicsCompressorNode | null = null;
  private analyserL: AnalyserNode | null = null;
  private analyserR: AnalyserNode | null = null;
  private fftAnalyser: AnalyserNode | null = null;
  private delayNode: DelayNode | null = null;
  private delayFeedback: GainNode | null = null;
  private delayWet: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private reverbWet: GainNode | null = null;
  private samplerBus: GainNode | null = null;
  private scratchBus: GainNode | null = null;
  private buses: Partial<Record<MixerBusId, BusStripNodes>> = {};
  private busTarget: GainNode | null = null;
  private mediaDest: MediaStreamAudioDestinationNode | null = null;
  private recordChunks: Blob[] = [];
  private recorder: MediaRecorder | null = null;

  deckA: ScratchDeckNode | null = null;
  deckB: ScratchDeckNode | null = null;
  fxRack: ModularFxRack | null = null;
  granular: GranularEngine | null = null;
  private onGrainCallback?: (g: VisualGrain) => void;
  private crossfaderPos = 0.5;
  private crossfaderSharpness = 0.72; // 0 = blend, 1 = sharp cut
  private crossfaderReverse = false;

  private voices: ActiveVoice[] = [];
  private loopSources: Map<number, AudioBufferSourceNode> = new Map();
  private timeBufL = new Float32Array(256);
  private timeBufR = new Float32Array(256);
  private peakHoldL = 0;
  private peakHoldR = 0;
  private clipHoldL = 0;
  private clipHoldR = 0;
  private masterGainValue = 0.85;
  private initialized = false;
  private builtinSamples: SampleItem[] = [];

  async ensureInitialized(
    onDeckATelemetry?: (t: ScratchTelemetry) => void,
    onDeckBTelemetry?: (t: ScratchTelemetry) => void
  ): Promise<SampleItem[]> {
    if (this.initialized && this.ctx) {
      if (this.ctx.state === 'suspended') {
        await this.ctx.resume();
      }
      return this.builtinSamples;
    }

    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx({ latencyHint: 'interactive' });
    this.ctx = ctx;

    // Master chain
    this.samplerBus = ctx.createGain();
    this.samplerBus.gain.value = 0.92;

    this.scratchBus = ctx.createGain();
    this.scratchBus.gain.value = 0.95;

    this.driveNode = ctx.createWaveShaper();
    this.driveNode.curve = makeDriveCurve(0.06);
    this.driveNode.oversample = '2x';

    // Global FX send bus (Stereo-feel feedback delay + algorithmic convolver reverb)
    this.delayNode = ctx.createDelay(1.0);
    this.delayNode.delayTime.value = 0.24;
    this.delayFeedback = ctx.createGain();
    this.delayFeedback.gain.value = 0.36;
    this.delayWet = ctx.createGain();
    this.delayWet.gain.value = 0.28;
    this.delayNode.connect(this.delayFeedback);
    this.delayFeedback.connect(this.delayNode);
    this.delayNode.connect(this.delayWet);

    this.reverbNode = ctx.createConvolver();
    this.reverbNode.buffer = makeImpulseResponse(ctx, 2.2, 2.7);
    this.reverbWet = ctx.createGain();
    this.reverbWet.gain.value = 0.25;
    this.reverbNode.connect(this.reverbWet);

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = this.masterGainValue;

    this.limiter = ctx.createDynamicsCompressor();
    this.limiter.threshold.value = -1.5;
    this.limiter.knee.value = 6;
    this.limiter.ratio.value = 12;
    this.limiter.attack.value = 0.003;
    this.limiter.release.value = 0.08;

    const splitter = ctx.createChannelSplitter(2);
    this.analyserL = ctx.createAnalyser();
    this.analyserL.fftSize = 256;
    this.analyserR = ctx.createAnalyser();
    this.analyserR.fftSize = 256;
    this.fftAnalyser = ctx.createAnalyser();
    this.fftAnalyser.fftSize = 512;
    this.fftAnalyser.smoothingTimeConstant = 0.78;

    this.mediaDest = ctx.createMediaStreamDestination();

    // V3: Modular reorderable Master FX Rack
    this.fxRack = new ModularFxRack(ctx);
    this.fxRack.syncChain(createInitialFxModules());

    // V4: Real 7-Bus Channel Strip Bank (EQ + Pan + Gain + Analyser + Mute/Solo)
    this.busTarget = ctx.createGain();
    this.busTarget.gain.value = 1;
    this.busTarget.connect(this.driveNode);
    this.driveNode.connect(this.fxRack.input);
    this.fxRack.output.connect(this.masterGain);

    for (const id of ALL_BUS_IDS) {
      const input = ctx.createGain();
      const eqLow = ctx.createBiquadFilter();
      eqLow.type = 'lowshelf';
      eqLow.frequency.value = 140;
      const eqMid = ctx.createBiquadFilter();
      eqMid.type = 'peaking';
      eqMid.frequency.value = 1100;
      eqMid.Q.value = 1.0;
      const eqHigh = ctx.createBiquadFilter();
      eqHigh.type = 'highshelf';
      eqHigh.frequency.value = 4500;
      const panner = ctx.createStereoPanner();
      const gain = ctx.createGain();
      gain.gain.value = 0.9;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;

      input.connect(eqLow);
      eqLow.connect(eqMid);
      eqMid.connect(eqHigh);
      eqHigh.connect(panner);
      panner.connect(gain);
      gain.connect(analyser);
      if (id === 'fxret') {
        gain.connect(this.masterGain);
      } else {
        gain.connect(this.busTarget);
      }
      this.buses[id] = {
        input,
        eqLow,
        eqMid,
        eqHigh,
        panner,
        gain,
        analyser,
        buf: new Float32Array(new ArrayBuffer(128 * 4)),
      };
    }

    // Wire graph through genuine per-bus strips
    this.samplerBus.connect(this.buses.sampler!.input);
    this.scratchBus.connect(this.buses.scratch!.input);
    this.delayWet.connect(this.buses.fxret!.input);
    this.reverbWet.connect(this.buses.fxret!.input);
    this.masterGain.connect(this.limiter);
    this.limiter.connect(ctx.destination);
    this.limiter.connect(this.fftAnalyser);
    this.limiter.connect(splitter);
    this.limiter.connect(this.mediaDest);
    splitter.connect(this.analyserL, 0);
    splitter.connect(this.analyserR, 1);

    // Build built-in studio samples once
    this.builtinSamples = createBuiltinSamples(ctx);

    // V3: Granular Sound Particles Engine routed cleanly to its own Mixer bus
    this.granular = new GranularEngine(
      ctx,
      this.buses.granular!.input,
      this.reverbNode,
      {
        sampleId: this.builtinSamples[2]?.id ?? 'sub-glass-chord',
        active: false,
        freeze: false,
        position: 0.35,
        spray: 0.14,
        grainSizeMs: 140,
        density: 11,
        pitchSemis: 0,
        pitchScatter: 2,
        panSpread: 0.72,
        reverseProb: 0.28,
        gain: 0.8,
        reverbSend: 0.48,
      },
      (g) => this.onGrainCallback?.(g)
    );
    if (this.builtinSamples[2]?.buffer) {
      this.granular.setBuffer(this.builtinSamples[2].buffer);
    }

    // Initialize real bidirectional AudioWorklet Scratch decks
    this.deckA = new ScratchDeckNode(ctx, 'A', this.scratchBus, onDeckATelemetry);
    this.deckB = new ScratchDeckNode(ctx, 'B', this.scratchBus, onDeckBTelemetry);
    await Promise.all([
      this.deckA.initWorklet(this.builtinSamples[1]?.buffer),
      this.deckB.initWorklet(this.builtinSamples[0]?.buffer),
    ]);
    this.applyCrossfader();

    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    this.initialized = true;
    return this.builtinSamples;
  }

  setMasterGain(val: number): void {
    this.masterGainValue = Math.max(0, Math.min(1.5, val));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.masterGainValue, this.ctx.currentTime, 0.015);
    }
  }

  setCrossfader(pos: number, sharpness?: number, reverse?: boolean): void {
    this.crossfaderPos = Math.max(0, Math.min(1, pos));
    if (typeof sharpness === 'number') this.crossfaderSharpness = sharpness;
    if (typeof reverse === 'boolean') this.crossfaderReverse = reverse;
    this.applyCrossfader();
  }

  applyCrossfader(): void {
    if (!this.deckA || !this.deckB) return;
    const x = this.crossfaderReverse ? 1 - this.crossfaderPos : this.crossfaderPos;
    const s = this.crossfaderSharpness;
    // Equal-power blend morphing into razor-sharp battle scratch cut
    const curveExp = 0.5 - s * 0.44;
    const gA = Math.pow(Math.max(0, Math.min(1, (1 - x) / (1 - s * 0.78))), curveExp);
    const gB = Math.pow(Math.max(0, Math.min(1, x / (1 - s * 0.78))), curveExp);
    this.deckA.setCrossfaderGain(x > 0.992 ? 0 : Math.min(1, gA));
    this.deckB.setCrossfaderGain(x < 0.008 ? 0 : Math.min(1, gB));
  }

  /**
   * Play a sampler slice / pad / chromatic note through the real DSP chain.
   */
  triggerSampleSlice(options: {
    buffer: AudioBuffer;
    startNorm: number;
    endNorm: number;
    params: SamplerParams;
    semitoneOffset?: number;
    velocity?: number;
    panOverride?: number;
    gainOverride?: number;
    reverseOverride?: boolean;
    loopOverride?: boolean;
    chokeGroup?: number;
    padIndex?: number;
  }): () => void {
    const ctx = this.ctx;
    if (!ctx || !this.samplerBus || !this.delayNode || !this.delayFeedback || !this.reverbNode) {
      return () => {};
    }

    const {
      buffer,
      startNorm,
      endNorm,
      params,
      semitoneOffset = 0,
      velocity = 0.92,
      panOverride,
      gainOverride = 1,
      reverseOverride,
      loopOverride,
      chokeGroup = 0,
      padIndex = -1,
    } = options;

    // Enforce choke group
    if (chokeGroup > 0) {
      this.voices
        .filter((v) => v.chokeGroup === chokeGroup)
        .forEach((v) => {
          try {
            v.gain.gain.cancelScheduledValues(ctx.currentTime);
            v.gain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.008);
            v.source.stop(ctx.currentTime + 0.03);
          } catch {
            // already stopped
          }
        });
    }

    const isRev = reverseOverride ?? params.reverse;
    let playBuf = buffer;
    if (isRev) {
      // Cache-free lightweight slice reversal for exact musical response
      playBuf = ctx.createBuffer(buffer.numberOfChannels, buffer.length, buffer.sampleRate);
      for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
        const s = buffer.getChannelData(ch);
        const d = playBuf.getChannelData(ch);
        for (let i = 0; i < s.length; i++) d[i] = s[s.length - 1 - i];
      }
    }

    const sNorm = isRev ? 1 - endNorm : startNorm;
    const eNorm = isRev ? 1 - startNorm : endNorm;
    const offsetSec = Math.max(0, Math.min(playBuf.duration - 0.01, sNorm * playBuf.duration));
    const sliceDur = Math.max(0.02, (eNorm - sNorm) * playBuf.duration);

    const src = ctx.createBufferSource();
    src.buffer = playBuf;
    const totalCents = (params.pitch + semitoneOffset) * 100 + params.fine;
    src.detune.value = totalCents;

    const filter = ctx.createBiquadFilter();
    filter.type = params.filterMode;
    filter.frequency.value = Math.max(60, Math.min(18000, params.filterCutoff));
    filter.Q.value = Math.max(0.5, Math.min(16, params.filterResonance));

    const drive = ctx.createWaveShaper();
    drive.curve = makeDriveCurve(params.drive);

    const panner = ctx.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, panOverride ?? params.pan));

    const env = ctx.createGain();
    const peakGain = Math.max(0.01, params.gain * gainOverride * velocity);
    const now = ctx.currentTime;
    const atk = Math.max(0.002, params.attack);
    const dec = Math.max(0.02, params.decay);
    const sus = Math.max(0.05, params.sustain);
    const rel = Math.max(0.02, params.release);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(peakGain, now + atk);
    env.gain.exponentialRampToValueAtTime(Math.max(0.001, peakGain * sus), now + atk + dec);

    // Optional real LFO modulation
    let lfo: OscillatorNode | null = null;
    if (params.lfoTarget !== 'none' && params.lfoDepth > 0.01) {
      lfo = ctx.createOscillator();
      lfo.frequency.value = params.lfoRate;
      const lfoGain = ctx.createGain();
      if (params.lfoTarget === 'filter') {
        lfoGain.gain.value = params.lfoDepth * Math.max(200, params.filterCutoff * 0.6);
        lfo.connect(lfoGain).connect(filter.frequency);
      } else if (params.lfoTarget === 'pitch') {
        lfoGain.gain.value = params.lfoDepth * 140;
        lfo.connect(lfoGain).connect(src.detune);
      } else if (params.lfoTarget === 'pan') {
        lfoGain.gain.value = params.lfoDepth * 0.85;
        lfo.connect(lfoGain).connect(panner.pan);
      }
      lfo.start(now);
    }

    // Send FX routing
    this.delayNode.delayTime.setTargetAtTime(params.delayTime, now, 0.02);
    this.delayFeedback.gain.setTargetAtTime(params.delayFeedback, now, 0.02);

    const dSend = ctx.createGain();
    dSend.gain.value = params.delaySend * 0.55;
    const rSend = ctx.createGain();
    rSend.gain.value = params.reverbSend * 0.65;

    src.connect(filter);
    filter.connect(drive);
    drive.connect(env);
    env.connect(panner);
    panner.connect(this.samplerBus);
    env.connect(dSend).connect(this.delayNode);
    env.connect(rSend).connect(this.reverbNode);

    const shouldLoop = loopOverride ?? params.loopEnabled;
    if (shouldLoop) {
      src.loop = true;
      src.loopStart = offsetSec;
      src.loopEnd = Math.min(playBuf.duration, offsetSec + sliceDur);
      src.start(now, offsetSec);
    } else {
      src.start(now, offsetSec, sliceDur);
      env.gain.setTargetAtTime(0.0001, now + Math.max(atk, sliceDur * Math.pow(2, -totalCents / 1200) - rel * 0.35), rel * 0.35);
    }

    const voice: ActiveVoice = {
      source: src,
      gain: env,
      chokeGroup,
      padIndex,
      startedAt: now,
      duration: sliceDur,
      stopLfo: () => {
        try {
          lfo?.stop();
        } catch {
          // ignored
        }
      },
    };
    this.voices.push(voice);

    src.onended = () => {
      voice.stopLfo?.();
      this.voices = this.voices.filter((v) => v !== voice);
      dSend.disconnect();
      rSend.disconnect();
      panner.disconnect();
      env.disconnect();
      drive.disconnect();
      filter.disconnect();
    };

    return () => {
      try {
        const t = ctx.currentTime;
        env.gain.cancelScheduledValues(t);
        env.gain.setTargetAtTime(0.0001, t, Math.max(0.012, rel * 0.25));
        src.stop(t + rel * 0.6 + 0.04);
      } catch {
        // already stopped
      }
    };
  }

  /**
   * V2: Trigger a synthesized analog/FM Drum Machine voice routed to DRUMS bus.
   * Supports optional hardware AudioContext.currentTime scheduling for zero-jitter timing.
   */
  triggerDrum(track: DrumTrack, velocity = 0.9, accent = false, timeOffsetSec = 0, absoluteTime?: number): void {
    if (!this.ctx || !this.buses.drums) return;
    triggerDrumVoice(this.ctx, this.buses.drums.input, track, velocity, accent, timeOffsetSec, absoluteTime);
  }

  /**
   * V2: Trigger a polyphonic Analog Sub/Saw synth note routed to SYNTH bus.
   */
  triggerSynthNote(midiNote: number, durationSec: number, velocity = 0.8, filterCutoff = 3200, absoluteTime?: number): void {
    if (!this.ctx || !this.buses.synth) return;
    triggerPianoSynthNote(this.ctx, this.buses.synth.input, midiNote, durationSec, velocity, filterCutoff, absoluteTime);
  }

  /**
   * V2: Real-time Master Bus automation targets.
   */
  setMasterDrive(amount: number): void {
    if (!this.driveNode) return;
    this.driveNode.curve = makeDriveCurve(Math.max(0, Math.min(1, amount)));
  }

  setGlobalFxSends(delayWet: number, reverbWet: number): void {
    const t = this.ctx?.currentTime;
    if (this.delayWet && t !== undefined) {
      this.delayWet.gain.setTargetAtTime(Math.max(0, Math.min(0.85, delayWet)), t, 0.025);
    }
    if (this.reverbWet && t !== undefined) {
      this.reverbWet.gain.setTargetAtTime(Math.max(0, Math.min(0.85, reverbWet)), t, 0.025);
    }
  }

  /**
   * V2: Play / stop a looping captured buffer in the 4-Slot Performance Looper (routed to LOOPER bus).
   */
  startLoopSlot(slotIndex: number, buffer: AudioBuffer): void {
    this.stopLoopSlot(slotIndex);
    if (!this.ctx || !this.buses.looper) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const g = this.ctx.createGain();
    g.gain.value = 0.85;
    src.connect(g).connect(this.buses.looper.input);
    src.start();
    this.loopSources.set(slotIndex, src);
  }

  stopLoopSlot(slotIndex: number): void {
    const existing = this.loopSources.get(slotIndex);
    if (existing) {
      try {
        existing.stop();
        existing.disconnect();
      } catch {
        // already stopped
      }
      this.loopSources.delete(slotIndex);
    }
  }

  /**
   * V3: Trigger polyphonic SYNTH LAB voice routed cleanly to SYNTH Mixer bus.
   */
  triggerSynthLab(
    midiNote: number,
    velocity: number,
    params: SynthParams,
    holdDurationSec?: number
  ): () => void {
    if (!this.ctx || !this.buses.synth) return () => {};
    return triggerSynthLabVoice(this.ctx, this.buses.synth.input, midiNote, velocity, params, holdDurationSec);
  }

  /**
   * V4: Sync all 7 real Mixer Channel Strips (EQ, Pan, Fader, Mute, Solo).
   */
  syncMixer(channels: MixerChannelState[]): void {
    const t = this.ctx?.currentTime;
    if (t === undefined) return;
    const anySolo = channels.some((c) => c.solo);
    for (const ch of channels) {
      const strip = this.buses[ch.id];
      if (!strip) continue;
      const audible = !ch.muted && (!anySolo || ch.solo);
      strip.gain.gain.setTargetAtTime(audible ? ch.gain : 0, t, 0.015);
      strip.panner.pan.setTargetAtTime(ch.pan, t, 0.015);
      strip.eqLow.gain.setTargetAtTime(ch.eqLow, t, 0.02);
      strip.eqMid.gain.setTargetAtTime(ch.eqMid, t, 0.02);
      strip.eqHigh.gain.setTargetAtTime(ch.eqHigh, t, 0.02);
    }
  }

  /**
   * V4: Read real-time RMS levels (0..1) for every Mixer bus strip.
   */
  getBusLevels(): Record<MixerBusId, number> {
    const out: Record<MixerBusId, number> = {
      sampler: 0,
      drums: 0,
      synth: 0,
      granular: 0,
      scratch: 0,
      looper: 0,
      fxret: 0,
    };
    for (const id of ALL_BUS_IDS) {
      const strip = this.buses[id];
      if (!strip) continue;
      strip.analyser.getFloatTimeDomainData(strip.buf);
      let sum = 0;
      for (let i = 0; i < strip.buf.length; i++) sum += strip.buf[i] * strip.buf[i];
      out[id] = Math.min(1, Math.sqrt(sum / strip.buf.length) * 2.4);
    }
    return out;
  }

  /**
   * V3: Sync modular FX Rack order, bypass states & parameters.
   */
  syncFxRack(modules: FxModuleState[]): void {
    this.fxRack?.syncChain(modules);
  }

  /**
   * V3: Granular Sound Particles controls & visual particle subscription.
   */
  setGrainListener(cb: (g: VisualGrain) => void): void {
    this.onGrainCallback = cb;
  }

  updateGranular(params: GranularParams, buffer?: AudioBuffer): void {
    if (!this.granular) return;
    if (buffer) this.granular.setBuffer(buffer);
    this.granular.updateParams(params);
  }

  /**
   * V3: Real-time time-domain waveform for Synth Lab Oscilloscope.
   */
  getWaveformData(out: Float32Array<ArrayBuffer>): void {
    if (!this.fftAnalyser) return;
    this.fftAnalyser.getFloatTimeDomainData(out);
  }

  /**
   * Metronome click synthesizer synced to BPM (with optional exact AudioContext time).
   */
  triggerMetronome(accent = false, absoluteTime?: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterGain) return;
    const now = absoluteTime !== undefined ? Math.max(ctx.currentTime, absoluteTime) : ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.frequency.value = accent ? 1480 : 980;
    g.gain.setValueAtTime(accent ? 0.14 : 0.08, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
    osc.connect(g).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  /**
   * Decode a real local audio file dropped or picked by the user.
   */
  async decodeFile(file: File): Promise<AudioBuffer> {
    if (!this.ctx) {
      await this.ensureInitialized();
    }
    const arrayBuffer = await file.arrayBuffer();
    return await this.ctx!.decodeAudioData(arrayBuffer);
  }

  /**
   * Real internal master bus resampling into a new AudioBuffer.
   */
  startResample(): void {
    if (!this.mediaDest) return;
    this.recordChunks = [];
    this.recorder = new MediaRecorder(this.mediaDest.stream);
    this.recorder.ondataavailable = (e) => {
      if (e.data.size > 0) this.recordChunks.push(e.data);
    };
    this.recorder.start();
  }

  async stopResample(): Promise<AudioBuffer | null> {
    if (!this.recorder || !this.ctx) return null;
    const rec = this.recorder;
    this.recorder = null;
    return new Promise((resolve) => {
      rec.onstop = async () => {
        try {
          const blob = new Blob(this.recordChunks, { type: rec.mimeType || 'audio/webm' });
          const ab = await blob.arrayBuffer();
          const decoded = await this.ctx!.decodeAudioData(ab);
          resolve(decoded);
        } catch {
          resolve(null);
        }
      };
      rec.stop();
    });
  }

  getFftData(out: Uint8Array<ArrayBuffer>): void {
    if (!this.fftAnalyser) return;
    this.fftAnalyser.getByteFrequencyData(out);
  }

  getTelemetry(): AudioTelemetry {
    if (!this.ctx || !this.analyserL || !this.analyserR) {
      return {
        sampleRate: 48000,
        latencyMs: 0,
        rmsLeft: 0,
        rmsRight: 0,
        peakLeft: 0,
        peakRight: 0,
        clipLeft: false,
        clipRight: false,
        cpuLoadPct: 0,
        state: 'uninitialized',
      };
    }

    this.analyserL.getFloatTimeDomainData(this.timeBufL);
    this.analyserR.getFloatTimeDomainData(this.timeBufR);

    let sumL = 0, sumR = 0, pkL = 0, pkR = 0;
    for (let i = 0; i < this.timeBufL.length; i++) {
      const vl = this.timeBufL[i];
      const vr = this.timeBufR[i];
      sumL += vl * vl;
      sumR += vr * vr;
      if (Math.abs(vl) > pkL) pkL = Math.abs(vl);
      if (Math.abs(vr) > pkR) pkR = Math.abs(vr);
    }

    const rmsL = Math.sqrt(sumL / this.timeBufL.length);
    const rmsR = Math.sqrt(sumR / this.timeBufR.length);

    this.peakHoldL = pkL >= this.peakHoldL ? pkL : this.peakHoldL * 0.965;
    this.peakHoldR = pkR >= this.peakHoldR ? pkR : this.peakHoldR * 0.965;
    if (pkL > 0.985) this.clipHoldL = 45;
    else if (this.clipHoldL > 0) this.clipHoldL--;
    if (pkR > 0.985) this.clipHoldR = 45;
    else if (this.clipHoldR > 0) this.clipHoldR--;

    const baseLat = this.ctx.baseLatency ?? 0.006;
    const outLat = (this.ctx as AudioContext & { outputLatency?: number }).outputLatency ?? 0.008;
    const latencyMs = Number(((baseLat + outLat) * 1000).toFixed(1));

    // Estimate active DSP load from voice count & running worklets
    const activeDecks = (this.deckA?.telemetry.active ? 1 : 0) + (this.deckB?.telemetry.active ? 1 : 0);
    const cpuLoadPct = this.ctx.state === 'running'
      ? Math.min(92, Math.round(2 + this.voices.length * 1.8 + activeDecks * 4.5))
      : 0;

    return {
      sampleRate: this.ctx.sampleRate,
      latencyMs,
      rmsLeft: Math.min(1, rmsL * 2.1),
      rmsRight: Math.min(1, rmsR * 2.1),
      peakLeft: Math.min(1, this.peakHoldL * 1.2),
      peakRight: Math.min(1, this.peakHoldR * 1.2),
      clipLeft: this.clipHoldL > 0,
      clipRight: this.clipHoldR > 0,
      cpuLoadPct,
      state: this.ctx.state,
    };
  }
}

export const audioEngine = new SonicAudioEngine();
