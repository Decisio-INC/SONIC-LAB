import type { SynthParams } from '../types/sonic';

export interface SynthPreset {
  id: string;
  name: string;
  category: string;
  params: SynthParams;
}

export const SYNTH_PRESETS: SynthPreset[] = [
  {
    id: 'nocturne-bass',
    name: 'Nocturne Bass',
    category: 'ANALOG',
    params: {
      engine: 'analog', oscWave: 'sawtooth', osc2Wave: 'square', detuneCents: 14, subLevel: 0.72,
      fmRatio: 2, fmIndex: 180, fmDecay: 0.35, wtMorph: 0.25,
      filterType: 'lowpass', filterCutoff: 620, filterRes: 4.2, filterEnvAmt: 0.7,
      attack: 0.008, decay: 0.26, sustain: 0.42, release: 0.24,
      drive: 0.34, lfoRate: 1.8, lfoDepth: 0.14, lfoTarget: 'cutoff', gain: 0.78,
    },
  },
  {
    id: 'obsidian-pad',
    name: 'Obsidian Pad',
    category: 'WAVETABLE',
    params: {
      engine: 'wavetable', oscWave: 'triangle', osc2Wave: 'sawtooth', detuneCents: 22, subLevel: 0.4,
      fmRatio: 1.5, fmIndex: 120, fmDecay: 0.8, wtMorph: 0.62,
      filterType: 'lowpass', filterCutoff: 2400, filterRes: 1.4, filterEnvAmt: 0.45,
      attack: 0.32, decay: 0.65, sustain: 0.82, release: 1.2,
      drive: 0.12, lfoRate: 0.7, lfoDepth: 0.38, lfoTarget: 'timbre', gain: 0.72,
    },
  },
  {
    id: 'glass-fm',
    name: 'Glass FM Bell',
    category: 'FM',
    params: {
      engine: 'fm', oscWave: 'sine', osc2Wave: 'sine', detuneCents: 6, subLevel: 0.15,
      fmRatio: 3.5, fmIndex: 420, fmDecay: 0.48, wtMorph: 0.5,
      filterType: 'lowpass', filterCutoff: 9500, filterRes: 1.1, filterEnvAmt: 0.25,
      attack: 0.004, decay: 0.85, sustain: 0.22, release: 1.1,
      drive: 0.08, lfoRate: 4.5, lfoDepth: 0.15, lfoTarget: 'pitch', gain: 0.75,
    },
  },
  {
    id: 'acid-stab',
    name: 'Acid Stab',
    category: 'ANALOG',
    params: {
      engine: 'analog', oscWave: 'sawtooth', osc2Wave: 'sawtooth', detuneCents: 9, subLevel: 0.55,
      fmRatio: 2, fmIndex: 200, fmDecay: 0.2, wtMorph: 0.4,
      filterType: 'lowpass', filterCutoff: 340, filterRes: 10.5, filterEnvAmt: 0.92,
      attack: 0.004, decay: 0.18, sustain: 0.18, release: 0.16,
      drive: 0.58, lfoRate: 3.2, lfoDepth: 0.2, lfoTarget: 'cutoff', gain: 0.68,
    },
  },
  {
    id: 'metallic-idm',
    name: 'Iron FM Matrix',
    category: 'FM',
    params: {
      engine: 'fm', oscWave: 'sine', osc2Wave: 'triangle', detuneCents: 12, subLevel: 0.25,
      fmRatio: 2.71, fmIndex: 680, fmDecay: 0.24, wtMorph: 0.8,
      filterType: 'bandpass', filterCutoff: 2100, filterRes: 2.6, filterEnvAmt: 0.55,
      attack: 0.003, decay: 0.34, sustain: 0.3, release: 0.45,
      drive: 0.4, lfoRate: 6.2, lfoDepth: 0.28, lfoTarget: 'timbre', gain: 0.65,
    },
  },
  {
    id: 'deep-sub',
    name: 'Sub Monolith',
    category: 'ANALOG',
    params: {
      engine: 'analog', oscWave: 'sine', osc2Wave: 'triangle', detuneCents: 4, subLevel: 0.95,
      fmRatio: 1, fmIndex: 80, fmDecay: 0.3, wtMorph: 0.1,
      filterType: 'lowpass', filterCutoff: 420, filterRes: 1.0, filterEnvAmt: 0.3,
      attack: 0.012, decay: 0.35, sustain: 0.78, release: 0.3,
      drive: 0.28, lfoRate: 0.4, lfoDepth: 0.08, lfoTarget: 'none', gain: 0.86,
    },
  },
];

