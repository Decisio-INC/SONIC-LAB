import type {
  BeatBank,
  FxModuleState,
  GranularParams,
  PianoNote,
  SynthParams,
} from '../types/sonic';
import { SYNTH_PRESETS } from './synthEngine';
import { mutateInfiniteGroove } from './presetsV2';

export interface IntelligenceContext {
  bpm: number;
  activeBank: BeatBank;
  synthParams: SynthParams;
  fxModules: FxModuleState[];
  granularParams: GranularParams;
}

export interface IntelligenceAction {
  summary: string[];
  bpm?: number;
  swing?: number;
  bankId?: 'A' | 'B' | 'C' | 'D';
  mutatedTracks?: BeatBank['tracks'];
  pianoNotes?: PianoNote[];
  synthPresetId?: string;
  synthPatch?: Partial<SynthParams>;
  fxModules?: FxModuleState[];
  granularPatch?: Partial<GranularParams>;
  navigateTo?: 'sampler' | 'beat' | 'synth' | 'fx' | 'granular' | 'live' | 'scratch';
  startPlayback?: boolean;
}

export interface IntelligencePlan {
  id: string;
  prompt: string;
  reply: string;
  actions: IntelligenceAction;
  createdAt: string;
}

export const QUICK_PROMPTS = [
  'Groove techno plus sombre à 132 BPM',
  'Pad FM ambient avec espace et freeze granulaire',
  'Mute les hats et ajoute du drive',
  'Crée une progression Fm9 hypnotique',
  'Passe en breakbeat rapide avec ratchets',
  'Texture industrielle bitcrush & mutation',
  'Remets le rack FX à zéro et calme le groove',
];

function extractBpm(text: string): number | undefined {
  const match = text.match(/(\d{2,3})\s*bpm/i) || text.match(/\b(7\d|8\d|9\d|1\d\d)\b/);
  if (!match) return undefined;
  const val = parseInt(match[1], 10);
  return val >= 60 && val <= 190 ? val : undefined;
}

/**
 * 100% local deterministic SONIC INTELLIGENCE planner.
 * No external API key required — every suggestion executes genuine DSP changes.
 */
