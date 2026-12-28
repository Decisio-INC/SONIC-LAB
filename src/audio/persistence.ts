import type {
  AutomationLane,
  BeatBank,
  FxModuleState,
  GranularParams,
  KeyboardLayout,
  MixerChannelState,
  ProjectSummary,
  SampleItem,
  StudioRow,
  SynthParams,
} from '../types/sonic';
import { analyzeSampleDNA } from './dsp';

const STATE_KEY = 'sonic-lab-state-v2';
const IDB_NAME = 'sonic-lab-samples-v1';
const IDB_STORE = 'buffers';

export interface PersistedSession {
  projectName: string;
  bpm: number;
  musicalKey: string;
  keyboardLayout: KeyboardLayout;
  reducedMotion: boolean;
  swing: number;
  patternLength: 16 | 32;
  activeBankId: 'A' | 'B' | 'C' | 'D';
  beatBanks: BeatBank[];
  automationLanes: AutomationLane[];
  studioRows: StudioRow[];
  synthPresetId: string;
  synthParams: SynthParams;
  fxModules: FxModuleState[];
  mixerChannels: MixerChannelState[];
  granularParams: GranularParams;
  recentProjects: ProjectSummary[];
}

export function saveSessionState(state: PersistedSession): void {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(state));
  } catch {
    // storage quota exceeded or private mode
  }
}

export function loadSessionState(): Partial<PersistedSession> | null {
  try {
    const raw = localStorage.getItem(STATE_KEY) ?? localStorage.getItem('sonic-lab-state-v1');
    if (!raw) return null;
    return JSON.parse(raw) as Partial<PersistedSession>;
  } catch {
    return null;
  }
}

/* ── IndexedDB AudioBuffer Vault (for user-imported & Alchemy hybrid samples) ── */

interface StoredSampleRecord {
  id: string;
  name: string;
  category: SampleItem['category'];
  key: string;
  bpm: number;
  color: string;
  source: SampleItem['source'];
  sampleRate: number;
  channels: Float32Array[];
}

function openSampleDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function persistCustomSample(sample: SampleItem): Promise<void> {
  if (sample.source === 'builtin') return;
  const db = await openSampleDb();
  if (!db) return;

  const channels: Float32Array[] = [];
  for (let ch = 0; ch < Math.min(2, sample.buffer.numberOfChannels); ch++) {
    channels.push(new Float32Array(sample.buffer.getChannelData(ch)));
  }

  const record: StoredSampleRecord = {
    id: sample.id,
    name: sample.name,
    category: sample.category,
    key: sample.key,
    bpm: sample.bpm,
    color: sample.color,
    source: sample.source,
    sampleRate: sample.buffer.sampleRate,
    channels,
  };

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function loadPersistedCustomSamples(ctx: AudioContext): Promise<SampleItem[]> {
  const db = await openSampleDb();
  if (!db) return [];

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).getAll();
      req.onsuccess = () => {
        const rows = (req.result ?? []) as StoredSampleRecord[];
        const items: SampleItem[] = [];
        for (const r of rows) {
          if (!r.channels?.length || !r.channels[0]?.length) continue;
          const buf = ctx.createBuffer(r.channels.length, r.channels[0].length, r.sampleRate || ctx.sampleRate);
          for (let ch = 0; ch < r.channels.length; ch++) {
            buf.getChannelData(ch).set(r.channels[ch]);
          }
          const dna = analyzeSampleDNA(buf, r.bpm);
          items.push({
            id: r.id,
            name: r.name,
            category: r.category,
            key: r.key,
            bpm: r.bpm,
            durationSec: dna.durationSec,
            color: r.color,
            source: r.source,
            buffer: buf,
            dna,
          });
        }
        resolve(items);
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}
