import React, { useEffect, useRef } from 'react';
import type { GranularParams, SampleItem, VisualGrain } from '../types/sonic';
import { RotaryKnob } from '../components/RotaryKnob';
import { IconPlay, IconStop } from '../components/Icons';

interface GranularScreenProps {
  samples: SampleItem[];
  params: GranularParams;
  grainsRef: React.MutableRefObject<VisualGrain[]>;
  onParamsChange: (patch: Partial<GranularParams>) => void;
  onSelectSample: (id: string) => void;
}

const ParticleCloudCanvas: React.FC<{
  sample: SampleItem | undefined;
  params: GranularParams;
  grainsRef: React.MutableRefObject<VisualGrain[]>;
  onPositionPick: (norm: number) => void;
}> = ({ sample, params, grainsRef, onPositionPick }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let raf = 0;

    const render = () => {
      const parent = canvas.parentElement;
      const w = parent ? parent.clientWidth : 800;
      const h = parent ? parent.clientHeight : 280;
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

        // Subtle horizontal stereo field grid
        ctx.strokeStyle = 'rgba(220,232,244,0.05)';
        for (let i = 1; i < 4; i++) {
          const y = (i / 4) * h;
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
          ctx.stroke();
        }

        // Underlying sample waveform silhouette
        if (sample) {
          const peaks = sample.dna.waveformPeaks;
          const barW = w / peaks.length;
          const midY = h / 2;
          for (let i = 0; i < peaks.length; i++) {
            const x = i * barW;
            const bh = peaks[i] * (h * 0.72);
            ctx.fillStyle = 'rgba(220,232,244,0.11)';
            ctx.fillRect(x, midY - bh / 2, Math.max(1, barW - 0.5), bh);
          }
        }

        // Spray dispersion window band
        const px = params.position * w;
        const spreadW = params.spray * w * 2;
        ctx.fillStyle = params.freeze
          ? 'rgba(140, 107, 255, 0.16)'
          : 'rgba(44, 229, 216, 0.08)';
        ctx.fillRect(px - spreadW / 2, 0, spreadW, h);

        // Position anchor line
        ctx.strokeStyle = params.freeze ? '#8C6BFF' : '#2CE5D8';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(px, 0);
        ctx.lineTo(px, h);
        ctx.stroke();

        // Live spawned SOUND PARTICLES
        const now = performance.now();
        grainsRef.current = grainsRef.current.filter((g) => now - g.bornAt < g.lifeMs);
        for (const g of grainsRef.current) {
          const age = (now - g.bornAt) / g.lifeMs;
          const alpha = Math.max(0, Math.sin(age * Math.PI));
          const x = g.pos * w;
          const y = h / 2 + g.pan * (h * 0.36);
          const radius = (4 + (params.grainSizeMs / 420) * 18) * (0.65 + alpha * 0.55);
          const color = g.reversed
            ? `rgba(140, 107, 255, ${alpha * 0.9})`
            : g.pitchOff > 2
              ? `rgba(245, 166, 35, ${alpha * 0.9})`
              : `rgba(44, 229, 216, ${alpha * 0.9})`;

          ctx.beginPath();
          ctx.arc(x, y, radius, 0, Math.PI * 2);
          ctx.fillStyle = color.replace(`${alpha * 0.9}`, `${alpha * 0.22}`);
          ctx.fill();
          ctx.strokeStyle = color;
          ctx.lineWidth = 1.25;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(x, y, 2, 0, Math.PI * 2);
          ctx.fillStyle = '#F1F5F9';
          ctx.fill();
        }
      }
      raf = requestAnimationFrame(render);
    };

    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [sample, params, grainsRef]);

  return (
    <canvas
      ref={canvasRef}
      onPointerDown={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        onPositionPick(Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)));
      }}
      onPointerMove={(e) => {
        if (e.buttons !== 1) return;
        const rect = e.currentTarget.getBoundingClientRect();
        onPositionPick(Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)));
      }}
      style={{
        width: '100%',
        height: '100%',
        display: 'block',
        cursor: 'crosshair',
        touchAction: 'none',
        borderRadius: 3,
      }}
    />
  );
};

