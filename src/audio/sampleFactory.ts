import type { SampleItem } from '../types/sonic';
import { analyzeSampleDNA } from './dsp';

function createStereoBuffer(ctx: AudioContext, durationSec: number): {
  buffer: AudioBuffer;
  L: Float32Array;
  R: Float32Array;
  sr: number;
} {
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * durationSec);
  const buffer = ctx.createBuffer(2, len, sr);
  return { buffer, L: buffer.getChannelData(0), R: buffer.getChannelData(1), sr };
}

function softLimit(L: Float32Array, R: Float32Array, drive = 1.15): void {
  let max = 1e-6;
  for (let i = 0; i < L.length; i++) {
    L[i] = Math.tanh(L[i] * drive);
    R[i] = Math.tanh(R[i] * drive);
    const m = Math.max(Math.abs(L[i]), Math.abs(R[i]));
    if (m > max) max = m;
  }
  const scale = 0.89 / max;
  for (let i = 0; i < L.length; i++) {
    L[i] *= scale;
    R[i] *= scale;
  }
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Add subtle Schroeder stereo plate tail directly offline so samples feel studio-finished.
 */
function addStereoTail(L: Float32Array, R: Float32Array, sr: number, wet = 0.16): void {
  const delayL = Math.floor(sr * 0.037);
  const delayR = Math.floor(sr * 0.053);
  const delayL2 = Math.floor(sr * 0.089);
  const delayR2 = Math.floor(sr * 0.113);
  for (let i = 0; i < L.length; i++) {
    const tapL =
      (i >= delayL ? R[i - delayL] * 0.42 : 0) + (i >= delayL2 ? L[i - delayL2] * 0.25 : 0);
    const tapR =
      (i >= delayR ? L[i - delayR] * 0.42 : 0) + (i >= delayR2 ? R[i - delayR2] * 0.25 : 0);
    L[i] = L[i] + tapL * wet;
    R[i] = R[i] + tapR * wet;
  }
}

/**
 * 1. NOCTURNE BREAK 124 BPM — punchy analog electronic breakbeat (ideal for slicing).
 */
function buildNocturneBreak(ctx: AudioContext): AudioBuffer {
  const bpm = 124;
  const barSec = (60 / bpm) * 4 * 2; // 2 bars (~3.87s)
  const { buffer, L, R, sr } = createStereoBuffer(ctx, barSec);
  const rng = mulberry32(101);
  const stepSec = 60 / bpm / 4; // 16th note

  const addKick = (t0: number, amp: number, pitch = 148) => {
    const i0 = Math.floor(t0 * sr);
    const dur = Math.floor(0.28 * sr);
    let phase = 0;
    for (let i = 0; i < dur && i0 + i < L.length; i++) {
      const t = i / sr;
      const freq = 46 + (pitch - 46) * Math.exp(-t * 32);
      phase += (2 * Math.PI * freq) / sr;
      const body = Math.sin(phase) * Math.exp(-t * 9.5);
      const click = (rng() * 2 - 1) * Math.exp(-t * 180) * 0.35;
      const s = (body + click) * amp;
      L[i0 + i] += s;
      R[i0 + i] += s;
    }
  };

  const addSnare = (t0: number, amp: number, bright = 1) => {
    const i0 = Math.floor(t0 * sr);
    const dur = Math.floor(0.22 * sr);
    let phase = 0;
    let lp = 0;
    for (let i = 0; i < dur && i0 + i < L.length; i++) {
      const t = i / sr;
      phase += (2 * Math.PI * (185 + 90 * Math.exp(-t * 28))) / sr;
      const tone = Math.sin(phase) * Math.exp(-t * 18) * 0.55;
      const noise = rng() * 2 - 1;
      lp += (noise - lp) * (0.35 * bright);
      const snap = (noise - lp * 0.45) * Math.exp(-t * 14) * 0.65;
      const pan = 0.06;
      L[i0 + i] += (tone + snap * (1 + pan)) * amp;
      R[i0 + i] += (tone + snap * (1 - pan)) * amp;
    }
  };

  const addHat = (t0: number, amp: number, decay = 48, pan = 0.25) => {
    const i0 = Math.floor(t0 * sr);
    const dur = Math.floor(0.14 * sr);
    let prev = 0;
    for (let i = 0; i < dur && i0 + i < L.length; i++) {
      const t = i / sr;
      const n = rng() * 2 - 1;
      const hp = n - prev;
      prev = n * 0.82;
      const metal =
        Math.sin(2 * Math.PI * 5210 * t) * 0.14 + Math.sin(2 * Math.PI * 7840 * t) * 0.12;
      const s = (hp * 0.72 + metal) * Math.exp(-t * decay) * amp;
      L[i0 + i] += s * (1 - pan * 0.5);
      R[i0 + i] += s * (1 + pan * 0.5);
    }
  };

  const kickSteps = [0, 6, 10, 16, 22, 26, 29];
  const snareSteps = [4, 12, 20, 28];
  const ghostSteps = [7, 15, 23, 30];

  for (let step = 0; step < 32; step++) {
    const swing = step % 2 === 1 ? stepSec * 0.11 : 0;
    const t = step * stepSec + swing;
    if (kickSteps.includes(step)) addKick(t, step === 29 ? 0.55 : 0.96, step === 0 ? 156 : 142);
    if (snareSteps.includes(step)) addSnare(t, 0.78, 1.0);
    if (ghostSteps.includes(step)) addSnare(t, 0.24, 0.8);
    if (step % 2 === 0) addHat(t, step % 4 === 2 ? 0.34 : 0.22, step % 8 === 6 ? 18 : 54, 0.3);
    else addHat(t, 0.12, 68, -0.35);
  }

  addStereoTail(L, R, sr, 0.14);
  softLimit(L, R, 1.28);
  return buffer;
}

/**
 * 2. SUB-GLASS CHORD — lush detuned F minor 9 analog polysynth stab & evolving pad.
 */
function buildSubGlassChord(ctx: AudioContext): AudioBuffer {
  const { buffer, L, R, sr } = createStereoBuffer(ctx, 3.2);
  // F2, C3, Ab3, Eb4, G4
  const freqs = [87.31, 130.81, 207.65, 311.13, 392.0];
  let lpL = 0;
  let lpR = 0;
  let lpL2 = 0;
  let lpR2 = 0;

  for (let i = 0; i < L.length; i++) {
    const t = i / sr;
    const env = (1 - Math.exp(-t * 28)) * Math.exp(-t * 0.78);
    let sL = 0;
    let sR = 0;

    for (let v = 0; v < freqs.length; v++) {
      const f = freqs[v];
      const detune = 0.0045 + v * 0.0007;
      const pL = (f * (1 - detune) * t) % 1;
      const pR = (f * (1 + detune) * t) % 1;
      const sawL = pL * 2 - 1;
      const sawR = pR * 2 - 1;
      const sub = v === 0 ? Math.sin(2 * Math.PI * f * t) * 0.6 : 0;
      const pan = (v / (freqs.length - 1)) * 0.6 - 0.3;
      sL += (sawL * 0.22 + sub) * (1 - pan);
      sR += (sawR * 0.22 + sub) * (1 + pan);
    }

    // Sweeping resonant low-pass filter
    const cutoff = 0.06 + 0.28 * Math.exp(-t * 1.4) + 0.03 * Math.sin(2 * Math.PI * 1.2 * t);
    lpL += (sL - lpL) * cutoff;
    lpL2 += (lpL - lpL2) * cutoff;
    lpR += (sR - lpR) * cutoff;
    lpR2 += (lpR - lpR2) * cutoff;

    L[i] = lpL2 * env;
    R[i] = lpR2 * env;
  }

  addStereoTail(L, R, sr, 0.26);
  softLimit(L, R, 1.15);
  return buffer;
}

/**
 * 3. FRESH CUT FORMANT — classic vocal-like scratch phrase designed for turntablism.
 */
function buildFreshCutPhrase(ctx: AudioContext): AudioBuffer {
  const { buffer, L, R, sr } = createStereoBuffer(ctx, 2.2);
  const rng = mulberry32(42);
  // Two resonant formant bandpass states per vowel
  let bp1 = 0, bp1v = 0;
  let bp2 = 0, bp2v = 0;
  let bp3 = 0, bp3v = 0;

  for (let i = 0; i < L.length; i++) {
    const t = i / sr;
    let exc = 0;
    let f1 = 700, f2 = 1220, f3 = 2600;
    let amp = 0;

    if (t < 0.55) {
      // "AHHH" rich sawtooth vowel (gold for baby scratch & flares)
      const f0 = 146 + 18 * Math.sin(t * 9.5);
      const p = (f0 * t) % 1;
      exc = (p * 2 - 1) * 0.8 + (rng() * 2 - 1) * 0.06;
      f1 = 730;
      f2 = 1140 + t * 240;
      f3 = 2500;
      amp = Math.min(1, t / 0.015) * Math.exp(-Math.max(0, t - 0.35) * 6.5);
    } else if (t < 0.95) {
      // "FR-ESH" consonant burst + vowel chirp
      const u = t - 0.55;
      if (u < 0.08) {
        exc = (rng() * 2 - 1) * 0.9;
        f1 = 1800;
        f2 = 3400;
        f3 = 4800;
        amp = Math.sin((u / 0.08) * Math.PI);
      } else {
        const f0 = 165 - u * 45;
        const p = (f0 * t) % 1;
        exc = (p * 2 - 1) * 0.85;
        f1 = 560 + u * 420;
        f2 = 1840 - u * 650;
        f3 = 2650;
        amp = Math.exp(-(u - 0.08) * 5.2);
      }
    } else if (t < 1.5) {
      // "CUT-Z" rhythmic sharp stabs
      const u = t - 0.95;
      const f0 = 132 + 120 * Math.exp(-u * 22);
      const p = (f0 * t) % 1;
      exc = (p * 2 - 1) * 0.78 + (u > 0.25 ? (rng() * 2 - 1) * 0.25 : 0);
      f1 = 420 + 680 * Math.exp(-u * 9);
      f2 = 2200 - 900 * Math.exp(-u * 6);
      f3 = 3100;
      amp = Math.min(1, u / 0.008) * Math.exp(-u * 4.4);
    } else {
      // Rising laser-tone cue mark at end
      const u = t - 1.5;
      const f0 = 110 + u * 310;
      const p = (f0 * t) % 1;
      exc = (p * 2 - 1) * 0.65;
      f1 = 620 + u * 1100;
      f2 = 1400 + u * 1200;
      f3 = 2800;
      amp = Math.min(1, u / 0.02) * Math.exp(-u * 3.1);
    }

    const q = 0.14;
    const c1 = Math.min(0.65, (2 * Math.PI * f1) / sr);
    const c2 = Math.min(0.75, (2 * Math.PI * f2) / sr);
    const c3 = Math.min(0.85, (2 * Math.PI * f3) / sr);

    bp1v += (exc - bp1 - q * bp1v) * c1;
    bp1 += bp1v * c1;
    bp2v += (exc - bp2 - q * bp2v) * c2;
    bp2 += bp2v * c2;
    bp3v += (exc - bp3 - q * bp3v) * c3;
    bp3 += bp3v * c3;

    const sig = (bp1 * 0.55 + bp2 * 0.42 + bp3 * 0.22 + exc * 0.14) * amp;
    L[i] = sig * 1.02;
    R[i] = sig * 0.98;
  }

  addStereoTail(L, R, sr, 0.08);
  softLimit(L, R, 1.35);
  return buffer;
}

/**
 * 4. IRON PERC TEXTURE — metallic IDM FM percussion sequence.
 */
function buildIronPerc(ctx: AudioContext): AudioBuffer {
  const { buffer, L, R, sr } = createStereoBuffer(ctx, 2.8);
  const hits = [
    { t: 0.0, f: 220, r: 2.71, d: 8, pan: -0.35 },
    { t: 0.24, f: 390, r: 1.41, d: 18, pan: 0.4 },
    { t: 0.42, f: 165, r: 3.14, d: 12, pan: -0.1 },
    { t: 0.68, f: 520, r: 2.13, d: 24, pan: 0.5 },
    { t: 0.9, f: 196, r: 1.73, d: 9, pan: -0.45 },
    { t: 1.15, f: 640, r: 2.83, d: 20, pan: 0.25 },
    { t: 1.4, f: 147, r: 3.41, d: 6, pan: 0 },
    { t: 1.72, f: 460, r: 1.618, d: 14, pan: -0.5 },
    { t: 2.02, f: 310, r: 2.38, d: 11, pan: 0.35 },
    { t: 2.32, f: 780, r: 1.9, d: 26, pan: -0.2 },
  ];

  for (const h of hits) {
    const i0 = Math.floor(h.t * sr);
    const dur = Math.floor(0.45 * sr);
    for (let i = 0; i < dur && i0 + i < L.length; i++) {
      const t = i / sr;
      const modEnv = Math.exp(-t * h.d * 1.6) * 5.2;
      const mod = Math.sin(2 * Math.PI * h.f * h.r * t) * modEnv;
      const sig = Math.sin(2 * Math.PI * h.f * t + mod) * Math.exp(-t * h.d);
      L[i0 + i] += sig * (1 - h.pan * 0.55) * 0.65;
      R[i0 + i] += sig * (1 + h.pan * 0.55) * 0.65;
    }
  }

  addStereoTail(L, R, sr, 0.24);
  softLimit(L, R, 1.2);
  return buffer;
}

/**
 * 5. SUB 808 KIT — separated clean drum one-shots for crisp pad slicing.
 */
function buildSub808Kit(ctx: AudioContext): AudioBuffer {
  const { buffer, L, R, sr } = createStereoBuffer(ctx, 2.8);
  const rng = mulberry32(77);
  const slot = 0.35; // 8 distinct hits across 2.8s

  // 0: deep sub kick
  {
    let phase = 0;
    for (let i = 0; i < slot * sr; i++) {
      const t = i / sr;
      const freq = 42 + 120 * Math.exp(-t * 24);
      phase += (2 * Math.PI * freq) / sr;
      const s = Math.sin(phase) * Math.exp(-t * 5.5);
      L[i] += s;
      R[i] += s;
    }
  }
  // 1: punchy rim
  {
    const i0 = Math.floor(slot * 1 * sr);
    for (let i = 0; i < slot * sr; i++) {
      const t = i / sr;
      const s = (Math.sin(2 * Math.PI * 490 * t) + Math.sin(2 * Math.PI * 1680 * t) * 0.6) * Math.exp(-t * 58);
      L[i0 + i] += s * 0.85;
      R[i0 + i] += s * 0.85;
    }
  }
  // 2: clap
  {
    const i0 = Math.floor(slot * 2 * sr);
    for (let i = 0; i < slot * sr; i++) {
      const t = i / sr;
      const burst = t < 0.045 ? (Math.sin(t * 280) > 0 ? 1 : 0.4) : 1;
      const s = (rng() * 2 - 1) * burst * Math.exp(-t * 14);
      L[i0 + i] += s * 0.72;
      R[i0 + i] += s * 0.78;
    }
  }
  // 3: closed hat
  {
    const i0 = Math.floor(slot * 3 * sr);
    let prev = 0;
    for (let i = 0; i < slot * sr; i++) {
      const t = i / sr;
      const n = rng() * 2 - 1;
      const s = (n - prev) * Math.exp(-t * 60);
      prev = n * 0.85;
      L[i0 + i] += s * 0.65;
      R[i0 + i] += s * 0.65;
    }
  }
  // 4: open hat
  {
    const i0 = Math.floor(slot * 4 * sr);
    let prev = 0;
    for (let i = 0; i < slot * sr; i++) {
      const t = i / sr;
      const n = rng() * 2 - 1;
      const s = (n - prev) * Math.exp(-t * 9.5);
      prev = n * 0.88;
      L[i0 + i] += s * 0.58;
      R[i0 + i] += s * 0.62;
    }
  }
  // 5: analog tom
  {
    const i0 = Math.floor(slot * 5 * sr);
    let phase = 0;
    for (let i = 0; i < slot * sr; i++) {
      const t = i / sr;
      phase += (2 * Math.PI * (96 + 85 * Math.exp(-t * 22))) / sr;
      const s = Math.sin(phase) * Math.exp(-t * 10);
      L[i0 + i] += s * 0.9;
      R[i0 + i] += s * 0.8;
    }
  }
  // 6: cowbell
  {
    const i0 = Math.floor(slot * 6 * sr);
    for (let i = 0; i < slot * sr; i++) {
      const t = i / sr;
      const sq = (Math.sin(2 * Math.PI * 540 * t) > 0 ? 1 : -1) * 0.5 + (Math.sin(2 * Math.PI * 800 * t) > 0 ? 1 : -1) * 0.5;
      const s = sq * Math.exp(-t * 19) * 0.45;
      L[i0 + i] += s;
      R[i0 + i] += s;
    }
  }
  // 7: sub laser drop
  {
    const i0 = Math.floor(slot * 7 * sr);
    let phase = 0;
    for (let i = 0; i < slot * sr; i++) {
      const t = i / sr;
      phase += (2 * Math.PI * (520 * Math.exp(-t * 12) + 52)) / sr;
      const s = Math.sin(phase) * Math.exp(-t * 7);
      L[i0 + i] += s * 0.8;
      R[i0 + i] += s * 0.8;
    }
  }

  softLimit(L, R, 1.15);
  return buffer;
}

export function createBuiltinSamples(ctx: AudioContext): SampleItem[] {
  const specs: Array<{
    id: string;
    name: string;
    category: SampleItem['category'];
    key: string;
    bpm: number;
    color: string;
    build: () => AudioBuffer;
  }> = [
    {
      id: 'nocturne-break',
      name: 'Nocturne Break 124',
      category: 'break',
      key: 'ATONAL',
      bpm: 124,
      color: '#2CE5D8',
      build: () => buildNocturneBreak(ctx),
    },
    {
      id: 'fresh-cut',
      name: 'Fresh Cut Formant',
      category: 'vocal',
      key: 'D 3',
      bpm: 118,
      color: '#F5A623',
      build: () => buildFreshCutPhrase(ctx),
    },
    {
      id: 'sub-glass-chord',
      name: 'Sub-Glass Chord Fm9',
      category: 'synth',
      key: 'F 2',
      bpm: 124,
      color: '#7AD7FF',
      build: () => buildSubGlassChord(ctx),
    },
    {
      id: 'iron-perc',
      name: 'Iron Perc FM Matrix',
      category: 'perc',
      key: 'A 3',
      bpm: 132,
      color: '#8C6BFF',
      build: () => buildIronPerc(ctx),
    },
    {
      id: 'sub-808-kit',
      name: 'Sub 808 Kit — 8 Hits',
      category: 'bass',
      key: 'F 1',
      bpm: 120,
      color: '#2EE58A',
      build: () => buildSub808Kit(ctx),
    },
  ];

  return specs.map((spec) => {
    const buffer = spec.build();
    const dna = analyzeSampleDNA(buffer, spec.bpm);
    return {
      id: spec.id,
      name: spec.name,
      category: spec.category,
      key: dna.estimatedKey !== 'ATONAL' ? dna.estimatedKey : spec.key,
      bpm: spec.bpm,
      durationSec: dna.durationSec,
      color: spec.color,
      source: 'builtin',
      buffer,
      dna,
    };
  });
}