function makeDriveCurve(amount: number): Float32Array<ArrayBuffer> {
  const k = 1 + amount * 24;
  const n = 256;
  const arr = new ArrayBuffer(n * 4);
  const c = new Float32Array(arr);
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    c[i] = Math.tanh(x * k) / Math.tanh(k);
  }
  return c;
}

/**
 * Real harmonic wavetable morph builder using Fourier PeriodicWave synthesis.
 */
function buildMorphedWave(ctx: AudioContext, morph: number): PeriodicWave {
  const harmonics = 20;
  const real = new Float32Array(harmonics);
  const imag = new Float32Array(harmonics);
  real[0] = 0;
  imag[0] = 0;

  for (let h = 1; h < harmonics; h++) {
    // Morph smoothly between warm organ (low odd) -> rich saw -> glassy bell (upper inharmonic feel)
    const saw = 1 / h;
    const bell = (h % 2 === 1 ? 1 : 0.35) * Math.exp(-Math.abs(h - (2 + morph * 11)) * 0.28);
    const organ = h <= 4 ? 1 / Math.sqrt(h) : 0.05 / h;

    if (morph < 0.5) {
      const t = morph * 2;
      imag[h] = organ * (1 - t) + saw * t;
    } else {
      const t = (morph - 0.5) * 2;
      imag[h] = saw * (1 - t) + bell * t;
    }
  }
  return ctx.createPeriodicWave(real, imag, { disableNormalization: false });
}

/**
 * Genuine polyphonic multi-engine synthesizer voice (Analog / FM / Wavetable).
 */
