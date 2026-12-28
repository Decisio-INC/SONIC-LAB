import type { AutomationLane, BeatBank, BeatStep, DrumTrack, PianoNote } from '../types/sonic';

function makeSteps(activeIndices: number[], accentIndices: number[] = [], length = 32): BeatStep[] {
  return Array.from({ length }, (_, i) => ({
    active: activeIndices.includes(i),
    velocity: accentIndices.includes(i) ? 1 : activeIndices.includes(i) ? 0.78 : 0.75,
    probability: 1,
    ratchet: 1,
    accent: accentIndices.includes(i),
  }));
}

function buildTracks(patternMap: Record<string, { on: number[]; acc?: number[] }>): DrumTrack[] {
  const base: Array<Omit<DrumTrack, 'steps'>> = [
    { id: 'kick', name: 'BD · Sub Kick', voice: 'kick', color: '#2CE5D8', muted: false, solo: false, gain: 1.0, pan: 0, pitch: 0, decay: 0.34, drive: 0.22, tone: 0.45 },
    { id: 'snare', name: 'SD · Analog', voice: 'snare', color: '#F5A623', muted: false, solo: false, gain: 0.85, pan: 0.04, pitch: 0, decay: 0.2, drive: 0.18, tone: 0.58 },
    { id: 'clap', name: 'CP · Triple', voice: 'clap', color: '#FF7B54', muted: false, solo: false, gain: 0.72, pan: -0.06, pitch: 0, decay: 0.22, drive: 0.15, tone: 0.65 },
    { id: 'ch', name: 'CH · Crisp Hat', voice: 'ch', color: '#7AD7FF', muted: false, solo: false, gain: 0.52, pan: 0.28, pitch: 0, decay: 0.075, drive: 0.06, tone: 0.72 },
    { id: 'oh', name: 'OH · Open Hat', voice: 'oh', color: '#8C6BFF', muted: false, solo: false, gain: 0.48, pan: -0.26, pitch: 1, decay: 0.32, drive: 0.05, tone: 0.68 },
    { id: 'tom', name: 'TM · Low Tom', voice: 'tom', color: '#2EE58A', muted: false, solo: false, gain: 0.72, pan: -0.18, pitch: -2, decay: 0.26, drive: 0.14, tone: 0.4 },
    { id: 'rim', name: 'RM · Wood Rim', voice: 'rim', color: '#DCE3EC', muted: false, solo: false, gain: 0.6, pan: 0.36, pitch: 2, decay: 0.06, drive: 0.08, tone: 0.52 },
    { id: 'perc', name: 'FM · Iron Perc', voice: 'perc', color: '#B49FFF', muted: false, solo: false, gain: 0.56, pan: -0.4, pitch: 3, decay: 0.19, drive: 0.28, tone: 0.6 },
  ];

  return base.map((t) => {
    const p = patternMap[t.id] ?? { on: [] };
    return { ...t, steps: makeSteps(p.on, p.acc ?? [], 32) };
  });
}

export function createInitialBeatBanks(): BeatBank[] {
  const technoTracks = buildTracks({
    kick: { on: [0, 4, 8, 12, 16, 20, 24, 28], acc: [0, 8, 16, 24] },
    snare: { on: [4, 12, 20, 28], acc: [4, 20] },
    clap: { on: [12, 28], acc: [28] },
    ch: { on: [2, 6, 10, 14, 18, 22, 26, 30, 15, 31], acc: [2, 10, 18, 26] },
    oh: { on: [2, 10, 18, 26] },
    rim: { on: [3, 9, 19, 25] },
    perc: { on: [7, 13, 21, 29] },
  });
  technoTracks[3].steps[15].ratchet = 2;
  technoTracks[3].steps[31].ratchet = 3;
  technoTracks[7].steps[29].probability = 0.65;

  const technoNotes: PianoNote[] = [
    { id: 'n1', midi: 41, startStep: 0, length: 3, velocity: 0.85 }, // F2
    { id: 'n2', midi: 41, startStep: 3, length: 1, velocity: 0.6 },
    { id: 'n3', midi: 44, startStep: 6, length: 2, velocity: 0.8 },  // Ab2
    { id: 'n4', midi: 48, startStep: 8, length: 2, velocity: 0.9 },  // C3
    { id: 'n5', midi: 46, startStep: 12, length: 2, velocity: 0.72 },// Bb2
    { id: 'n6', midi: 44, startStep: 14, length: 2, velocity: 0.65 },
    { id: 'n7', midi: 53, startStep: 0, length: 4, velocity: 0.62 }, // F3
    { id: 'n8', midi: 56, startStep: 8, length: 4, velocity: 0.68 }, // Ab3
  ];

  const breakTracks = buildTracks({
    kick: { on: [0, 6, 10, 16, 22, 26], acc: [0, 16] },
    snare: { on: [4, 7, 12, 15, 20, 23, 28, 30], acc: [4, 12, 20, 28] },
    ch: { on: [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30] },
    oh: { on: [14, 30] },
    tom: { on: [11, 27] },
    perc: { on: [5, 13, 21, 29] },
  });

  const houseTracks = buildTracks({
    kick: { on: [0, 4, 8, 12, 16, 20, 24, 28], acc: [0, 8, 16, 24] },
    clap: { on: [4, 12, 20, 28] },
    ch: { on: [0, 1, 4, 5, 8, 9, 12, 13, 16, 17, 20, 21, 24, 25, 28, 29] },
    oh: { on: [2, 6, 10, 14, 18, 22, 26, 30], acc: [2, 10, 18, 26] },
    rim: { on: [7, 11, 23, 27] },
  });

  const idmTracks = buildTracks({
    kick: { on: [0, 5, 11, 16, 21, 26, 29] },
    snare: { on: [3, 9, 14, 19, 25, 30] },
    ch: { on: [1, 2, 4, 7, 8, 10, 12, 13, 15, 17, 19, 22, 24, 27, 28, 31] },
    tom: { on: [6, 15, 23] },
    perc: { on: [2, 8, 12, 18, 24, 28] },
  });

  return [
    { id: 'A', label: 'Nocturne Techno', tracks: technoTracks, notes: technoNotes },
    { id: 'B', label: 'Breakbeat Core', tracks: breakTracks, notes: technoNotes.slice(0, 4) },
    { id: 'C', label: 'Deep Pulse', tracks: houseTracks, notes: [] },
    { id: 'D', label: 'IDM Fracture', tracks: idmTracks, notes: [] },
  ];
}

