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

/* ── VERSION 2 — BEAT LAB, PIANO ROLL, SCRATCH RECORDER & AUTOMATION ──── */

export type DrumVoiceType =
  | 'kick'
  | 'snare'
  | 'clap'
  | 'ch'
  | 'oh'
  | 'tom'
  | 'rim'
  | 'perc';

export interface BeatStep {
  active: boolean;
  velocity: number;    // 0.15..1
  probability: number; // 0.1..1
  ratchet: 1 | 2 | 3 | 4;
  accent: boolean;
}

export interface DrumTrack {
  id: string;
  name: string;
  voice: DrumVoiceType;
  color: string;
  muted: boolean;
  solo: boolean;
  gain: number;   // 0..1.4
  pan: number;    // -1..1
  pitch: number;  // -12..12 semitones
  decay: number;  // 0.04..1.4 s
  drive: number;  // 0..1
  tone: number;   // 0..1 (filter brightness)
  steps: BeatStep[]; // up to 32 steps
}

export interface PianoNote {
  id: string;
  midi: number;     // 36..72
  startStep: number; // 0..31 (supports fractional if needed)
  length: number;   // steps (0.5..8)
  velocity: number; // 0.2..1
}

export type AutomationTarget = 'filterCutoff' | 'drive' | 'delaySend' | 'reverbSend';

export interface AutomationLane {
  target: AutomationTarget;
  label: string;
  unit: string;
  enabled: boolean;
  points: number[]; // 16 normalized points 0..1
}

export interface BeatBank {
  id: 'A' | 'B' | 'C' | 'D';
  label: string;
  tracks: DrumTrack[];
  notes: PianoNote[];
}

export type BeatViewMode = 'sequencer' | 'pianoroll' | 'automation';

export interface ScratchKeyframe {
  t: number;     // ms offset from recording start
  deckId: 'A' | 'B';
  rate: number;
  xfader: number;
}

export interface ScratchTake {
  durationMs: number;
  frames: ScratchKeyframe[];
  recordedAt: string;
}

export interface LoopSlot {
  index: number;
  label: string;
  state: 'empty' | 'recording' | 'ready' | 'playing';
  buffer: AudioBuffer | null;
  durationSec: number;
  bars: number;
  color: string;
}

/* ── VERSION 3 — THE SOUND DESIGN LAB (SYNTH, FX, GRANULAR) ───────────── */

export type SynthEngineMode = 'analog' | 'fm' | 'wavetable';
export type SynthWaveform = 'sawtooth' | 'square' | 'triangle' | 'sine';

export interface SynthParams {
  engine: SynthEngineMode;
  oscWave: SynthWaveform;
  osc2Wave: SynthWaveform;
  detuneCents: number;   // 0..45
  subLevel: number;      // 0..1
  // FM specific
  fmRatio: number;       // 0.5..8
  fmIndex: number;       // 0..900
  fmDecay: number;       // 0.05..2.0 s
  // Wavetable specific
  wtMorph: number;       // 0..1
  // Filter
  filterType: FilterMode;
  filterCutoff: number;  // 80..16000 Hz
  filterRes: number;     // 0.5..16
  filterEnvAmt: number;  // 0..1
  // Amp ADSR
  attack: number;
  decay: number;
  sustain: number;
  release: number;
  // Drive & LFO
  drive: number;         // 0..1
  lfoRate: number;       // 0.1..16 Hz
  lfoDepth: number;      // 0..1
  lfoTarget: 'none' | 'cutoff' | 'pitch' | 'timbre';
  gain: number;          // 0..1.2
}

export type FxModuleType = 'filter' | 'drive' | 'chorus' | 'phaser' | 'bitcrush' | 'delay';

export interface FxModuleState {
  id: FxModuleType;
  label: string;
  enabled: boolean;
  color: string;
  mix: number;     // 0..1
  p1: number;      // normalized 0..1 mapped cleanly inside DSP
  p2: number;      // normalized 0..1
  p3: number;      // normalized 0..1
}

export interface GranularParams {
  sampleId: string;
  active: boolean;
  freeze: boolean;
  position: number;      // 0..1
  spray: number;         // 0..0.45
  grainSizeMs: number;   // 25..420
  density: number;       // 2..26 grains/sec
  pitchSemis: number;    // -24..24
  pitchScatter: number;  // 0..12 semitones
  panSpread: number;     // 0..1
  reverseProb: number;   // 0..1
  gain: number;          // 0..1.2
  reverbSend: number;    // 0..1
}

export interface VisualGrain {
  id: number;
  pos: number;      // 0..1 x position
  pan: number;      // -1..1 y offset
  bornAt: number;   // performance.now()
  lifeMs: number;
  pitchOff: number;
  reversed: boolean;
}

/* ── VERSION 4 — THE INFINITE STUDIO (MIX, LIVE, STUDIO, LIBRARY) ─────── */

export type MixerBusId =
  | 'sampler'
  | 'drums'
  | 'synth'
  | 'granular'
  | 'scratch'
  | 'looper'
  | 'fxret';

export interface MixerChannelState {
  id: MixerBusId;
  label: string;
  color: string;
  gain: number;    // 0..1.35
  pan: number;     // -1..1
  eqLow: number;   // -12..12 dB
  eqMid: number;   // -12..12 dB
  eqHigh: number;  // -12..12 dB
  muted: boolean;
  solo: boolean;
}

export type StudioTrackId = 'drums' | 'sampler' | 'synth' | 'granular';

export interface StudioRow {
  id: StudioTrackId;
  label: string;
  color: string;
  variantLabel: string;
  bars: boolean[]; // 8 bars
}



