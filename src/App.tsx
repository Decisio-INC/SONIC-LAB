import React, { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AudioTelemetry,
  AutomationLane,
  AutomationTarget,
  BeatBank,
  BeatStep,
  BeatViewMode,
  FxModuleState,
  GranularParams,
  KeyboardLayout,
  LoopSlot,
  MidiDeviceInfo,
  MixerBusId,
  MixerChannelState,
  ModuleId,
  PadConfig,
  ProjectSummary,
  SampleItem,
  SamplerParams,
  SamplerViewMode,
  ScratchDeckState,
  ScratchKeyframe,
  ScratchTake,
  ScratchTelemetry,
  SliceMarker,
  StudioRow,
  SynthParams,
  ToastMessage,
  VisualGrain,
} from './types/sonic';
import { createInitialAutomation, createInitialBeatBanks, mutateInfiniteGroove } from './audio/presetsV2';
import { SYNTH_PRESETS } from './audio/synthEngine';
import { createInitialFxModules } from './audio/fxRackEngine';
import { audioEngine, INITIAL_MIXER_CHANNELS } from './audio/engine';
import { downloadAudioBufferAsWav, downloadBlob } from './audio/wavExport';
import { renderArrangementOffline } from './audio/offlineRender';
import { loadPersistedCustomSamples, loadSessionState, persistCustomSample, saveSessionState } from './audio/persistence';
import {
  analyzeSampleDNA,
  blendSonicAlchemyBuffers,
  buildEqualSlices,
  cropAudioBuffer,
  destroyAndRebuildBuffer,
  detectTransientSlices,
  normalizeAudioBuffer,
  reverseAudioBuffer,
  type AlchemyBlendMode,
} from './audio/dsp';
import { interpretCreativePrompt, type IntelligencePlan } from './audio/intelligence';
import { RealMidiController } from './audio/midi';
import type { ScratchGesture } from './audio/scratchEngine';
import {
  IconBeat,
  IconFX,
  IconGranular,
  IconHome,
  IconInspector,
  IconKeyboard,
  IconLibrary,
  IconLive,
  IconLoop,
  IconMetronome,
  IconMix,
  IconPlay,
  IconRecord,
  IconRedo,
  IconSampler,
  IconScratch,
  IconSettings,
  IconSpark,
  IconStop,
  IconStudio,
  IconSynth,
  IconUndo,
  SonicLogoMark,
} from './components/Icons';
import { StereoVUMeter } from './components/StereoVUMeter';
import { KEYBOARD_MAP, VirtualKeyboard, type ChordMode } from './components/VirtualKeyboard';
import { ContextualInspector } from './components/ContextualInspector';
import { PreferencesModal } from './components/PreferencesModal';
import { SonicIntelligenceDrawer } from './components/SonicIntelligenceDrawer';
import { HomeScreen } from './screens/HomeScreen';
import { SamplerScreen } from './screens/SamplerScreen';
import { ScratchScreen } from './screens/ScratchScreen';
import { BeatLabScreen } from './screens/BeatLabScreen';
import { SynthLabScreen } from './screens/SynthLabScreen';
import { FxLabScreen } from './screens/FxLabScreen';
import { GranularScreen } from './screens/GranularScreen';
import { MixScreen } from './screens/MixScreen';
import { LiveScreen } from './screens/LiveScreen';
import { StudioScreen } from './screens/StudioScreen';
import { LibraryScreen } from './screens/LibraryScreen';

const DEFAULT_PARAMS: SamplerParams = {
  trimStart: 0,
  trimEnd: 1,
  loopEnabled: false,
  loopStart: 0,
  loopEnd: 1,
  pitch: 0,
  fine: 0,
  reverse: false,
  gain: 0.92,
  pan: 0,
  attack: 0.004,
  decay: 0.18,
  sustain: 0.88,
  release: 0.22,
  filterMode: 'lowpass',
  filterCutoff: 15500,
  filterResonance: 1.2,
  drive: 0.06,
  delaySend: 0.14,
  delayTime: 0.24,
  delayFeedback: 0.34,
  reverbSend: 0.18,
  lfoRate: 2.4,
  lfoDepth: 0.35,
  lfoTarget: 'none',
};

const PAD_COLORS = ['#2CE5D8', '#F5A623', '#7AD7FF', '#8C6BFF', '#2EE58A', '#2CE5D8', '#F5A623', '#7AD7FF'];

const DEFAULT_PATTERN: boolean[][] = [
  [true, false, false, false, false, false, true, false, false, false, true, false, false, false, false, false],
  [false, false, false, false, true, false, false, false, false, false, false, false, true, false, false, false],
  [false, false, true, false, false, false, true, false, false, false, true, false, false, false, true, false],
  [false, false, false, false, false, false, false, true, false, false, false, false, false, false, false, true],
  [false, false, false, false, false, false, false, false, true, false, false, false, false, false, false, false],
  [false, false, false, true, false, false, false, false, false, false, false, true, false, false, false, false],
  [false, false, false, false, false, false, false, false, false, false, false, false, false, true, false, false],
  [false, false, false, false, false, false, false, false, false, false, false, false, false, false, false, false],
];

const NAV_ITEMS: Array<{ id: ModuleId; label: string; core: boolean; icon: React.FC<{ size?: number }> }> = [
  { id: 'home', label: 'HOME', core: true, icon: IconHome },
  { id: 'sampler', label: 'SAMPLER', core: true, icon: IconSampler },
  { id: 'scratch', label: 'SCRATCH', core: true, icon: IconScratch },
  { id: 'beat', label: 'BEAT LAB', core: true, icon: IconBeat },
  { id: 'synth', label: 'SYNTH', core: true, icon: IconSynth },
  { id: 'fx', label: 'FX LAB', core: true, icon: IconFX },
  { id: 'granular', label: 'GRANULAR', core: true, icon: IconGranular },
  { id: 'studio', label: 'STUDIO', core: true, icon: IconStudio },
  { id: 'live', label: 'LIVE', core: true, icon: IconLive },
  { id: 'mix', label: 'MIX', core: true, icon: IconMix },
  { id: 'library', label: 'LIBRARY', core: true, icon: IconLibrary },
];

const CHORD_INTERVALS: Record<ChordMode, number[]> = {
  off: [0],
  maj: [0, 4, 7],
  min: [0, 3, 7],
  '7th': [0, 4, 7, 10],
  sus4: [0, 5, 7],
};

const MUSICAL_KEYS = ['C min', 'D min', 'E min', 'F min', 'G min', 'A min', 'F maj', 'C maj'];