export const GranularScreen: React.FC<GranularScreenProps> = ({
  samples,
  params,
  grainsRef,
  onParamsChange,
  onSelectSample,
}) => {
  const sample = samples.find((s) => s.id === params.sampleId) ?? samples[0];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', padding: '12px 14px', gap: 10, minHeight: 0 }}>
      {/* Header */}
      <div
        className="panel"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          padding: '7px 10px',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="micro-label" style={{ color: '#B49FFF', letterSpacing: '0.16em' }}>
            GRANULAR · SOUND PARTICLES
          </span>
          <select
            value={params.sampleId}
            onChange={(e) => onSelectSample(e.target.value)}
            className="mono"
            style={{
              height: 26,
              background: '#060709',
              border: '1px solid var(--border-spec)',
              borderRadius: 3,
              padding: '0 8px',
              fontSize: 11,
              color: 'var(--ink-pure)',
            }}
          >
            {samples.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>

        <div style={{ display: 'flex', gap: 6 }}>
          <button
            className={`hw-btn ${params.freeze ? 'active-uv' : ''}`}
            onClick={() => onParamsChange({ freeze: !params.freeze })}
            title="Figer la position de lecture en drone infini"
          >
            FREEZE {params.freeze ? 'ON' : 'OFF'}
          </button>
          <button
            className={`hw-btn ${params.active ? 'active-amber' : 'primary'}`}
            style={{ padding: '0 14px' }}
            onClick={() => onParamsChange({ active: !params.active })}
          >
            {params.active ? <IconStop size={10} /> : <IconPlay size={11} />}
            {params.active ? 'STOP PARTICLES' : 'START PARTICLES'}
          </button>
        </div>
      </div>

      {/* Main Live Particle Cloud */}
      <div className="panel-well" style={{ flex: 1, minHeight: 260, padding: 6, position: 'relative' }}>
        <div style={{ position: 'absolute', bottom: 10, left: 14, display: 'flex', gap: 14, zIndex: 2, pointerEvents: 'none', background: 'rgba(5,6,8,0.72)', padding: '2px 8px', borderRadius: 2 }}>
          <span className="mono" style={{ fontSize: 9, color: '#2CE5D8' }}>● FORWARD</span>
          <span className="mono" style={{ fontSize: 9, color: '#F5A623' }}>● PITCHED UP</span>
          <span className="mono" style={{ fontSize: 9, color: '#8C6BFF' }}>● REVERSE</span>
          <span className="mono" style={{ fontSize: 9, color: 'var(--ink-muted)' }}>
            Cliquez/glissez pour déplacer la tête granulaire
          </span>
        </div>
        <ParticleCloudCanvas
          sample={sample}
          params={params}
          grainsRef={grainsRef}
          onPositionPick={(position) => onParamsChange({ position })}
        />
      </div>

      {/* Bottom Precision Grain Controls */}
      <section
        className="panel"
        style={{
          padding: '14px 12px',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(76px, 1fr))',
          gap: 8,
          justifyItems: 'center',
        }}
      >
        <RotaryKnob label="POSITION" value={params.position} min={0} max={1} defaultValue={0.35} accent="cyan" size={48} format={(v) => `${Math.round(v * 100)}%`} onChange={(position) => onParamsChange({ position })} />
        <RotaryKnob label="SPRAY" value={params.spray} min={0} max={0.45} defaultValue={0.14} accent="cyan" size={48} format={(v) => `${Math.round(v * 200)}%`} onChange={(spray) => onParamsChange({ spray })} />
        <RotaryKnob label="SIZE" value={params.grainSizeMs} min={25} max={420} defaultValue={140} step={5} accent="amber" size={48} unit="ms" onChange={(grainSizeMs) => onParamsChange({ grainSizeMs })} />
        <RotaryKnob label="DENSITY" value={params.density} min={2} max={26} defaultValue={11} step={1} accent="amber" size={48} unit="/s" onChange={(density) => onParamsChange({ density })} />
        <RotaryKnob label="PITCH" value={params.pitchSemis} min={-24} max={24} defaultValue={0} step={1} bipolar accent="ice" size={48} unit=" st" onChange={(pitchSemis) => onParamsChange({ pitchSemis })} />
        <RotaryKnob label="SCATTER" value={params.pitchScatter} min={0} max={12} defaultValue={2} step={0.5} accent="ice" size={48} unit=" st" onChange={(pitchScatter) => onParamsChange({ pitchScatter })} />
        <RotaryKnob label="PAN SPR" value={params.panSpread} min={0} max={1} defaultValue={0.72} accent="pure" size={48} format={(v) => `${Math.round(v * 100)}%`} onChange={(panSpread) => onParamsChange({ panSpread })} />
        <RotaryKnob label="REV PROB" value={params.reverseProb} min={0} max={1} defaultValue={0.28} accent="uv" size={48} format={(v) => `${Math.round(v * 100)}%`} onChange={(reverseProb) => onParamsChange({ reverseProb })} />
        <RotaryKnob label="REVERB" value={params.reverbSend} min={0} max={1} defaultValue={0.48} accent="uv" size={48} format={(v) => `${Math.round(v * 100)}%`} onChange={(reverbSend) => onParamsChange({ reverbSend })} />
        <RotaryKnob label="GAIN" value={params.gain} min={0} max={1.2} defaultValue={0.8} accent="pure" size={48} format={(v) => `${Math.round(v * 100)}%`} onChange={(gain) => onParamsChange({ gain })} />
      </section>
    </div>
  );
};
