import React, { useMemo, useState } from 'react';
import type { SampleItem } from '../types/sonic';
import { formatTime } from '../audio/dsp';
import { IconPlay, IconUpload } from '../components/Icons';

interface LibraryScreenProps {
  samples: SampleItem[];
  onAudition: (s: SampleItem) => void;
  onLoadSampler: (id: string) => void;
  onLoadGranular: (id: string) => void;
  onLoadDeck: (id: string, deck: 'A' | 'B') => void;
  onDownloadWav: (s: SampleItem) => void;
  onImportFile: () => void;
}

const CATEGORIES = ['all', 'break', 'synth', 'vocal', 'perc', 'bass', 'user', 'resampled'] as const;

export const LibraryScreen: React.FC<LibraryScreenProps> = ({
  samples,
  onAudition,
  onLoadSampler,
  onLoadGranular,
  onLoadDeck,
  onDownloadWav,
  onImportFile,
}) => {
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState<(typeof CATEGORIES)[number]>('all');

  const filtered = useMemo(
    () =>
      samples.filter((s) => {
        const matchCat = cat === 'all' || s.category === cat;
        const matchQ =
          !query.trim() ||
          s.name.toLowerCase().includes(query.toLowerCase()) ||
          s.key.toLowerCase().includes(query.toLowerCase());
        return matchCat && matchQ;
      }),
    [samples, query, cat]
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', padding: '12px 14px', gap: 10, minHeight: 0 }}>
      <div
        className="panel"
        style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, padding: '8px 12px', flexWrap: 'wrap' }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="micro-label" style={{ color: '#2EE58A', letterSpacing: '0.16em' }}>
            LIBRARY · SAMPLE DNA VAULT ({filtered.length})
          </span>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher par nom ou tonalité…"
            style={{
              height: 26,
              width: 220,
              padding: '0 9px',
              borderRadius: 3,
              background: '#060709',
              border: '1px solid var(--border-hairline)',
              fontSize: 11,
              color: 'var(--ink-pure)',
              outline: 'none',
            }}
          />
        </div>

        <button className="hw-btn primary" onClick={onImportFile}>
          <IconUpload size={12} /> Importer audio
        </button>
      </div>

      {/* Category Filter Row */}
      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
        {CATEGORIES.map((c) => (
          <button
            key={c}
            className={`hw-btn ${cat === c ? 'active-cyan' : ''}`}
            style={{ height: 24, padding: '0 10px', fontSize: 9.5, textTransform: 'uppercase' }}
            onClick={() => setCat(c)}
          >
            {c}
          </button>
        ))}
      </div>

      {/* Table */}
      <section className="panel" style={{ flex: 1, overflowY: 'auto' }}>
        {filtered.length === 0 ? (
          <div style={{ padding: 24, color: 'var(--ink-muted)', textAlign: 'center' }}>
            Aucun sample trouvé pour ce filtre.
          </div>
        ) : (
          filtered.map((s, idx) => (
            <div
              key={s.id}
              style={{
                display: 'grid',
                gridTemplateColumns: '32px minmax(160px, 1.4fr) 128px 66px 66px 76px 268px',
                alignItems: 'center',
                gap: 10,
                padding: '10px 14px',
                borderBottom: idx < filtered.length - 1 ? '1px solid var(--border-subtle)' : 'none',
              }}
            >
              <button
                className="hw-btn icon-only"
                style={{ width: 26, height: 26, color: s.color }}
                onClick={() => onAudition(s)}
              >
                <IconPlay size={10} />
              </button>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 12.5, fontWeight: 500 }}>{s.name}</div>
                <div className="mono" style={{ fontSize: 9, color: 'var(--ink-muted)', textTransform: 'uppercase' }}>
                  {s.category} · {s.dna.spectralCentroidHz} Hz · RMS {s.dna.rmsDb} dB
                </div>
              </div>
              <svg width="118" height="24" viewBox="0 0 118 24" aria-hidden="true">
                {s.dna.waveformPeaks
                  .filter((_, i) => i % 8 === 0)
                  .map((pk, i) => {
                    const h = Math.max(2, pk * 20);
                    return <rect key={i} x={i * 3.6} y={12 - h / 2} width="2.2" height={h} fill={s.color} fillOpacity={0.8} />;
                  })}
              </svg>
              <span className="mono" style={{ fontSize: 10.5 }}>{s.bpm} BPM</span>
              <span className="mono" style={{ fontSize: 10.5, color: 'var(--accent-cyan)' }}>{s.key}</span>
              <span className="mono" style={{ fontSize: 10, color: 'var(--ink-titanium)' }}>{formatTime(s.durationSec).slice(3)}</span>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 4 }}>
                <button className="hw-btn" style={{ height: 23, padding: '0 7px', fontSize: 9.5 }} onClick={() => onLoadSampler(s.id)}>Sampler</button>
                <button className="hw-btn" style={{ height: 23, padding: '0 7px', fontSize: 9.5, color: '#C2B2FF' }} onClick={() => onLoadGranular(s.id)}>Grain</button>
                <button className="hw-btn" style={{ height: 23, padding: '0 6px', fontSize: 9.5, color: '#2CE5D8' }} onClick={() => onLoadDeck(s.id, 'A')}>A</button>
                <button className="hw-btn" style={{ height: 23, padding: '0 6px', fontSize: 9.5, color: '#7AD7FF' }} onClick={() => onLoadDeck(s.id, 'B')}>B</button>
                <button className="hw-btn" style={{ height: 23, padding: '0 6px', fontSize: 9.5 }} onClick={() => onDownloadWav(s)} title="Télécharger en WAV 16-bit">.WAV</button>
              </div>
            </div>
          ))
        )}
      </section>
    </div>
  );
};
