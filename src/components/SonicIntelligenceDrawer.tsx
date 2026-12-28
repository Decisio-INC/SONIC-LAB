import React, { useState } from 'react';
import type { SampleItem } from '../types/sonic';
import type { AlchemyBlendMode } from '../audio/dsp';
import { QUICK_PROMPTS, type IntelligencePlan } from '../audio/intelligence';
import { IconSpark } from './Icons';

interface SonicIntelligenceDrawerProps {
  open: boolean;
  samples: SampleItem[];
  plans: IntelligencePlan[];
  onClose: () => void;
  onSubmitPrompt: (prompt: string) => void;
  onApplyPlan: (plan: IntelligencePlan) => void;
  onRunAlchemy: (idA: string, idB: string, morph: number, mode: AlchemyBlendMode) => void;
}

export const SonicIntelligenceDrawer: React.FC<SonicIntelligenceDrawerProps> = ({
  open,
  samples,
  plans,
  onClose,
  onSubmitPrompt,
  onApplyPlan,
  onRunAlchemy,
}) => {
  const [tab, setTab] = useState<'assistant' | 'alchemy'>('assistant');
  const [input, setInput] = useState('');
  const [srcA, setSrcA] = useState(samples[0]?.id ?? 'nocturne-break');
  const [srcB, setSrcB] = useState(samples[2]?.id ?? samples[1]?.id ?? 'sub-glass-chord');
  const [morph, setMorph] = useState(0.55);
  const [mode, setMode] = useState<AlchemyBlendMode>('envelope');

  if (!open) return null;

  const submit = (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    onSubmitPrompt(clean);
    setInput('');
  };

  return (
    <div
      style={{
        position: 'fixed',
        top: 'var(--topbar-h)',
        right: 0,
        bottom: 'var(--statusbar-h)',
        width: 'min(360px, 92vw)',
        background: 'var(--bg-obsidian)',
        borderLeft: '1px solid rgba(140,107,255,0.4)',
        boxShadow: '-12px 0 40px rgba(0,0,0,0.65)',
        display: 'flex',
        flexDirection: 'column',
        zIndex: 80,
      }}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '11px 14px',
          background: 'linear-gradient(180deg, #171524 0%, #101218 100%)',
          borderBottom: '1px solid var(--border-hairline)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <IconSpark size={14} />
          <div>
            <div className="micro-label" style={{ color: '#C2B2FF', letterSpacing: '0.16em' }}>
              SONIC INTELLIGENCE · V5
            </div>
            <div className="mono" style={{ fontSize: 9, color: 'var(--ink-muted)' }}>
              Moteur local hors-ligne · 0 clé API
            </div>
          </div>
        </div>
        <button className="hw-btn icon-only" style={{ height: 24, width: 24 }} onClick={onClose}>
          ×
        </button>
      </div>

      {/* Mode Tabs */}
      <div style={{ display: 'flex', gap: 4, padding: '8px 12px', borderBottom: '1px solid var(--border-subtle)' }}>
        <button
          className={`hw-btn ${tab === 'assistant' ? 'active-uv' : ''}`}
          style={{ flex: 1, height: 26, fontSize: 10 }}
          onClick={() => setTab('assistant')}
        >
          Assistant Créatif
        </button>
        <button
          className={`hw-btn ${tab === 'alchemy' ? 'active-cyan' : ''}`}
          style={{ flex: 1, height: 26, fontSize: 10 }}
          onClick={() => setTab('alchemy')}
        >
          Sonic Alchemy
        </button>
      </div>

      {tab === 'assistant' ? (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0, padding: 12, gap: 10 }}>
          <p className="editorial" style={{ fontSize: 17, color: 'rgba(220,232,244,0.82)' }}>
            « Et si nous essayions autrement ? »
          </p>

          {/* Prompt Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submit(input);
            }}
            style={{ display: 'flex', gap: 6 }}
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Décrivez une direction musicale…"
              style={{
                flex: 1,
                height: 32,
                padding: '0 10px',
                background: '#060709',
                border: '1px solid rgba(140,107,255,0.45)',
                borderRadius: 3,
                fontSize: 12,
                color: 'var(--ink-pure)',
                outline: 'none',
              }}
            />
            <button type="submit" className="hw-btn active-uv" style={{ height: 32, padding: '0 12px' }}>
              Exécuter
            </button>
          </form>

          {/* Quick Chips */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q}
                onClick={() => submit(q)}
                style={{
                  textAlign: 'left',
                  padding: '4px 8px',
                  fontSize: 10,
                  borderRadius: 3,
                  background: 'rgba(255,255,255,0.03)',
                  border: '1px solid var(--border-hairline)',
                  color: 'var(--ink-bright)',
                }}
              >
                {q}
              </button>
            ))}
          </div>

          {/* Plans / History */}
          <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 4 }}>
            {plans.length === 0 ? (
              <div className="panel-well" style={{ padding: 14, fontSize: 11.5, color: 'var(--ink-muted)', lineHeight: 1.55 }}>
                Tapez une intention ou cliquez une suggestion : chaque proposition applique de véritables changements DSP (BPM, Synth, FX Rack, Granular, Drum Machine, Piano Roll).
              </div>
            ) : (
              plans.map((plan) => (
                <div key={plan.id} className="panel-well" style={{ padding: 10, display: 'flex', flexDirection: 'column', gap: 6, borderColor: 'rgba(140,107,255,0.3)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="mono" style={{ fontSize: 9, color: '#C2B2FF' }}>
                      {plan.prompt}
                    </span>
                    <span className="mono" style={{ fontSize: 8.5, color: 'var(--ink-muted)' }}>
                      {plan.createdAt}
                    </span>
                  </div>
                  <p style={{ fontSize: 11.5, color: 'var(--ink-bright)', lineHeight: 1.45 }}>
                    {plan.reply}
                  </p>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                    {plan.actions.summary.map((s) => (
                      <span
                        key={s}
                        className="mono"
                        style={{
                          fontSize: 8.5,
                          padding: '2px 6px',
                          borderRadius: 2,
                          background: 'rgba(44,229,216,0.12)',
                          color: 'var(--accent-cyan)',
                          border: '1px solid rgba(44,229,216,0.3)',
                        }}
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                  <button
                    className="hw-btn active-cyan"
                    style={{ height: 24, fontSize: 10, marginTop: 2 }}
                    onClick={() => onApplyPlan(plan)}
                  >
                    Ré-appliquer
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      ) : (
        /* SONIC ALCHEMY — real multi-source DSP hybrid synthesizer */
        <div style={{ flex: 1, padding: 14, display: 'flex', flexDirection: 'column', gap: 14, overflowY: 'auto' }}>
          <div className="panel-well" style={{ padding: 12 }}>
            <div className="micro-label" style={{ color: 'var(--accent-cyan)', marginBottom: 4 }}>
              SONIC ALCHEMY — FUSION HYBRIDE RÉELLE
            </div>
            <p style={{ fontSize: 11.5, color: 'var(--ink-titanium)', lineHeight: 1.5 }}>
              Fusionne deux buffers audio réels en un nouveau sample hybride (analysé par SAMPLE DNA) directement jouable dans le Sampler et le Granular.
            </p>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span className="micro-label">SOURCE A</span>
            <select
              value={srcA}
              onChange={(e) => setSrcA(e.target.value)}
              className="mono"
              style={{ height: 30, background: '#060709', border: '1px solid var(--border-spec)', borderRadius: 3, padding: '0 8px', fontSize: 11 }}
            >
              {samples.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span className="micro-label">SOURCE B</span>
            <select
              value={srcB}
              onChange={(e) => setSrcB(e.target.value)}
              className="mono"
              style={{ height: 30, background: '#060709', border: '1px solid var(--border-spec)', borderRadius: 3, padding: '0 8px', fontSize: 11 }}
            >
              {samples.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span className="micro-label">MODE DE FUSION DSP</span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4 }}>
              {(['envelope', 'ring', 'layer'] as AlchemyBlendMode[]).map((m) => (
                <button
                  key={m}
                  className={`hw-btn ${mode === m ? 'active-uv' : ''}`}
                  style={{ height: 28, fontSize: 10, textTransform: 'uppercase' }}
                  onClick={() => setMode(m)}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span className="micro-label">MORPH A ↔ B</span>
              <span className="mono" style={{ fontSize: 11, color: 'var(--accent-cyan)' }}>
                {Math.round(morph * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.1}
              max={0.95}
              step={0.05}
              value={morph}
              onChange={(e) => setMorph(parseFloat(e.target.value))}
              style={{ width: '100%', accentColor: '#8C6BFF' }}
            />
          </div>

          <button
            className="hw-btn primary"
            style={{ height: 36, marginTop: 'auto' }}
            disabled={samples.length < 2}
            onClick={() => onRunAlchemy(srcA || samples[0]?.id, srcB || samples[1]?.id, morph, mode)}
          >
            <IconSpark size={13} /> Créer le sample hybride
          </button>
        </div>
      )}
    </div>
  );
};
