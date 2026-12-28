import React from 'react';
import type { FxModuleState } from '../types/sonic';
import { RotaryKnob } from '../components/RotaryKnob';

interface FxLabScreenProps {
  modules: FxModuleState[];
  onToggleModule: (index: number) => void;
  onUpdateModule: (index: number, patch: Partial<FxModuleState>) => void;
  onMoveModule: (index: number, dir: -1 | 1) => void;
  onResetAll: () => void;
  onRandomizeChain: () => void;
}

const PARAM_LABELS: Record<FxModuleState['id'], [string, string, string]> = {
  filter: ['CUTOFF', 'RESO', 'MODE'],
  drive: ['DRIVE', 'TONE', '—'],
  chorus: ['RATE', 'DEPTH', '—'],
  phaser: ['RATE', 'SWEEP', 'FDBK'],
  bitcrush: ['CRUSH', 'GRIT', '—'],
  delay: ['TIME', 'FDBK', 'DAMP'],
};

const ACCENT_BY_ID: Record<FxModuleState['id'], 'cyan' | 'amber' | 'ice' | 'uv' | 'pure'> = {
  filter: 'cyan',
  drive: 'amber',
  chorus: 'ice',
  phaser: 'uv',
  bitcrush: 'amber',
  delay: 'cyan',
};

