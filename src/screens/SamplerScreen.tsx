import React, { useEffect, useRef, useState } from 'react';
import type {
  PadConfig,
  SampleItem,
  SamplerParams,
  SamplerViewMode,
  SliceMarker,
} from '../types/sonic';
import { audioEngine } from '../audio/engine';
import { midiNoteToName } from '../audio/dsp';
import { WaveformCanvas } from '../components/WaveformCanvas';
import { RotaryKnob } from '../components/RotaryKnob';
import {
  IconRecord,
  IconReverse,
  IconSpark,
  IconUpload,
} from '../components/Icons';

interface SamplerScreenProps {
  samples: SampleItem[];
  activeSample: SampleItem;
  slices: SliceMarker[];
  selectedSliceIndex: number;
  playingSliceIndex: number | null;
  params: SamplerParams;
  pads: PadConfig[];
  selectedPadIndex: number;
  viewMode: SamplerViewMode;
  pattern: boolean[][]; // 8 rows (slices 0..7) x 16 steps
  currentStep: number;
  isPlaying: boolean;
  isResampling: boolean;
  sensitivity: number;
  onSelectSample: (id: string) => void;
  onSelectSlice: (idx: number, trigger?: boolean) => void;
  onViewModeChange: (mode: SamplerViewMode) => void;
  onParamsChange: (patch: Partial<SamplerParams>) => void;
  onSlicesAutoDetect: (sensitivity: number) => void;
  onSlicesEqual: (count: 8 | 16) => void;
  onSliceShuffle: () => void;
  onSliceBoundaryChange: (idx: number, startNorm: number) => void;
  onTriggerPad: (padIndex: number) => void;
  onSelectPad: (padIndex: number) => void;
  onUpdatePad: (padIndex: number, patch: Partial<PadConfig>) => void;
  onTogglePatternStep: (row: number, step: number) => void;
  onClearPattern: () => void;
  onRandomPattern: () => void;
  onReverseBuffer: () => void;
  onNormalizeBuffer: () => void;
  onCropBuffer: () => void;
  onDestroyRebuild: () => void;
  onToggleResample: () => void;
  onImportFile: () => void;
  onDropFile: (file: File) => void;
}

const LiveSpectralCanvas: React.FC<{ sample: SampleItem }> = ({ sample }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const fft = new Uint8Array(new ArrayBuffer(256));
    let raf = 0;

    const render = () => {
      const parent = canvas.parentElement;
      const w = parent ? parent.clientWidth : 600;
      const h = parent ? parent.clientHeight : 190;
      const dpr = window.devicePixelRatio || 1;
      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
      }
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillStyle = '#060709';
        ctx.fillRect(0, 0, w, h);

        // Horizontal dB lines
        ctx.strokeStyle = 'rgba(220,232,244,0.06)';
        for (let i = 1; i < 4; i++) {
          const y = (i / 4) * h;
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
          ctx.stroke();
        }

        // Static sample spectral DNA fingerprint (32 log bands) with top legend clearance
        const topPad = 32;
        const bands = sample.dna.spectrumBands;
        const barW = (w - 24) / bands.length;
        const plotH = Math.max(40, h - topPad - 18);
        bands.forEach((v, i) => {
          const bh = v * plotH;
          const x = 12 + i * barW;
          ctx.fillStyle = 'rgba(140, 107, 255, 0.25)';
          ctx.fillRect(x + 1, h - 18 - bh, barW - 3, bh);
          ctx.fillStyle = '#8C6BFF';
          ctx.fillRect(x + 1, h - 18 - bh, barW - 3, 2);
        });

        // Live Master FFT overlay trace
        audioEngine.getFftData(fft);
        ctx.beginPath();
        const bins = 96;
        for (let i = 0; i < bins; i++) {
          const x = 12 + (i / (bins - 1)) * (w - 24);
          const v = fft[i] / 255;
          const y = h - 18 - v * plotH;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = '#2CE5D8';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Frequency axis labels
        ctx.fillStyle = '#6B7687';
        ctx.font = '9px "JetBrains Mono", monospace';
        ['60Hz', '200Hz', '1kHz', '4kHz', '16kHz'].forEach((lbl, i) => {
          ctx.fillText(lbl, 12 + (i / 4) * (w - 58), h - 5);
        });
      }
      raf = requestAnimationFrame(render);
    };

    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [sample]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: '100%', height: '100%', display: 'block', borderRadius: 3 }}
    />
  );
};

