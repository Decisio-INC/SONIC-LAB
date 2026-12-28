import type { GranularParams, VisualGrain } from '../types/sonic';

/**
 * Genuine real-time Granular Synthesis Engine ("SOUND PARTICLES").
 * Spawns Hann-windowed micro-grains from any AudioBuffer with stereo spread,
 * pitch scatter, reverse probability, spray, and Freeze drone capability.
 */
export class GranularEngine {
  private ctx: AudioContext;
  private destination: AudioNode;
  private reverbSendDest: AudioNode;
  private timer: number | null = null;
  private buffer: AudioBuffer | null = null;
  private revBuffer: AudioBuffer | null = null;
  private params: GranularParams;
  private onGrainSpawn?: (g: VisualGrain) => void;
  private grainSeq = 0;

  constructor(
    ctx: AudioContext,
    destination: AudioNode,
    reverbSendDest: AudioNode,
    initialParams: GranularParams,
    onGrainSpawn?: (g: VisualGrain) => void
  ) {
    this.ctx = ctx;
    this.destination = destination;
    this.reverbSendDest = reverbSendDest;
    this.params = initialParams;
    this.onGrainSpawn = onGrainSpawn;
  }

  setBuffer(buffer: AudioBuffer): void {
    this.buffer = buffer;
    // Build reversed companion buffer once for click-free reverse grains
    const rev = this.ctx.createBuffer(buffer.numberOfChannels, buffer.length, buffer.sampleRate);
    for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
      const s = buffer.getChannelData(ch);
      const d = rev.getChannelData(ch);
      for (let i = 0; i < s.length; i++) d[i] = s[s.length - 1 - i];
    }
    this.revBuffer = rev;
  }

  updateParams(params: GranularParams): void {
    const wasActive = this.params.active;
    const prevDensity = this.params.density;
    this.params = params;

    if (params.active && !wasActive) {
      this.start();
    } else if (!params.active && wasActive) {
      this.stop();
    } else if (params.active && Math.abs(params.density - prevDensity) > 0.5) {
      this.stop();
      this.start();
    }
  }

  private start(): void {
    this.stop();
    const spawn = () => {
      if (!this.params.active || !this.buffer) return;
      this.spawnGrain();
      const jitter = 0.8 + Math.random() * 0.4;
      const ms = Math.max(28, (1000 / Math.max(1, this.params.density)) * jitter);
      this.timer = window.setTimeout(spawn, ms);
    };
    spawn();
  }

  stop(): void {
    if (this.timer !== null) {
      window.clearTimeout(this.timer);
      this.timer = null;
    }
  }

  private spawnGrain(): void {
    const p = this.params;
    const srcBuf = this.buffer;
    if (!srcBuf) return;

    const reversed = Math.random() < p.reverseProb && this.revBuffer !== null;
    const useBuf = reversed && this.revBuffer ? this.revBuffer : srcBuf;
    const grainSec = Math.max(0.025, Math.min(0.45, p.grainSizeMs / 1000));
    const sprayOffset = p.freeze
      ? (Math.random() - 0.5) * Math.min(0.035, p.spray * 0.25)
      : (Math.random() - 0.5) * p.spray * 2;
    const normPos = Math.max(0.0, Math.min(0.96, p.position + sprayOffset));
    const startSec = reversed
      ? Math.max(0, (1 - normPos) * useBuf.duration - grainSec)
      : Math.max(0, Math.min(useBuf.duration - 0.02, normPos * useBuf.duration));

    const pitchRand = (Math.random() - 0.5) * 2 * p.pitchScatter;
    const totalSemis = p.pitchSemis + pitchRand;
    const rate = Math.max(0.25, Math.min(4.0, Math.pow(2, totalSemis / 12)));
    const pan = (Math.random() - 0.5) * 2 * p.panSpread;

    const src = this.ctx.createBufferSource();
    src.buffer = useBuf;
    src.playbackRate.value = rate;

    const env = this.ctx.createGain();
    const panner = this.ctx.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, pan));

    const revSend = this.ctx.createGain();
    revSend.gain.value = p.reverbSend * 0.65;

    const now = this.ctx.currentTime;
    const peak = Math.max(0.03, Math.min(0.32, (p.gain * 0.45) / Math.sqrt(Math.max(1, p.density * 0.25))));
    // Smooth cosine / Hann-style grain envelope
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(peak, now + grainSec * 0.45);
    env.gain.linearRampToValueAtTime(0.0001, now + grainSec);

    src.connect(env);
    env.connect(panner);
    panner.connect(this.destination);
    env.connect(revSend).connect(this.reverbSendDest);

    src.start(now, startSec, grainSec * rate + 0.02);
    src.onended = () => {
      try {
        env.disconnect();
        panner.disconnect();
        revSend.disconnect();
      } catch {
        // ignored
      }
    };

    this.onGrainSpawn?.({
      id: ++this.grainSeq,
      pos: normPos,
      pan,
      bornAt: performance.now(),
      lifeMs: grainSec * 1000 + 260,
      pitchOff: totalSemis,
      reversed,
    });
  }

  dispose(): void {
    this.stop();
  }
}
