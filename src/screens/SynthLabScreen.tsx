import React, { useEffect, useRef } from 'react';
import type { SynthEngineMode, SynthParams, SynthWaveform } from '../types/sonic';
import { SYNTH_PRESETS } from '../audio/synthEngine';
import { audioEngine } from '../audio/engine';
import { RotaryKnob } from '../components/RotaryKnob';

interface SynthLabScreenProps {
  params: SynthParams;
  activePresetId: string;
  onParamsChange: (patch: Partial<SynthParams>) => void;
  onSelectPreset: (id: string) => void;
  onAuditionChord: (notes: number[], durationSec?: number) => void;
}

const LiveOscilloscope: React.FC<{ engine: SynthEngineMode }> = ({ engine }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const wave = new Float32Array(new ArrayBuffer(512 * 4));
    let raf = 0;

    const accent = engine === 'fm' ? '#8C6BFF' : engine === 'wavetable' ? '#7AD7FF' : '#2CE5D8';

    const render = () => {
      const parent = canvas.parentElement;
      const w = parent ? parent.clientWidth : 400;
      const h = parent ? parent.clientHeight : 140;
      const dpr = window.devicePixelRatio || 1;
      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
      }
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillStyle = '#050608';
        ctx.fillRect(0, 0, w, h);

        // Reticle grid
        ctx.strokeStyle = 'rgba(220,232,244,0.05)';
        ctx.lineWidth = 1;
        for (let i = 1; i < 8; i++) {
          const x = (i / 8) * w;
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, h);
          ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(220,232,244,0.1)';
        ctx.beginPath();
        ctx.moveTo(0, h / 2);
        ctx.lineTo(w, h / 2);
        ctx.stroke();

        audioEngine.getWaveformData(wave);

        // Glow trace
        ctx.beginPath();
        for (let i = 0; i < wave.length; i++) {
          const x = (i / (wave.length - 1)) * w;
          const y = h / 2 - wave[i] * (h * 0.44);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.9;
        ctx.shadowColor = accent;
        ctx.shadowBlur = 7;
        ctx.stroke();
        ctx.shadowBlur = 0;
      }
      raf = requestAnimationFrame(render);
    };

    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [engine]);

  return (
    <canvas
      ref={canvasRef}
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block', borderRadius: 3 }}
    />
  );
};