export function triggerSynthLabVoice(
  ctx: AudioContext,
  destination: AudioNode,
  midiNote: number,
  velocity: number,
  params: SynthParams,
  holdDurationSec?: number
): () => void {
  const now = ctx.currentTime;
  const freq = 440 * Math.pow(2, (midiNote - 69) / 12);
  const nodesToCleanup: AudioNode[] = [];
  const oscsToStop: OscillatorNode[] = [];

  const filter = ctx.createBiquadFilter();
  filter.type = params.filterType;
  const baseCutoff = Math.max(80, Math.min(16000, params.filterCutoff));
  const envBoost = params.filterEnvAmt * 6800;
  filter.frequency.setValueAtTime(baseCutoff, now);
  filter.frequency.linearRampToValueAtTime(
    Math.min(17500, baseCutoff + envBoost),
    now + Math.max(0.005, params.attack)
  );
  filter.frequency.exponentialRampToValueAtTime(
    Math.max(80, baseCutoff + envBoost * 0.16),
    now + Math.max(0.02, params.attack + params.decay)
  );
  filter.Q.value = Math.max(0.5, Math.min(16, params.filterRes));

  const drive = ctx.createWaveShaper();
  drive.curve = makeDriveCurve(params.drive);

  const amp = ctx.createGain();
  const peak = Math.max(0.04, Math.min(0.45, params.gain * velocity * 0.36));
  const atk = Math.max(0.003, params.attack);
  const dec = Math.max(0.02, params.decay);
  const sus = Math.max(0.03, params.sustain);
  const rel = Math.max(0.03, params.release);

  amp.gain.setValueAtTime(0.0001, now);
  amp.gain.linearRampToValueAtTime(peak, now + atk);
  amp.gain.exponentialRampToValueAtTime(Math.max(0.001, peak * sus), now + atk + dec);

  filter.connect(drive);
  drive.connect(amp);
  amp.connect(destination);
  nodesToCleanup.push(filter, drive, amp);

  // LFO routing
  let lfo: OscillatorNode | null = null;
  let lfoGain: GainNode | null = null;
  if (params.lfoTarget !== 'none' && params.lfoDepth > 0.01) {
    lfo = ctx.createOscillator();
    lfo.frequency.value = params.lfoRate;
    lfoGain = ctx.createGain();
    lfo.connect(lfoGain);
    lfo.start(now);
    oscsToStop.push(lfo);
    nodesToCleanup.push(lfoGain);
  }

  if (params.engine === 'analog') {
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const sub = ctx.createOscillator();
    osc1.type = params.oscWave;
    osc2.type = params.osc2Wave;
    sub.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);
    osc2.frequency.setValueAtTime(freq, now);
    sub.frequency.setValueAtTime(freq * 0.5, now);
    osc1.detune.value = -params.detuneCents;
    osc2.detune.value = params.detuneCents;

    const subG = ctx.createGain();
    subG.gain.value = params.subLevel * 0.65;
    const mainG = ctx.createGain();
    mainG.gain.value = 0.52;

    osc1.connect(mainG);
    osc2.connect(mainG);
    mainG.connect(filter);
    sub.connect(subG).connect(filter);

    if (lfoGain) {
      if (params.lfoTarget === 'cutoff') {
        lfoGain.gain.value = params.lfoDepth * 1900;
        lfoGain.connect(filter.frequency);
      } else if (params.lfoTarget === 'pitch') {
        lfoGain.gain.value = params.lfoDepth * 90;
        lfoGain.connect(osc1.detune);
        lfoGain.connect(osc2.detune);
      } else if (params.lfoTarget === 'timbre') {
        lfoGain.gain.value = params.lfoDepth * 42;
        lfoGain.connect(osc2.detune);
      }
    }

    osc1.start(now);
    osc2.start(now);
    sub.start(now);
    oscsToStop.push(osc1, osc2, sub);
    nodesToCleanup.push(subG, mainG);
  } else if (params.engine === 'fm') {
    const carrier = ctx.createOscillator();
    const mod = ctx.createOscillator();
    const sub = ctx.createOscillator();
    carrier.type = 'sine';
    mod.type = params.osc2Wave;
    sub.type = 'sine';
    carrier.frequency.setValueAtTime(freq, now);
    mod.frequency.setValueAtTime(freq * params.fmRatio, now);
    sub.frequency.setValueAtTime(freq * 0.5, now);

    const modGain = ctx.createGain();
    modGain.gain.setValueAtTime(Math.max(1, params.fmIndex), now);
    modGain.gain.exponentialRampToValueAtTime(
      Math.max(1, params.fmIndex * 0.14),
      now + Math.max(0.05, params.fmDecay)
    );
    const subG = ctx.createGain();
    subG.gain.value = params.subLevel * 0.4;

    mod.connect(modGain).connect(carrier.frequency);
    carrier.connect(filter);
    sub.connect(subG).connect(filter);

    if (lfoGain) {
      if (params.lfoTarget === 'cutoff') {
        lfoGain.gain.value = params.lfoDepth * 1900;
        lfoGain.connect(filter.frequency);
      } else if (params.lfoTarget === 'pitch') {
        lfoGain.gain.value = params.lfoDepth * 80;
        lfoGain.connect(carrier.detune);
      } else if (params.lfoTarget === 'timbre') {
        lfoGain.gain.value = params.lfoDepth * params.fmIndex * 0.65;
        lfoGain.connect(modGain.gain);
      }
    }

    carrier.start(now);
    mod.start(now);
    sub.start(now);
    oscsToStop.push(carrier, mod, sub);
    nodesToCleanup.push(modGain, subG);
  } else {
    // WAVETABLE morphing engine
    const wave = buildMorphedWave(ctx, params.wtMorph);
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.setPeriodicWave(wave);
    osc2.setPeriodicWave(wave);
    osc1.frequency.setValueAtTime(freq, now);
    osc2.frequency.setValueAtTime(freq, now);
    osc1.detune.value = -params.detuneCents;
    osc2.detune.value = params.detuneCents;

    const g = ctx.createGain();
    g.gain.value = 0.56;
    osc1.connect(g);
    osc2.connect(g);
    g.connect(filter);

    if (lfoGain) {
      if (params.lfoTarget === 'cutoff') {
        lfoGain.gain.value = params.lfoDepth * 2200;
        lfoGain.connect(filter.frequency);
      } else if (params.lfoTarget === 'pitch') {
        lfoGain.gain.value = params.lfoDepth * 85;
        lfoGain.connect(osc1.detune);
        lfoGain.connect(osc2.detune);
      } else if (params.lfoTarget === 'timbre') {
        lfoGain.gain.value = params.lfoDepth * 1400;
        lfoGain.connect(filter.frequency);
      }
    }

    osc1.start(now);
    osc2.start(now);
    oscsToStop.push(osc1, osc2);
    nodesToCleanup.push(g);
  }

  let released = false;
  const releaseFn = () => {
    if (released) return;
    released = true;
    const t = ctx.currentTime;
    try {
      amp.gain.cancelScheduledValues(t);
      amp.gain.setTargetAtTime(0.0001, t, Math.max(0.015, rel * 0.28));
      const stopAt = t + rel * 1.15 + 0.05;
      oscsToStop.forEach((o) => o.stop(stopAt));
      setTimeout(() => {
        nodesToCleanup.forEach((n) => {
          try {
            n.disconnect();
          } catch {
            // ignored
          }
        });
      }, Math.max(120, (stopAt - ctx.currentTime + 0.1) * 1000));
    } catch {
      // already stopped
    }
  };

  if (holdDurationSec !== undefined) {
    setTimeout(releaseFn, Math.max(60, holdDurationSec * 1000));
  }

  return releaseFn;
}
