export type ModuleId =
  | 'home'
  | 'sampler'
  | 'scratch'
  | 'studio'
  | 'beat'
  | 'synth'
  | 'fx'
  | 'granular'
  | 'live'
  | 'mix'
  | 'library';

export type SamplerViewMode = 'waveform' | 'slice' | 'spectral' | 'pads' | 'modulation';

export type KeyboardLayout = 'AZERTY' | 'QWERTY';

export type PadTriggerMode = 'oneshot' | 'gate' | 'loop';

export type FilterMode = 'lowpass' | 'highpass' | 'bandpass';

export interface SliceMarker {
  id: string;
  start: number; // normalized 0..1
  end: number;   // normalized 0..1
  label: string;
  energy: number;
}

export interface SampleDNA {
  rmsDb: number;
  peakDb: number;
  crestFactorDb: number;
  spectralCentroidHz: number;
  zeroCrossingRate: number;
  stereoWidth: number;      // 0..1
  estimatedBpm: number;
  estimatedKey: string;
  percussiveScore: number;  // 0..1
  durationSec: number;
  sampleRate: number;
  channels: number;
  spectrumBands: number[];  // 32 normalized energy bins
  waveformPeaks: number[];  // 256 downsampled display peaks
}

export interface SampleItem {
  id: string;
  name: string;
  category: 'break' | 'synth' | 'vocal' | 'perc' | 'bass' | 'user' | 'resampled';
  key: string;
  bpm: number;
  durationSec: number;
  color: string;
  source: 'builtin' | 'imported' | 'recorded' | 'transformed';
  buffer: AudioBuffer;
  dna: SampleDNA;
}

export interface PadConfig {
  index: number;
  sampleId: string;
  sliceIndex: number;
  label: string;
  color: string;
  midiNote: number;
  mode: PadTriggerMode;
  chokeGroup: number; // 0 = none, 1-2 = choke
  gain: number;       // 0..1.5
  pan: number;        // -1..1
  pitch: number;      // -24..24 semitones
  reverse: boolean;
}

export interface SamplerParams {
  trimStart: number;  // 0..1
  trimEnd: number;    // 0..1
  loopEnabled: boolean;
  loopStart: number;  // 0..1
  loopEnd: number;    // 0..1
  pitch: number;      // -24..24 semitones
  fine: number;       // -100..100 cents
  reverse: boolean;
  gain: number;       // 0..1.5
  pan: number;        // -1..1
  attack: number;     // 0.002..1.5 s
  decay: number;      // 0.02..2.5 s
  sustain: number;    // 0..1
  release: number;    // 0.02..3.0 s
  filterMode: FilterMode;
  filterCutoff: number;    // 60..18000 Hz
  filterResonance: number; // 0.5..16 Q
  drive: number;           // 0..1
  delaySend: number;       // 0..1
  delayTime: number;       // 0.08..0.75 s
  delayFeedback: number;   // 0..0.82
  reverbSend: number;      // 0..1
  lfoRate: number;         // 0.1..16 Hz
  lfoDepth: number;        // 0..1
  lfoTarget: 'none' | 'filter' | 'pitch' | 'pan';
}

export interface ScratchDeckState {
  id: 'A' | 'B';
  sampleId: string;
  playing: boolean;
  motorOn: boolean;
  pitchRange: 0.08 | 0.16 | 0.5;
  pitchOffset: number; // -1..1 fraction of pitchRange
  gain: number;
  eqLow: number;       // -12..12 dB
  eqMid: number;       // -12..12 dB
  eqHigh: number;      // -12..12 dB
  filter: number;      // -1 (LPF) .. 0 (off) .. +1 (HPF)
  cuePoints: [number | null, number | null, number | null];
  vinylCrackle: number; // 0..1
  looping: boolean;
  loopIn: number;
  loopOut: number;
}

export interface ScratchTelemetry {
  position: number; // 0..1 normalized
  rate: number;     // signed speed
  angle: number;    // radians
  active: boolean;
}

export interface MidiDeviceInfo {
  id: string;
  name: string;
  manufacturer: string;
  state: string;
}

export interface ProjectSummary {
  id: string;
  name: string;
  bpm: number;
  musicalKey: string;
  timeSig: string;
  updatedAt: string;
  lastModule: ModuleId;
  activeSampleName: string;
}

export interface AudioTelemetry {
  sampleRate: number;
  latencyMs: number;
  rmsLeft: number;
  rmsRight: number;
  peakLeft: number;
  peakRight: number;
  clipLeft: boolean;
  clipRight: boolean;
  cpuLoadPct: number;
  state: AudioContextState | 'uninitialized';
}

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'cyan' | 'amber' | 'uv' | 'alert';
}
