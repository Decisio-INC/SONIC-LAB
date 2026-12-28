import React from 'react';
import type { KeyboardLayout } from '../types/sonic';
import { midiNoteToName } from '../audio/dsp';

export type ChordMode = 'off' | 'maj' | 'min' | '7th' | 'sus4';

interface VirtualKeyboardProps {
  visible: boolean;
  layout: KeyboardLayout;
  octave: number;
  velocity: number;
  chordMode: ChordMode;
  arpEnabled: boolean;
  arpDivision: '1/8' | '1/16' | '1/12';
  activeNotes: Set<number>;
  onLayoutChange: (l: KeyboardLayout) => void;
  onOctaveChange: (oct: number) => void;
  onVelocityChange: (vel: number) => void;
  onChordChange: (m: ChordMode) => void;
  onArpToggle: () => void;
  onArpDivisionChange: (d: '1/8' | '1/16' | '1/12') => void;
  onNoteOn: (midiNote: number, velocity: number) => void;
  onNoteOff: (midiNote: number) => void;
  onClose: () => void;
}

export const KEYBOARD_MAP: Record<KeyboardLayout, Array<{ key: string; label: string; semi: number; sharp: boolean }>> = {
  // User-specified exact AZERTY layout: A=DO, Z=RE, E=MI, R=FA, T=SOL, Y=LA, U=SI, I=DO aigu
  AZERTY: [
    { key: 'a', label: 'A', semi: 0, sharp: false },
    { key: '2', label: '2', semi: 1, sharp: true },
    { key: 'z', label: 'Z', semi: 2, sharp: false },
    { key: '3', label: '3', semi: 3, sharp: true },
    { key: 'e', label: 'E', semi: 4, sharp: false },
    { key: 'r', label: 'R', semi: 5, sharp: false },
    { key: '5', label: '5', semi: 6, sharp: true },
    { key: 't', label: 'T', semi: 7, sharp: false },
    { key: '6', label: '6', semi: 8, sharp: true },
    { key: 'y', label: 'Y', semi: 9, sharp: false },
    { key: '7', label: '7', semi: 10, sharp: true },
    { key: 'u', label: 'U', semi: 11, sharp: false },
    { key: 'i', label: 'I', semi: 12, sharp: false },
    { key: '9', label: '9', semi: 13, sharp: true },
    { key: 'o', label: 'O', semi: 14, sharp: false },
    { key: '0', label: '0', semi: 15, sharp: true },
    { key: 'p', label: 'P', semi: 16, sharp: false },
  ],
  QWERTY: [
    { key: 'a', label: 'A', semi: 0, sharp: false },
    { key: 'w', label: 'W', semi: 1, sharp: true },
    { key: 's', label: 'S', semi: 2, sharp: false },
    { key: 'e', label: 'E', semi: 3, sharp: true },
    { key: 'd', label: 'D', semi: 4, sharp: false },
    { key: 'f', label: 'F', semi: 5, sharp: false },
    { key: 't', label: 'T', semi: 6, sharp: true },
    { key: 'g', label: 'G', semi: 7, sharp: false },
    { key: 'y', label: 'Y', semi: 8, sharp: true },
    { key: 'h', label: 'H', semi: 9, sharp: false },
    { key: 'u', label: 'U', semi: 10, sharp: true },
    { key: 'j', label: 'J', semi: 11, sharp: false },
    { key: 'k', label: 'K', semi: 12, sharp: false },
    { key: 'o', label: 'O', semi: 13, sharp: true },
    { key: 'l', label: 'L', semi: 14, sharp: false },
    { key: 'p', label: 'P', semi: 15, sharp: true },
    { key: ';', label: ';', semi: 16, sharp: false },
  ],
};

