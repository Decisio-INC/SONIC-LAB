import type { SampleDNA, SliceMarker } from '../types/sonic';

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

function linearToDb(value: number): number {
  if (value <= 1e-6) return -96;
  return Math.max(-96, 20 * Math.log10(value));
}

/**
 * Downsample an AudioBuffer into display peaks (0..1) preserving transients.
 */
export function extractWaveformPeaks(buffer: AudioBuffer, bucketCount = 256): number[] {
  const ch0 = buffer.getChannelData(0);
  const ch1 = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : ch0;
  const len = ch0.length;
  const step = Math.max(1, Math.floor(len / bucketCount));
  const peaks: number[] = new Array(bucketCount);
  let globalMax = 1e-5;

  for (let i = 0; i < bucketCount; i++) {
    const start = i * step;
    const end = Math.min(len, start + step);
    let maxVal = 0;
    for (let j = start; j < end; j++) {
      const m = Math.max(Math.abs(ch0[j]), Math.abs(ch1[j]));
      if (m > maxVal) maxVal = m;
    }
    peaks[i] = maxVal;
    if (maxVal > globalMax) globalMax = maxVal;
  }

  return peaks.map((p) => p / globalMax);
}

/**
 * Compute real DFT magnitude spectrum over a representative window (zero deps, exact math).
 */
function computeSpectrumBands(mono: Float32Array, sampleRate: number, bandCount = 32): {
  bands: number[];
  centroidHz: number;
} {
  const N = Math.min(1024, mono.length);
  const offset = Math.max(0, Math.floor((mono.length - N) * 0.25));
  const re = new Float32Array(N);
  const im = new Float32Array(N);

  for (let i = 0; i < N; i++) {
    const hann = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (N - 1)));
    re[i] = mono[offset + i] * hann;
    im[i] = 0;
  }

  // Iterative Cooley-Tukey FFT when N is power of 2
  const pow2 = 1 << Math.floor(Math.log2(N));
  const fftN = Math.max(256, pow2);
  const bins = fftN / 2;
  const mags = new Float32Array(bins);

  const real = re.length >= fftN ? re.subarray(0, fftN) : new Float32Array(fftN);
  const imag = new Float32Array(fftN);
  if (re.length < fftN) real.set(re);

  // Bit reversal
  let j = 0;
  for (let i = 0; i < fftN; i++) {
    if (i < j) {
      const tr = real[i];
      real[i] = real[j];
      real[j] = tr;
      const ti = imag[i];
      imag[i] = imag[j];
      imag[j] = ti;
    }
    let m = fftN >> 1;
    while (m >= 1 && j >= m) {
      j -= m;
      m >>= 1;
    }
    j += m;
  }

  for (let size = 2; size <= fftN; size <<= 1) {
    const half = size >> 1;
    const angleStep = (-2 * Math.PI) / size;
    for (let i = 0; i < fftN; i += size) {
      for (let k = 0; k < half; k++) {
        const angle = angleStep * k;
        const wr = Math.cos(angle);
        const wi = Math.sin(angle);
        const rIdx = i + k + half;
        const lIdx = i + k;
        const tr = wr * real[rIdx] - wi * imag[rIdx];
        const ti = wr * imag[rIdx] + wi * real[rIdx];
        real[rIdx] = real[lIdx] - tr;
        imag[rIdx] = imag[lIdx] - ti;
        real[lIdx] += tr;
        imag[lIdx] += ti;
      }
    }
  }

  let weightedFreq = 0;
  let totalMag = 1e-9;
  for (let i = 1; i < bins; i++) {
    const mag = Math.hypot(real[i], imag[i]);
    mags[i] = mag;
    const freq = (i * sampleRate) / fftN;
    weightedFreq += freq * mag;
    totalMag += mag;
  }

  // Logarithmic band aggregation (40 Hz .. Nyquist)
  const bands: number[] = new Array(bandCount).fill(0);
  const minF = 40;
  const maxF = Math.min(18000, sampleRate / 2);
  let maxBand = 1e-6;
  for (let b = 0; b < bandCount; b++) {
    const f0 = minF * Math.pow(maxF / minF, b / bandCount);
    const f1 = minF * Math.pow(maxF / minF, (b + 1) / bandCount);
    const k0 = Math.max(1, Math.floor((f0 * fftN) / sampleRate));
    const k1 = Math.min(bins - 1, Math.ceil((f1 * fftN) / sampleRate));
    let sum = 0;
    let count = 0;
    for (let k = k0; k <= k1; k++) {
      sum += mags[k];
      count++;
    }
    const avg = count > 0 ? sum / count : 0;
    bands[b] = avg;
    if (avg > maxBand) maxBand = avg;
  }

  return {
    bands: bands.map((v) => Math.pow(v / maxBand, 0.72)),
    centroidHz: Math.round(weightedFreq / totalMag),
  };
}