export function createInitialAutomation(): AutomationLane[] {
  return [
    {
      target: 'filterCutoff',
      label: 'FILTER CUTOFF',
      unit: 'Hz',
      enabled: false,
      points: [0.22, 0.28, 0.36, 0.52, 0.68, 0.85, 0.72, 0.55, 0.42, 0.58, 0.75, 0.9, 0.65, 0.48, 0.34, 0.25],
    },
    {
      target: 'drive',
      label: 'MASTER DRIVE',
      unit: '%',
      enabled: false,
      points: [0.1, 0.1, 0.15, 0.25, 0.4, 0.3, 0.2, 0.15, 0.1, 0.2, 0.35, 0.55, 0.6, 0.35, 0.2, 0.12],
    },
    {
      target: 'delaySend',
      label: 'DELAY SEND',
      unit: '%',
      enabled: false,
      points: [0.1, 0.1, 0.1, 0.2, 0.45, 0.25, 0.1, 0.1, 0.1, 0.15, 0.25, 0.55, 0.7, 0.35, 0.15, 0.1],
    },
    {
      target: 'reverbSend',
      label: 'REVERB SEND',
      unit: '%',
      enabled: false,
      points: [0.15, 0.18, 0.2, 0.24, 0.3, 0.38, 0.45, 0.42, 0.36, 0.28, 0.22, 0.2, 0.32, 0.48, 0.62, 0.35],
    },
  ];
}

/**
 * INFINITE GROOVE generator — keeps the anchor kick/snare identity while creating
 * musically tasteful ghost notes, hat syncopations, probability & ratchet fills.
 */
export function mutateInfiniteGroove(tracks: DrumTrack[], amount = 0.55): DrumTrack[] {
  return tracks.map((track) => {
    const isAnchor = track.voice === 'kick';
    const nextSteps = track.steps.map((step, i) => {
      const isDownbeat = i % 4 === 0;
      const isBackbeat = i % 8 === 4;

      if (isAnchor) {
        if (i === 0 || i === 16) return { ...step, active: true, accent: true, velocity: 1 };
        if (isDownbeat) return { ...step, active: Math.random() > amount * 0.18 };
        if (!step.active && Math.random() < amount * 0.12) {
          return { ...step, active: true, velocity: 0.68, probability: 0.75, ratchet: 1 as const };
        }
        return step;
      }

      if (track.voice === 'snare' && isBackbeat) {
        return { ...step, active: true, accent: true, velocity: 0.92 };
      }

      if (track.voice === 'ch' || track.voice === 'oh') {
        const shouldToggle = Math.random() < amount * 0.32;
        const active = shouldToggle ? !step.active : step.active;
        const ratchet: 1 | 2 | 3 | 4 =
          active && i % 8 === 7 && Math.random() < amount * 0.55
            ? (Math.random() < 0.5 ? 2 : 3)
            : 1;
        return {
          ...step,
          active,
          velocity: active ? 0.45 + Math.random() * 0.5 : step.velocity,
          probability: active && Math.random() < amount * 0.35 ? Number((0.45 + Math.random() * 0.5).toFixed(2)) : 1,
          ratchet,
        };
      }

      // Perc / Rim / Tom / Clap ghost mutation
      if (Math.random() < amount * 0.22) {
        const active = Math.random() < 0.38;
        return {
          ...step,
          active,
          velocity: 0.45 + Math.random() * 0.48,
          probability: active && Math.random() < 0.4 ? Number((0.5 + Math.random() * 0.45).toFixed(2)) : 1,
          ratchet: (active && i >= 12 && Math.random() < 0.25 ? 2 : 1) as 1 | 2 | 3 | 4,
        };
      }
      return step;
    });
    return { ...track, steps: nextSteps };
  });
}
