import React from 'react';
import type { DrumTrack, ModuleId, SampleItem, SamplerParams, ScratchDeckState } from '../types/sonic';
import { RotaryKnob } from './RotaryKnob';

interface ContextualInspectorProps {
  open: boolean;
  activeModule: ModuleId;
  activeSample: SampleItem | undefined;
  samplerParams: SamplerParams;
  selectedDrumTrack: DrumTrack | undefined;
  deckA: ScratchDeckState;
  deckB: ScratchDeckState;
  onParamsChange: (patch: Partial<SamplerParams>) => void;
  onUpdateDrumTrack: (patch: Partial<DrumTrack>) => void;
  onUpdateDeck: (id: 'A' | 'B', patch: Partial<ScratchDeckState>) => void;
  onClose: () => void;
}

export const ContextualInspector: React.FC<ContextualInspectorProps> = ({
  open,
  activeModule,
  activeSample,
  samplerParams,
  selectedDrumTrack,
  deckA,
  deckB,
  onParamsChange,
  onUpdateDrumTrack,
  onUpdateDeck,
  onClose,
}) => {
  if (!open) return null;

  return (
    <aside className="inspector">
      <div className="inspector-header">
        <div>
          <div className="micro-label" style={{ color: 'var(--accent-cyan)' }}>
            INSPECTEUR
          </div>
          <div style={{ fontSize: 12, fontWeight: 600, marginTop: 1 }}>
            {activeModule === 'sampler'
              ? activeSample?.name ?? 'Sampler'
              : activeModule === 'scratch'
                ? 'Scratch Engine'
                : activeModule === 'beat'
                  ? selectedDrumTrack?.name ?? 'Beat Lab'
                  : 'Vue d’ensemble'}
          </div>
        </div>
        <button className="hw-btn icon-only" style={{ height: 22, width: 22 }} onClick={onClose} title="Masquer l’inspecteur">
          ×
        </button>
      </div>

      {activeModule === 'sampler' && (
        <>
          {/* Pitch & Global */}
          <div className="inspector-section">
            <div className="micro-label" style={{ marginBottom: 10 }}>PITCH & GAIN</div>
            <div style={{ display: 'flex', justifyContent: 'space-around' }}>
              <RotaryKnob
                label="PITCH"
                value={samplerParams.pitch}
                min={-24}
                max={24}
                defaultValue={0}
                step={1}
                bipolar
                unit=" st"
                onChange={(pitch) => onParamsChange({ pitch })}
              />
              <RotaryKnob
                label="FINE"
                value={samplerParams.fine}
                min={-100}
                max={100}
                defaultValue={0}
                step={1}
                bipolar
                unit=" c"
                onChange={(fine) => onParamsChange({ fine })}
              />
              <RotaryKnob
                label="GAIN"
                value={samplerParams.gain}
                min={0}
                max={1.5}
                defaultValue={0.92}
                step={0.01}
                format={(v) => `${Math.round(v * 100)}%`}
                onChange={(gain) => onParamsChange({ gain })}
              />
            </div>
          </div>

          {/* Filter & Saturation */}
          <div className="inspector-section">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <span className="micro-label">FILTRE & DRIVE</span>
              <div style={{ display: 'flex', gap: 2 }}>
                {(['lowpass', 'highpass', 'bandpass'] as const).map((m) => (
                  <button
                    key={m}
                    className={`hw-btn ${samplerParams.filterMode === m ? 'active-cyan' : ''}`}
                    style={{ height: 18, padding: '0 5px', fontSize: 8.5, textTransform: 'uppercase' }}
                    onClick={() => onParamsChange({ filterMode: m })}
                  >
                    {m === 'lowpass' ? 'LP' : m === 'highpass' ? 'HP' : 'BP'}
                  </button>
                ))}
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-around' }}>
              <RotaryKnob
                label="CUTOFF"
                value={samplerParams.filterCutoff}
                min={80}
                max={18000}
                defaultValue={14500}
                accent="cyan"
                format={(v) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : `${Math.round(v)}`)}
                onChange={(filterCutoff) => onParamsChange({ filterCutoff })}
              />
              <RotaryKnob
                label="RES"
                value={samplerParams.filterResonance}
                min={0.5}
                max={14}
                defaultValue={1.2}
                step={0.1}
                accent="cyan"
                onChange={(filterResonance) => onParamsChange({ filterResonance })}
              />
              <RotaryKnob
                label="DRIVE"
                value={samplerParams.drive}
                min={0}
                max={1}
                defaultValue={0.08}
                step={0.01}
                accent="amber"
                format={(v) => `${Math.round(v * 100)}%`}
                onChange={(drive) => onParamsChange({ drive })}
              />
            </div>
          </div>

          {/* Envelope ADSR */}
          <div className="inspector-section">
            <div className="micro-label" style={{ marginBottom: 10 }}>ENVELOPPE ADSR</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, justifyItems: 'center' }}>
              <RotaryKnob
                label="ATTACK"
                value={samplerParams.attack}
                min={0.002}
                max={1.2}
                defaultValue={0.005}
                step={0.002}
                size={40}
                accent="pure"
                format={(v) => `${Math.round(v * 1000)}ms`}
                onChange={(attack) => onParamsChange({ attack })}
              />
              <RotaryKnob
                label="DECAY"
                value={samplerParams.decay}
                min={0.02}
                max={2}
                defaultValue={0.18}
                step={0.01}
                size={40}
                accent="pure"
                format={(v) => `${Math.round(v * 1000)}ms`}
                onChange={(decay) => onParamsChange({ decay })}
              />
              <RotaryKnob
                label="SUSTAIN"
                value={samplerParams.sustain}
                min={0.05}
                max={1}
                defaultValue={0.9}
                step={0.01}
                size={40}
                accent="pure"
                format={(v) => `${Math.round(v * 100)}%`}
                onChange={(sustain) => onParamsChange({ sustain })}
              />
              <RotaryKnob
                label="RELEASE"
                value={samplerParams.release}
                min={0.02}
                max={2.4}
                defaultValue={0.22}
                step={0.01}
                size={40}
                accent="pure"
                format={(v) => `${Math.round(v * 1000)}ms`}
                onChange={(release) => onParamsChange({ release })}
              />
            </div>
          </div>

          {/* Spatial Send FX */}
          <div className="inspector-section">
            <div className="micro-label" style={{ marginBottom: 10 }}>SENDS — DELAY & REVERB</div>
            <div style={{ display: 'flex', justifyContent: 'space-around' }}>
              <RotaryKnob
                label="DELAY"
                value={samplerParams.delaySend}
                min={0}
                max={1}
                defaultValue={0.14}
                step={0.01}
                size={42}
                accent="ice"
                format={(v) => `${Math.round(v * 100)}%`}
                onChange={(delaySend) => onParamsChange({ delaySend })}
              />
              <RotaryKnob
                label="FDBK"
                value={samplerParams.delayFeedback}
                min={0}
                max={0.8}
                defaultValue={0.34}
                step={0.01}
                size={42}
                accent="ice"
                format={(v) => `${Math.round(v * 100)}%`}
                onChange={(delayFeedback) => onParamsChange({ delayFeedback })}
              />
              <RotaryKnob
                label="REVERB"
                value={samplerParams.reverbSend}
                min={0}
                max={1}
                defaultValue={0.16}
                step={0.01}
                size={42}
                accent="uv"
                format={(v) => `${Math.round(v * 100)}%`}
                onChange={(reverbSend) => onParamsChange({ reverbSend })}
              />
            </div>
          </div>
        </>
      )}

      {activeModule === 'scratch' && (
        <div className="inspector-section" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="micro-label" style={{ color: 'var(--accent-amber)' }}>
            RÉGLAGES PLATINES
          </div>
          <p style={{ fontSize: 11.5, color: 'var(--ink-titanium)', lineHeight: 1.5 }}>
            Attrapez directement un vinyle à la souris ou au tactile pour scratcher en temps réel. L’AudioWorklet lisse les vitesses signées par interpolation cubique d’Hermite 4 points.
          </p>
          <div className="panel-well" style={{ padding: 10 }}>
            <div className="micro-label" style={{ color: 'var(--accent-cyan)', marginBottom: 6 }}>DECK A</div>
            <div className="mono" style={{ fontSize: 10.5, color: 'var(--ink-bright)' }}>
              Plage pitch : ±{Math.round(deckA.pitchRange * 100)}% · Moteur : {deckA.motorOn ? 'ON' : 'OFF'}
            </div>
            <button
              className="hw-btn"
              style={{ marginTop: 8, width: '100%' }}
              onClick={() => onUpdateDeck('A', { pitchOffset: 0, eqLow: 0, eqMid: 0, eqHigh: 0, filter: 0 })}
            >
              Reset EQ & Pitch A
            </button>
          </div>
          <div className="panel-well" style={{ padding: 10 }}>
            <div className="micro-label" style={{ color: 'var(--accent-ice)', marginBottom: 6 }}>DECK B</div>
            <div className="mono" style={{ fontSize: 10.5, color: 'var(--ink-bright)' }}>
              Plage pitch : ±{Math.round(deckB.pitchRange * 100)}% · Moteur : {deckB.motorOn ? 'ON' : 'OFF'}
            </div>
            <button
              className="hw-btn"
              style={{ marginTop: 8, width: '100%' }}
              onClick={() => onUpdateDeck('B', { pitchOffset: 0, eqLow: 0, eqMid: 0, eqHigh: 0, filter: 0 })}
            >
              Reset EQ & Pitch B
            </button>
          </div>
        </div>
      )}

      {activeModule === 'beat' && selectedDrumTrack && (
        <>
          <div className="inspector-section">
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 10 }}>
              <span style={{ width: 8, height: 8, borderRadius: 1, background: selectedDrumTrack.color }} />
              <span className="micro-label" style={{ color: selectedDrumTrack.color }}>
                SYNTHÈSE DRUM · {selectedDrumTrack.voice.toUpperCase()}
              </span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, justifyItems: 'center' }}>
              <RotaryKnob
                label="PITCH"
                value={selectedDrumTrack.pitch}
                min={-12}
                max={12}
                defaultValue={0}
                step={0.5}
                bipolar
                size={46}
                accent="cyan"
                unit=" st"
                onChange={(pitch) => onUpdateDrumTrack({ pitch })}
              />
              <RotaryKnob
                label="DECAY"
                value={selectedDrumTrack.decay}
                min={0.04}
                max={1.2}
                defaultValue={0.25}
                step={0.01}
                size={46}
                accent="amber"
                format={(v) => `${Math.round(v * 1000)}ms`}
                onChange={(decay) => onUpdateDrumTrack({ decay })}
              />
              <RotaryKnob
                label="TONE"
                value={selectedDrumTrack.tone}
                min={0}
                max={1}
                defaultValue={0.5}
                step={0.01}
                size={46}
                accent="ice"
                format={(v) => `${Math.round(v * 100)}%`}
                onChange={(tone) => onUpdateDrumTrack({ tone })}
              />
              <RotaryKnob
                label="DRIVE"
                value={selectedDrumTrack.drive}
                min={0}
                max={1}
                defaultValue={0.15}
                step={0.01}
                size={46}
                accent="uv"
                format={(v) => `${Math.round(v * 100)}%`}
                onChange={(drive) => onUpdateDrumTrack({ drive })}
              />
            </div>
          </div>

          <div className="inspector-section">
            <div className="micro-label" style={{ marginBottom: 10 }}>NIVEAU & PANORAMIQUE</div>
            <div style={{ display: 'flex', justifyContent: 'space-around' }}>
              <RotaryKnob
                label="GAIN"
                value={selectedDrumTrack.gain}
                min={0}
                max={1.4}
                defaultValue={0.85}
                step={0.02}
                size={46}
                accent="pure"
                format={(v) => `${Math.round(v * 100)}%`}
                onChange={(gain) => onUpdateDrumTrack({ gain })}
              />
              <RotaryKnob
                label="PAN"
                value={selectedDrumTrack.pan}
                min={-1}
                max={1}
                defaultValue={0}
                step={0.02}
                bipolar
                size={46}
                accent="cyan"
                format={(v) => (Math.abs(v) < 0.04 ? 'C' : v < 0 ? `L${Math.round(-v * 100)}` : `R${Math.round(v * 100)}`)}
                onChange={(pan) => onUpdateDrumTrack({ pan })}
              />
            </div>
          </div>
        </>
      )}

      {activeModule !== 'sampler' && activeModule !== 'scratch' && activeModule !== 'beat' && (
        <div className="inspector-section" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="micro-label">SAMPLE DNA ACTIF</div>
          {activeSample ? (
            <div className="panel-well" style={{ padding: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ fontSize: 12, fontWeight: 600 }}>{activeSample.name}</div>
              <div className="mono" style={{ fontSize: 10, color: 'var(--ink-titanium)' }}>
                RMS {activeSample.dna.rmsDb} dB · Peak {activeSample.dna.peakDb} dB
              </div>
              <div className="mono" style={{ fontSize: 10, color: 'var(--ink-titanium)' }}>
                Centroïde {activeSample.dna.spectralCentroidHz} Hz · {activeSample.dna.estimatedKey}
              </div>
              <div className="mono" style={{ fontSize: 10, color: 'var(--accent-cyan)' }}>
                BPM estimé : {activeSample.dna.estimatedBpm}
              </div>
            </div>
          ) : (
            <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
              Activez le moteur audio pour charger et inspecter les samples de studio.
            </div>
          )}
          <div className="panel-well" style={{ padding: 10 }}>
            <div className="micro-label" style={{ marginBottom: 4 }}>RACCOURCIS</div>
            <div className="mono" style={{ fontSize: 10, color: 'var(--ink-titanium)', lineHeight: 1.7 }}>
              <div>Espace · Lecture / Stop</div>
              <div>K · Clavier musical</div>
              <div>Ctrl+Z / Ctrl+Y · Undo / Redo</div>
              <div>Double-clic knob · Reset</div>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
};