/**
 * Estimate dominant pitch via normalized autocorrelation.
 */
function estimatePitchName(mono: Float32Array, sampleRate: number): string {
  const start = Math.floor(mono.length * 0.15);
  const win = Math.min(2048, mono.length - start);
  if (win < 512) return '—';

  const minLag = Math.floor(sampleRate / 650);
  const maxLag = Math.floor(sampleRate / 65);
  let bestLag = 0;
  let bestCorr = 0;

  for (let lag = minLag; lag < Math.min(maxLag, win / 2); lag++) {
    let corr = 0;
    let energy = 0;
    for (let i = 0; i < win - lag; i += 2) {
      const a = mono[start + i];
      const b = mono[start + i + lag];
      corr += a * b;
      energy += a * a;
    }
    const norm = energy > 1e-6 ? corr / energy : 0;
    if (norm > bestCorr) {
      bestCorr = norm;
      bestLag = lag;
    }
  }

  if (bestLag === 0 || bestCorr < 0.22) return 'ATONAL';
  const freq = sampleRate / bestLag;
  const midi = Math.round(69 + 12 * Math.log2(freq / 440));
  const note = NOTE_NAMES[((midi % 12) + 12) % 12];
  return `${note} ${Math.floor(midi / 12) - 1}`;
}

/**
 * Real SAMPLE DNA audio signal analysis.
 */
export function analyzeSampleDNA(buffer: AudioBuffer, hintBpm = 120): SampleDNA {
  const ch0 = buffer.getChannelData(0);
  const ch1 = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : ch0;
  const len = ch0.length;
  const sr = buffer.sampleRate;

  const mono = new Float32Array(len);
  let sumSq = 0;
  let peak = 0;
  let zeroCrossings = 0;
  let midEnergy = 0;
  let sideEnergy = 0;

  for (let i = 0; i < len; i++) {
    const l = ch0[i];
    const r = ch1[i];
    const m = 0.5 * (l + r);
    const s = 0.5 * (l - r);
    mono[i] = m;
    sumSq += m * m;
    const abs = Math.max(Math.abs(l), Math.abs(r));
    if (abs > peak) peak = abs;
    if (i > 0 && ((m >= 0 && mono[i - 1] < 0) || (m < 0 && mono[i - 1] >= 0))) {
      zeroCrossings++;
    }
    midEnergy += m * m;
    sideEnergy += s * s;
  }

  const rms = Math.sqrt(sumSq / Math.max(1, len));
  const rmsDb = linearToDb(rms);
  const peakDb = linearToDb(peak);
  const crestFactorDb = Math.max(0, peakDb - rmsDb);
  const zcr = zeroCrossings / Math.max(1, len);
  const stereoWidth = Math.min(1, Math.sqrt(sideEnergy / Math.max(1e-9, midEnergy)) * 1.35);

  // Onset envelope for percussive score & BPM estimation
  const hop = Math.max(128, Math.floor(sr * 0.01));
  const frames = Math.floor(len / hop);
  const env = new Float32Array(frames);
  let positiveFlux = 0;
  for (let f = 0; f < frames; f++) {
    let e = 0;
    const base = f * hop;
    for (let i = 0; i < hop; i++) {
      const v = mono[base + i];
      e += v * v;
    }
    env[f] = Math.sqrt(e / hop);
    if (f > 0 && env[f] > env[f - 1]) {
      positiveFlux += env[f] - env[f - 1];
    }
  }
  const percussiveScore = Math.min(1, (positiveFlux / Math.max(1, frames * rms)) * 1.45);

  // Tempo autocorrelation on onset envelope (70..175 BPM)
  const minLag = Math.floor(((60 / 175) * sr) / hop);
  const maxLag = Math.floor(((60 / 70) * sr) / hop);
  let bestLag = 0;
  let bestTempoScore = 0;
  for (let lag = minLag; lag < Math.min(maxLag, frames - 4); lag++) {
    let score = 0;
    for (let f = 0; f < frames - lag; f++) {
      score += env[f] * env[f + lag];
    }
    if (score > bestTempoScore) {
      bestTempoScore = score;
      bestLag = lag;
    }
  }
  const estimatedBpm =
    bestLag > 0 && frames > 40 ? Math.round((60 * sr) / (bestLag * hop)) : hintBpm;

  const { bands, centroidHz } = computeSpectrumBands(mono, sr, 32);
  const estimatedKey = estimatePitchName(mono, sr);

  return {
    rmsDb: Number(rmsDb.toFixed(1)),
    peakDb: Number(peakDb.toFixed(1)),
    crestFactorDb: Number(crestFactorDb.toFixed(1)),
    spectralCentroidHz: centroidHz,
    zeroCrossingRate: Number(zcr.toFixed(4)),
    stereoWidth: Number(stereoWidth.toFixed(2)),
    estimatedBpm: Math.max(60, Math.min(190, estimatedBpm)),
    estimatedKey,
    percussiveScore: Number(percussiveScore.toFixed(2)),
    durationSec: Number(buffer.duration.toFixed(2)),
    sampleRate: sr,
    channels: buffer.numberOfChannels,
    spectrumBands: bands,
    waveformPeaks: extractWaveformPeaks(buffer, 256),
  };
}