export const SamplerScreen: React.FC<SamplerScreenProps> = ({
  samples,
  activeSample,
  slices,
  selectedSliceIndex,
  playingSliceIndex,
  params,
  pads,
  selectedPadIndex,
  viewMode,
  pattern,
  currentStep,
  isPlaying,
  isResampling,
  sensitivity,
  onSelectSample,
  onSelectSlice,
  onViewModeChange,
  onParamsChange,
  onSlicesAutoDetect,
  onSlicesEqual,
  onSliceShuffle,
  onSliceBoundaryChange,
  onTriggerPad,
  onSelectPad,
  onUpdatePad,
  onTogglePatternStep,
  onClearPattern,
  onRandomPattern,
  onReverseBuffer,
  onNormalizeBuffer,
  onCropBuffer,
  onDestroyRebuild,
  onToggleResample,
  onImportFile,
  onDropFile,
}) => {
  const [zoom, setZoom] = useState(1);
  const [scrollOffset, setScrollOffset] = useState(0);
  const [showPattern, setShowPattern] = useState(true);

  const selectedPad = pads[selectedPadIndex] ?? pads[0];
  const dna = activeSample.dna;

  const tabs: Array<{ id: SamplerViewMode; label: string }> = [
    { id: 'waveform', label: 'Waveform' },
    { id: 'slice', label: 'Slice Matrix' },
    { id: 'spectral', label: 'Spectral / DNA' },
    { id: 'pads', label: 'Pad Mapping' },
    { id: 'modulation', label: 'Modulation' },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', padding: '12px 14px', gap: 10, minHeight: 0 }}>
      {/* Module Top Control Bar */}
      <div
        className="panel"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 6,
          padding: '6px 9px',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className="micro-label" style={{ color: 'var(--accent-cyan)', letterSpacing: '0.16em' }}>
            SAMPLER
          </span>
          <select
            value={activeSample.id}
            onChange={(e) => onSelectSample(e.target.value)}
            className="mono"
            style={{
              height: 28,
              background: '#060709',
              border: '1px solid var(--border-spec)',
              borderRadius: 3,
              padding: '0 8px',
              fontSize: 10.5,
              color: 'var(--ink-pure)',
              maxWidth: 185,
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {samples.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>

          <button className="hw-btn" onClick={onImportFile} title="Importer un fichier audio local">
            <IconUpload size={13} /> Import
          </button>

          <button
            className={`hw-btn ${isResampling ? 'active-alert' : ''}`}
            onClick={onToggleResample}
            title="Enregistrer (resampler) la sortie Master vers un nouveau sample"
          >
            <IconRecord size={10} /> {isResampling ? 'Stop Rec' : 'Resample'}
          </button>
        </div>

        {/* 5 Sub-views */}
        <div style={{ display: 'flex', gap: 2, background: '#060709', padding: 2, borderRadius: 3, border: '1px solid var(--border-hairline)' }}>
          {tabs.map((t) => (
            <button
              key={t.id}
              className={`hw-btn ${viewMode === t.id ? (t.id === 'spectral' ? 'active-uv' : 'active-cyan') : ''}`}
              style={{ height: 24, padding: '0 10px', fontSize: 10.5, border: viewMode === t.id ? undefined : '1px solid transparent', background: viewMode === t.id ? undefined : 'transparent', boxShadow: 'none' }}
              onClick={() => onViewModeChange(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Destructive / Creative DSP buffer transforms */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <button
            className={`hw-btn ${params.reverse ? 'active-amber' : ''}`}
            onClick={onReverseBuffer}
            title="Inverser réellement le buffer audio"
          >
            <IconReverse size={12} /> Reverse
          </button>
          <button className="hw-btn" onClick={onNormalizeBuffer} title="Normaliser à -0.6 dBFS">
            Norm
          </button>
          <button className="hw-btn" onClick={onCropBuffer} title="Recadrer le buffer sur la sélection Trim">
            Crop
          </button>
          <button
            className="hw-btn active-uv"
            onClick={onDestroyRebuild}
            title="Mutation DSP réelle : bitcrushing + micro-shuffle granulaire + saturation"
          >
            <IconSpark size={12} /> Destroy & Rebuild
          </button>
        </div>
      </div>

      {/* Central Interactive View Area */}
      <div
        className="panel"
        style={{
          flex: '1 1 250px',
          minHeight: 220,
          display: 'flex',
          flexDirection: 'column',
          padding: 10,
          gap: 8,
        }}
      >
        {viewMode === 'waveform' && (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="mono" style={{ fontSize: 10, color: 'var(--ink-titanium)' }}>
                  {activeSample.durationSec.toFixed(2)}s · {dna.sampleRate / 1000}kHz · {dna.channels}ch ·{' '}
                  <span style={{ color: 'var(--accent-amber)' }}>{slices.length} slices</span>
                </span>
                <button
                  className={`hw-btn ${params.loopEnabled ? 'active-cyan' : ''}`}
                  style={{ height: 22, padding: '0 8px', fontSize: 9.5 }}
                  onClick={() => onParamsChange({ loopEnabled: !params.loopEnabled })}
                >
                  Loop {params.loopEnabled ? 'ON' : 'OFF'}
                </button>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="micro-label">ZOOM</span>
                <input
                  type="range"
                  min={1}
                  max={8}
                  step={0.25}
                  value={zoom}
                  onChange={(e) => setZoom(parseFloat(e.target.value))}
                  style={{ width: 90, accentColor: '#2CE5D8' }}
                />
                <span className="mono" style={{ fontSize: 10, width: 28 }}>{zoom.toFixed(1)}×</span>
                {zoom > 1 && (
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={scrollOffset}
                    onChange={(e) => setScrollOffset(parseFloat(e.target.value))}
                    style={{ width: 80, accentColor: '#8C97A8' }}
                    title="Défiler la waveform"
                  />
                )}
              </div>
            </div>

            <div style={{ flex: 1, minHeight: 175 }}>
              <WaveformCanvas
                sample={activeSample}
                slices={slices}
                selectedSliceIndex={selectedSliceIndex}
                playingSliceIndex={playingSliceIndex}
                trimStart={params.trimStart}
                trimEnd={params.trimEnd}
                loopEnabled={params.loopEnabled}
                loopStart={params.loopStart}
                loopEnd={params.loopEnd}
                zoom={zoom}
                scrollOffset={scrollOffset}
                reverse={params.reverse}
                showSlices={true}
                onSelectSlice={onSelectSlice}
                onTrimChange={(s, e) => onParamsChange({ trimStart: s, trimEnd: e })}
                onSliceBoundaryChange={onSliceBoundaryChange}
                onDropFile={onDropFile}
              />
            </div>
          </>
        )}

        {viewMode === 'slice' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, flex: 1 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span className="micro-label" style={{ color: 'var(--accent-amber)' }}>
                  SLICE MATRIX — DÉTECTION DE TRANSITOIRES
                </span>
                <span className="micro-label">SENSIBILITÉ</span>
                <input
                  type="range"
                  min={0.15}
                  max={0.92}
                  step={0.02}
                  value={sensitivity}
                  onChange={(e) => onSlicesAutoDetect(parseFloat(e.target.value))}
                  style={{ width: 110, accentColor: '#F5A623' }}
                />
                <span className="mono" style={{ fontSize: 10 }}>{Math.round(sensitivity * 100)}%</span>
              </div>
              <div style={{ display: 'flex', gap: 4 }}>
                <button className="hw-btn active-amber" onClick={() => onSlicesAutoDetect(sensitivity)}>
                  Auto-Transients
                </button>
                <button className="hw-btn" onClick={() => onSlicesEqual(8)}>Equal 8</button>
                <button className="hw-btn" onClick={() => onSlicesEqual(16)}>Equal 16</button>
                <button className="hw-btn active-uv" onClick={onSliceShuffle}>Shuffle Order</button>
              </div>
            </div>

            <div style={{ height: 98, flexShrink: 0 }}>
              <WaveformCanvas
                sample={activeSample}
                slices={slices}
                selectedSliceIndex={selectedSliceIndex}
                playingSliceIndex={playingSliceIndex}
                trimStart={params.trimStart}
                trimEnd={params.trimEnd}
                loopEnabled={false}
                loopStart={0}
                loopEnd={1}
                zoom={1}
                scrollOffset={0}
                reverse={params.reverse}
                showSlices={true}
                minHeight={96}
                onSelectSlice={onSelectSlice}
                onTrimChange={(s, e) => onParamsChange({ trimStart: s, trimEnd: e })}
                onSliceBoundaryChange={onSliceBoundaryChange}
                onDropFile={onDropFile}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(108px, 1fr))', gap: 6, overflowY: 'auto', flex: '1 1 auto', minHeight: 84, alignContent: 'start' }}>
              {slices.map((sl, idx) => (
                <button
                  key={sl.id}
                  onClick={() => onSelectSlice(idx, true)}
                  className="panel-well"
                  style={{
                    padding: '6px 8px',
                    textAlign: 'left',
                    borderColor:
                      idx === playingSliceIndex
                        ? 'var(--accent-amber)'
                        : idx === selectedSliceIndex
                          ? 'var(--accent-cyan)'
                          : 'var(--border-hairline)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="mono" style={{ fontSize: 10.5, fontWeight: 600, color: idx === selectedSliceIndex ? 'var(--accent-cyan)' : 'var(--accent-amber)' }}>
                      {sl.label}
                    </span>
                    <span className="mono" style={{ fontSize: 9, color: 'var(--ink-muted)' }}>
                      {Math.round((sl.end - sl.start) * activeSample.durationSec * 1000)} ms
                    </span>
                  </div>
                  <div style={{ height: 3, background: 'rgba(255,255,255,0.06)', marginTop: 6, borderRadius: 1 }}>
                    <div
                      style={{
                        height: '100%',
                        width: `${Math.round(sl.energy * 100)}%`,
                        background: idx === selectedSliceIndex ? 'var(--accent-cyan)' : 'var(--accent-amber)',
                      }}
                    />
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {viewMode === 'spectral' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.4fr) minmax(240px, 0.6fr)', gap: 12, flex: 1, minHeight: 190 }}>
            <div className="panel-well" style={{ padding: 6, position: 'relative', minHeight: 180 }}>
              <div style={{ position: 'absolute', top: 10, left: 14, display: 'flex', gap: 12, zIndex: 2 }}>
                <span className="mono" style={{ fontSize: 9, color: '#8C6BFF' }}>■ SAMPLE DNA SPECTRUM</span>
                <span className="mono" style={{ fontSize: 9, color: '#2CE5D8' }}>— LIVE MASTER FFT</span>
              </div>
              <LiveSpectralCanvas sample={activeSample} />
            </div>

            <div className="panel-well" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div className="micro-label" style={{ color: '#B49FFF' }}>
                SAMPLE DNA — ANALYSE RÉELLE
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                {[
                  { k: 'RMS', v: `${dna.rmsDb} dB` },
                  { k: 'PEAK', v: `${dna.peakDb} dB` },
                  { k: 'CREST', v: `${dna.crestFactorDb} dB` },
                  { k: 'CENTROID', v: `${dna.spectralCentroidHz} Hz` },
                  { k: 'BPM EST.', v: `${dna.estimatedBpm}` },
                  { k: 'TONALITÉ', v: dna.estimatedKey },
                  { k: 'LARGEUR ST.', v: `${Math.round(dna.stereoWidth * 100)}%` },
                  { k: 'PERCUSSIF', v: `${Math.round(dna.percussiveScore * 100)}%` },
                ].map((m) => (
                  <div key={m.k} style={{ borderBottom: '1px solid var(--border-subtle)', paddingBottom: 4 }}>
                    <div className="micro-label" style={{ fontSize: 8, color: 'var(--ink-muted)' }}>{m.k}</div>
                    <div className="mono" style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--ink-pure)' }}>{m.v}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {viewMode === 'pads' && selectedPad && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, flex: 1 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="micro-label" style={{ color: 'var(--accent-cyan)' }}>
                PAD MAPPING — PAD {String(selectedPad.index + 1).padStart(2, '0')} ({selectedPad.label})
              </span>
              <span className="mono" style={{ fontSize: 10, color: 'var(--ink-titanium)' }}>
                Note MIDI : {midiNoteToName(selectedPad.midiNote)} (#{selectedPad.midiNote})
              </span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12 }}>
              <div className="panel-well" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <span className="micro-label">MODE DÉCLENCHEMENT</span>
                <div style={{ display: 'flex', gap: 4 }}>
                  {(['oneshot', 'gate', 'loop'] as const).map((mode) => (
                    <button
                      key={mode}
                      className={`hw-btn ${selectedPad.mode === mode ? 'active-cyan' : ''}`}
                      style={{ flex: 1, fontSize: 10, textTransform: 'uppercase' }}
                      onClick={() => onUpdatePad(selectedPad.index, { mode })}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              <div className="panel-well" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <span className="micro-label">CHOKE GROUP</span>
                <div style={{ display: 'flex', gap: 4 }}>
                  {[0, 1, 2].map((g) => (
                    <button
                      key={g}
                      className={`hw-btn ${selectedPad.chokeGroup === g ? 'active-amber' : ''}`}
                      style={{ flex: 1, fontSize: 10 }}
                      onClick={() => onUpdatePad(selectedPad.index, { chokeGroup: g })}
                    >
                      {g === 0 ? 'OFF' : `GRP ${g}`}
                    </button>
                  ))}
                </div>
              </div>

              <div className="panel-well" style={{ padding: 12, display: 'flex', justifyContent: 'space-around' }}>
                <RotaryKnob
                  label="PITCH"
                  value={selectedPad.pitch}
                  min={-24}
                  max={24}
                  defaultValue={0}
                  step={1}
                  bipolar
                  unit=" st"
                  onChange={(pitch) => onUpdatePad(selectedPad.index, { pitch })}
                />
                <RotaryKnob
                  label="GAIN"
                  value={selectedPad.gain}
                  min={0}
                  max={1.5}
                  defaultValue={1}
                  step={0.02}
                  format={(v) => `${Math.round(v * 100)}%`}
                  onChange={(gain) => onUpdatePad(selectedPad.index, { gain })}
                />
                <RotaryKnob
                  label="PAN"
                  value={selectedPad.pan}
                  min={-1}
                  max={1}
                  defaultValue={0}
                  bipolar
                  format={(v) => (Math.abs(v) < 0.04 ? 'C' : v < 0 ? `L${Math.round(-v * 100)}` : `R${Math.round(v * 100)}`)}
                  onChange={(pan) => onUpdatePad(selectedPad.index, { pan })}
                />
              </div>
            </div>
          </div>
        )}

        {viewMode === 'modulation' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.2fr) minmax(240px, 0.8fr)', gap: 14, flex: 1, alignItems: 'center' }}>
            <div className="panel-well" style={{ padding: 14, height: '100%', minHeight: 165, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="micro-label" style={{ color: '#B49FFF' }}>LFO TEMPS RÉEL (SINE OSCILLATOR)</span>
                <div style={{ display: 'flex', gap: 4 }}>
                  {(['none', 'filter', 'pitch', 'pan'] as const).map((t) => (
                    <button
                      key={t}
                      className={`hw-btn ${params.lfoTarget === t ? 'active-uv' : ''}`}
                      style={{ height: 22, padding: '0 9px', fontSize: 9.5, textTransform: 'uppercase' }}
                      onClick={() => onParamsChange({ lfoTarget: t })}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <svg width="100%" height="96" viewBox="0 0 400 96" preserveAspectRatio="none">
                <line x1="0" y1="48" x2="400" y2="48" stroke="rgba(220,232,244,0.08)" />
                <path
                  d={Array.from({ length: 120 }, (_, i) => {
                    const x = (i / 119) * 400;
                    const cycles = Math.max(0.5, params.lfoRate * 0.65);
                    const y = 48 - Math.sin((i / 119) * Math.PI * 2 * cycles) * (params.lfoTarget === 'none' ? 2 : params.lfoDepth * 38);
                    return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
                  }).join(' ')}
                  fill="none"
                  stroke={params.lfoTarget === 'none' ? '#555E6B' : '#8C6BFF'}
                  strokeWidth="2"
                />
              </svg>
            </div>

            <div className="panel-well" style={{ padding: 14, display: 'flex', justifyContent: 'space-around', alignItems: 'center', height: '100%' }}>
              <RotaryKnob
                label="RATE"
                value={params.lfoRate}
                min={0.1}
                max={16}
                defaultValue={2.4}
                step={0.1}
                size={54}
                accent="uv"
                unit=" Hz"
                onChange={(lfoRate) => onParamsChange({ lfoRate })}
              />
              <RotaryKnob
                label="DEPTH"
                value={params.lfoDepth}
                min={0}
                max={1}
                defaultValue={0.35}
                step={0.01}
                size={54}
                accent="uv"
                format={(v) => `${Math.round(v * 100)}%`}
                onChange={(lfoDepth) => onParamsChange({ lfoDepth })}
              />
            </div>
          </div>
        )}
      </div>

      {/* Bottom Half: 16-Pad Velocity Matrix + Live 16-Step Pattern Sequencer */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: showPattern ? 'minmax(300px, 0.95fr) minmax(0, 1.35fr)' : '1fr',
          gap: 10,
          minHeight: 220,
        }}
      >
        {/* 4x4 Hardware Pad Bank */}
        <section className="panel" style={{ padding: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="micro-label" style={{ color: 'var(--ink-pure)' }}>
              PAD MATRIX · 16 SLICES
            </span>
            <button
              className="mono"
              style={{ fontSize: 9.5, color: 'var(--accent-cyan)' }}
              onClick={() => setShowPattern((v) => !v)}
            >
              {showPattern ? 'Masquer Séquenceur' : 'Afficher Séquenceur'}
            </button>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, 1fr)',
              gridTemplateRows: 'repeat(4, minmax(42px, 1fr))',
              gap: 6,
              flex: 1,
            }}
          >
            {pads.map((pad) => {
              const isSelected = pad.index === selectedPadIndex;
              const isPlayingPad = playingSliceIndex === pad.sliceIndex;
              return (
                <button
                  key={pad.index}
                  onPointerDown={() => {
                    onSelectPad(pad.index);
                    onTriggerPad(pad.index);
                  }}
                  style={{
                    position: 'relative',
                    borderRadius: 4,
                    padding: '5px 7px',
                    textAlign: 'left',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    background: isPlayingPad
                      ? 'linear-gradient(180deg, rgba(44,229,216,0.28) 0%, rgba(44,229,216,0.12) 100%)'
                      : 'linear-gradient(180deg, #1B2028 0%, #11151B 100%)',
                    border: isPlayingPad
                      ? `1px solid ${pad.color}`
                      : isSelected
                        ? `1px solid rgba(44,229,216,0.55)`
                        : '1px solid rgba(220,232,244,0.1)',
                    boxShadow: isPlayingPad
                      ? `0 0 14px ${pad.color}44, inset 0 1px 0 rgba(255,255,255,0.2)`
                      : 'var(--shadow-bevel)',
                  }}
                >
                  {/* LED Strip */}
                  <span
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 6,
                      right: 6,
                      height: 2,
                      background: isPlayingPad || isSelected ? pad.color : `${pad.color}66`,
                      boxShadow: isPlayingPad ? `0 0 8px ${pad.color}` : 'none',
                    }}
                  />
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="mono" style={{ fontSize: 10, fontWeight: 600, color: 'var(--ink-pure)' }}>
                      {pad.label}
                    </span>
                    <span className="mono" style={{ fontSize: 8.5, color: 'var(--ink-muted)' }}>
                      {midiNoteToName(pad.midiNote)}
                    </span>
                  </div>
                  <div className="mono" style={{ fontSize: 8, color: isSelected ? 'var(--accent-cyan)' : 'var(--ink-titanium)' }}>
                    {pad.mode.toUpperCase()}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Live 16-Step Groove Sequencer */}
        {showPattern && (
          <section className="panel" style={{ padding: 10, display: 'flex', flexDirection: 'column', gap: 8, overflowX: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="micro-label" style={{ color: 'var(--ink-pure)' }}>
                  PATTERN SEQUENCER · 16 PAS
                </span>
                <span className="editorial" style={{ fontSize: 12.5, color: 'var(--ink-titanium)' }}>
                  Appuyez sur Play (Espace) pour lancer le groove.
                </span>
              </div>
              <div style={{ display: 'flex', gap: 4 }}>
                <button className="hw-btn active-amber" style={{ height: 22, padding: '0 8px', fontSize: 9.5 }} onClick={onRandomPattern}>
                  Variation
                </button>
                <button className="hw-btn" style={{ height: 22, padding: '0 8px', fontSize: 9.5 }} onClick={onClearPattern}>
                  Clear
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 3, flex: 1, justifyContent: 'space-between', minWidth: 460 }}>
              {pattern.map((row, rIdx) => (
                <div
                  key={rIdx}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '44px repeat(16, 1fr)',
                    gap: 3,
                    alignItems: 'center',
                  }}
                >
                  <button
                    className="mono"
                    onClick={() => onTriggerPad(rIdx)}
                    style={{
                      fontSize: 9.5,
                      textAlign: 'left',
                      color: rIdx === selectedSliceIndex ? 'var(--accent-cyan)' : 'var(--ink-titanium)',
                      paddingLeft: 2,
                    }}
                  >
                    S{String(rIdx + 1).padStart(2, '0')}
                  </button>
                  {row.map((on, sIdx) => {
                    const isHead = isPlaying && currentStep === sIdx;
                    const beatGroup = Math.floor(sIdx / 4) % 2 === 1;
                    return (
                      <button
                        key={sIdx}
                        onClick={() => onTogglePatternStep(rIdx, sIdx)}
                        style={{
                          height: 19,
                          borderRadius: 2,
                          background: on
                            ? isHead
                              ? '#F5A623'
                              : '#2CE5D8'
                            : isHead
                              ? 'rgba(245,166,35,0.22)'
                              : beatGroup
                                ? '#161A22'
                                : '#0F1218',
                          border: isHead
                            ? '1px solid #F5A623'
                            : on
                              ? '1px solid rgba(44,229,216,0.8)'
                              : '1px solid rgba(220,232,244,0.06)',
                          boxShadow: on && isHead ? '0 0 8px rgba(245,166,35,0.65)' : 'none',
                        }}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