export const VirtualKeyboard: React.FC<VirtualKeyboardProps> = ({
  visible,
  layout,
  octave,
  velocity,
  chordMode,
  arpEnabled,
  arpDivision,
  activeNotes,
  onLayoutChange,
  onOctaveChange,
  onVelocityChange,
  onChordChange,
  onArpToggle,
  onArpDivisionChange,
  onNoteOn,
  onNoteOff,
  onClose,
}) => {
  if (!visible) return null;

  const baseMidi = (octave + 1) * 12; // octave 3 => C3 (48), octave 4 => C4 (60)
  const keys = KEYBOARD_MAP[layout];
  const whiteKeys = keys.filter((k) => !k.sharp);
  const blackKeys = keys.filter((k) => k.sharp);

  // Exact horizontal offset (as white-key index) for black keys
  const whiteIndexForSharp: Record<number, number> = {
    1: 0.68,
    3: 1.68,
    6: 3.68,
    8: 4.68,
    10: 5.68,
    13: 7.68,
    15: 8.68,
  };

  return (
    <div
      style={{
        gridArea: 'keyboard',
        background: 'var(--bg-obsidian)',
        borderTop: '1px solid var(--border-spec)',
        padding: '8px 14px 10px',
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        zIndex: 32,
      }}
    >
      {/* Controls strip */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="micro-label" style={{ color: 'var(--accent-cyan)' }}>
            CLAVIER MUSICAL
          </span>
          <div style={{ display: 'flex', gap: 2 }}>
            {(['AZERTY', 'QWERTY'] as KeyboardLayout[]).map((l) => (
              <button
                key={l}
                className={`hw-btn ${layout === l ? 'active-cyan' : ''}`}
                style={{ height: 22, padding: '0 8px', fontSize: 10 }}
                onClick={() => onLayoutChange(l)}
              >
                {l}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <span className="micro-label">OCT</span>
            <button
              className="hw-btn"
              style={{ height: 22, width: 22, padding: 0 }}
              onClick={() => onOctaveChange(Math.max(1, octave - 1))}
            >
              −
            </button>
            <span className="mono" style={{ fontSize: 11, minWidth: 26, textAlign: 'center' }}>
              C{octave}
            </span>
            <button
              className="hw-btn"
              style={{ height: 22, width: 22, padding: 0 }}
              onClick={() => onOctaveChange(Math.min(6, octave + 1))}
            >
              +
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span className="micro-label">VÉL</span>
            <input
              type="range"
              min={0.2}
              max={1}
              step={0.05}
              value={velocity}
              onChange={(e) => onVelocityChange(parseFloat(e.target.value))}
              style={{ width: 68, accentColor: '#2CE5D8' }}
            />
            <span className="mono" style={{ fontSize: 10, width: 32 }}>
              {Math.round(velocity * 127)}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
            <span className="micro-label" style={{ marginRight: 3 }}>CHORD</span>
            {(['off', 'maj', 'min', '7th', 'sus4'] as ChordMode[]).map((m) => (
              <button
                key={m}
                className={`hw-btn ${chordMode === m ? 'active-amber' : ''}`}
                style={{ height: 22, padding: '0 7px', fontSize: 9.5, textTransform: 'uppercase' }}
                onClick={() => onChordChange(m)}
              >
                {m === 'off' ? 'MONO' : m}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
            <button
              className={`hw-btn ${arpEnabled ? 'active-uv' : ''}`}
              style={{ height: 22, padding: '0 9px', fontSize: 9.5 }}
              onClick={onArpToggle}
            >
              ARP {arpEnabled ? 'ON' : 'OFF'}
            </button>
            {arpEnabled && (
              <select
                value={arpDivision}
                onChange={(e) => onArpDivisionChange(e.target.value as '1/8' | '1/16' | '1/12')}
                className="mono"
                style={{
                  height: 22,
                  background: '#07090B',
                  border: '1px solid var(--border-hairline)',
                  borderRadius: 2,
                  padding: '0 6px',
                  fontSize: 10,
                }}
              >
                <option value="1/8">1/8</option>
                <option value="1/16">1/16</option>
                <option value="1/12">1/12T</option>
              </select>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="micro-label" style={{ color: 'var(--ink-muted)' }}>
            Polyphonique · Focus clavier actif (raccourcis isolés)
          </span>
          <button
            className="hw-btn"
            style={{ height: 22, padding: '0 8px', fontSize: 10 }}
            onClick={onClose}
          >
            Masquer
          </button>
        </div>
      </div>

      {/* Piano bed */}
      <div
        style={{
          position: 'relative',
          height: 82,
          display: 'flex',
          background: '#050608',
          border: '1px solid var(--border-hairline)',
          borderRadius: 3,
          padding: 3,
          gap: 2,
        }}
      >
        {whiteKeys.map((k) => {
          const midi = baseMidi + k.semi;
          const active = activeNotes.has(midi);
          return (
            <button
              key={k.key}
              onPointerDown={(e) => {
                e.preventDefault();
                onNoteOn(midi, velocity);
              }}
              onPointerUp={() => onNoteOff(midi)}
              onPointerLeave={() => active && onNoteOff(midi)}
              style={{
                flex: 1,
                height: '100%',
                borderRadius: '0 0 3px 3px',
                background: active
                  ? 'linear-gradient(180deg, #1F5B58 0%, #2CE5D8 100%)'
                  : 'linear-gradient(180deg, #1A1F27 0%, #242B36 100%)',
                border: active ? '1px solid #2CE5D8' : '1px solid rgba(255,255,255,0.08)',
                boxShadow: active
                  ? '0 0 12px rgba(44,229,216,0.45), inset 0 1px 0 rgba(255,255,255,0.35)'
                  : 'inset 0 -3px 6px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.08)',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'flex-end',
                alignItems: 'center',
                paddingBottom: 6,
                gap: 2,
                color: active ? '#041212' : 'var(--ink-bright)',
                transition: 'background 50ms',
              }}
            >
              <span className="mono" style={{ fontSize: 10, fontWeight: 600 }}>
                {k.label}
              </span>
              <span className="mono" style={{ fontSize: 8.5, opacity: active ? 0.9 : 0.5 }}>
                {midiNoteToName(midi)}
              </span>
            </button>
          );
        })}

        {blackKeys.map((k) => {
          const midi = baseMidi + k.semi;
          const active = activeNotes.has(midi);
          const idx = whiteIndexForSharp[k.semi] ?? 0;
          const leftPct = (idx / whiteKeys.length) * 100;
          const widthPct = (0.64 / whiteKeys.length) * 100;
          return (
            <button
              key={k.key}
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onNoteOn(midi, velocity);
              }}
              onPointerUp={() => onNoteOff(midi)}
              onPointerLeave={() => active && onNoteOff(midi)}
              style={{
                position: 'absolute',
                top: 3,
                left: `calc(${leftPct}% + 2px)`,
                width: `${widthPct}%`,
                height: '58%',
                borderRadius: '0 0 3px 3px',
                background: active
                  ? 'linear-gradient(180deg, #9A6510 0%, #F5A623 100%)'
                  : 'linear-gradient(180deg, #07080B 0%, #101318 100%)',
                border: active ? '1px solid #F5A623' : '1px solid rgba(255,255,255,0.14)',
                boxShadow: active
                  ? '0 0 12px rgba(245,166,35,0.5)'
                  : '0 4px 8px rgba(0,0,0,0.85), inset 0 -2px 2px rgba(255,255,255,0.06)',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'flex-end',
                alignItems: 'center',
                paddingBottom: 4,
                color: active ? '#140C02' : 'var(--ink-titanium)',
                zIndex: 5,
              }}
            >
              <span className="mono" style={{ fontSize: 9, fontWeight: 600 }}>
                {k.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