/**
 * Snap sample index to nearest zero-crossing to avoid clicks on slice boundaries.
 */
function snapToZeroCrossing(data: Float32Array, index: number, radius = 128): number {
  const start = Math.max(1, index - radius);
  const end = Math.min(data.length - 1, index + radius);
  let best = index;
  let bestDist = Infinity;
  for (let i = start; i < end; i++) {
    if ((data[i - 1] <= 0 && data[i] >= 0) || (data[i - 1] >= 0 && data[i] <= 0)) {
      const dist = Math.abs(i - index);
      if (dist < bestDist) {
        bestDist = dist;
        best = i;
      }
    }
  }
  return best;
}

/**
 * Real transient/onset detection returning zero-crossing-snapped SliceMarkers.
 */
export function detectTransientSlices(
  buffer: AudioBuffer,
  sensitivity = 0.55,
  maxSlices = 16
): SliceMarker[] {
  const data = buffer.getChannelData(0);
  const len = data.length;
  const sr = buffer.sampleRate;
  const hop = Math.floor(sr * 0.012);
  const frames = Math.floor(len / hop);
  if (frames < 4) {
    return [{ id: 's-0', start: 0, end: 1, label: 'S01', energy: 1 }];
  }

  const rmsEnv = new Float32Array(frames);
  let maxRms = 1e-6;
  for (let f = 0; f < frames; f++) {
    let sum = 0;
    const base = f * hop;
    for (let i = 0; i < hop; i++) {
      const v = data[base + i];
      sum += v * v;
    }
    const r = Math.sqrt(sum / hop);
    rmsEnv[f] = r;
    if (r > maxRms) maxRms = r;
  }

  const flux = new Float32Array(frames);
  let maxFlux = 1e-6;
  for (let f = 1; f < frames; f++) {
    const diff = rmsEnv[f] - rmsEnv[f - 1];
    flux[f] = diff > 0 ? diff : 0;
    if (flux[f] > maxFlux) maxFlux = flux[f];
  }

  const threshold = Math.max(0.08, (1 - sensitivity) * 0.65);
  const minGapFrames = Math.max(3, Math.floor((0.095 * sr) / hop));
  const points: number[] = [0];

  for (let f = 2; f < frames - 2; f++) {
    const norm = flux[f] / maxFlux;
    const localPeak = flux[f] >= flux[f - 1] && flux[f] >= flux[f + 1];
    if (localPeak && norm >= threshold && rmsEnv[f] / maxRms > 0.14) {
      const last = points[points.length - 1];
      if (f - last >= minGapFrames) {
        points.push(f);
        if (points.length >= maxSlices) break;
      }
    }
  }

  // Fallback to at least 4 slices if material is a smooth pad
  if (points.length < 2) {
    return buildEqualSlices(buffer, 8);
  }

  const markers: SliceMarker[] = [];
  for (let i = 0; i < points.length; i++) {
    const rawStart = snapToZeroCrossing(data, points[i] * hop);
    const rawEnd =
      i + 1 < points.length ? snapToZeroCrossing(data, points[i + 1] * hop) : len;
    const frameStart = points[i];
    const frameEnd = i + 1 < points.length ? points[i + 1] : frames;
    let maxE = 0;
    for (let f = frameStart; f < frameEnd; f++) {
      if (rmsEnv[f] > maxE) maxE = rmsEnv[f];
    }
    markers.push({
      id: `s-${i}`,
      start: Math.max(0, Math.min(0.99, rawStart / len)),
      end: Math.max(0.01, Math.min(1, rawEnd / len)),
      label: `S${String(i + 1).padStart(2, '0')}`,
      energy: maxE / maxRms,
    });
  }
  return markers;
}

