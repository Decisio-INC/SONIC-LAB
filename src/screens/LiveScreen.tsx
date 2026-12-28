import React from 'react';
import type { BeatBank } from '../types/sonic';
import { RotaryKnob } from '../components/RotaryKnob';
import { IconPlay, IconStop } from '../components/Icons';

interface LiveScreenProps {
  banks: BeatBank[];
  activeBankId: 'A' | 'B' | 'C' | 'D';
  isPlaying: boolean;
  granularActive: boolean;
  granularFreeze: boolean;
  macros: { filter: number; drive: number; space: number; grit: number };
  onLaunchBank: (id: 'A' | 'B' | 'C' | 'D') => void;
  onStopAll: () => void;
  onTriggerChord: (label: string, notes: number[]) => void;
  onTriggerSlicePad: (sliceIdx: number) => void;
  onToggleGranular: () => void;
  onToggleFreeze: () => void;
  onInfiniteGroove: () => void;
  onSonicAlchemy: () => void;
  onMacroChange: (key: 'filter' | 'drive' | 'space' | 'grit', value: number) => void;
}

export const LiveScreen: React.FC<LiveScreenProps> = ({
  banks,
  activeBankId,
  isPlaying,
  granularActive,
  granularFreeze,
  macros,
  onLaunchBank,
  onStopAll,
  onTriggerChord,
  onTriggerSlicePad,
  onToggleGranular,
  onToggleFreeze,
  onInfiniteGroove,
  onSonicAlchemy,
  onMacroChange,
}) => {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', padding: '14px 16px', gap: 12, minHeight: 0 }}>
      {/* Stage Top Strip */}
      <div className="panel" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 14px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="micro-label" style={{ color: 'var(--accent-amber)', letterSpacing: '0.18em' }}>
            LIVE PERFORMANCE MATRIX
          </span>
          <span className="editorial" style={{ fontSize: 15, color: 'var(--ink-titanium)' }}>
            Play the room. Mutate in real time.
          </span>
        </div>

        <button className="hw-btn active-alert" style={{ padding: '0 14px', height: 30 }} onClick={onStopAll}>
          <IconStop size={11} /> STOP ALL
        </button>
      </div>

      {/* Main Split: 4x4 Stage Pads | 4 Performance Macros */}
      <div style={{ flex: 1, display: 'grid', gridTemplateColumns: 'minmax(0, 1.45fr) minmax(260px, 0.55fr)', gap: 12, minHeight: 0 }}>
        {/* 4x4 Oversized Stage Pad Grid */}
        <section
          className="panel"
          style={{
            padding: 14,
            display: 'grid',
            gridTemplateColumns: 'repeat(4, 1fr)',
            gridTemplateRows: 'repeat(4, minmax(74px, 1fr))',
            gap: 10,
          }}
        >
          {/* Row 1: Beat Lab Scene Launchers */}
          {banks.map((b) => {
            const active = isPlaying && activeBankId === b.id;
            return (
              <button
                key={b.id}
                onClick={() => onLaunchBank(b.id)}
                style={{
                  borderRadius: 6,
                  padding: 12,
                  textAlign: 'left',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  background: active
                    ? 'linear-gradient(180deg, rgba(44,229,216,0.28) 0%, rgba(44,229,216,0.12) 100%)'
                    : 'linear-gradient(180deg, #1B2028 0%, #10141A 100%)',
                  border: active ? '1px solid #2CE5D8' : '1px solid rgba(44,229,216,0.3)',
                  boxShadow: active ? '0 0 22px rgba(44,229,216,0.28)' : 'var(--shadow-bevel)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}>
                  <span className="mono" style={{ fontSize: 10, color: '#2CE5D8', fontWeight: 700 }}>
                    SCENE {b.id}
                  </span>
                  <IconPlay size={11} />
                </div>
                <span style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--ink-pure)' }}>{b.label}</span>
              </button>
            );
          })}

          {/* Row 2: Synth Live Chords */}
          {[
            { label: 'SUB HIT', notes: [41], sub: 'F1 MONO' },
            { label: 'Fm7 STAB', notes: [53, 56, 60, 63], sub: 'SYNTH CHORD' },
            { label: 'Cm7 LIFT', notes: [48, 51, 55, 58], sub: 'SYNTH CHORD' },
            { label: 'Abmaj9', notes: [56, 60, 63, 67, 70], sub: 'WIDE PAD' },
          ].map((c) => (
            <button
              key={c.label}
              onPointerDown={() => onTriggerChord(c.label, c.notes)}
              style={{
                borderRadius: 6,
                padding: 12,
                textAlign: 'left',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                background: 'linear-gradient(180deg, #1B2028 0%, #10141A 100%)',
                border: '1px solid rgba(122,215,255,0.3)',
                boxShadow: 'var(--shadow-bevel)',
              }}
            >
              <span className="mono" style={{ fontSize: 9.5, color: '#7AD7FF' }}>{c.sub}</span>
              <span style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--ink-pure)' }}>{c.label}</span>
            </button>
          ))}

          {/* Row 3: Sampler Performance Slices */}
          {[0, 1, 2, 3].map((idx) => (
            <button
              key={`sl-${idx}`}
              onPointerDown={() => onTriggerSlicePad(idx)}
              style={{
                borderRadius: 6,
                padding: 12,
                textAlign: 'left',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                background: 'linear-gradient(180deg, #1B2028 0%, #10141A 100%)',
                border: '1px solid rgba(245,166,35,0.3)',
                boxShadow: 'var(--shadow-bevel)',
              }}
            >
              <span className="mono" style={{ fontSize: 9.5, color: '#F5A623' }}>SAMPLER HIT</span>
              <span style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--ink-pure)' }}>SLICE 0{idx + 1}</span>
            </button>
          ))}

          {/* Row 4: Experimental Live Mutations */}
          <button
            onClick={onToggleGranular}
            style={{
              borderRadius: 6,
              padding: 12,
              textAlign: 'left',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              background: granularActive
                ? 'rgba(140,107,255,0.28)'
                : 'linear-gradient(180deg, #1B2028 0%, #10141A 100%)',
              border: granularActive ? '1px solid #8C6BFF' : '1px solid rgba(140,107,255,0.35)',
            }}
          >
            <span className="mono" style={{ fontSize: 9.5, color: '#C2B2FF' }}>PARTICLES</span>
            <span style={{ fontSize: 13.5, fontWeight: 600 }}>{granularActive ? 'DRONE ON' : 'GRANULAR'}</span>
          </button>

          <button
            onClick={onToggleFreeze}
            style={{
              borderRadius: 6,
              padding: 12,
              textAlign: 'left',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              background: granularFreeze
                ? 'rgba(140,107,255,0.28)'
                : 'linear-gradient(180deg, #1B2028 0%, #10141A 100%)',
              border: granularFreeze ? '1px solid #8C6BFF' : '1px solid rgba(140,107,255,0.35)',
            }}
          >
            <span className="mono" style={{ fontSize: 9.5, color: '#C2B2FF' }}>TEXTURE</span>
            <span style={{ fontSize: 13.5, fontWeight: 600 }}>{granularFreeze ? 'FROZEN' : 'FREEZE'}</span>
          </button>

          <button
            onClick={onInfiniteGroove}
            style={{
              borderRadius: 6,
              padding: 12,
              textAlign: 'left',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              background: 'linear-gradient(180deg, #1B2028 0%, #10141A 100%)',
              border: '1px solid rgba(245,166,35,0.45)',
            }}
          >
            <span className="mono" style={{ fontSize: 9.5, color: '#F5A623' }}>MUTATE</span>
            <span style={{ fontSize: 13, fontWeight: 600 }}>INFINITE GROOVE</span>
          </button>

          <button
            onClick={onSonicAlchemy}
            style={{
              borderRadius: 6,
              padding: 12,
              textAlign: 'left',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              background: 'linear-gradient(180deg, #1B2028 0%, #10141A 100%)',
              border: '1px solid rgba(140,107,255,0.45)',
            }}
          >
            <span className="mono" style={{ fontSize: 9.5, color: '#C2B2FF' }}>FX RACK</span>
            <span style={{ fontSize: 13, fontWeight: 600 }}>SONIC ALCHEMY</span>
          </button>
        </section>

        {/* Right: 4 Oversized Performance Macros */}
        <section className="panel" style={{ padding: 16, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div style={{ textAlign: 'center', borderBottom: '1px solid var(--border-subtle)', paddingBottom: 8 }}>
            <div className="micro-label" style={{ color: 'var(--accent-amber)' }}>LIVE MACROS</div>
            <div className="mono" style={{ fontSize: 9.5, color: 'var(--ink-muted)', marginTop: 2 }}>
              Connectés en direct au Master FX Rack
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 18, justifyItems: 'center', margin: 'auto 0' }}>
            <RotaryKnob label="FILTER" value={macros.filter} min={0} max={1} defaultValue={1} size={64} accent="cyan" format={(v) => `${Math.round(v * 100)}%`} onChange={(v) => onMacroChange('filter', v)} />
            <RotaryKnob label="DRIVE" value={macros.drive} min={0} max={1} defaultValue={0} size={64} accent="amber" format={(v) => `${Math.round(v * 100)}%`} onChange={(v) => onMacroChange('drive', v)} />
            <RotaryKnob label="SPACE" value={macros.space} min={0} max={1} defaultValue={0.2} size={64} accent="uv" format={(v) => `${Math.round(v * 100)}%`} onChange={(v) => onMacroChange('space', v)} />
            <RotaryKnob label="GRIT" value={macros.grit} min={0} max={1} defaultValue={0} size={64} accent="ice" format={(v) => `${Math.round(v * 100)}%`} onChange={(v) => onMacroChange('grit', v)} />
          </div>

          <div className="panel-well" style={{ padding: 10, fontSize: 10.5, color: 'var(--ink-titanium)', textAlign: 'center' }}>
            Chaque macro modifie immédiatement le DSP Master sans interruption audio.
          </div>
        </section>
      </div>
    </div>
  );
};