export function interpretCreativePrompt(rawPrompt: string, ctx: IntelligenceContext): IntelligencePlan {
  const p = rawPrompt.trim().toLowerCase();
  const action: IntelligenceAction = { summary: [] };
  const notes: string[] = [];

  const parsedBpm = extractBpm(p);
  if (parsedBpm) {
    action.bpm = parsedBpm;
    action.summary.push(`BPM → ${parsedBpm}`);
  }

  // 1. Reset / clean
  if (/reset|zéro|zero|nettoie|clean|calme|stop fx|bypass/.test(p)) {
    action.fxModules = ctx.fxModules.map((m) => ({ ...m, enabled: false }));
    action.granularPatch = { active: false, freeze: false };
    action.synthPatch = { drive: 0.08, filterCutoff: 4200 };
    action.summary.push('FX Rack bypassé', 'Granular arrêté', 'Drive ramené à 8%');
    notes.push('J’ai nettoyé la chaîne de traitement et apaisé la texture pour repartir sur une base lisible.');
  }

  // 2. Dark techno
  if (/techno|sombre|dark|nocturne|club|hypnoti/.test(p)) {
    if (!action.bpm) {
      action.bpm = 132;
      action.summary.push('BPM → 132');
    }
    action.bankId = 'A';
    action.synthPresetId = 'nocturne-bass';
    action.synthPatch = {
      ...SYNTH_PRESETS[0].params,
      filterCutoff: 460,
      drive: 0.44,
    };
    action.fxModules = ctx.fxModules.map((m) =>
      m.id === 'drive'
        ? { ...m, enabled: true, p1: 0.48, mix: 0.55 }
        : m.id === 'delay'
          ? { ...m, enabled: true, p1: 0.34, p2: 0.46, mix: 0.32 }
          : m
    );
    action.startPlayback = true;
    action.summary.push('Bank A (Techno)', 'Synth Nocturne Bass sombre', 'Drive + Echo ON');
    notes.push('Orientation techno sombre enclenchée : filtre bas, saturation analogique et écho court pour l’espace.');
  }

  // 3. Ambient / Space / Pad / Granular
  if (/ambient|espace|space|reverb|pad|drone|freeze|nappe|texture|éthéré|ethere/.test(p)) {
    const padPreset = SYNTH_PRESETS.find((x) => x.id === 'obsidian-pad') ?? SYNTH_PRESETS[1];
    action.synthPresetId = padPreset.id;
    action.synthPatch = { ...padPreset.params, attack: 0.45, release: 1.6 };
    action.granularPatch = { active: true, freeze: true, spray: 0.16, grainSizeMs: 220, reverbSend: 0.72, reverseProb: 0.45 };
    action.fxModules = (action.fxModules ?? ctx.fxModules).map((m) =>
      m.id === 'chorus'
        ? { ...m, enabled: true, mix: 0.62, p1: 0.22, p2: 0.6 }
        : m.id === 'delay'
          ? { ...m, enabled: true, mix: 0.48, p1: 0.58, p2: 0.62 }
          : m
    );
    action.navigateTo = 'granular';
    action.summary.push('Obsidian Pad chargé', 'Granular FREEZE ON', 'Chorus + Echo spatialisés');
    notes.push('J’ai figé la matière granulaire en drone infini avec des grains inversés et ouvert l’espace stéréo.');
  }

  // 4. Breakbeat / Fast / Ratchets / Groove mutation
  if (/break|jungle|rapide|fast|ratchet|variation|groove|bouge|mutant|idm/.test(p)) {
    if (!action.bpm && /break|rapide|fast|jungle/.test(p)) {
      action.bpm = 138;
      action.summary.push('BPM → 138');
    }
    action.bankId = /idm/.test(p) ? 'D' : 'B';
    action.swing = 0.28;
    action.mutatedTracks = mutateInfiniteGroove(ctx.activeBank.tracks, 0.72);
    action.startPlayback = true;
    action.summary.push('Swing → 28%', 'Infinite Groove (72%)', `Bank ${action.bankId}`);
    notes.push('Nouveau groove syncopé avec micro-ratchets et swing accentué, en gardant l’ancre rythmique solide.');
  }

  // 5. Mute hats
  if (/mute.*hat|coupe.*hat|sans.*hat|no.*hat/.test(p)) {
    const baseTracks = action.mutatedTracks ?? ctx.activeBank.tracks;
    action.mutatedTracks = baseTracks.map((tr) =>
      tr.voice === 'ch' || tr.voice === 'oh' ? { ...tr, muted: true } : tr
    );
    action.summary.push('CH & OH coupés (Mute)');
    notes.push('Charleys fermés et ouverts mis en sourdine pour aérer le haut du spectre.');
  }

  // 6. Drive / Acid / Industrial / Bitcrush / Aggressive
  if (/drive|saturat|acid|agressif|industriel|industrial|bitcrush|crush|sale|lofi|lo-fi|grit|destroy/.test(p)) {
    action.fxModules = (action.fxModules ?? ctx.fxModules).map((m) =>
      m.id === 'drive'
        ? { ...m, enabled: true, p1: 0.72, mix: 0.68 }
        : m.id === 'bitcrush'
          ? { ...m, enabled: true, p1: 0.52, mix: 0.42 }
          : m
    );
    if (/acid/.test(p)) {
      const acid = SYNTH_PRESETS.find((x) => x.id === 'acid-stab') ?? SYNTH_PRESETS[3];
      action.synthPresetId = acid.id;
      action.synthPatch = { ...acid.params };
      action.summary.push('Preset Acid Stab actif');
    }
    action.summary.push('Drive 72%', 'Bitcrush 52%');
    notes.push('Caractère plus brut et harmoniquement dense injecté via saturation analogique et quantification.');
  }

  // 7. Chord progression / Melody / Piano Roll
  if (/progression|accord|chord|mélodi|melod|fm9|basse|bass|note/.test(p)) {
    const hypnoticFm9: PianoNote[] = [
      { id: `ai-1-${Date.now()}`, midi: 41, startStep: 0, length: 3, velocity: 0.88 }, // F2
      { id: `ai-2-${Date.now()}`, midi: 48, startStep: 0, length: 4, velocity: 0.62 }, // C3
      { id: `ai-3-${Date.now()}`, midi: 56, startStep: 2, length: 2, velocity: 0.7 },  // Ab3
      { id: `ai-4-${Date.now()}`, midi: 44, startStep: 6, length: 2, velocity: 0.82 }, // Ab2
      { id: `ai-5-${Date.now()}`, midi: 51, startStep: 8, length: 3, velocity: 0.76 }, // Eb3
      { id: `ai-6-${Date.now()}`, midi: 55, startStep: 8, length: 3, velocity: 0.68 }, // G3
      { id: `ai-7-${Date.now()}`, midi: 46, startStep: 12, length: 2, velocity: 0.8 }, // Bb2
      { id: `ai-8-${Date.now()}`, midi: 53, startStep: 14, length: 2, velocity: 0.72 },// F3
    ];
    action.pianoNotes = hypnoticFm9;
    action.startPlayback = true;
    action.navigateTo = 'beat';
    action.summary.push('Progression Fm9 écrite dans Piano Roll (8 notes)');
    notes.push('J’ai composé une boucle hypnotique en Fa mineur 9 directement jouable dans le Piano Roll.');
  }

  // 8. Fallback creative twist ("Et si nous essayions autrement ?")
  if (action.summary.length === 0) {
    action.mutatedTracks = mutateInfiniteGroove(ctx.activeBank.tracks, 0.55);
    action.fxModules = ctx.fxModules.map((m) =>
      m.id === 'phaser'
        ? { ...m, enabled: true, p1: 0.38, p2: 0.62, mix: 0.45 }
        : m
    );
    action.summary.push('Infinite Groove (55%)', 'Phaser subtil ON');
    notes.push('Et si nous essayions autrement ? J’ai généré une variation rythmique subtile accompagnée d’un phaser analogique.');
  }

  return {
    id: `plan-${Date.now()}`,
    prompt: rawPrompt.trim(),
    reply: notes.join(' '),
    actions: action,
    createdAt: new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
  };
}