export function buildEqualSlices(buffer: AudioBuffer, count = 16): SliceMarker[] {
  const data = buffer.getChannelData(0);
  const len = data.length;
  const markers: SliceMarker[] = [];
  for (let i = 0; i < count; i++) {
    const startIdx = i === 0 ? 0 : snapToZeroCrossing(data, Math.floor((i / count) * len));
    const endIdx =
      i === count - 1 ? len : snapToZeroCrossing(data, Math.floor(((i + 1) / count) * len));
    markers.push({
      id: `eq-${i}`,
      start: startIdx / len,
      end: Math.max((startIdx + 64) / len, endIdx / len),
      label: `S${String(i + 1).padStart(2, '0')}`,
      energy: 0.75,
    });
  }
  return markers;
}

/**
 * Offline DSP Buffer Transform: Reverse a region or entire buffer.
 */
export function reverseAudioBuffer(ctx: AudioContext, src: AudioBuffer): AudioBuffer {
  const out = ctx.createBuffer(src.numberOfChannels, src.length, src.sampleRate);
  for (let ch = 0; ch < src.numberOfChannels; ch++) {
    const s = src.getChannelData(ch);
    const d = out.getChannelData(ch);
    for (let i = 0; i < s.length; i++) {
      d[i] = s[s.length - 1 - i];
    }
  }
  return out;
}

/**
 * Offline DSP Buffer Transform: Normalize to -0.6 dBFS.
 */
export function normalizeAudioBuffer(ctx: AudioContext, src: AudioBuffer): AudioBuffer {
  let max = 1e-6;
  for (let ch = 0; ch < src.numberOfChannels; ch++) {
    const s = src.getChannelData(ch);
    for (let i = 0; i < s.length; i++) {
      const a = Math.abs(s[i]);
      if (a > max) max = a;
    }
  }
  const target = Math.pow(10, -0.6 / 20);
  const gain = target / max;
  const out = ctx.createBuffer(src.numberOfChannels, src.length, src.sampleRate);
  for (let ch = 0; ch < src.numberOfChannels; ch++) {
    const s = src.getChannelData(ch);
    const d = out.getChannelData(ch);
    for (let i = 0; i < s.length; i++) {
      d[i] = Math.max(-1, Math.min(1, s[i] * gain));
    }
  }
  return out;
}

/**
 * Offline DSP Buffer Transform: Crop buffer to normalized range [start, end].
 */
export function cropAudioBuffer(
  ctx: AudioContext,
  src: AudioBuffer,
  startNorm: number,
  endNorm: number
): AudioBuffer {
  const sIdx = Math.max(0, Math.floor(startNorm * src.length));
  const eIdx = Math.min(src.length, Math.floor(endNorm * src.length));
  const len = Math.max(512, eIdx - sIdx);
  const out = ctx.createBuffer(src.numberOfChannels, len, src.sampleRate);
  const fade = Math.min(128, Math.floor(len * 0.05));
  for (let ch = 0; ch < src.numberOfChannels; ch++) {
    const s = src.getChannelData(ch);
    const d = out.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      let env = 1;
      if (i < fade) env = i / fade;
      else if (i > len - fade) env = (len - i) / fade;
      d[i] = (s[sIdx + i] ?? 0) * env;
    }
  }
  return out;
}

/**
 * Real DESTROY & REBUILD offline DSP mutation:
 * Bitcrushing + sample-rate reduction + granular micro-shuffling + soft saturation.
 */
