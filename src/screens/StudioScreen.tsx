import React from 'react';
import type { StudioRow, StudioTrackId } from '../types/sonic';
import { IconPlay, IconStop, IconUpload } from '../components/Icons';

interface StudioScreenProps {
  rows: StudioRow[];
  songMode: boolean;
  currentBar: number;
  isPlaying: boolean;
  bpm: number;
  onToggleSongMode: () => void;
  onTogglePlay: () => void;
  onToggleBar: (trackId: StudioTrackId, barIndex: number) => void;
  onExportProjectJson: () => void;
  onImportProjectJson: () => void;
  onExportWav: () => void;
}

export const StudioScreen: React.FC<StudioScreenProps> = ({
  rows,
  songMode,
  currentBar,
  isPlaying,
  bpm,
  onToggleSongMode,
  onTogglePlay,
  onToggleBar,
  onExportProjectJson,
  onImportProjectJson,
  onExportWav,
}) => {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', padding: '12px 14px', gap: 12, minHeight: 0 }}>
      <div
        className="panel"
        style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 12px', flexWrap: 'wrap', gap: 8 }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="micro-label" style={{ color: 'var(--accent-cyan)', letterSpacing: '0.16em' }}>
            STUDIO · ARRANGEMENT 8 MESURES
          </span>
          <button
            className={`hw-btn ${songMode ? 'active-amber' : ''}`}
            onClick={onToggleSongMode}
            title="Activer la lecture de l’arrangement 8 mesures"
          >
            MODE {songMode ? 'SONG' : 'PATTERN'}
          </button>
          <button className={`hw-btn ${isPlaying ? 'active-cyan' : 'primary'}`} onClick={onTogglePlay}>
            {isPlaying ? <IconStop size={10} /> : <IconPlay size={11} />}
            {isPlaying ? 'STOP' : 'PLAY'}
          </button>
        </div>

        <div style={{ display: 'flex', gap: 6 }}>
          <button className="hw-btn" onClick={onImportProjectJson}>
            Import .slp.json
          </button>
          <button className="hw-btn" onClick={onExportProjectJson}>
            Export .slp.json
          </button>
          <button className="hw-btn primary" onClick={onExportWav}>
            <IconUpload size={12} /> Export .WAV
          </button>
        </div>
      </div>

      {/* Multitrack Timeline Grid */}
      <section className="panel" style={{ flex: 1, padding: 14, display: 'flex', flexDirection: 'column', gap: 8, overflowX: 'auto' }}>
        {/* Bar Ruler */}
        <div style={{ display: 'grid', gridTemplateColumns: '170px repeat(8, minmax(76px, 1fr))', gap: 6, alignItems: 'center' }}>
          <div className="mono" style={{ fontSize: 10, color: 'var(--ink-muted)' }}>
            PISTE / {bpm} BPM
          </div>
          {Array.from({ length: 8 }, (_, b) => {
            const active = isPlaying && currentBar === b;
            return (
              <div
                key={b}
                className="mono"
                style={{
                  fontSize: 10,
                  padding: '4px 8px',
                  borderRadius: 2,
                  background: active ? 'rgba(245,166,35,0.2)' : '#0A0D12',
                  border: active ? '1px solid #F5A623' : '1px solid var(--border-subtle)',
                  color: active ? '#F5A623' : 'var(--ink-titanium)',
                }}
              >
                BAR {b + 1}
              </div>
            );
          })}
        </div>

        {/* Instrument Tracks */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1, justifyContent: 'center' }}>
          {rows.map((row) => (
            <div
              key={row.id}
              style={{
                display: 'grid',
                gridTemplateColumns: '170px repeat(8, minmax(76px, 1fr))',
                gap: 6,
                alignItems: 'center',
              }}
            >
              <div
                className="panel-well"
                style={{
                  padding: '12px 10px',
                  borderLeft: `3px solid ${row.color}`,
                  height: 68,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                }}
              >
                <div className="mono" style={{ fontSize: 11, fontWeight: 700, color: 'var(--ink-pure)' }}>
                  {row.label}
                </div>
                <div className="mono" style={{ fontSize: 9, color: row.color, marginTop: 2 }}>
                  {row.variantLabel}
                </div>
              </div>

              {row.bars.map((on, bIdx) => {
                const isPlay = isPlaying && currentBar === bIdx;
                return (
                  <button
                    key={bIdx}
                    onClick={() => onToggleBar(row.id, bIdx)}
                    style={{
                      height: 68,
                      borderRadius: 4,
                      padding: 6,
                      textAlign: 'left',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      background: on
                        ? isPlay
                          ? `${row.color}38`
                          : `${row.color}20`
                        : '#07090C',
                      border: on
                        ? isPlay
                          ? `1px solid #F5A623`
                          : `1px solid ${row.color}AA`
                        : isPlay
                          ? '1px solid rgba(245,166,35,0.45)'
                          : '1px solid var(--border-subtle)',
                    }}
                  >
                    {on && (
                      <>
                        <span className="mono" style={{ fontSize: 8.5, color: row.color, fontWeight: 600 }}>
                          {row.variantLabel}
                        </span>
                        {/* Minimal rhythmic block indicator */}
                        <div style={{ display: 'flex', gap: 2, alignItems: 'end', height: 22 }}>
                          {[0.55, 0.9, 0.45, 0.8, 0.65, 1, 0.5, 0.75].map((h, i) => (
                            <div
                              key={i}
                              style={{
                                flex: 1,
                                height: `${Math.round(h * 100)}%`,
                                background: row.color,
                                opacity: 0.72,
                                borderRadius: 1,
                              }}
                            />
                          ))}
                        </div>
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </div>

        <div className="panel-well" style={{ padding: '8px 12px', fontSize: 11, color: 'var(--ink-titanium)' }}>
          Activez <strong style={{ color: 'var(--accent-amber)' }}>MODE SONG</strong> puis lancez la lecture pour que l’arrangement déclenche automatiquement chaque piste (Drums, Sampler, Synth, Granular) mesure par mesure.
        </div>
      </section>
    </div>
  );
};