export const FxLabScreen: React.FC<FxLabScreenProps> = ({
  modules,
  onToggleModule,
  onUpdateModule,
  onMoveModule,
  onResetAll,
  onRandomizeChain,
}) => {
  const activeCount = modules.filter((m) => m.enabled).length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', padding: '12px 14px', gap: 12, minHeight: 0 }}>
      {/* Header */}
      <div
        className="panel"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          padding: '8px 12px',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="micro-label" style={{ color: '#B49FFF', letterSpacing: '0.16em' }}>
            FX LAB · MODULAR MASTER RACK
          </span>
          <span className="mono" style={{ fontSize: 10, color: 'var(--ink-muted)' }}>
            {activeCount} / {modules.length} module(s) actif(s) · Routage série réel dry/wet
          </span>
        </div>

        <div style={{ display: 'flex', gap: 6 }}>
          <button className="hw-btn active-uv" onClick={onRandomizeChain}>
            Sonic Alchemy
          </button>
          <button className="hw-btn" onClick={onResetAll}>
            Bypass All
          </button>
        </div>
      </div>

      {/* Signal Flow Chain Diagram */}
      <div
        className="panel-well"
        style={{
          padding: '12px 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 4,
          overflowX: 'auto',
        }}
      >
        <span className="mono" style={{ fontSize: 9.5, color: 'var(--accent-ok)', fontWeight: 600, flexShrink: 0 }}>
          IN (BUS)
        </span>
        {modules.map((m, idx) => (
          <React.Fragment key={m.id}>
            <div
              style={{
                flex: 1,
                minWidth: 16,
                height: 2,
                background: m.enabled ? m.color : 'rgba(220,232,244,0.12)',
                boxShadow: m.enabled ? `0 0 8px ${m.color}88` : 'none',
              }}
            />
            <button
              onClick={() => onToggleModule(idx)}
              className="mono"
              style={{
                padding: '4px 10px',
                borderRadius: 3,
                fontSize: 9.5,
                fontWeight: 600,
                background: m.enabled ? `${m.color}22` : '#0E1218',
                border: `1px solid ${m.enabled ? m.color : 'var(--border-hairline)'}`,
                color: m.enabled ? m.color : 'var(--ink-muted)',
                flexShrink: 0,
              }}
            >
              {idx + 1}. {m.label}
            </button>
          </React.Fragment>
        ))}
        <div style={{ flex: 1, minWidth: 16, height: 2, background: 'rgba(220,232,244,0.22)' }} />
        <span className="mono" style={{ fontSize: 9.5, color: 'var(--accent-cyan)', fontWeight: 600, flexShrink: 0 }}>
          MASTER
        </span>
      </div>

      {/* Modular Rack Grid */}
      <div
        style={{
          flex: 1,
          display: 'grid',
          gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
          gap: 10,
          alignContent: 'start',
          overflowY: 'auto',
        }}
      >
        {modules.map((m, idx) => {
          const [l1, l2, l3] = PARAM_LABELS[m.id];
          const accent = ACCENT_BY_ID[m.id];
          return (
            <section
              key={m.id}
              className="panel"
              style={{
                padding: 12,
                display: 'flex',
                flexDirection: 'column',
                gap: 14,
                borderTop: `2px solid ${m.enabled ? m.color : 'var(--border-hairline)'}`,
                opacity: m.enabled ? 1 : 0.72,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span
                    className="led"
                    style={{
                      background: m.enabled ? m.color : 'var(--ink-dim)',
                      boxShadow: m.enabled ? `0 0 7px ${m.color}` : 'none',
                    }}
                  />
                  <span className="mono" style={{ fontSize: 11, fontWeight: 700, color: m.enabled ? 'var(--ink-pure)' : 'var(--ink-titanium)' }}>
                    {m.label}
                  </span>
                </div>

                <div style={{ display: 'flex', gap: 3 }}>
                  <button
                    className="hw-btn icon-only"
                    style={{ height: 22, width: 22, fontSize: 10 }}
                    disabled={idx === 0}
                    onClick={() => onMoveModule(idx, -1)}
                    title="Déplacer vers la gauche dans la chaîne"
                  >
                    ←
                  </button>
                  <button
                    className="hw-btn icon-only"
                    style={{ height: 22, width: 22, fontSize: 10 }}
                    disabled={idx === modules.length - 1}
                    onClick={() => onMoveModule(idx, 1)}
                    title="Déplacer vers la droite dans la chaîne"
                  >
                    →
                  </button>
                  <button
                    className={`hw-btn ${m.enabled ? 'active-cyan' : ''}`}
                    style={{
                      height: 22,
                      padding: '0 8px',
                      fontSize: 9,
                      borderColor: m.enabled ? m.color : undefined,
                      color: m.enabled ? m.color : undefined,
                    }}
                    onClick={() => onToggleModule(idx)}
                  >
                    {m.enabled ? 'ON' : 'OFF'}
                  </button>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, justifyItems: 'center' }}>
                <RotaryKnob
                  label={l1}
                  value={m.p1}
                  min={0}
                  max={1}
                  defaultValue={0.4}
                  step={0.01}
                  accent={accent}
                  size={44}
                  format={(v) =>
                    m.id === 'filter'
                      ? `${Math.round(80 * Math.pow(200, v))}`
                      : m.id === 'delay'
                        ? `${Math.round((0.06 + v * 0.72) * 1000)}ms`
                        : `${Math.round(v * 100)}%`
                  }
                  onChange={(p1) => onUpdateModule(idx, { p1 })}
                />
                <RotaryKnob
                  label={l2}
                  value={m.p2}
                  min={0}
                  max={1}
                  defaultValue={0.4}
                  step={0.01}
                  accent={accent}
                  size={44}
                  format={(v) => `${Math.round(v * 100)}%`}
                  onChange={(p2) => onUpdateModule(idx, { p2 })}
                />
                {l3 !== '—' ? (
                  <RotaryKnob
                    label={l3}
                    value={m.p3}
                    min={0}
                    max={1}
                    defaultValue={0.3}
                    step={0.01}
                    accent="pure"
                    size={42}
                    format={(v) =>
                      m.id === 'filter'
                        ? v < 0.34 ? 'LP' : v < 0.67 ? 'BP' : 'HP'
                        : `${Math.round(v * 100)}%`
                    }
                    onChange={(p3) => onUpdateModule(idx, { p3 })}
                  />
                ) : (
                  <div />
                )}
                <RotaryKnob
                  label="MIX"
                  value={m.mix}
                  min={0}
                  max={1}
                  defaultValue={0.5}
                  step={0.01}
                  accent="pure"
                  size={42}
                  format={(v) => `${Math.round(v * 100)}%`}
                  onChange={(mix) => onUpdateModule(idx, { mix })}
                />
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
};