export function destroyAndRebuildBuffer(
  ctx: AudioContext,
  src: AudioBuffer,
  intensity = 0.65
): AudioBuffer {
  const len = src.length;
  const out = ctx.createBuffer(src.numberOfChannels, len, src.sampleRate);
  const grainLen = Math.max(512, Math.floor(src.sampleRate * (0.045 + (1 - intensity) * 0.08)));
  const numGrains = Math.max(2, Math.floor(len / grainLen));

  // Deterministic musical grain permutation with occasional reversals
  const order = Array.from({ length: numGrains }, (_, i) => i);
  for (let i = numGrains - 1; i > 0; i--) {
    if (Math.random() < intensity * 0.72) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = order[i];
      order[i] = order[j];
      order[j] = tmp;
    }
  }

  const crushStep = Math.max(1, Math.round(1 + intensity * 7));
  const bits = Math.max(4, Math.round(14 - intensity * 8));
  const levels = Math.pow(2, bits);
  const drive = 1 + intensity * 2.4;

  for (let ch = 0; ch < src.numberOfChannels; ch++) {
    const s = src.getChannelData(ch);
    const d = out.getChannelData(ch);
    let held = 0;

    for (let g = 0; g < numGrains; g++) {
      const dstBase = g * grainLen;
      const srcBase = order[g] * grainLen;
      const rev = (g + ch) % 3 === 0 && intensity > 0.35;
      const xf = Math.min(96, Math.floor(grainLen * 0.08));

      for (let i = 0; i < grainLen; i++) {
        const di = dstBase + i;
        if (di >= len) break;
        const si = srcBase + (rev ? grainLen - 1 - i : i);
        const sample = s[Math.min(len - 1, Math.max(0, si))];

        if (i % crushStep === 0) {
          const crushed = Math.round(sample * levels) / levels;
          held = Math.tanh(crushed * drive);
        }

        let w = 1;
        if (i < xf) w = i / xf;
        else if (i > grainLen - xf) w = (grainLen - i) / xf;
        d[di] = held * w;
      }
    }
  }
  return out;
}

export function formatDb(db: number): string {
  if (db <= -90) return '-∞';
  return `${db > 0 ? '+' : ''}${db.toFixed(1)}`;
}

export function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const ms = Math.floor((sec % 1) * 100);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(ms).padStart(2, '0')}`;
}

export function midiNoteToName(midi: number): string {
  const n = NOTE_NAMES[((midi % 12) + 12) % 12];
  return `${n}${Math.floor(midi / 12) - 1}`;
}

export type AlchemyBlendMode = 'layer' | 'envelope' | 'ring';

/**
 * V5 SONIC ALCHEMY — real offline DSP blending of two audio sources
 * into a genuinely new playable hybrid stereo AudioBuffer.
 */
export function blendSonicAlchemyBuffers(
  ctx: AudioContext,
  bufA: AudioBuffer,
  bufB: AudioBuffer,
  morph = 0.5, // 0 = pure A, 1 = pure B
  mode: AlchemyBlendMode = 'envelope'
): AudioBuffer {
  const len = Math.max(bufA.length, Math.min(bufB.length, bufA.sampleRate * 4));
  const sr = bufA.sampleRate;
  const out = ctx.createBuffer(2, len, sr);
  const aL = bufA.getChannelData(0);
  const aR = bufA.numberOfChannels > 1 ? bufA.getChannelData(1) : aL;
  const bL = bufB.getChannelData(0);
  const bR = bufB.numberOfChannels > 1 ? bufB.getChannelData(1) : bL;
  const oL = out.getChannelData(0);
  const oR = out.getChannelData(1);

  let envB = 0;
  let maxPeak = 1e-6;

  for (let i = 0; i < len; i++) {
    const sAL = aL[i % aL.length];
    const sAR = aR[i % aR.length];
    const sBL = bL[i % bL.length];
    const sBR = bR[i % bR.length];

    let l = 0;
    let r = 0;

    if (mode === 'layer') {
      l = sAL * (1 - morph * 0.65) + sBL * (0.35 + morph * 0.65);
      r = sAR * (1 - morph * 0.65) + sBR * (0.35 + morph * 0.65);
    } else if (mode === 'ring') {
      const ringL = sAL * sBL * 2.1;
      const ringR = sAR * sBR * 2.1;
      l = Math.tanh((sAL * (1 - morph) + ringL * morph) * 1.35);
      r = Math.tanh((sAR * (1 - morph) + ringR * morph) * 1.35);
    } else {
      // Envelope cross-modulation: B's dynamic contour sculpts A's timbre
      const rect = Math.max(Math.abs(sBL), Math.abs(sBR));
      envB = rect > envB ? envB + (rect - envB) * 0.08 : envB * 0.996;
      const gainMod = 0.2 + Math.min(1.4, envB * 3.2);
      l = sAL * (1 - morph + morph * gainMod) + sBL * (morph * 0.4);
      r = sAR * (1 - morph + morph * gainMod) + sBR * (morph * 0.4);
    }

    oL[i] = l;
    oR[i] = r;
    const pk = Math.max(Math.abs(l), Math.abs(r));
    if (pk > maxPeak) maxPeak = pk;
  }

  const norm = 0.88 / maxPeak;
  for (let i = 0; i < len; i++) {
    oL[i] *= norm;
    oR[i] *= norm;
  }
  return out;
}