export const SynthLabScreen: React.FC<SynthLabScreenProps> = ({
  params,
  activePresetId,
  onParamsChange,
  onSelectPreset,
  onAuditionChord,
}) => {
  const accent = params.engine === 'fm' ? 'uv' : params.engine === 'wavetable' ? 'ice' : 'cyan';
  const accentHex = params.engine === 'fm' ? '#8C6BFF' : params.engine === 'wavetable' ? '#7AD7FF' : '#2CE5D8';

  const waves: SynthWaveform[] = ['sawtooth', 'square', 'triangle', 'sine'];

  const auditionPads = [
    { label: 'SUB F1', notes: [41], dur: 0.7 },
    { label: 'ROOT F2', notes: [53], dur: 0.55 },
    { label: 'MIN 7', notes: [53, 56, 60, 63], dur: 1.0 },
    { label: 'SUS 4', notes: [53, 58, 60], dur: 0.9 },
    { label: 'Fm9 PAD', notes: [53, 56, 60, 63, 67], dur: 1.4 },
    { label: 'LEAD F3', notes: [65], dur: 0.5 },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', padding: '12px 14px', gap: 10, minHeight: 0 }}>
      {/* Header Toolbar */}
      <div
        className="panel"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          padding: '6px 10px',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="micro-label" style={{ color: accentHex, letterSpacing: '0.16em' }}>
            SYNTH LAB · V3
          </span>
          <div style={{ display: 'flex', gap: 2, background: '#060709', padding: 2, borderRadius: 3, border: '1px solid var(--border-hairline)' }}>
            {(['analog', 'fm', 'wavetable'] as SynthEngineMode[]).map((eng) => (
              <button
                key={eng}
                className={`hw-btn ${params.engine === eng ? (eng === 'fm' ? 'active-uv' : 'active-cyan') : ''}`}
                style={{ height: 24, padding: '0 10px', fontSize: 10, textTransform: 'uppercase', border: params.engine === eng ? undefined : '1px solid transparent', background: params.engine === eng ? undefined : 'transparent', boxShadow: 'none' }}
                onClick={() => onParamsChange({ engine: eng })}
              >
                {eng}
              </button>
            ))}
          </div>
        </div>

        {/* Presets */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
          <span className="micro-label" style={{ marginRight: 4 }}>PRESETS</span>
          {SYNTH_PRESETS.map((p) => (
            <button
              key={p.id}
              className={`hw-btn ${activePresetId === p.id ? 'active-amber' : ''}`}
              style={{ height: 23, padding: '0 8px', fontSize: 9.5 }}
              onClick={() => onSelectPreset(p.id)}
            >
              {p.name}
            </button>
          ))}
        </div>
      </div>

      {/* Top Row: Live Oscilloscope + Audition Chord Pads */}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.45fr) minmax(260px, 0.55fr)', gap: 10, height: 196, flexShrink: 0 }}>
        <div className="panel-well" style={{ padding: 6, position: 'relative', height: '100%', overflow: 'hidden' }}>
          <div style={{ position: 'absolute', top: 10, left: 12, display: 'flex', gap: 10, zIndex: 2, pointerEvents: 'none' }}>
            <span className="micro-label" style={{ color: accentHex }}>
              OSCILLOSCOPE · {params.engine.toUpperCase()}
            </span>
            <span className="mono" style={{ fontSize: 9, color: 'var(--ink-muted)' }}>
              Signal réel post-filtre
            </span>
          </div>
          <LiveOscilloscope engine={params.engine} />
        </div>

        <section className="panel" style={{ padding: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="micro-label" style={{ color: 'var(--accent-amber)' }}>AUDITION PADS</span>
            <span className="mono" style={{ fontSize: 8.5, color: 'var(--ink-muted)' }}>ou touche K</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, flex: 1 }}>
            {auditionPads.map((pad) => (
              <button
                key={pad.label}
                onPointerDown={() => onAuditionChord(pad.notes, pad.dur)}
                style={{
                  borderRadius: 4,
                  background: 'linear-gradient(180deg, #1C222B 0%, #11151B 100%)',
                  border: `1px solid ${accentHex}44`,
                  boxShadow: 'var(--shadow-bevel)',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                  alignItems: 'center',
                  gap: 2,
                }}
              >
                <span className="mono" style={{ fontSize: 10, fontWeight: 600, color: 'var(--ink-pure)' }}>
                  {pad.label}
                </span>
                <span className="mono" style={{ fontSize: 8, color: accentHex }}>
                  {pad.notes.length > 1 ? `${pad.notes.length} NOTES` : 'MONO'}
                </span>
              </button>
            ))}
          </div>
        </section>
      </div>

      {/* Hardware Synth Front Panel (4 Precision Sections) */}
      <div style={{ flex: 1, display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 10, minHeight: 240, alignContent: 'stretch' }}>
        {/* 01 · OSCILLATOR CORE */}
        <section className="panel" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 14, borderTop: `2px solid ${accentHex}` }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="micro-label" style={{ color: accentHex }}>01 · {params.engine === 'fm' ? 'FM OPERATORS' : params.engine === 'wavetable' ? 'WAVETABLE CORE' : 'OSCILLATORS'}</span>
          </div>

          {params.engine === 'analog' && (
            <>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <span className="micro-label" style={{ fontSize: 8 }}>OSC 1 / OSC 2</span>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 3 }}>
                  {waves.map((w) => (
                    <button
                      key={w}
                      className={`hw-btn ${params.oscWave === w ? 'active-cyan' : ''}`}
                      style={{ height: 22, padding: 0, fontSize: 9, textTransform: 'uppercase' }}
                      onClick={() => onParamsChange({ oscWave: w })}
                    >
                      {w.slice(0, 3)}
                    </button>
                  ))}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 3 }}>
                  {waves.map((w) => (
                    <button
                      key={w}
                      className={`hw-btn ${params.osc2Wave === w ? 'active-amber' : ''}`}
                      style={{ height: 22, padding: 0, fontSize: 9, textTransform: 'uppercase' }}
                      onClick={() => onParamsChange({ osc2Wave: w })}
                    >
                      {w.slice(0, 3)}
                    </button>
                  ))}
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-around', marginTop: 'auto' }}>
                <RotaryKnob label="DETUNE" value={params.detuneCents} min={0} max={45} defaultValue={12} unit=" c" accent={accent} size={50} onChange={(detuneCents) => onParamsChange({ detuneCents })} />
                <RotaryKnob label="SUB" value={params.subLevel} min={0} max={1} defaultValue={0.5} format={(v) => `${Math.round(v * 100)}%`} accent={accent} size={50} onChange={(subLevel) => onParamsChange({ subLevel })} />
              </div>
            </>
          )}

          {params.engine === 'fm' && (
            <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-around', flex: 1, gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-around' }}>
                <RotaryKnob label="RATIO" value={params.fmRatio} min={0.5} max={8} defaultValue={2} step={0.1} accent="uv" size={52} onChange={(fmRatio) => onParamsChange({ fmRatio })} />
                <RotaryKnob label="INDEX" value={params.fmIndex} min={0} max={900} defaultValue={360} step={5} accent="uv" size={52} onChange={(fmIndex) => onParamsChange({ fmIndex })} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-around' }}>
                <RotaryKnob label="MOD DEC" value={params.fmDecay} min={0.05} max={2} defaultValue={0.45} format={(v) => `${Math.round(v * 1000)}ms`} accent="amber" size={46} onChange={(fmDecay) => onParamsChange({ fmDecay })} />
                <RotaryKnob label="SUB" value={params.subLevel} min={0} max={1} defaultValue={0.2} format={(v) => `${Math.round(v * 100)}%`} accent="pure" size={46} onChange={(subLevel) => onParamsChange({ subLevel })} />
              </div>
            </div>
          )}

          {params.engine === 'wavetable' && (
            <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-around', flex: 1, gap: 10 }}>
              <div className="panel-well" style={{ padding: 10, textAlign: 'center' }}>
                <span className="mono" style={{ fontSize: 10, color: '#7AD7FF' }}>
                  {params.wtMorph < 0.35 ? 'HARMONIC ORGAN' : params.wtMorph < 0.7 ? 'WARM SAWTOOTH' : 'GLASSY BELL'}
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-around' }}>
                <RotaryKnob label="MORPH" value={params.wtMorph} min={0} max={1} defaultValue={0.5} format={(v) => `${Math.round(v * 100)}%`} accent="ice" size={54} onChange={(wtMorph) => onParamsChange({ wtMorph })} />
                <RotaryKnob label="DETUNE" value={params.detuneCents} min={0} max={45} defaultValue={18} unit=" c" accent="ice" size={54} onChange={(detuneCents) => onParamsChange({ detuneCents })} />
              </div>
            </div>
          )}
        </section>

        {/* 02 · FILTER & DRIVE */}
        <section className="panel" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="micro-label">02 · FILTER & DRIVE</span>
            <div style={{ display: 'flex', gap: 2 }}>
              {(['lowpass', 'bandpass', 'highpass'] as const).map((m) => (
                <button
                  key={m}
                  className={`hw-btn ${params.filterType === m ? 'active-cyan' : ''}`}
                  style={{ height: 19, padding: '0 6px', fontSize: 8.5, textTransform: 'uppercase' }}
                  onClick={() => onParamsChange({ filterType: m })}
                >
                  {m === 'lowpass' ? 'LP' : m === 'bandpass' ? 'BP' : 'HP'}
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, justifyItems: 'center', marginTop: 'auto', marginBottom: 'auto' }}>
            <RotaryKnob label="CUTOFF" value={params.filterCutoff} min={80} max={16000} defaultValue={2400} accent={accent} size={50} format={(v) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : `${Math.round(v)}`)} onChange={(filterCutoff) => onParamsChange({ filterCutoff })} />
            <RotaryKnob label="RES" value={params.filterRes} min={0.5} max={15} defaultValue={2.2} step={0.1} accent={accent} size={50} onChange={(filterRes) => onParamsChange({ filterRes })} />
            <RotaryKnob label="ENV AMT" value={params.filterEnvAmt} min={0} max={1} defaultValue={0.5} format={(v) => `${Math.round(v * 100)}%`} accent="amber" size={46} onChange={(filterEnvAmt) => onParamsChange({ filterEnvAmt })} />
            <RotaryKnob label="DRIVE" value={params.drive} min={0} max={1} defaultValue={0.2} format={(v) => `${Math.round(v * 100)}%`} accent="amber" size={46} onChange={(drive) => onParamsChange({ drive })} />
          </div>
        </section>

        {/* 03 · AMP ENVELOPE */}
        <section className="panel" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <span className="micro-label">03 · ENVELOPPE ADSR</span>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, justifyItems: 'center', marginTop: 'auto', marginBottom: 'auto' }}>
            <RotaryKnob label="ATTACK" value={params.attack} min={0.003} max={1.5} defaultValue={0.01} step={0.003} size={46} accent="pure" format={(v) => `${Math.round(v * 1000)}ms`} onChange={(attack) => onParamsChange({ attack })} />
            <RotaryKnob label="DECAY" value={params.decay} min={0.02} max={2.0} defaultValue={0.28} step={0.01} size={46} accent="pure" format={(v) => `${Math.round(v * 1000)}ms`} onChange={(decay) => onParamsChange({ decay })} />
            <RotaryKnob label="SUSTAIN" value={params.sustain} min={0.04} max={1} defaultValue={0.6} step={0.01} size={46} accent="pure" format={(v) => `${Math.round(v * 100)}%`} onChange={(sustain) => onParamsChange({ sustain })} />
            <RotaryKnob label="RELEASE" value={params.release} min={0.03} max={2.6} defaultValue={0.35} step={0.01} size={46} accent="pure" format={(v) => `${Math.round(v * 1000)}ms`} onChange={(release) => onParamsChange({ release })} />
          </div>
        </section>

        {/* 04 · LFO MODULATION & OUTPUT */}
        <section className="panel" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="micro-label" style={{ color: '#B49FFF' }}>04 · LFO & MASTER</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 3 }}>
            {(['none', 'cutoff', 'pitch', 'timbre'] as const).map((t) => (
              <button
                key={t}
                className={`hw-btn ${params.lfoTarget === t ? 'active-uv' : ''}`}
                style={{ height: 22, padding: 0, fontSize: 8.5, textTransform: 'uppercase' }}
                onClick={() => onParamsChange({ lfoTarget: t })}
              >
                {t}
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-around', marginTop: 'auto', marginBottom: 'auto' }}>
            <RotaryKnob label="RATE" value={params.lfoRate} min={0.1} max={16} defaultValue={2.2} step={0.1} accent="uv" size={46} unit=" Hz" onChange={(lfoRate) => onParamsChange({ lfoRate })} />
            <RotaryKnob label="DEPTH" value={params.lfoDepth} min={0} max={1} defaultValue={0.25} accent="uv" size={46} format={(v) => `${Math.round(v * 100)}%`} onChange={(lfoDepth) => onParamsChange({ lfoDepth })} />
            <RotaryKnob label="LEVEL" value={params.gain} min={0} max={1.2} defaultValue={0.78} accent="cyan" size={46} format={(v) => `${Math.round(v * 100)}%`} onChange={(gain) => onParamsChange({ gain })} />
          </div>
        </section>
      </div>
    </div>
  );
};