export function App() {
  const [activeModule, setActiveModule] = useState<ModuleId>('home');
  const [projectName, setProjectName] = useState('Nocturne Session 01');
  const [bpm, setBpm] = useState(124);
  const [timeSig] = useState('4/4');
  const [musicalKey, setMusicalKey] = useState('F min');
  const [isPlaying, setIsPlaying] = useState(false);
  const [loopEnabled, setLoopEnabled] = useState(true);
  const [metronomeOn, setMetronomeOn] = useState(false);
  const [masterVolume, setMasterVolume] = useState(0.85);
  const [savedAt, setSavedAt] = useState<string>('Maintenant');
  const [dirty, setDirty] = useState(false);

  const [samples, setSamples] = useState<SampleItem[]>([]);
  const [activeSampleId, setActiveSampleId] = useState<string>('nocturne-break');
  const [slices, setSlices] = useState<SliceMarker[]>([]);
  const [selectedSliceIndex, setSelectedSliceIndex] = useState(0);
  const [playingSliceIndex, setPlayingSliceIndex] = useState<number | null>(null);
  const [sensitivity, setSensitivity] = useState(0.58);
  const [samplerView, setSamplerView] = useState<SamplerViewMode>('waveform');
  const [samplerParams, setSamplerParams] = useState<SamplerParams>(DEFAULT_PARAMS);
  const [pads, setPads] = useState<PadConfig[]>(() =>
    Array.from({ length: 16 }, (_, i) => ({
      index: i,
      sampleId: 'nocturne-break',
      sliceIndex: i,
      label: `S${String(i + 1).padStart(2, '0')}`,
      color: PAD_COLORS[i % PAD_COLORS.length],
      midiNote: 36 + i,
      mode: 'oneshot',
      chokeGroup: i === 2 || i === 3 ? 1 : 0,
      gain: 1,
      pan: 0,
      pitch: 0,
      reverse: false,
    }))
  );
  const [selectedPadIndex, setSelectedPadIndex] = useState(0);
  const [pattern, setPattern] = useState<boolean[][]>(DEFAULT_PATTERN);
  const [currentStep, setCurrentStep] = useState(0);
  const [isResampling, setIsResampling] = useState(false);

  // Undo / Redo for Sampler parameters
  const [undoStack, setUndoStack] = useState<SamplerParams[]>([]);
  const [redoStack, setRedoStack] = useState<SamplerParams[]>([]);

  // Scratch dual-deck state
  const [deckA, setDeckA] = useState<ScratchDeckState>({
    id: 'A',
    sampleId: 'fresh-cut',
    playing: false,
    motorOn: true,
    pitchRange: 0.16,
    pitchOffset: 0,
    gain: 0.92,
    eqLow: 0,
    eqMid: 0,
    eqHigh: 0,
    filter: 0,
    cuePoints: [0.0, 0.25, 0.44],
    vinylCrackle: 0.1,
    looping: true,
    loopIn: 0,
    loopOut: 1,
  });
  const [deckB, setDeckB] = useState<ScratchDeckState>({
    id: 'B',
    sampleId: 'nocturne-break',
    playing: false,
    motorOn: true,
    pitchRange: 0.08,
    pitchOffset: 0,
    gain: 0.9,
    eqLow: 0,
    eqMid: 0,
    eqHigh: 0,
    filter: 0,
    cuePoints: [0.0, 0.5, null],
    vinylCrackle: 0.06,
    looping: true,
    loopIn: 0,
    loopOut: 1,
  });
  const [crossfader, setCrossfader] = useState(0.5);
  const [crossfaderCurve, setCrossfaderCurve] = useState(0.82);
  const [crossfaderReverse, setCrossfaderReverse] = useState(false);
  const telemetryARef = useRef<ScratchTelemetry>({ position: 0, rate: 0, angle: 0, active: false });
  const telemetryBRef = useRef<ScratchTelemetry>({ position: 0, rate: 0, angle: 0, active: false });

  // ── VERSION 2 STATE: BEAT LAB, PIANO ROLL, AUTOMATION, SCRATCH REC, LOOPER
  const [beatBanks, setBeatBanks] = useState<BeatBank[]>(() => createInitialBeatBanks());
  const [activeBankId, setActiveBankId] = useState<'A' | 'B' | 'C' | 'D'>('A');
  const [patternLength, setPatternLength] = useState<16 | 32>(16);
  const [swing, setSwing] = useState(0.12);
  const [beatView, setBeatView] = useState<BeatViewMode>('sequencer');
  const [selectedDrumIdx, setSelectedDrumIdx] = useState(0);
  const [pianoVoice, setPianoVoice] = useState<'synth' | 'sampler'>('synth');
  const [automationLanes, setAutomationLanes] = useState<AutomationLane[]>(() => createInitialAutomation());
  const [loopSlots, setLoopSlots] = useState<LoopSlot[]>([
    { index: 0, label: 'LOOP 1', state: 'empty', buffer: null, durationSec: 0, bars: 2, color: '#2CE5D8' },
    { index: 1, label: 'LOOP 2', state: 'empty', buffer: null, durationSec: 0, bars: 2, color: '#F5A623' },
    { index: 2, label: 'LOOP 3', state: 'empty', buffer: null, durationSec: 0, bars: 2, color: '#7AD7FF' },
    { index: 3, label: 'LOOP 4', state: 'empty', buffer: null, durationSec: 0, bars: 2, color: '#8C6BFF' },
  ]);
  const [isRecordingTake, setIsRecordingTake] = useState(false);
  const [isPlayingTake, setIsPlayingTake] = useState(false);
  const [scratchTake, setScratchTake] = useState<ScratchTake | null>(null);
  const recTakeStartRef = useRef(0);
  const recTakeFramesRef = useRef<ScratchKeyframe[]>([]);
  const playTakeRafRef = useRef<number | null>(null);
  const activeLooperIdxRef = useRef<number | null>(null);

  const activeBank = beatBanks.find((b) => b.id === activeBankId) ?? beatBanks[0];
  const selectedDrumTrack = activeBank.tracks[selectedDrumIdx] ?? activeBank.tracks[0];

  // ── VERSION 3 STATE: SYNTH LAB, FX LAB, GRANULAR ───────────────────────
  const [synthPresetId, setSynthPresetId] = useState(SYNTH_PRESETS[0].id);
  const [synthParams, setSynthParams] = useState<SynthParams>(SYNTH_PRESETS[0].params);
  const [fxModules, setFxModules] = useState<FxModuleState[]>(() => createInitialFxModules());
  const [granularParams, setGranularParams] = useState<GranularParams>({
    sampleId: 'sub-glass-chord',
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
  });
  const grainsRef = useRef<VisualGrain[]>([]);

  // ── VERSION 4 STATE: MIXER, LIVE MACROS, STUDIO ARRANGEMENT ────────────
  const [mixerChannels, setMixerChannels] = useState<MixerChannelState[]>(INITIAL_MIXER_CHANNELS);
  const [liveMacros, setLiveMacros] = useState({ filter: 1, drive: 0, space: 0.2, grit: 0 });
  const [songMode, setSongMode] = useState(false);
  const [currentBar, setCurrentBar] = useState(0);
  const [studioRows, setStudioRows] = useState<StudioRow[]>([
    { id: 'drums', label: 'DRUMS · BEAT LAB', color: '#F5A623', variantLabel: 'BANK A', bars: [true, true, true, true, true, true, true, true] },
    { id: 'sampler', label: 'SAMPLER · SLICES', color: '#2CE5D8', variantLabel: 'BREAK 124', bars: [false, false, true, true, true, true, false, true] },
    { id: 'synth', label: 'SYNTH · BASS/PAD', color: '#7AD7FF', variantLabel: 'PIANO ROLL', bars: [true, true, true, true, false, false, true, true] },
    { id: 'granular', label: 'GRANULAR · DRONE', color: '#8C6BFF', variantLabel: 'PARTICLES', bars: [false, false, false, false, true, true, true, false] },
  ]);

  // Shell & Accessibility
  const [inspectorOpen, setInspectorOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1180 : true
  );
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const [keyboardLayout, setKeyboardLayout] = useState<KeyboardLayout>('AZERTY');
  const [keyboardOctave, setKeyboardOctave] = useState(3);
  const [keyboardVelocity, setKeyboardVelocity] = useState(0.9);
  const [chordMode, setChordMode] = useState<ChordMode>('off');
  const [arpEnabled, setArpEnabled] = useState(false);
  const [arpDivision, setArpDivision] = useState<'1/8' | '1/16' | '1/12'>('1/16');
  const [activeNotes, setActiveNotes] = useState<Set<number>>(new Set());
  const heldVoicesRef = useRef<Map<number, Array<() => void>>>(new Map());
  const heldNotesOrderRef = useRef<number[]>([]);
  const arpStepRef = useRef(0);

  const [reducedMotion, setReducedMotion] = useState(false);
  const [modalMode, setModalMode] = useState<null | 'preferences' | 'onboarding'>(null);

  // ── VERSION 5 STATE: SONIC INTELLIGENCE & PROJECT IMPORT ───────────────
  const [intelOpen, setIntelOpen] = useState(false);
  const [intelPlans, setIntelPlans] = useState<IntelligencePlan[]>([]);
  const projectImportRef = useRef<HTMLInputElement>(null);

  const [audioTelemetry, setAudioTelemetry] = useState<AudioTelemetry>({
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
  });

  const [midiDevices, setMidiDevices] = useState<MidiDeviceInfo[]>([]);
  const [midiStatus, setMidiStatus] = useState<'idle' | 'unsupported' | 'denied' | 'ready'>('idle');
  const [recentProjects, setRecentProjects] = useState<ProjectSummary[]>([]);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const toastTimerRef = useRef<number | null>(null);
  const sliceFlashTimerRef = useRef<number | null>(null);
  const midiControllerRef = useRef<RealMidiController | null>(null);

  const activeSample = samples.find((s) => s.id === activeSampleId) ?? samples[0];

  const showToast = useCallback((text: string, tone: ToastMessage['tone'] = 'cyan') => {
    setToast({ id: Date.now(), text, tone });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  // Load full persisted session from localStorage (fallback safe)
  useEffect(() => {
    const parsed = loadSessionState();
    if (!parsed) return;
    if (parsed.projectName) setProjectName(parsed.projectName);
    if (typeof parsed.bpm === 'number') setBpm(parsed.bpm);
    if (parsed.musicalKey) setMusicalKey(parsed.musicalKey);
    if (parsed.keyboardLayout) setKeyboardLayout(parsed.keyboardLayout);
    if (Array.isArray(parsed.recentProjects)) setRecentProjects(parsed.recentProjects);
    if (typeof parsed.reducedMotion === 'boolean') setReducedMotion(parsed.reducedMotion);
    if (typeof parsed.swing === 'number') setSwing(parsed.swing);
    if (parsed.patternLength === 16 || parsed.patternLength === 32) setPatternLength(parsed.patternLength);
    if (parsed.activeBankId) setActiveBankId(parsed.activeBankId);
    if (Array.isArray(parsed.beatBanks) && parsed.beatBanks.length > 0) setBeatBanks(parsed.beatBanks);
    if (Array.isArray(parsed.automationLanes) && parsed.automationLanes.length > 0) setAutomationLanes(parsed.automationLanes);
    if (Array.isArray(parsed.studioRows) && parsed.studioRows.length > 0) setStudioRows(parsed.studioRows);
    if (parsed.synthPresetId) setSynthPresetId(parsed.synthPresetId);
    if (parsed.synthParams) setSynthParams(parsed.synthParams);
    if (Array.isArray(parsed.fxModules) && parsed.fxModules.length > 0) setFxModules(parsed.fxModules);
    if (Array.isArray(parsed.mixerChannels) && parsed.mixerChannels.length > 0) setMixerChannels(parsed.mixerChannels);
    if (parsed.granularParams) setGranularParams(parsed.granularParams);
  }, []);

  // Sync reduced motion attribute on root
  useEffect(() => {
    document.documentElement.setAttribute('data-reduced-motion', String(reducedMotion));
  }, [reducedMotion]);

  // Persist FULL musical session cleanly to localStorage (debounced 1.1s)
  useEffect(() => {
    const t = window.setTimeout(() => {
      const nowStr = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
      const summary: ProjectSummary = {
        id: 'current',
        name: projectName,
        bpm,
        musicalKey,
        timeSig,
        updatedAt: nowStr,
        lastModule: activeModule,
        activeSampleName: activeSample?.name ?? 'Nocturne Break 124',
      };
      const nextRecent = [summary, ...recentProjects.filter((p) => p.name !== projectName)].slice(0, 4);
      saveSessionState({
        projectName,
        bpm,
        musicalKey,
        keyboardLayout,
        reducedMotion,
        swing,
        patternLength,
        activeBankId,
        beatBanks,
        automationLanes,
        studioRows,
        synthPresetId,
        synthParams,
        fxModules,
        mixerChannels,
        granularParams,
        recentProjects: nextRecent,
      });
      setSavedAt(nowStr);
      setDirty(false);
    }, 1100);
    return () => window.clearTimeout(t);
  }, [
    projectName,
    bpm,
    musicalKey,
    activeModule,
    keyboardLayout,
    reducedMotion,
    swing,
    patternLength,
    activeBankId,
    beatBanks,
    automationLanes,
    studioRows,
    synthPresetId,
    synthParams,
    fxModules,
    mixerChannels,
    granularParams,
  ]);

  // Audio initialization (idempotent, unlocks AudioContext + builds studio samples + AudioWorklet decks)
  const initAudio = useCallback(async () => {
    const built = await audioEngine.ensureInitialized(
      (t) => {
        telemetryARef.current = t;
      },
      (t) => {
        telemetryBRef.current = t;
      }
    );
    if (samples.length === 0 && built.length > 0) {
      // Restore user-imported & Alchemy hybrid samples from IndexedDB vault
      const customSaved = audioEngine.ctx ? await loadPersistedCustomSamples(audioEngine.ctx) : [];
      const merged = [...customSaved, ...built];
      setSamples(merged);
      const initialSample = merged[0];
      const detected = detectTransientSlices(initialSample.buffer, sensitivity, 16);
      setSlices(detected);
      setPads((prev) =>
        prev.map((p, idx) => ({
          ...p,
          sampleId: initialSample.id,
          sliceIndex: idx % detected.length,
          label: detected[idx % detected.length]?.label ?? `S${String(idx + 1).padStart(2, '0')}`,
          color: PAD_COLORS[idx % PAD_COLORS.length],
        }))
      );
      showToast(
        customSaved.length > 0
          ? `Moteur audio actif — ${built.length} samples studio + ${customSaved.length} perso restaurés.`
          : 'Moteur audio actif — 5 samples studio prêts.',
        'cyan'
      );
      return merged;
    }
    return built;
  }, [samples.length, sensitivity, showToast]);

  // Poll real stereo VU meters & CPU/latency telemetry at ~20Hz
  useEffect(() => {
    const id = window.setInterval(() => {
      setAudioTelemetry(audioEngine.getTelemetry());
    }, 55);
    return () => window.clearInterval(id);
  }, []);

  // Sync master volume
  useEffect(() => {
    audioEngine.setMasterGain(masterVolume);
  }, [masterVolume]);

  // Sync crossfader
  useEffect(() => {
    audioEngine.setCrossfader(crossfader, crossfaderCurve, crossfaderReverse);
  }, [crossfader, crossfaderCurve, crossfaderReverse]);

  // V3: Sync modular Master FX Rack order/params/bypass
  useEffect(() => {
    audioEngine.syncFxRack(fxModules);
  }, [fxModules]);

  // V3: Subscribe to spawned Granular particles & sync parameters
  useEffect(() => {
    audioEngine.setGrainListener((g) => {
      grainsRef.current.push(g);
      if (grainsRef.current.length > 90) {
        grainsRef.current.splice(0, grainsRef.current.length - 90);
      }
    });
  }, []);

  useEffect(() => {
    const sample = samples.find((s) => s.id === granularParams.sampleId);
    audioEngine.updateGranular(granularParams, sample?.buffer);
  }, [granularParams, samples]);

  // V4: Sync real 7-Bus Mixer strips to Web Audio engine
  useEffect(() => {
    audioEngine.syncMixer(mixerChannels);
  }, [mixerChannels]);

  // Helper to apply slices for a sample
  const applySlicesForSample = useCallback((sample: SampleItem, sens = sensitivity) => {
    const nextSlices = detectTransientSlices(sample.buffer, sens, 16);
    setSlices(nextSlices);
    setSelectedSliceIndex(0);
    setPads((prev) =>
      prev.map((p, idx) => ({
        ...p,
        sampleId: sample.id,
        sliceIndex: idx % nextSlices.length,
        label: nextSlices[idx % nextSlices.length]?.label ?? `S${String(idx + 1).padStart(2, '0')}`,
      }))
    );
  }, [sensitivity]);

  // Trigger a slice directly
  const triggerSlice = useCallback(
    async (sliceIdx: number, semitoneOffset = 0, velocity = 0.92, overrides?: Partial<PadConfig>) => {
      let curSample = activeSample;
      if (!curSample) {
        const built = await initAudio();
        curSample = built[0];
      } else {
        await audioEngine.ensureInitialized();
      }
      if (!curSample) return;
      const curSlices = slices.length > 0 ? slices : detectTransientSlices(curSample.buffer, sensitivity, 16);
      const sl = curSlices[sliceIdx % curSlices.length] ?? { start: 0, end: 1 };

      setPlayingSliceIndex(sliceIdx % curSlices.length);
      if (sliceFlashTimerRef.current) window.clearTimeout(sliceFlashTimerRef.current);
      sliceFlashTimerRef.current = window.setTimeout(() => setPlayingSliceIndex(null), 190);

      return audioEngine.triggerSampleSlice({
        buffer: curSample.buffer,
        startNorm: Math.max(samplerParams.trimStart, sl.start),
        endNorm: Math.min(samplerParams.trimEnd, Math.max(sl.start + 0.01, sl.end)),
        params: samplerParams,
        semitoneOffset: semitoneOffset + (overrides?.pitch ?? 0),
        velocity,
        gainOverride: overrides?.gain ?? 1,
        panOverride: overrides?.pan,
        reverseOverride: overrides?.reverse,
        loopOverride: overrides?.mode === 'loop' ? true : undefined,
        chokeGroup: overrides?.chokeGroup ?? 0,
        padIndex: overrides?.index ?? -1,
      });
    },
    [activeSample, initAudio, slices, sensitivity, samplerParams]
  );

  // Trigger a pad
  const handleTriggerPad = useCallback(
    (padIndex: number, velocity = 0.92) => {
      const pad = pads[padIndex];
      if (!pad) return;
      setSelectedSliceIndex(pad.sliceIndex);
      void triggerSlice(pad.sliceIndex, 0, velocity, pad);
    },
    [pads, triggerSlice]
  );

  // Note On / Off for Virtual Keyboard & Real Web MIDI
  const handleNoteOn = useCallback(
    (midiNote: number, velocity = 0.9) => {
      setActiveNotes((prev) => new Set(prev).add(midiNote));
      if (!heldNotesOrderRef.current.includes(midiNote)) {
        heldNotesOrderRef.current.push(midiNote);
      }

      if (arpEnabled) return; // Arpeggiator clock will trigger held notes

      const intervals = CHORD_INTERVALS[chordMode];
      const stoppers: Array<() => void> = [];
      if (activeModule === 'synth') {
        void initAudio().then(() => {
          intervals.forEach((semi) => {
            stoppers.push(audioEngine.triggerSynthLab(midiNote + semi, velocity, synthParams));
          });
        });
      } else {
        const refMidi = 60; // C4 = neutral pitch
        intervals.forEach((semi) => {
          void triggerSlice(selectedSliceIndex, midiNote - refMidi + semi, velocity).then((stop) => {
            if (stop) stoppers.push(stop);
          });
        });
      }
      heldVoicesRef.current.set(midiNote, stoppers);
    },
    [arpEnabled, chordMode, activeModule, synthParams, selectedSliceIndex, triggerSlice, initAudio]
  );

  const handleNoteOff = useCallback((midiNote: number) => {
    setActiveNotes((prev) => {
      const next = new Set(prev);
      next.delete(midiNote);
      return next;
    });
    heldNotesOrderRef.current = heldNotesOrderRef.current.filter((n) => n !== midiNote);
    const stoppers = heldVoicesRef.current.get(midiNote);
    if (stoppers) {
      stoppers.forEach((fn) => fn());
      heldVoicesRef.current.delete(midiNote);
    }
  }, []);

  // Real Web MIDI scanner
  const scanMidi = useCallback(() => {
    midiControllerRef.current?.disconnect();
    const ctrl = new RealMidiController({
      onDevicesChange: (devices, status) => {
        setMidiDevices(devices);
        setMidiStatus(status);
        if (status === 'ready') {
          showToast(
            devices.length > 0
              ? `MIDI connecté : ${devices[0].name}`
              : 'Web MIDI prêt — aucun appareil détecté.',
            devices.length > 0 ? 'cyan' : 'amber'
          );
        }
      },
      onNoteOn: (note, vel) => {
        // Pads bank on MIDI notes 36..51, otherwise chromatic keyboard
        if (note >= 36 && note <= 51 && activeModule === 'sampler') {
          handleTriggerPad(note - 36, vel);
        } else {
          handleNoteOn(note, vel);
        }
      },
      onNoteOff: (note) => handleNoteOff(note),
      onCC: (cc, val) => {
        if (cc === 1 || cc === 74) {
          setSamplerParams((p) => ({ ...p, filterCutoff: 120 + val * 17500 }));
        } else if (cc === 7) {
          setMasterVolume(val * 1.2);
        }
      },
    });
    midiControllerRef.current = ctrl;
    void ctrl.connect();
  }, [activeModule, handleNoteOff, handleNoteOn, handleTriggerPad, showToast]);

  useEffect(() => {
    // Attempt non-intrusive MIDI check on mount
    if (typeof navigator !== 'undefined' && typeof navigator.requestMIDIAccess === 'function') {
      scanMidi();
    }
    return () => midiControllerRef.current?.disconnect();
  }, []);

  // BPM-synced 16th-note clock with Swing, Ratchet, Probability, Piano Roll & Automation
  const patternRef = useRef(pattern);
  patternRef.current = pattern;
  const metroRef = useRef(metronomeOn);
  metroRef.current = metronomeOn;
  const triggerPadRef = useRef(handleTriggerPad);
  triggerPadRef.current = handleTriggerPad;
  const beatBankRef = useRef(activeBank);
  beatBankRef.current = activeBank;
  const patternLenRef = useRef(patternLength);
  patternLenRef.current = patternLength;
  const swingRef = useRef(swing);
  swingRef.current = swing;
  const activeModRef = useRef(activeModule);
  activeModRef.current = activeModule;
  const pianoVoiceRef = useRef(pianoVoice);
  pianoVoiceRef.current = pianoVoice;
  const autoRef = useRef(automationLanes);
  autoRef.current = automationLanes;
  const triggerSliceRef = useRef(triggerSlice);
  triggerSliceRef.current = triggerSlice;
  const songModeRef = useRef(songMode);
  songModeRef.current = songMode;
  const studioRowsRef = useRef(studioRows);
  studioRowsRef.current = studioRows;

  useEffect(() => {
    if (!isPlaying || !audioEngine.ctx) return;
    const ctx = audioEngine.ctx;
    const lookaheadMs = 25;
    const scheduleAheadSec = 0.11;
    let nextNoteTime = ctx.currentTime + 0.03;
    let step = 0;
    let barCount = 0;
    const uiTimers: number[] = [];

    const scheduleStep = (curStep: number, absBar: number, time: number) => {
      const baseStepSec = 60 / bpm / 4;
      const delayMs = Math.max(0, (time - ctx.currentTime) * 1000);
      uiTimers.push(
        window.setTimeout(() => {
          setCurrentStep(curStep);
          setCurrentBar(absBar % 8);
        }, delayMs)
      );

      const activeBarIdx = absBar % 8;
      const rowActive = (id: StudioRow['id']) =>
        !songModeRef.current ||
        (studioRowsRef.current.find((r) => r.id === id)?.bars[activeBarIdx] ?? false);

      if (metroRef.current && curStep % 4 === 0) {
        audioEngine.triggerMetronome(curStep === 0, time);
      }

      // Live DSP Automation Lanes
      const autoIdx = curStep % 16;
      const lanes = autoRef.current;
      const cutoffLane = lanes.find((l) => l.target === 'filterCutoff');
      const driveLane = lanes.find((l) => l.target === 'drive');
      const delayLane = lanes.find((l) => l.target === 'delaySend');
      const reverbLane = lanes.find((l) => l.target === 'reverbSend');

      if (driveLane?.enabled) {
        audioEngine.setMasterDrive(driveLane.points[autoIdx] * 0.85);
      }
      if (delayLane?.enabled || reverbLane?.enabled) {
        audioEngine.setGlobalFxSends(
          delayLane?.enabled ? delayLane.points[autoIdx] * 0.72 : samplerParams.delaySend,
          reverbLane?.enabled ? reverbLane.points[autoIdx] * 0.72 : samplerParams.reverbSend
        );
      }
      const liveCutoff = cutoffLane?.enabled
        ? 180 + Math.pow(cutoffLane.points[autoIdx], 2) * 13500
        : 3200;

      if (activeModRef.current === 'sampler' || (songModeRef.current && rowActive('sampler'))) {
        const sStep = curStep % 16;
        patternRef.current.forEach((row, rIdx) => {
          if (row[sStep]) {
            uiTimers.push(
              window.setTimeout(() => {
                triggerPadRef.current(rIdx, sStep % 4 === 0 ? 0.96 : 0.78);
              }, delayMs)
            );
          }
        });
      }

      if (activeModRef.current !== 'sampler' && rowActive('drums')) {
        const bank = beatBankRef.current;
        const anySolo = bank.tracks.some((t) => t.solo);
        bank.tracks.forEach((tr) => {
          if (tr.muted || (anySolo && !tr.solo)) return;
          const st = tr.steps[curStep];
          if (!st || !st.active) return;
          if (st.probability < 1 && Math.random() > st.probability) return;
          const hits = st.ratchet || 1;
          for (let h = 0; h < hits; h++) {
            const offset = (h / hits) * baseStepSec;
            audioEngine.triggerDrum(tr, st.velocity * (h === 0 ? 1 : 0.72), st.accent && h === 0, offset, time);
          }
        });
      }

      if (activeModRef.current !== 'sampler' && rowActive('synth')) {
        const bank = beatBankRef.current;
        const pStep = curStep % 16;
        bank.notes
          .filter((n) => n.startStep === pStep)
          .forEach((n) => {
            if (pianoVoiceRef.current === 'synth') {
              audioEngine.triggerSynthNote(n.midi, baseStepSec * n.length * 0.92, n.velocity, liveCutoff, time);
            } else {
              uiTimers.push(
                window.setTimeout(() => {
                  void triggerSliceRef.current(selectedSliceIndex, n.midi - 60, n.velocity);
                }, delayMs)
              );
            }
          });
      }
    };

    const scheduler = () => {
      const len = patternLenRef.current;
      const baseStepSec = 60 / bpm / 4;
      while (nextNoteTime < ctx.currentTime + scheduleAheadSec) {
        const curStep = step % len;
        if (curStep === 0 && step > 0) barCount = (barCount + 1) % 8;
        scheduleStep(curStep, barCount, nextNoteTime);
        const isEven = curStep % 2 === 0;
        const swingShift = baseStepSec * swingRef.current * 0.5;
        nextNoteTime += Math.max(0.025, baseStepSec + (isEven ? swingShift : -swingShift));
        step++;
      }
    };

    const intervalId = window.setInterval(scheduler, lookaheadMs);
    scheduler();
    return () => {
      window.clearInterval(intervalId);
      uiTimers.forEach((t) => window.clearTimeout(t));
    };
  }, [isPlaying, bpm, selectedSliceIndex]);

  // BPM-synced Arpeggiator clock
  useEffect(() => {
    if (!arpEnabled) return;
    const divFactor = arpDivision === '1/8' ? 2 : arpDivision === '1/12' ? 3 : 4;
    const ms = (60 / bpm / divFactor) * 1000;
    const id = window.setInterval(() => {
      const held = heldNotesOrderRef.current;
      if (held.length === 0) return;
      const baseNote = held[arpStepRef.current % held.length];
      const octJump = Math.floor(arpStepRef.current / held.length) % 2 === 1 ? 12 : 0;
      arpStepRef.current++;
      void triggerSlice(selectedSliceIndex, baseNote + octJump - 60, keyboardVelocity * 0.85);
    }, ms);
    return () => window.clearInterval(id);
  }, [arpEnabled, arpDivision, bpm, selectedSliceIndex, keyboardVelocity, triggerSlice]);

  // Global Computer Keyboard handler (isolated from text inputs + AZERTY/QWERTY playable!)
  useEffect(() => {
    const downSet = new Set<string>();

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      if (e.repeat) return;

      const lower = e.key.toLowerCase();

      // Undo / Redo
      if ((e.ctrlKey || e.metaKey) && lower === 'z' && !e.shiftKey) {
        e.preventDefault();
        setUndoStack((prev) => {
          if (prev.length === 0) return prev;
          const last = prev[prev.length - 1];
          setRedoStack((r) => [...r, samplerParams]);
          setSamplerParams(last);
          showToast('Annulation effectuée.', 'cyan');
          return prev.slice(0, -1);
        });
        return;
      }
      if ((e.ctrlKey || e.metaKey) && (lower === 'y' || (lower === 'z' && e.shiftKey))) {
        e.preventDefault();
        setRedoStack((prev) => {
          if (prev.length === 0) return prev;
          const next = prev[prev.length - 1];
          setUndoStack((u) => [...u, samplerParams]);
          setSamplerParams(next);
          showToast('Action rétablie.', 'cyan');
          return prev.slice(0, -1);
        });
        return;
      }

      // If keyboard drawer is open, prioritize musical keys over navigation shortcuts!
      if (keyboardVisible) {
        const entry = KEYBOARD_MAP[keyboardLayout].find((k) => k.key === lower);
        if (entry) {
          e.preventDefault();
          if (!downSet.has(lower)) {
            downSet.add(lower);
            handleNoteOn((keyboardOctave + 1) * 12 + entry.semi, keyboardVelocity);
          }
          return;
        }
      }

      if (e.key === 'Escape') {
        setModalMode(null);
        setIntelOpen(false);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && lower === 'i') {
        e.preventDefault();
        setIntelOpen((v) => !v);
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        void initAudio().then(() => setIsPlaying((p) => !p));
      } else if (lower === 'k') {
        setKeyboardVisible((v) => !v);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const lower = e.key.toLowerCase();
      if (!downSet.has(lower)) return;
      downSet.delete(lower);
      const entry = KEYBOARD_MAP[keyboardLayout].find((k) => k.key === lower);
      if (entry) {
        handleNoteOff((keyboardOctave + 1) * 12 + entry.semi);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [keyboardVisible, keyboardLayout, keyboardOctave, keyboardVelocity, samplerParams, initAudio, handleNoteOn, handleNoteOff, showToast]);

  // Sampler param update with undo snapshot
  const updateSamplerParams = useCallback((patch: Partial<SamplerParams>) => {
    setDirty(true);
    setSamplerParams((prev) => {
      setUndoStack((u) => [...u.slice(-24), prev]);
      setRedoStack([]);
      return { ...prev, ...patch };
    });
  }, []);

  // Import real local audio file
  const handleImportAudioFile = useCallback(
    async (file: File) => {
      try {
        await initAudio();
        const decoded = await audioEngine.decodeFile(file);
        const dna = analyzeSampleDNA(decoded, bpm);
        const newSample: SampleItem = {
          id: `user-${Date.now()}`,
          name: file.name.replace(/\.[^.]+$/, ''),
          category: 'user',
          key: dna.estimatedKey,
          bpm: dna.estimatedBpm,
          durationSec: dna.durationSec,
          color: '#2CE5D8',
          source: 'imported',
          buffer: decoded,
          dna,
        };
        setSamples((prev) => [newSample, ...prev]);
        setActiveSampleId(newSample.id);
        applySlicesForSample(newSample);
        void persistCustomSample(newSample);
        setActiveModule('sampler');
        showToast(`Sample importé & sauvegardé : ${newSample.name}`, 'cyan');
      } catch {
        showToast('Impossible de décoder ce fichier audio.', 'alert');
      }
    },
    [initAudio, bpm, applySlicesForSample, showToast]
  );

  // Offline real DSP buffer replacement helpers
  const replaceActiveSampleBuffer = useCallback(
    (newBuffer: AudioBuffer, toastText: string, tone: ToastMessage['tone'] = 'cyan', suffix?: string) => {
      if (!activeSample) return;
      const dna = analyzeSampleDNA(newBuffer, activeSample.bpm);
      const updated: SampleItem = {
        ...activeSample,
        name: suffix ? `${activeSample.name} ${suffix}` : activeSample.name,
        buffer: newBuffer,
        dna,
        durationSec: dna.durationSec,
        source: 'transformed',
      };
      setSamples((prev) => prev.map((s) => (s.id === activeSample.id ? updated : s)));
      applySlicesForSample(updated);
      setSamplerParams((p) => ({ ...p, trimStart: 0, trimEnd: 1 }));
      showToast(toastText, tone);
    },
    [activeSample, applySlicesForSample, showToast]
  );

  // Deck state updater synced straight to AudioWorklet
  const updateDeck = useCallback(
    (id: 'A' | 'B', patch: Partial<ScratchDeckState>) => {
      const setter = id === 'A' ? setDeckA : setDeckB;
      setter((prev) => {
        const next = { ...prev, ...patch };
        const node = id === 'A' ? audioEngine.deckA : audioEngine.deckB;
        if (node) {
          if (patch.sampleId !== undefined) {
            const s = samples.find((item) => item.id === patch.sampleId);
            if (s) node.loadBuffer(s.buffer);
          }
          if (patch.playing !== undefined) node.setPlaying(next.playing);
          if (patch.motorOn !== undefined) node.setMotor(next.motorOn);
          if (patch.pitchOffset !== undefined || patch.pitchRange !== undefined) {
            node.setRate(1 + next.pitchOffset * next.pitchRange);
          }
          if (patch.looping !== undefined) node.setLoop(next.looping, next.loopIn, next.loopOut);
          if (patch.gain !== undefined) node.setGain(next.gain);
          if (patch.eqLow !== undefined || patch.eqMid !== undefined || patch.eqHigh !== undefined) {
            node.setEQ(next.eqLow, next.eqMid, next.eqHigh);
          }
          if (patch.filter !== undefined) node.setDjFilter(next.filter);
          if (patch.vinylCrackle !== undefined) node.setCrackle(next.vinylCrackle);
        }
        return next;
      });
    },
    [samples]
  );

  // Open idea starter from HOME
  const handleStartIdea = useCallback(
    async (idea: 'sample' | 'beat' | 'scratch' | 'texture' | 'silence') => {
      const built = await initAudio();
      const pool = built.length > 0 ? built : samples;
      if (idea === 'sample') {
        const s = pool.find((x) => x.id === 'nocturne-break') ?? pool[0];
        if (s) {
          setActiveSampleId(s.id);
          applySlicesForSample(s, 0.58);
          setBpm(124);
          setSamplerView('waveform');
        }
        setActiveModule('sampler');
      } else if (idea === 'scratch') {
        setActiveModule('scratch');
        updateDeck('A', { sampleId: 'fresh-cut', playing: false });
        updateDeck('B', { sampleId: 'nocturne-break', playing: true });
        audioEngine.deckB?.setRate(1);
        setCrossfader(0.35);
        showToast('Platine B lancée — saisissez le vinyle A pour scratcher !', 'amber');
      } else if (idea === 'beat') {
        setBpm(124);
        setActiveBankId('A');
        setBeatView('sequencer');
        setActiveModule('beat');
        setIsPlaying(true);
        showToast('BEAT LAB V2 lancé — appuyez sur Infinite Groove pour varier.', 'amber');
      } else if (idea === 'texture') {
        const s = pool.find((x) => x.id === 'sub-glass-chord') ?? pool[0];
        if (s) {
          setGranularParams((p) => ({ ...p, sampleId: s.id, active: true, freeze: true, position: 0.35 }));
        }
        setActiveModule('granular');
        showToast('GRANULAR SOUND PARTICLES actif — déplacez la tête sur le nuage !', 'uv');
      } else {
        setProjectName('Nouvelle Session');
        setPattern(Array.from({ length: 8 }, () => new Array(16).fill(false)));
        setActiveModule('sampler');
        showToast('Session vierge prête. Déposez un son pour commencer.', 'cyan');
      }
    },
    [initAudio, samples, applySlicesForSample, updateDeck, showToast]
  );

  // V2: Live Scratch Take Recorder playback loop
  useEffect(() => {
    if (!isPlayingTake || !scratchTake || scratchTake.frames.length === 0) {
      if (playTakeRafRef.current) cancelAnimationFrame(playTakeRafRef.current);
      return;
    }
    const start = performance.now();
    const dur = Math.max(250, scratchTake.durationMs);
    const frames = scratchTake.frames;

    const stepLoop = () => {
      const elapsed = (performance.now() - start) % dur;
      let chosen = frames[0];
      for (let i = 0; i < frames.length; i++) {
        if (frames[i].t <= elapsed) chosen = frames[i];
        else break;
      }
      if (chosen) {
        const node = chosen.deckId === 'A' ? audioEngine.deckA : audioEngine.deckB;
        node?.setManualScratch(true, chosen.rate);
        audioEngine.setCrossfader(chosen.xfader);
        setCrossfader(chosen.xfader);
      }
      playTakeRafRef.current = requestAnimationFrame(stepLoop);
    };
    playTakeRafRef.current = requestAnimationFrame(stepLoop);
    return () => {
      if (playTakeRafRef.current) cancelAnimationFrame(playTakeRafRef.current);
      audioEngine.deckA?.setManualScratch(false);
      audioEngine.deckB?.setManualScratch(false);
    };
  }, [isPlayingTake, scratchTake]);

  // V2: 4-Slot Live Performance Looper handlers
  const handleLooperRecordToggle = useCallback(
    async (slotIndex: number) => {
      await initAudio();
      if (activeLooperIdxRef.current === slotIndex) {
        activeLooperIdxRef.current = null;
        const buf = await audioEngine.stopResample();
        if (buf && buf.duration > 0.15) {
          audioEngine.startLoopSlot(slotIndex, buf);
          setLoopSlots((prev) =>
            prev.map((sl) =>
              sl.index === slotIndex
                ? { ...sl, state: 'playing', buffer: buf, durationSec: buf.duration }
                : sl
            )
          );
          showToast(`Loop ${slotIndex + 1} en lecture (${buf.duration.toFixed(1)}s).`, 'cyan');
        } else {
          setLoopSlots((prev) =>
            prev.map((sl) => (sl.index === slotIndex ? { ...sl, state: sl.buffer ? 'ready' : 'empty' } : sl))
          );
        }
      } else {
        if (activeLooperIdxRef.current !== null) {
          await audioEngine.stopResample();
        }
        activeLooperIdxRef.current = slotIndex;
        audioEngine.startResample();
        setLoopSlots((prev) =>
          prev.map((sl) => (sl.index === slotIndex ? { ...sl, state: 'recording' } : sl))
        );
        showToast(`Capture Loop ${slotIndex + 1} active — jouez pour enregistrer.`, 'alert');
      }
    },
    [initAudio, showToast]
  );

  const handleLooperPlayToggle = useCallback((slotIndex: number) => {
    setLoopSlots((prev) =>
      prev.map((sl) => {
        if (sl.index !== slotIndex || !sl.buffer) return sl;
        if (sl.state === 'playing') {
          audioEngine.stopLoopSlot(slotIndex);
          return { ...sl, state: 'ready' };
        }
        audioEngine.startLoopSlot(slotIndex, sl.buffer);
        return { ...sl, state: 'playing' };
      })
    );
  }, []);

  const handleLooperClear = useCallback((slotIndex: number) => {
    audioEngine.stopLoopSlot(slotIndex);
    setLoopSlots((prev) =>
      prev.map((sl) =>
        sl.index === slotIndex ? { ...sl, state: 'empty', buffer: null, durationSec: 0 } : sl
      )
    );
  }, []);

  // V2: Bank mutation helper
  const updateActiveBank = useCallback(
    (updater: (bank: BeatBank) => BeatBank) => {
      setDirty(true);
      setBeatBanks((prev) => prev.map((b) => (b.id === activeBankId ? updater(b) : b)));
    },
    [activeBankId]
  );

  // V5: Apply an executable SONIC INTELLIGENCE plan directly to real DSP state
  const applyIntelligencePlan = useCallback(
    async (plan: IntelligencePlan) => {
      await initAudio();
      const a = plan.actions;
      if (a.bpm !== undefined) setBpm(a.bpm);
      if (a.swing !== undefined) setSwing(a.swing);
      if (a.bankId !== undefined) setActiveBankId(a.bankId);
      if (a.mutatedTracks) {
        updateActiveBank((b) => ({ ...b, tracks: a.mutatedTracks! }));
      }
      if (a.pianoNotes) {
        updateActiveBank((b) => ({ ...b, notes: a.pianoNotes! }));
      }
      if (a.synthPresetId) setSynthPresetId(a.synthPresetId);
      if (a.synthPatch) setSynthParams((prev) => ({ ...prev, ...a.synthPatch }));
      if (a.fxModules) setFxModules(a.fxModules);
      if (a.granularPatch) setGranularParams((prev) => ({ ...prev, ...a.granularPatch }));
      if (a.navigateTo) setActiveModule(a.navigateTo);
      if (a.startPlayback) setIsPlaying(true);
      showToast(`SONIC INTELLIGENCE : ${a.summary.join(' · ')}`, 'uv');
    },
    [initAudio, updateActiveBank, showToast]
  );

  // V5: Run real offline SONIC ALCHEMY two-source hybrid buffer blending
  const handleRunAlchemy = useCallback(
    async (idA: string, idB: string, morph: number, mode: AlchemyBlendMode) => {
      const built = await initAudio();
      const pool = built.length > 0 ? built : samples;
      const sA = pool.find((x) => x.id === idA) ?? pool[0];
      const sB = pool.find((x) => x.id === idB) ?? pool[1] ?? pool[0];
      if (!sA || !sB || !audioEngine.ctx) return;
      const hybridBuf = blendSonicAlchemyBuffers(audioEngine.ctx, sA.buffer, sB.buffer, morph, mode);
      const dna = analyzeSampleDNA(hybridBuf, sA.bpm);
      const hybrid: SampleItem = {
        id: `alchemy-${Date.now()}`,
        name: `Alchemy ${mode.toUpperCase()} (${sA.name.split(' ')[0]}×${sB.name.split(' ')[0]})`,
        category: 'resampled',
        key: dna.estimatedKey,
        bpm: sA.bpm,
        durationSec: dna.durationSec,
        color: '#8C6BFF',
        source: 'transformed',
        buffer: hybridBuf,
        dna,
      };
      setSamples((prev) => [hybrid, ...prev]);
      setActiveSampleId(hybrid.id);
      applySlicesForSample(hybrid);
      void persistCustomSample(hybrid);
      setActiveModule('sampler');
      showToast(`Hybride créé & sauvegardé : ${hybrid.name}`, 'uv');
    },
    [initAudio, samples, applySlicesForSample, showToast]
  );

  // V5: Reload exported .slp.json project file
  const handleImportProjectJsonFile = useCallback(
    async (file: File) => {
      try {
        const text = await file.text();
        const data = JSON.parse(text);
        if (data.name) setProjectName(data.name);
        if (typeof data.bpm === 'number') setBpm(data.bpm);
        if (data.musicalKey) setMusicalKey(data.musicalKey);
        if (Array.isArray(data.beatBanks)) setBeatBanks(data.beatBanks);
        if (Array.isArray(data.studioRows)) setStudioRows(data.studioRows);
        if (data.synthPresetId) setSynthPresetId(data.synthPresetId);
        if (data.synthParams) setSynthParams(data.synthParams);
        if (Array.isArray(data.fxModules)) setFxModules(data.fxModules);
        if (Array.isArray(data.mixerChannels)) setMixerChannels(data.mixerChannels);
        if (data.granularParams) setGranularParams(data.granularParams);
        showToast(`Projet importé : ${data.name || file.name}`, 'cyan');
      } catch {
        showToast('Fichier .slp.json invalide.', 'alert');
      }
    },
    [showToast]
  );

  // Trigger real AudioWorklet scratch gesture
  const handleTriggerGesture = useCallback(
    async (id: 'A' | 'B', gesture: ScratchGesture) => {
      await initAudio();
      const node = id === 'A' ? audioEngine.deckA : audioEngine.deckB;
      node?.triggerGesture(gesture, () => audioEngine.applyCrossfader());
      showToast(`Geste ${gesture.toUpperCase()} sur Deck ${id}`, 'amber');
    },
    [initAudio, showToast]
  );

  // Toggle internal Master resample
  const handleToggleResample = useCallback(async () => {
    await initAudio();
    if (!isResampling) {
      audioEngine.startResample();
      setIsResampling(true);
      showToast('Resampling Master actif — jouez vos pads ou scratchs.', 'alert');
    } else {
      setIsResampling(false);
      const buf = await audioEngine.stopResample();
      if (buf && buf.duration > 0.15) {
        const dna = analyzeSampleDNA(buf, bpm);
        const item: SampleItem = {
          id: `resamp-${Date.now()}`,
          name: `Resample ${new Date().toLocaleTimeString('fr-FR', { minute: '2-digit', second: '2-digit' })}`,
          category: 'resampled',
          key: dna.estimatedKey,
          bpm,
          durationSec: dna.durationSec,
          color: '#F5A623',
          source: 'recorded',
          buffer: buf,
          dna,
        };
        setSamples((prev) => [item, ...prev]);
        setActiveSampleId(item.id);
        applySlicesForSample(item);
        showToast('Resampling capturé dans le Sampler.', 'cyan');
      } else {
        showToast('Capture trop courte ou silencieuse.', 'amber');
      }
    }
  }, [initAudio, isResampling, bpm, applySlicesForSample, showToast]);

  return (
    <div className="app-shell">
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*"
        style={{ display: 'none' }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleImportAudioFile(f);
          e.target.value = '';
        }}
      />
      <input
        ref={projectImportRef}
        type="file"
        accept=".json,.slp.json,application/json"
        style={{ display: 'none' }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleImportProjectJsonFile(f);
          e.target.value = '';
        }}
      />

      {/* ── A. TOP TRANSPORT BAR ───────────────────────────────────────── */}
      <header className="topbar">
        <div className="topbar-group">
          <button
            className="brand-lockup"
            onClick={() => setActiveModule('home')}
            title="Retour à HOME"
          >
            <SonicLogoMark size={24} />
            <div className="brand-wordmark">
              <span className="brand-name">SONIC LAB</span>
              <span className="brand-tag">CREATE WITHOUT LIMITS</span>
            </div>
          </button>

          <div className="project-badge">
            <span className={`save-dot ${dirty ? 'dirty' : ''}`} title={dirty ? 'Sauvegarde en cours…' : `Projet sauvegardé à ${savedAt}`} />
            <input
              className="project-input"
              value={projectName}
              onChange={(e) => {
                setDirty(true);
                setProjectName(e.target.value);
              }}
              aria-label="Nom du projet"
            />
          </div>
        </div>

        {/* Center Machined LCD Tempo + Transport */}
        <div className="topbar-group">
          <div className="lcd-strip">
            <div
              className="lcd-cell"
              onWheel={(e) => setBpm((v) => Math.max(60, Math.min(190, v + (e.deltaY < 0 ? 1 : -1))))}
              title="Molette pour ajuster le BPM"
              onClick={() => setBpm((v) => (v >= 174 ? 90 : v + 2))}
            >
              <span className="lcd-val cyan">{bpm}</span>
              <span className="lcd-key">BPM</span>
            </div>
            <div className="lcd-cell" style={{ minWidth: 46, cursor: 'default' }}>
              <span className="lcd-val">{timeSig}</span>
              <span className="lcd-key">SIG</span>
            </div>
            <div
              className="lcd-cell"
              onClick={() =>
                setMusicalKey((k) => MUSICAL_KEYS[(MUSICAL_KEYS.indexOf(k) + 1) % MUSICAL_KEYS.length])
              }
              title="Cliquer pour changer la tonalité"
            >
              <span className="lcd-val">{musicalKey}</span>
              <span className="lcd-key">KEY</span>
            </div>
          </div>

          <div className="transport-row">
            <button
              className={`hw-btn icon-only ${isPlaying ? 'active-cyan' : ''}`}
              onClick={() => void initAudio().then(() => setIsPlaying((p) => !p))}
              title="Lecture (Espace)"
            >
              <IconPlay size={12} />
            </button>
            <button
              className="hw-btn icon-only"
              onClick={() => {
                setIsPlaying(false);
                setCurrentStep(0);
                audioEngine.deckA?.setPlaying(false);
                audioEngine.deckB?.setPlaying(false);
                setDeckA((d) => ({ ...d, playing: false }));
                setDeckB((d) => ({ ...d, playing: false }));
              }}
              title="Stop"
            >
              <IconStop size={11} />
            </button>
            <button
              className={`hw-btn icon-only ${isResampling ? 'active-alert' : ''}`}
              onClick={() => void handleToggleResample()}
              title="Enregistrer / Resampler le Master"
            >
              <IconRecord size={11} />
            </button>
            <button
              className={`hw-btn icon-only ${loopEnabled ? 'active-cyan' : ''}`}
              onClick={() => setLoopEnabled((v) => !v)}
              title="Loop"
            >
              <IconLoop size={13} />
            </button>
            <button
              className={`hw-btn icon-only ${metronomeOn ? 'active-amber' : ''}`}
              onClick={() => setMetronomeOn((v) => !v)}
              title="Métronome"
            >
              <IconMetronome size={13} />
            </button>
          </div>

          <div className="transport-row">
            <button
              className="hw-btn icon-only"
              disabled={undoStack.length === 0}
              onClick={() => {
                const last = undoStack[undoStack.length - 1];
                if (!last) return;
                setRedoStack((r) => [...r, samplerParams]);
                setUndoStack((u) => u.slice(0, -1));
                setSamplerParams(last);
              }}
              title="Undo (Ctrl+Z)"
            >
              <IconUndo size={13} />
            </button>
            <button
              className="hw-btn icon-only"
              disabled={redoStack.length === 0}
              onClick={() => {
                const next = redoStack[redoStack.length - 1];
                if (!next) return;
                setUndoStack((u) => [...u, samplerParams]);
                setRedoStack((r) => r.slice(0, -1));
                setSamplerParams(next);
              }}
              title="Redo (Ctrl+Y)"
            >
              <IconRedo size={13} />
            </button>
          </div>
        </div>

        {/* Right: Master VU + Volume + Utilities */}
        <div className="topbar-group">
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <input
              type="range"
              min={0}
              max={1.3}
              step={0.01}
              value={masterVolume}
              onChange={(e) => setMasterVolume(parseFloat(e.target.value))}
              style={{ width: 64, accentColor: '#2CE5D8' }}
              title="Volume Master"
            />
            <StereoVUMeter
              left={audioTelemetry.rmsLeft}
              right={audioTelemetry.rmsRight}
              peakLeft={audioTelemetry.peakLeft}
              peakRight={audioTelemetry.peakRight}
              clipLeft={audioTelemetry.clipLeft}
              clipRight={audioTelemetry.clipRight}
              segments={14}
            />
          </div>

          <button
            className={`hw-btn icon-only ${intelOpen ? 'active-uv' : ''}`}
            onClick={() => {
              void initAudio();
              setIntelOpen((v) => !v);
            }}
            title="SONIC INTELLIGENCE & Sonic Alchemy (Ctrl+I)"
            style={{ color: intelOpen ? '#C2B2FF' : 'var(--accent-uv)' }}
          >
            <IconSpark size={14} />
          </button>
          <button
            className={`hw-btn icon-only ${keyboardVisible ? 'active-cyan' : ''}`}
            onClick={() => setKeyboardVisible((v) => !v)}
            title="Clavier musical AZERTY / QWERTY (K)"
          >
            <IconKeyboard size={15} />
          </button>
          <button
            className={`hw-btn icon-only ${inspectorOpen ? 'active-cyan' : ''}`}
            onClick={() => setInspectorOpen((v) => !v)}
            title="Inspecteur contextuel"
          >
            <IconInspector size={14} />
          </button>
          <button
            className="hw-btn icon-only"
            onClick={() => setModalMode('preferences')}
            title="Préférences Audio & MIDI"
          >
            <IconSettings size={15} />
          </button>
        </div>
      </header>

      {/* ── B. VERTICAL NAVIGATION RAIL ────────────────────────────────── */}
      <nav className="nav-rail" aria-label="Navigation des modules">
        <div className="rail-list">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                className={`rail-item ${activeModule === item.id ? 'active' : ''}`}
                onClick={() => {
                  if (item.id !== 'home') void initAudio();
                  setActiveModule(item.id);
                }}
                title={`${item.label} (Module LIVE)`}
                style={{ height: 42 }}
              >
                <span className="rail-dot" />
                <Icon size={17} />
                <span className="rail-label">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* ── C. CENTRAL WORKSPACE ───────────────────────────────────────── */}
      <main className="workspace">
        {activeModule === 'home' && (
          <HomeScreen
            samples={samples}
            recentProjects={recentProjects}
            audioTelemetry={audioTelemetry}
            midiDevices={midiDevices}
            midiStatus={midiStatus}
            onStartIdea={(idea) => void handleStartIdea(idea)}
            onNavigate={setActiveModule}
            onLoadSampleToSampler={async (id) => {
              const built = await initAudio();
              const s = (built.length > 0 ? built : samples).find((x) => x.id === id);
              if (s) {
                setActiveSampleId(s.id);
                applySlicesForSample(s);
              }
              setActiveModule('sampler');
            }}
            onLoadSampleToDeck={async (id, deck) => {
              await initAudio();
              updateDeck(deck, { sampleId: id });
              setActiveModule('scratch');
              showToast(`Sample chargé sur Platine ${deck}.`, deck === 'A' ? 'cyan' : 'amber');
            }}
            onAuditionSample={async (s) => {
              await initAudio();
              audioEngine.triggerSampleSlice({
                buffer: s.buffer,
                startNorm: 0,
                endNorm: 1,
                params: { ...DEFAULT_PARAMS, release: 0.1 },
                velocity: 0.85,
              });
            }}
            onImportFile={() => fileInputRef.current?.click()}
            onOpenProject={(p) => {
              setProjectName(p.name);
              setBpm(p.bpm);
              setMusicalKey(p.musicalKey);
              setActiveModule(p.lastModule);
            }}
            onOpenOnboarding={() => setModalMode('onboarding')}
            onInitAudio={() => void initAudio()}
          />
        )}

        {activeModule === 'sampler' && activeSample && (
          <SamplerScreen
            samples={samples}
            activeSample={activeSample}
            slices={slices}
            selectedSliceIndex={selectedSliceIndex}
            playingSliceIndex={playingSliceIndex}
            params={samplerParams}
            pads={pads}
            selectedPadIndex={selectedPadIndex}
            viewMode={samplerView}
            pattern={pattern}
            currentStep={currentStep}
            isPlaying={isPlaying}
            isResampling={isResampling}
            sensitivity={sensitivity}
            onSelectSample={(id) => {
              const s = samples.find((x) => x.id === id);
              if (s) {
                setActiveSampleId(s.id);
                applySlicesForSample(s);
              }
            }}
            onSelectSlice={(idx, trigger) => {
              setSelectedSliceIndex(idx);
              if (trigger) void triggerSlice(idx);
            }}
            onViewModeChange={setSamplerView}
            onParamsChange={updateSamplerParams}
            onSlicesAutoDetect={(sens) => {
              setSensitivity(sens);
              applySlicesForSample(activeSample, sens);
            }}
            onSlicesEqual={(count) => {
              const eq = buildEqualSlices(activeSample.buffer, count);
              setSlices(eq);
              setPads((prev) =>
                prev.map((p, idx) => ({
                  ...p,
                  sliceIndex: idx % eq.length,
                  label: eq[idx % eq.length]?.label ?? p.label,
                }))
              );
              showToast(`Découpage égal : ${count} slices.`, 'cyan');
            }}
            onSliceShuffle={() => {
              setSlices((prev) => {
                const copy = [...prev];
                for (let i = copy.length - 1; i > 0; i--) {
                  const j = Math.floor(Math.random() * (i + 1));
                  const t = copy[i];
                  copy[i] = copy[j];
                  copy[j] = t;
                }
                return copy;
              });
              showToast('SLICE MATRIX mélangée.', 'uv');
            }}
            onSliceBoundaryChange={(idx, norm) => {
              setSlices((prev) =>
                prev.map((sl, i) => {
                  if (i === idx) {
                    const min = prev[i - 1]?.start + 0.02 || 0;
                    const max = sl.end - 0.02;
                    return { ...sl, start: Math.max(min, Math.min(max, norm)) };
                  }
                  if (i === idx - 1) {
                    const min = sl.start + 0.02;
                    const max = prev[idx]?.end - 0.02 || 1;
                    return { ...sl, end: Math.max(min, Math.min(max, norm)) };
                  }
                  return sl;
                })
              );
            }}
            onTriggerPad={(idx) => handleTriggerPad(idx)}
            onSelectPad={(idx) => {
              setSelectedPadIndex(idx);
              setSelectedSliceIndex(pads[idx]?.sliceIndex ?? 0);
            }}
            onUpdatePad={(idx, patch) =>
              setPads((prev) => prev.map((p) => (p.index === idx ? { ...p, ...patch } : p)))
            }
            onTogglePatternStep={(row, step) =>
              setPattern((prev) =>
                prev.map((r, rIdx) => (rIdx === row ? r.map((v, sIdx) => (sIdx === step ? !v : v)) : r))
              )
            }
            onClearPattern={() => setPattern(Array.from({ length: 8 }, () => new Array(16).fill(false)))}
            onRandomPattern={() => {
              setPattern(
                Array.from({ length: 8 }, (_, r) =>
                  Array.from({ length: 16 }, (_, s) => {
                    if (r === 0) return s % 4 === 0 || Math.random() < 0.18;
                    if (r === 1) return s === 4 || s === 12 || Math.random() < 0.1;
                    if (r === 2) return s % 2 === 0 && Math.random() < 0.65;
                    return Math.random() < 0.14;
                  })
                )
              );
              showToast('Nouvelle variation rythmique générée.', 'amber');
            }}
            onReverseBuffer={() => {
              if (!audioEngine.ctx) return;
              replaceActiveSampleBuffer(
                reverseAudioBuffer(audioEngine.ctx, activeSample.buffer),
                'Buffer inversé (DSP réel).',
                'amber'
              );
            }}
            onNormalizeBuffer={() => {
              if (!audioEngine.ctx) return;
              replaceActiveSampleBuffer(
                normalizeAudioBuffer(audioEngine.ctx, activeSample.buffer),
                'Buffer normalisé à -0.6 dBFS.',
                'cyan'
              );
            }}
            onCropBuffer={() => {
              if (!audioEngine.ctx) return;
              replaceActiveSampleBuffer(
                cropAudioBuffer(audioEngine.ctx, activeSample.buffer, samplerParams.trimStart, samplerParams.trimEnd),
                'Buffer recadré sur la sélection.',
                'cyan'
              );
            }}
            onDestroyRebuild={() => {
              if (!audioEngine.ctx) return;
              replaceActiveSampleBuffer(
                destroyAndRebuildBuffer(audioEngine.ctx, activeSample.buffer, 0.62),
                'DESTROY & REBUILD appliqué (bitcrush + micro-shuffle).',
                'uv'
              );
            }}
            onToggleResample={() => void handleToggleResample()}
            onImportFile={() => fileInputRef.current?.click()}
            onDropFile={(f) => void handleImportAudioFile(f)}
          />
        )}

        {activeModule === 'scratch' && (
          <ScratchScreen
            samples={samples}
            deckA={deckA}
            deckB={deckB}
            crossfader={crossfader}
            crossfaderCurve={crossfaderCurve}
            crossfaderReverse={crossfaderReverse}
            telemetryARef={telemetryARef}
            telemetryBRef={telemetryBRef}
            vuLeft={audioTelemetry.rmsLeft}
            vuRight={audioTelemetry.rmsRight}
            peakLeft={audioTelemetry.peakLeft}
            peakRight={audioTelemetry.peakRight}
            clipLeft={audioTelemetry.clipLeft}
            clipRight={audioTelemetry.clipRight}
            isRecordingTake={isRecordingTake}
            isPlayingTake={isPlayingTake}
            scratchTake={scratchTake}
            loopSlots={loopSlots}
            onUpdateDeck={updateDeck}
            onScratchStart={(id) => {
              void initAudio();
              setIsPlayingTake(false);
              const node = id === 'A' ? audioEngine.deckA : audioEngine.deckB;
              node?.stopGesture();
              node?.setManualScratch(true, 0);
              if (isRecordingTake) {
                recTakeFramesRef.current.push({
                  t: performance.now() - recTakeStartRef.current,
                  deckId: id,
                  rate: 0,
                  xfader: crossfader,
                });
              }
            }}
            onScratchRate={(id, rate) => {
              const node = id === 'A' ? audioEngine.deckA : audioEngine.deckB;
              node?.setManualScratch(true, rate);
              if (isRecordingTake) {
                recTakeFramesRef.current.push({
                  t: performance.now() - recTakeStartRef.current,
                  deckId: id,
                  rate,
                  xfader: crossfader,
                });
              }
            }}
            onScratchEnd={(id) => {
              const node = id === 'A' ? audioEngine.deckA : audioEngine.deckB;
              node?.setManualScratch(false);
              if (isRecordingTake) {
                recTakeFramesRef.current.push({
                  t: performance.now() - recTakeStartRef.current,
                  deckId: id,
                  rate: 0,
                  xfader: crossfader,
                });
              }
            }}
            onCuePress={(id, cueIndex, clear) => {
              void initAudio();
              const deck = id === 'A' ? deckA : deckB;
              const node = id === 'A' ? audioEngine.deckA : audioEngine.deckB;
              const tRef = id === 'A' ? telemetryARef : telemetryBRef;
              const nextCues: [number | null, number | null, number | null] = [...deck.cuePoints];

              if (clear) {
                nextCues[cueIndex] = null;
                updateDeck(id, { cuePoints: nextCues });
              } else if (nextCues[cueIndex] === null) {
                nextCues[cueIndex] = tRef.current.position;
                updateDeck(id, { cuePoints: nextCues });
                showToast(`Cue C${cueIndex + 1} mémorisé sur Deck ${id}.`, 'amber');
              } else {
                node?.seek(nextCues[cueIndex]!);
              }
            }}
            onTriggerGesture={(id, gesture) => void handleTriggerGesture(id, gesture)}
            onCrossfaderChange={(pos) => {
              setCrossfader(pos);
              if (isRecordingTake) {
                recTakeFramesRef.current.push({
                  t: performance.now() - recTakeStartRef.current,
                  deckId: 'A',
                  rate: telemetryARef.current.rate,
                  xfader: pos,
                });
              }
            }}
            onCurveChange={setCrossfaderCurve}
            onReverseChange={setCrossfaderReverse}
            onToggleRecordTake={() => {
              void initAudio();
              if (isRecordingTake) {
                setIsRecordingTake(false);
                const frames = recTakeFramesRef.current;
                const dur = performance.now() - recTakeStartRef.current;
                if (frames.length > 1) {
                  setScratchTake({
                    durationMs: Math.max(400, dur),
                    frames: [...frames],
                    recordedAt: new Date().toLocaleTimeString('fr-FR', { minute: '2-digit', second: '2-digit' }),
                  });
                  showToast(`Prise scratch enregistrée (${frames.length} pts).`, 'amber');
                }
              } else {
                setIsPlayingTake(false);
                recTakeFramesRef.current = [];
                recTakeStartRef.current = performance.now();
                setIsRecordingTake(true);
                showToast('Enregistrement Scratch actif — bougez un vinyle !', 'alert');
              }
            }}
            onTogglePlayTake={() => setIsPlayingTake((v) => !v)}
            onClearTake={() => {
              setIsPlayingTake(false);
              setScratchTake(null);
            }}
            onLooperRecordToggle={(i) => void handleLooperRecordToggle(i)}
            onLooperPlayToggle={handleLooperPlayToggle}
            onLooperClear={handleLooperClear}
          />
        )}

        {activeModule === 'beat' && (
          <BeatLabScreen
            banks={beatBanks}
            activeBankId={activeBankId}
            patternLength={patternLength}
            swing={swing}
            currentStep={currentStep}
            isPlaying={isPlaying}
            selectedTrackIndex={selectedDrumIdx}
            viewMode={beatView}
            pianoVoice={pianoVoice}
            automationLanes={automationLanes}
            loopSlots={loopSlots}
            onSelectBank={setActiveBankId}
            onPatternLengthChange={setPatternLength}
            onSwingChange={setSwing}
            onViewModeChange={setBeatView}
            onPianoVoiceChange={setPianoVoice}
            onSelectTrack={setSelectedDrumIdx}
            onTriggerTrack={(idx) => {
              void initAudio().then(() => {
                const tr = activeBank.tracks[idx];
                if (tr) audioEngine.triggerDrum(tr, 0.92, false);
              });
            }}
            onUpdateTrack={(idx, patch) =>
              updateActiveBank((b) => ({
                ...b,
                tracks: b.tracks.map((tr, i) => (i === idx ? { ...tr, ...patch } : tr)),
              }))
            }
            onToggleStep={(tIdx, sIdx) =>
              updateActiveBank((b) => ({
                ...b,
                tracks: b.tracks.map((tr, i) =>
                  i === tIdx
                    ? {
                        ...tr,
                        steps: tr.steps.map((st, j) => (j === sIdx ? { ...st, active: !st.active } : st)),
                      }
                    : tr
                ),
              }))
            }
            onUpdateStep={(tIdx, sIdx, patch: Partial<BeatStep>) =>
              updateActiveBank((b) => ({
                ...b,
                tracks: b.tracks.map((tr, i) =>
                  i === tIdx
                    ? {
                        ...tr,
                        steps: tr.steps.map((st, j) => (j === sIdx ? { ...st, ...patch } : st)),
                      }
                    : tr
                ),
              }))
            }
            onInfiniteGroove={() => {
              updateActiveBank((b) => ({ ...b, tracks: mutateInfiniteGroove(b.tracks, 0.6) }));
              showToast('INFINITE GROOVE — variation générée.', 'uv');
            }}
            onClearBank={() =>
              updateActiveBank((b) => ({
                ...b,
                tracks: b.tracks.map((tr) => ({
                  ...tr,
                  steps: tr.steps.map((st) => ({ ...st, active: false, ratchet: 1, accent: false })),
                })),
              }))
            }
            onToggleNote={(midi, startStep) =>
              updateActiveBank((b) => {
                const exists = b.notes.find((n) => n.midi === midi && n.startStep === startStep);
                if (exists) {
                  return { ...b, notes: b.notes.filter((n) => n !== exists) };
                }
                void initAudio().then(() => {
                  if (pianoVoice === 'synth') audioEngine.triggerSynthNote(midi, 0.28, 0.8);
                  else void triggerSlice(selectedSliceIndex, midi - 60, 0.85);
                });
                return {
                  ...b,
                  notes: [
                    ...b.notes,
                    { id: `n-${Date.now()}-${Math.random()}`, midi, startStep, length: 1, velocity: 0.82 },
                  ],
                };
              })
            }
            onAuditionNote={(midi) => {
              void initAudio().then(() => {
                if (pianoVoice === 'synth') audioEngine.triggerSynthNote(midi, 0.32, 0.85);
                else void triggerSlice(selectedSliceIndex, midi - 60, 0.85);
              });
            }}
            onClearNotes={() => updateActiveBank((b) => ({ ...b, notes: [] }))}
            onUpdateAutomation={(target: AutomationTarget, patch) =>
              setAutomationLanes((prev) =>
                prev.map((l) => (l.target === target ? { ...l, ...patch } : l))
              )
            }
            onSetAutomationPoint={(target, stepIdx, val) =>
              setAutomationLanes((prev) =>
                prev.map((l) =>
                  l.target === target
                    ? { ...l, enabled: true, points: l.points.map((p, i) => (i === stepIdx ? val : p)) }
                    : l
                )
              )
            }
            onLooperRecordToggle={(i) => void handleLooperRecordToggle(i)}
            onLooperPlayToggle={handleLooperPlayToggle}
            onLooperClear={handleLooperClear}
          />
        )}

        {activeModule === 'synth' && (
          <SynthLabScreen
            params={synthParams}
            activePresetId={synthPresetId}
            onParamsChange={(patch) => setSynthParams((prev) => ({ ...prev, ...patch }))}
            onSelectPreset={(id) => {
              const p = SYNTH_PRESETS.find((x) => x.id === id);
              if (p) {
                setSynthPresetId(p.id);
                setSynthParams({ ...p.params });
                void initAudio().then(() => {
                  audioEngine.triggerSynthLab(53, 0.85, p.params, 0.55);
                });
                showToast(`Preset synth chargé : ${p.name}`, 'cyan');
              }
            }}
            onAuditionChord={(notes, dur = 0.75) => {
              void initAudio().then(() => {
                notes.forEach((m) => audioEngine.triggerSynthLab(m, 0.8, synthParams, dur));
              });
            }}
          />
        )}

        {activeModule === 'fx' && (
          <FxLabScreen
            modules={fxModules}
            onToggleModule={(idx) => {
              void initAudio();
              setFxModules((prev) =>
                prev.map((m, i) => (i === idx ? { ...m, enabled: !m.enabled } : m))
              );
            }}
            onUpdateModule={(idx, patch) => {
              void initAudio();
              setFxModules((prev) =>
                prev.map((m, i) => (i === idx ? { ...m, ...patch } : m))
              );
            }}
            onMoveModule={(idx, dir) => {
              setFxModules((prev) => {
                const target = idx + dir;
                if (target < 0 || target >= prev.length) return prev;
                const copy = [...prev];
                const tmp = copy[idx];
                copy[idx] = copy[target];
                copy[target] = tmp;
                return copy;
              });
              showToast('Chaîne FX réordonnée en temps réel.', 'uv');
            }}
            onResetAll={() =>
              setFxModules((prev) => prev.map((m) => ({ ...m, enabled: false })))
            }
            onRandomizeChain={() => {
              void initAudio();
              setFxModules((prev) =>
                prev.map((m) => ({
                  ...m,
                  enabled: Math.random() < 0.55,
                  mix: Number((0.25 + Math.random() * 0.55).toFixed(2)),
                  p1: Number((0.2 + Math.random() * 0.65).toFixed(2)),
                  p2: Number((0.2 + Math.random() * 0.6).toFixed(2)),
                }))
              );
              showToast('SONIC ALCHEMY — chaîne FX mutée.', 'uv');
            }}
          />
        )}

        {activeModule === 'granular' && (
          <GranularScreen
            samples={samples}
            params={granularParams}
            grainsRef={grainsRef}
            onParamsChange={(patch) => {
              void initAudio().then(() => {
                setGranularParams((prev) => ({ ...prev, ...patch }));
              });
            }}
            onSelectSample={(id) => {
              void initAudio().then((built) => {
                const pool = built.length > 0 ? built : samples;
                const s = pool.find((x) => x.id === id);
                setGranularParams((prev) => ({ ...prev, sampleId: id }));
                if (s) audioEngine.updateGranular({ ...granularParams, sampleId: id }, s.buffer);
              });
            }}
          />
        )}

        {activeModule === 'mix' && (
          <MixScreen
            channels={mixerChannels}
            masterVolume={masterVolume}
            vuLeft={audioTelemetry.rmsLeft}
            vuRight={audioTelemetry.rmsRight}
            peakLeft={audioTelemetry.peakLeft}
            peakRight={audioTelemetry.peakRight}
            clipLeft={audioTelemetry.clipLeft}
            clipRight={audioTelemetry.clipRight}
            onUpdateChannel={(id: MixerBusId, patch) =>
              setMixerChannels((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)))
            }
            onMasterVolumeChange={setMasterVolume}
            onResetMixer={() => {
              setMixerChannels(INITIAL_MIXER_CHANNELS);
              setMasterVolume(0.85);
              showToast('Console réinitialisée à 0 dB.', 'cyan');
            }}
            onExportWav={() => {
              showToast('Rendu offline 8 mesures en cours…', 'amber');
              void renderArrangementOffline({
                bpm,
                swing,
                patternLength,
                bank: activeBank,
                studioRows,
                songMode,
                mixerChannels,
                masterVolume,
                bars: 8,
                sampleRate: audioEngine.ctx?.sampleRate ?? 48000,
              }).then((rendered) => {
                downloadAudioBufferAsWav(rendered, `${projectName}_8bars_master`);
                showToast(`Bounce offline réussi (${rendered.duration.toFixed(1)}s, 16-bit WAV).`, 'cyan');
              });
            }}
          />
        )}

        {activeModule === 'live' && (
          <LiveScreen
            banks={beatBanks}
            activeBankId={activeBankId}
            isPlaying={isPlaying}
            granularActive={granularParams.active}
            granularFreeze={granularParams.freeze}
            macros={liveMacros}
            onLaunchBank={(id) => {
              void initAudio().then(() => {
                setActiveBankId(id);
                setIsPlaying(true);
                showToast(`SCENE ${id} lancée.`, 'cyan');
              });
            }}
            onStopAll={() => {
              setIsPlaying(false);
              setGranularParams((p) => ({ ...p, active: false }));
              loopSlots.forEach((sl) => audioEngine.stopLoopSlot(sl.index));
              audioEngine.deckA?.setPlaying(false);
              audioEngine.deckB?.setPlaying(false);
              showToast('Arrêt général exécuté.', 'amber');
            }}
            onTriggerChord={(_label, notes) => {
              void initAudio().then(() => {
                notes.forEach((m) => audioEngine.triggerSynthLab(m, 0.85, synthParams, 0.85));
              });
            }}
            onTriggerSlicePad={(idx) => void triggerSlice(idx)}
            onToggleGranular={() => {
              void initAudio().then(() =>
                setGranularParams((p) => ({ ...p, active: !p.active }))
              );
            }}
            onToggleFreeze={() => setGranularParams((p) => ({ ...p, freeze: !p.freeze }))}
            onInfiniteGroove={() => {
              updateActiveBank((b) => ({ ...b, tracks: mutateInfiniteGroove(b.tracks, 0.65) }));
              showToast('LIVE MUTATION — Infinite Groove appliqué.', 'amber');
            }}
            onSonicAlchemy={() => {
              void initAudio();
              setFxModules((prev) =>
                prev.map((m) => ({
                  ...m,
                  enabled: Math.random() < 0.55,
                  mix: Number((0.25 + Math.random() * 0.55).toFixed(2)),
                  p1: Number((0.2 + Math.random() * 0.65).toFixed(2)),
                }))
              );
              showToast('SONIC ALCHEMY — FX Rack muté en live.', 'uv');
            }}
            onMacroChange={(key, value) => {
              void initAudio();
              setLiveMacros((prev) => ({ ...prev, [key]: value }));
              if (key === 'filter') {
                setFxModules((prev) =>
                  prev.map((m) => (m.id === 'filter' ? { ...m, enabled: value < 0.98, p1: value, mix: 1 } : m))
                );
              } else if (key === 'drive') {
                audioEngine.setMasterDrive(value * 0.85);
                setFxModules((prev) =>
                  prev.map((m) => (m.id === 'drive' ? { ...m, enabled: value > 0.03, p1: value, mix: Math.min(1, value) } : m))
                );
              } else if (key === 'space') {
                audioEngine.setGlobalFxSends(value * 0.65, value * 0.72);
              } else if (key === 'grit') {
                setFxModules((prev) =>
                  prev.map((m) => (m.id === 'bitcrush' ? { ...m, enabled: value > 0.03, p1: value, mix: Math.min(1, value) } : m))
                );
              }
            }}
          />
        )}

        {activeModule === 'studio' && (
          <StudioScreen
            rows={studioRows}
            songMode={songMode}
            currentBar={currentBar}
            isPlaying={isPlaying}
            bpm={bpm}
            onToggleSongMode={() => {
              setSongMode((v) => !v);
              showToast(!songMode ? 'MODE SONG activé (arrangement 8 mesures).' : 'Retour MODE PATTERN.', 'amber');
            }}
            onTogglePlay={() => void initAudio().then(() => setIsPlaying((p) => !p))}
            onToggleBar={(trackId, barIdx) =>
              setStudioRows((prev) =>
                prev.map((r) =>
                  r.id === trackId
                    ? { ...r, bars: r.bars.map((v, i) => (i === barIdx ? !v : v)) }
                    : r
                )
              )
            }
            onExportProjectJson={() => {
              const payload = {
                schema: 'sonic-lab-project/v1',
                name: projectName,
                bpm,
                musicalKey,
                timeSig,
                exportedAt: new Date().toISOString(),
                beatBanks,
                studioRows,
                synthPresetId,
                synthParams,
                fxModules,
                mixerChannels,
                granularParams,
              };
              const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
              downloadBlob(blob, `${projectName.replace(/[^a-zA-Z0-9-_]+/g, '_')}.slp.json`);
              showToast('Projet exporté en .slp.json.', 'cyan');
            }}
            onImportProjectJson={() => projectImportRef.current?.click()}
            onExportWav={() => {
              showToast('Rendu offline 8 mesures en cours…', 'amber');
              void renderArrangementOffline({
                bpm,
                swing,
                patternLength,
                bank: activeBank,
                studioRows,
                songMode,
                mixerChannels,
                masterVolume,
                bars: 8,
                sampleRate: audioEngine.ctx?.sampleRate ?? 48000,
              }).then((rendered) => {
                downloadAudioBufferAsWav(rendered, `${projectName}_arrangement_8bars`);
                showToast(`Bounce offline réussi (${rendered.duration.toFixed(1)}s, 16-bit WAV).`, 'cyan');
              });
            }}
          />
        )}

        {activeModule === 'library' && (
          <LibraryScreen
            samples={samples}
            onAudition={async (s) => {
              await initAudio();
              audioEngine.triggerSampleSlice({
                buffer: s.buffer,
                startNorm: 0,
                endNorm: 1,
                params: { ...DEFAULT_PARAMS, release: 0.1 },
                velocity: 0.85,
              });
            }}
            onLoadSampler={async (id) => {
              const built = await initAudio();
              const s = (built.length > 0 ? built : samples).find((x) => x.id === id);
              if (s) {
                setActiveSampleId(s.id);
                applySlicesForSample(s);
              }
              setActiveModule('sampler');
            }}
            onLoadGranular={async (id) => {
              const built = await initAudio();
              const s = (built.length > 0 ? built : samples).find((x) => x.id === id);
              setGranularParams((p) => ({ ...p, sampleId: id, active: true }));
              if (s) audioEngine.updateGranular({ ...granularParams, sampleId: id, active: true }, s.buffer);
              setActiveModule('granular');
            }}
            onLoadDeck={async (id, deck) => {
              await initAudio();
              updateDeck(deck, { sampleId: id });
              setActiveModule('scratch');
            }}
            onDownloadWav={(s) => {
              downloadAudioBufferAsWav(s.buffer, s.name);
              showToast(`${s.name}.wav téléchargé.`, 'cyan');
            }}
            onImportFile={() => fileInputRef.current?.click()}
          />
        )}
      </main>

      {/* ── D. CONTEXTUAL INSPECTOR ────────────────────────────────────── */}
      <ContextualInspector
        open={inspectorOpen}
        activeModule={activeModule}
        activeSample={activeSample}
        samplerParams={samplerParams}
        selectedDrumTrack={selectedDrumTrack}
        deckA={deckA}
        deckB={deckB}
        onParamsChange={updateSamplerParams}
        onUpdateDrumTrack={(patch) =>
          updateActiveBank((b) => ({
            ...b,
            tracks: b.tracks.map((tr, i) => (i === selectedDrumIdx ? { ...tr, ...patch } : tr)),
          }))
        }
        onUpdateDeck={updateDeck}
        onClose={() => setInspectorOpen(false)}
      />

      {/* ── VIRTUAL KEYBOARD DRAWER ────────────────────────────────────── */}
      <VirtualKeyboard
        visible={keyboardVisible}
        layout={keyboardLayout}
        octave={keyboardOctave}
        velocity={keyboardVelocity}
        chordMode={chordMode}
        arpEnabled={arpEnabled}
        arpDivision={arpDivision}
        activeNotes={activeNotes}
        onLayoutChange={setKeyboardLayout}
        onOctaveChange={setKeyboardOctave}
        onVelocityChange={setKeyboardVelocity}
        onChordChange={setChordMode}
        onArpToggle={() => setArpEnabled((v) => !v)}
        onArpDivisionChange={setArpDivision}
        onNoteOn={handleNoteOn}
        onNoteOff={handleNoteOff}
        onClose={() => setKeyboardVisible(false)}
      />

      {/* ── E. BOTTOM TELEMETRY STATUS BAR ─────────────────────────────── */}
      <footer className="statusbar">
        <div className="status-group">
          <span className="status-pill">
            <span className={`led ${audioTelemetry.state === 'running' ? 'ok' : 'amber'}`} />
            AUDIO {audioTelemetry.state === 'running' ? `${(audioTelemetry.sampleRate / 1000).toFixed(1)} kHz` : 'STANDBY'}
          </span>
          <span className="status-pill">
            LATENCE {audioTelemetry.state === 'running' ? `${audioTelemetry.latencyMs} ms` : '—'}
          </span>
          <span className="status-pill">
            CPU {audioTelemetry.cpuLoadPct}%
          </span>
          <span className="status-pill">
            <span className={`led ${midiDevices.length > 0 ? 'cyan' : ''}`} />
            MIDI {midiDevices.length > 0 ? midiDevices[0].name : '0 périphérique'}
          </span>
        </div>

        <div className="status-group">
          <span style={{ color: isPlaying ? 'var(--accent-cyan)' : 'var(--ink-muted)' }}>
            {isPlaying
              ? `LECTURE · PAS ${String(currentStep + 1).padStart(2, '0')}/${activeModule === 'beat' ? patternLength : 16}`
              : 'ARRÊT'}
          </span>
          <span style={{ color: 'var(--ink-muted)' }}>
            SAUVEGARDE {savedAt}
          </span>
        </div>
      </footer>

      {/* ── V5 SONIC INTELLIGENCE & SONIC ALCHEMY DRAWER ───────────────── */}
      <SonicIntelligenceDrawer
        open={intelOpen}
        samples={samples}
        plans={intelPlans}
        onClose={() => setIntelOpen(false)}
        onSubmitPrompt={(prompt) => {
          const plan = interpretCreativePrompt(prompt, {
            bpm,
            activeBank,
            synthParams,
            fxModules,
            granularParams,
          });
          setIntelPlans((prev) => [plan, ...prev].slice(0, 12));
          void applyIntelligencePlan(plan);
        }}
        onApplyPlan={(plan) => void applyIntelligencePlan(plan)}
        onRunAlchemy={(a, b, morph, mode) => void handleRunAlchemy(a, b, morph, mode)}
      />

      {/* ── MODALS ─────────────────────────────────────────────────────── */}
      <PreferencesModal
        open={modalMode !== null}
        mode={modalMode ?? 'preferences'}
        audioTelemetry={audioTelemetry}
        midiDevices={midiDevices}
        midiStatus={midiStatus}
        keyboardLayout={keyboardLayout}
        reducedMotion={reducedMotion}
        onClose={() => setModalMode(null)}
        onInitAudio={() => void initAudio()}
        onScanMidi={scanMidi}
        onOpenKeyboard={() => setKeyboardVisible(true)}
        onLayoutChange={setKeyboardLayout}
        onReducedMotionChange={setReducedMotion}
        onCreateProject={() => void handleStartIdea('sample')}
      />

      {/* ── DISCRETE TOAST NOTIFICATION ────────────────────────────────── */}
      {toast && (
        <div className={`toast ${toast.tone}`}>
          <span className={`led ${toast.tone === 'cyan' ? 'cyan' : toast.tone === 'amber' ? 'amber' : toast.tone === 'alert' ? 'alert' : ''}`} />
          {toast.text}
        </div>
      )}
    </div>
  );
}

export default App;
