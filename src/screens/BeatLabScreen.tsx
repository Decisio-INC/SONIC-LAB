import React, { useEffect, useRef, useState } from 'react';
import type {
  AutomationLane,
  AutomationTarget,
  BeatBank,
  BeatStep,
  BeatViewMode,
  DrumTrack,
  LoopSlot,
  PianoNote,
} from '../types/sonic';
import { midiNoteToName } from '../audio/dsp';
import { IconSpark } from '../components/Icons';
import { LooperDock } from '../components/LooperDock';

interface BeatLabScreenProps {
  banks: BeatBank[];
  activeBankId: 'A' | 'B' | 'C' | 'D';
  patternLength: 16 | 32;
  swing: number;
  currentStep: number;
  isPlaying: boolean;
  selectedTrackIndex: number;
  viewMode: BeatViewMode;
  pianoVoice: 'synth' | 'sampler';
  automationLanes: AutomationLane[];
  loopSlots: LoopSlot[];
  onSelectBank: (id: 'A' | 'B' | 'C' | 'D') => void;
  onPatternLengthChange: (len: 16 | 32) => void;
  onSwingChange: (val: number) => void;
  onViewModeChange: (m: BeatViewMode) => void;
  onPianoVoiceChange: (v: 'synth' | 'sampler') => void;
  onSelectTrack: (idx: number) => void;
  onTriggerTrack: (idx: number) => void;
  onUpdateTrack: (idx: number, patch: Partial<DrumTrack>) => void;
  onToggleStep: (trackIdx: number, stepIdx: number) => void;
  onUpdateStep: (trackIdx: number, stepIdx: number, patch: Partial<BeatStep>) => void;
  onInfiniteGroove: () => void;
  onClearBank: () => void;
  onToggleNote: (midi: number, startStep: number) => void;
  onAuditionNote: (midi: number) => void;
  onClearNotes: () => void;
  onUpdateAutomation: (target: AutomationTarget, patch: Partial<AutomationLane>) => void;
  onSetAutomationPoint: (target: AutomationTarget, stepIdx: number, value: number) => void;
  onLooperRecordToggle: (idx: number) => void;
  onLooperPlayToggle: (idx: number) => void;
  onLooperClear: (idx: number) => void;
}

const PIANO_SCALES: Record<string, number[]> = {
  'F min': [5, 7, 8, 10, 0, 1, 3],
  'C min': [0, 2, 3, 5, 7, 8, 10],
  'A min': [9, 11, 0, 2, 4, 5, 7],
  'Chromatic': [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
};

const BLACK_SEMITONES = new Set([1, 3, 6, 8, 10]);

/**
 * Real-time circular Groove Radar visualizer showing active rhythm distribution & playhead.
 */
const GrooveRadar: React.FC<{
  tracks: DrumTrack[];
  patternLength: 16 | 32;
  currentStep: number;
  isPlaying: boolean;
}> = ({ tracks, patternLength, currentStep, isPlaying }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const size = 152;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    const cx = size / 2;
    const cy = size / 2;
    const maxR = size / 2 - 12;

    // Background rings
    ctx.fillStyle = '#060709';
    ctx.beginPath();
    ctx.arc(cx, cy, maxR + 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(220,232,244,0.08)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Radial spokes
    for (let s = 0; s < 16; s++) {
      const a = (s / 16) * Math.PI * 2 - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * maxR, cy + Math.sin(a) * maxR);
      ctx.strokeStyle = s % 4 === 0 ? 'rgba(220,232,244,0.12)' : 'rgba(220,232,244,0.04)';
      ctx.stroke();
    }

    // Track orbital rings (first 6 voices)
    const displayTracks = tracks.slice(0, 6);
    displayTracks.forEach((tr, ti) => {
      const r = 18 + ((ti + 0.5) / displayTracks.length) * (maxR - 18);
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(220,232,244,0.05)';
      ctx.stroke();
      if (tr.muted) return;
      for (let s = 0; s < Math.min(16, patternLength); s++) {
        const st = tr.steps[s];
        if (!st?.active) continue;
        const a = (s / 16) * Math.PI * 2 - Math.PI / 2;
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        ctx.beginPath();
        ctx.arc(x, y, st.accent ? 3.2 : 2.3, 0, Math.PI * 2);
        ctx.fillStyle = tr.color;
        ctx.fill();
      }
    });

    // Sweeping playhead needle
    const headStep = currentStep % 16;
    const ha = (headStep / 16) * Math.PI * 2 - Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(ha) * maxR, cy + Math.sin(ha) * maxR);
    ctx.strokeStyle = isPlaying ? '#F5A623' : 'rgba(44,229,216,0.45)';
    ctx.lineWidth = isPlaying ? 1.8 : 1;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 4, 0, Math.PI * 2);
    ctx.fillStyle = isPlaying ? '#F5A623' : '#2CE5D8';
    ctx.fill();
  }, [tracks, patternLength, currentStep, isPlaying]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: 152, height: 152, display: 'block', margin: '0 auto' }}
    />
  );
};

export const BeatLabScreen: React.FC<BeatLabScreenProps> = ({
  banks,
  activeBankId,
  patternLength,
  swing,
  currentStep,
  isPlaying,
  selectedTrackIndex,
  viewMode,
  pianoVoice,
  automationLanes,
  loopSlots,
  onSelectBank,
  onPatternLengthChange,
  onSwingChange,
  onViewModeChange,
  onPianoVoiceChange,
  onSelectTrack,
  onTriggerTrack,
  onUpdateTrack,
  onToggleStep,
  onUpdateStep,
  onInfiniteGroove,
  onClearBank,
  onToggleNote,
  onAuditionNote,
  onClearNotes,
  onUpdateAutomation,
  onSetAutomationPoint,
  onLooperRecordToggle,
  onLooperPlayToggle,
  onLooperClear,
}) => {
  const [advancedMode, setAdvancedMode] = useState(true);
  const [page, setPage] = useState<0 | 1>(0);
  const [stepLane, setStepLane] = useState<'velocity' | 'probability' | 'ratchet'>('velocity');
  const [scaleName, setScaleName] = useState<string>('F min');

  const activeBank = banks.find((b) => b.id === activeBankId) ?? banks[0];
  const tracks = activeBank.tracks;
  const selectedTrack = tracks[selectedTrackIndex] ?? tracks[0];
  const stepOffset = patternLength === 32 ? page * 16 : 0;

  // Piano roll range: C2 (36) .. C4 (60) descending
  const pianoMidis = Array.from({ length: 25 }, (_, i) => 60 - i);
  const scaleSet = new Set(PIANO_SCALES[scaleName] ?? PIANO_SCALES['Chromatic']);

  const noteMap = new Map<string, PianoNote>();
  activeBank.notes.forEach((n) => {
    noteMap.set(`${n.midi}:${n.startStep}`, n);
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', padding: '12px 14px', gap: 10, minHeight: 0 }}>
      {/* Top Toolbar */}
      <div
        className="panel"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          padding: '6px 10px',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className="micro-label" style={{ color: 'var(--accent-amber)', letterSpacing: '0.16em' }}>
            BEAT LAB · V2
          </span>

          {/* Bank Switcher A/B/C/D */}
          <div style={{ display: 'flex', gap: 2, background: '#060709', padding: 2, borderRadius: 3, border: '1px solid var(--border-hairline)' }}>
            {banks.map((b) => (
              <button
                key={b.id}
                className={`hw-btn ${activeBankId === b.id ? 'active-amber' : ''}`}
                style={{ height: 22, padding: '0 8px', fontSize: 10, border: activeBankId === b.id ? undefined : '1px solid transparent', background: activeBankId === b.id ? undefined : 'transparent', boxShadow: 'none' }}
                onClick={() => onSelectBank(b.id)}
                title={`Bank ${b.id} — ${b.label}`}
              >
                {b.id}
              </button>
            ))}
          </div>

          <span className="mono" style={{ fontSize: 10, color: 'var(--ink-muted)' }}>
            {activeBank.label}
          </span>
        </div>

        {/* View Tabs */}
        <div style={{ display: 'flex', gap: 2, background: '#060709', padding: 2, borderRadius: 3, border: '1px solid var(--border-hairline)' }}>
          {(
            [
              { id: 'sequencer', label: 'Drum Sequencer' },
              { id: 'pianoroll', label: 'Piano Roll' },
              { id: 'automation', label: 'Automation' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              className={`hw-btn ${viewMode === tab.id ? (tab.id === 'automation' ? 'active-uv' : 'active-cyan') : ''}`}
              style={{ height: 24, padding: '0 10px', fontSize: 10.5, border: viewMode === tab.id ? undefined : '1px solid transparent', background: viewMode === tab.id ? undefined : 'transparent', boxShadow: 'none' }}
              onClick={() => onViewModeChange(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Right Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <span className="micro-label" style={{ fontSize: 8.5 }}>SWING</span>
            <input
              type="range"
              min={0}
              max={0.62}
              step={0.01}
              value={swing}
              onChange={(e) => onSwingChange(parseFloat(e.target.value))}
              style={{ width: 62, accentColor: '#F5A623' }}
            />
            <span className="mono" style={{ fontSize: 10, width: 30 }}>
              {Math.round(swing * 100)}%
            </span>
          </div>

          {viewMode === 'sequencer' && (
            <button
              className={`hw-btn ${advancedMode ? 'active-cyan' : ''}`}
              style={{ height: 24, padding: '0 8px', fontSize: 9.5 }}
              onClick={() => setAdvancedMode((v) => !v)}
            >
              {advancedMode ? 'AVANCÉ' : 'SIMPLE'}
            </button>
          )}

          <button
            className="hw-btn active-uv"
            style={{ height: 24, padding: '0 10px', fontSize: 10 }}
            onClick={onInfiniteGroove}
            title="INFINITE GROOVE : génère des variations en préservant l'ancre kick/snare"
          >
            <IconSpark size={11} /> Infinite Groove
          </button>

          <button
            className="hw-btn"
            style={{ height: 24, padding: '0 8px', fontSize: 9.5 }}
            onClick={viewMode === 'pianoroll' ? onClearNotes : onClearBank}
          >
            Clear
          </button>
        </div>
      </div>

      {/* Main Workspace Split */}
      <div style={{ flex: 1, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 186px', gap: 10, minHeight: 0 }}>
        {/* Primary Editor Panel */}
        <section className="panel" style={{ display: 'flex', flexDirection: 'column', padding: 10, gap: 8, minHeight: 0, overflow: 'hidden' }}>
          {viewMode === 'sequencer' && (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span className="micro-label" style={{ color: 'var(--ink-pure)' }}>
                    DRUM MACHINE · 8 VOIX ANALOG/FM
                  </span>
                  <div style={{ display: 'flex', gap: 2 }}>
                    {([16, 32] as const).map((len) => (
                      <button
                        key={len}
                        className={`hw-btn ${patternLength === len ? 'active-cyan' : ''}`}
                        style={{ height: 20, padding: '0 6px', fontSize: 9 }}
                        onClick={() => {
                          onPatternLengthChange(len);
                          if (len === 16) setPage(0);
                        }}
                      >
                        {len}
                      </button>
                    ))}
                  </div>
                  {patternLength === 32 && (
                    <div style={{ display: 'flex', gap: 2 }}>
                      <button
                        className={`hw-btn ${page === 0 ? 'active-amber' : ''}`}
                        style={{ height: 20, padding: '0 7px', fontSize: 9 }}
                        onClick={() => setPage(0)}
                      >
                        1–16
                      </button>
                      <button
                        className={`hw-btn ${page === 1 ? 'active-amber' : ''}`}
                        style={{ height: 20, padding: '0 7px', fontSize: 9 }}
                        onClick={() => setPage(1)}
                      >
                        17–32
                      </button>
                    </div>
                  )}
                </div>

                <span className="mono" style={{ fontSize: 9.5, color: 'var(--ink-muted)' }}>
                  Piste active : <strong style={{ color: selectedTrack.color }}>{selectedTrack.name}</strong>
                </span>
              </div>

              {/* Step Grid */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: 1, justifyContent: 'center', overflowX: 'auto' }}>
                {/* Step Ruler Numbers */}
                <div style={{ display: 'grid', gridTemplateColumns: '154px repeat(16, minmax(22px, 1fr))', gap: 4, alignItems: 'center' }}>
                  <div className="micro-label" style={{ fontSize: 8, paddingLeft: 4 }}>VOIX / M · S</div>
                  {Array.from({ length: 16 }, (_, i) => {
                    const realStep = stepOffset + i;
                    const isHead = isPlaying && currentStep === realStep;
                    return (
                      <div
                        key={i}
                        className="mono"
                        style={{
                          textAlign: 'center',
                          fontSize: 9,
                          color: isHead ? '#F5A623' : i % 4 === 0 ? 'var(--ink-bright)' : 'var(--ink-muted)',
                          fontWeight: isHead || i % 4 === 0 ? 600 : 400,
                        }}
                      >
                        {String(realStep + 1).padStart(2, '0')}
                      </div>
                    );
                  })}
                </div>

                {tracks.map((tr, tIdx) => {
                  const isSel = tIdx === selectedTrackIndex;
                  return (
                    <div
                      key={tr.id}
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '154px repeat(16, minmax(22px, 1fr))',
                        gap: 4,
                        alignItems: 'center',
                      }}
                    >
                      {/* Track Header */}
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 4,
                          height: 30,
                          padding: '0 5px',
                          borderRadius: 3,
                          background: isSel ? 'rgba(44,229,216,0.08)' : '#0C0F14',
                          border: isSel ? `1px solid ${tr.color}66` : '1px solid var(--border-subtle)',
                        }}
                      >
                        <button
                          onClick={() => {
                            onSelectTrack(tIdx);
                            onTriggerTrack(tIdx);
                          }}
                          style={{
                            flex: 1,
                            textAlign: 'left',
                            display: 'flex',
                            alignItems: 'center',
                            gap: 5,
                            minWidth: 0,
                          }}
                          title={`Jouer ${tr.name}`}
                        >
                          <span style={{ width: 3, height: 18, background: tr.color, borderRadius: 1, flexShrink: 0 }} />
                          <span
                            className="mono"
                            style={{
                              fontSize: 9.5,
                              color: tr.muted ? 'var(--ink-dim)' : 'var(--ink-pure)',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {tr.name}
                          </span>
                        </button>
                        <button
                          onClick={() => onUpdateTrack(tIdx, { muted: !tr.muted })}
                          className="mono"
                          style={{
                            width: 18,
                            height: 18,
                            fontSize: 8.5,
                            borderRadius: 2,
                            background: tr.muted ? 'rgba(255,77,94,0.22)' : 'rgba(255,255,255,0.04)',
                            color: tr.muted ? '#FF4D5E' : 'var(--ink-muted)',
                            border: tr.muted ? '1px solid rgba(255,77,94,0.5)' : '1px solid transparent',
                          }}
                          title="Mute"
                        >
                          M
                        </button>
                        <button
                          onClick={() => onUpdateTrack(tIdx, { solo: !tr.solo })}
                          className="mono"
                          style={{
                            width: 18,
                            height: 18,
                            fontSize: 8.5,
                            borderRadius: 2,
                            background: tr.solo ? 'rgba(245,166,35,0.22)' : 'rgba(255,255,255,0.04)',
                            color: tr.solo ? '#F5A623' : 'var(--ink-muted)',
                            border: tr.solo ? '1px solid rgba(245,166,35,0.5)' : '1px solid transparent',
                          }}
                          title="Solo"
                        >
                          S
                        </button>
                      </div>

                      {/* 16 tactile step pads */}
                      {Array.from({ length: 16 }, (_, s) => {
                        const realStep = stepOffset + s;
                        const st = tr.steps[realStep];
                        const isHead = isPlaying && currentStep === realStep;
                        const groupAlt = Math.floor(s / 4) % 2 === 1;
                        return (
                          <button
                            key={s}
                            onClick={(e) => {
                              onSelectTrack(tIdx);
                              if (e.shiftKey && st.active) {
                                onUpdateStep(tIdx, realStep, { accent: !st.accent });
                              } else {
                                onToggleStep(tIdx, realStep);
                              }
                            }}
                            style={{
                              position: 'relative',
                              height: 30,
                              borderRadius: 3,
                              overflow: 'hidden',
                              background: st.active
                                ? '#0E1319'
                                : isHead
                                  ? 'rgba(245,166,35,0.16)'
                                  : groupAlt
                                    ? '#141820'
                                    : '#0D1015',
                              border: isHead
                                ? '1px solid #F5A623'
                                : st.active
                                  ? `1px solid ${tr.color}`
                                  : '1px solid rgba(220,232,244,0.07)',
                              boxShadow: st.active && isHead ? `0 0 10px ${tr.color}88` : 'none',
                            }}
                            title={`Pas ${realStep + 1} · Clic: Activer · Shift+Clic: Accent · Vél ${Math.round(st.velocity * 100)}% · Prob ${Math.round(st.probability * 100)}%`}
                          >
                            {st.active && (
                              <>
                                <div
                                  style={{
                                    position: 'absolute',
                                    left: 0,
                                    right: 0,
                                    bottom: 0,
                                    height: `${Math.round(st.velocity * 100)}%`,
                                    background: isHead ? '#F5A623' : tr.color,
                                    opacity: st.probability < 1 ? 0.52 + st.probability * 0.45 : 0.85,
                                  }}
                                />
                                {st.accent && (
                                  <span
                                    style={{
                                      position: 'absolute',
                                      top: 0,
                                      left: 0,
                                      right: 0,
                                      height: 3,
                                      background: '#F5A623',
                                    }}
                                  />
                                )}
                                {st.ratchet > 1 && (
                                  <span
                                    className="mono"
                                    style={{
                                      position: 'absolute',
                                      top: 2,
                                      right: 2,
                                      padding: '0 2px',
                                      borderRadius: 1,
                                      fontSize: 7.5,
                                      fontWeight: 700,
                                      background: 'rgba(6,8,10,0.85)',
                                      color: '#F5A623',
                                      lineHeight: 1.25,
                                    }}
                                  >
                                    {st.ratchet}×
                                  </span>
                                )}
                              </>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
              </div>

              {/* Advanced Per-Step Lane Editor (Velocity / Probability / Ratchet) */}
              {advancedMode && (
                <div className="panel-well" style={{ padding: '7px 10px', display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      <span className="micro-label" style={{ color: selectedTrack.color, marginRight: 6 }}>
                        {selectedTrack.name}
                      </span>
                      {(['velocity', 'probability', 'ratchet'] as const).map((lane) => (
                        <button
                          key={lane}
                          className={`hw-btn ${stepLane === lane ? 'active-amber' : ''}`}
                          style={{ height: 19, padding: '0 7px', fontSize: 8.5, textTransform: 'uppercase' }}
                          onClick={() => setStepLane(lane)}
                        >
                          {lane}
                        </button>
                      ))}
                    </div>
                    <span className="mono" style={{ fontSize: 9, color: 'var(--ink-muted)' }}>
                      Cliquez une barre pour ajuster la valeur du pas
                    </span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '144px repeat(16, minmax(22px, 1fr))', gap: 4, alignItems: 'end', height: 48 }}>
                    <span className="mono" style={{ fontSize: 9, color: 'var(--ink-muted)', paddingBottom: 4 }}>
                      {stepLane === 'velocity' ? '15–100%' : stepLane === 'probability' ? '10–100%' : '1× – 4×'}
                    </span>
                    {Array.from({ length: 16 }, (_, s) => {
                      const realStep = stepOffset + s;
                      const st = selectedTrack.steps[realStep];
                      const ratio =
                        stepLane === 'velocity'
                          ? st.velocity
                          : stepLane === 'probability'
                            ? st.probability
                            : st.ratchet / 4;
                      return (
                        <div
                          key={s}
                          onClick={(e) => {
                            const rect = e.currentTarget.getBoundingClientRect();
                            const v = Math.max(0.1, Math.min(1, 1 - (e.clientY - rect.top) / rect.height));
                            if (stepLane === 'velocity') {
                              onUpdateStep(selectedTrackIndex, realStep, { velocity: Number(v.toFixed(2)), active: true });
                            } else if (stepLane === 'probability') {
                              onUpdateStep(selectedTrackIndex, realStep, { probability: Number(v.toFixed(2)) });
                            } else {
                              const r = Math.max(1, Math.min(4, Math.ceil(v * 4))) as 1 | 2 | 3 | 4;
                              onUpdateStep(selectedTrackIndex, realStep, { ratchet: r, active: true });
                            }
                          }}
                          style={{
                            position: 'relative',
                            height: '100%',
                            background: 'rgba(255,255,255,0.03)',
                            borderRadius: 2,
                            cursor: 'ns-resize',
                            border: '1px solid rgba(220,232,244,0.05)',
                          }}
                        >
                          <div
                            style={{
                              position: 'absolute',
                              left: 0,
                              right: 0,
                              bottom: 0,
                              height: `${Math.round(ratio * 100)}%`,
                              background: st.active
                                ? stepLane === 'ratchet'
                                  ? '#8C6BFF'
                                  : stepLane === 'probability'
                                    ? '#F5A623'
                                    : selectedTrack.color
                                : 'rgba(220,232,244,0.12)',
                              borderRadius: '0 0 1px 1px',
                            }}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}

          {viewMode === 'pianoroll' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1, minHeight: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span className="micro-label" style={{ color: 'var(--accent-cyan)' }}>
                    PIANO ROLL · 16 PAS (C2–C4)
                  </span>
                  <div style={{ display: 'flex', gap: 2 }}>
                    {(['synth', 'sampler'] as const).map((v) => (
                      <button
                        key={v}
                        className={`hw-btn ${pianoVoice === v ? 'active-cyan' : ''}`}
                        style={{ height: 22, padding: '0 8px', fontSize: 9.5, textTransform: 'uppercase' }}
                        onClick={() => onPianoVoiceChange(v)}
                      >
                        {v === 'synth' ? 'Analog Synth' : 'Sampler Slice'}
                      </button>
                    ))}
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span className="micro-label">GAMME</span>
                  <select
                    value={scaleName}
                    onChange={(e) => setScaleName(e.target.value)}
                    className="mono"
                    style={{
                      height: 22,
                      background: '#060709',
                      border: '1px solid var(--border-hairline)',
                      borderRadius: 2,
                      padding: '0 6px',
                      fontSize: 10,
                    }}
                  >
                    {Object.keys(PIANO_SCALES).map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="panel-well" style={{ flex: 1, overflowY: 'auto', minHeight: 260, padding: 2 }}>
                {pianoMidis.map((midi) => {
                  const isBlack = BLACK_SEMITONES.has(midi % 12);
                  const inScale = scaleSet.has(midi % 12);
                  return (
                    <div
                      key={midi}
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '52px repeat(16, minmax(22px, 1fr))',
                        height: 17,
                        borderBottom: '1px solid rgba(220,232,244,0.04)',
                      }}
                    >
                      <button
                        onClick={() => onAuditionNote(midi)}
                        className="mono"
                        style={{
                          fontSize: 8.5,
                          textAlign: 'right',
                          paddingRight: 6,
                          background: isBlack ? '#0B0D11' : '#181C24',
                          color: inScale ? (midi % 12 === 0 ? '#2CE5D8' : 'var(--ink-bright)') : 'var(--ink-dim)',
                          borderRight: '1px solid var(--border-hairline)',
                        }}
                      >
                        {midiNoteToName(midi)}
                      </button>
                      {Array.from({ length: 16 }, (_, step) => {
                        const note = noteMap.get(`${midi}:${step}`);
                        const isHead = isPlaying && currentStep % 16 === step;
                        const beatLine = step % 4 === 0;
                        return (
                          <button
                            key={step}
                            onClick={() => onToggleNote(midi, step)}
                            style={{
                              background: note
                                ? isHead
                                  ? '#F5A623'
                                  : '#2CE5D8'
                                : isHead
                                  ? 'rgba(245,166,35,0.14)'
                                  : inScale
                                    ? isBlack
                                      ? 'rgba(255,255,255,0.015)'
                                      : 'rgba(255,255,255,0.032)'
                                    : '#050608',
                              borderLeft: beatLine ? '1px solid rgba(220,232,244,0.12)' : '1px solid rgba(220,232,244,0.03)',
                              borderRadius: note ? 2 : 0,
                            }}
                          />
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {viewMode === 'automation' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, flex: 1, overflowY: 'auto' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="micro-label" style={{ color: '#B49FFF' }}>
                  AUTOMATION LANES · MODULATION DSP TEMPS RÉEL (16 PAS)
                </span>
                <span className="editorial" style={{ fontSize: 13, color: 'var(--ink-titanium)' }}>
                  Activez une piste puis dessinez la courbe directement.
                </span>
              </div>

              {automationLanes.map((lane) => (
                <div
                  key={lane.target}
                  className="panel-well"
                  style={{
                    padding: '8px 10px',
                    display: 'grid',
                    gridTemplateColumns: '148px repeat(16, minmax(22px, 1fr))',
                    gap: 4,
                    alignItems: 'end',
                    height: 76,
                    borderColor: lane.enabled ? 'rgba(140,107,255,0.45)' : 'var(--border-hairline)',
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', height: '100%' }}>
                    <span className="micro-label" style={{ color: lane.enabled ? '#C2B2FF' : 'var(--ink-muted)' }}>
                      {lane.label}
                    </span>
                    <button
                      className={`hw-btn ${lane.enabled ? 'active-uv' : ''}`}
                      style={{ height: 22, width: 72, fontSize: 9.5 }}
                      onClick={() => onUpdateAutomation(lane.target, { enabled: !lane.enabled })}
                    >
                      {lane.enabled ? 'ACTIF' : 'OFF'}
                    </button>
                  </div>

                  {lane.points.map((val, s) => {
                    const isHead = isPlaying && currentStep % 16 === s;
                    return (
                      <div
                        key={s}
                        onClick={(e) => {
                          const rect = e.currentTarget.getBoundingClientRect();
                          const next = Math.max(0, Math.min(1, 1 - (e.clientY - rect.top) / rect.height));
                          onSetAutomationPoint(lane.target, s, Number(next.toFixed(2)));
                        }}
                        style={{
                          position: 'relative',
                          height: '100%',
                          background: isHead ? 'rgba(245,166,35,0.12)' : 'rgba(255,255,255,0.025)',
                          borderRadius: 2,
                          cursor: 'ns-resize',
                          border: isHead ? '1px solid rgba(245,166,35,0.5)' : '1px solid rgba(220,232,244,0.04)',
                        }}
                      >
                        <div
                          style={{
                            position: 'absolute',
                            left: 0,
                            right: 0,
                            bottom: 0,
                            height: `${Math.round(val * 100)}%`,
                            background: lane.enabled ? (isHead ? '#F5A623' : '#8C6BFF') : 'rgba(220,232,244,0.16)',
                            borderRadius: '0 0 1px 1px',
                          }}
                        />
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Right Compact Groove Radar + Quick Stats */}
        <aside className="panel" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ textAlign: 'center' }}>
            <div className="micro-label" style={{ color: 'var(--accent-cyan)', marginBottom: 8 }}>
              GROOVE RADAR
            </div>
            <GrooveRadar
              tracks={tracks}
              patternLength={patternLength}
              currentStep={currentStep}
              isPlaying={isPlaying}
            />
          </div>

          <div className="panel-well" style={{ padding: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div className="micro-label" style={{ fontSize: 8.5 }}>RÉSUMÉ BANK {activeBank.id}</div>
            <div className="mono" style={{ fontSize: 10, color: 'var(--ink-bright)', display: 'flex', justifyContent: 'space-between' }}>
              <span>Pas actifs</span>
              <span style={{ color: 'var(--accent-cyan)' }}>
                {tracks.reduce((acc, tr) => acc + tr.steps.slice(0, patternLength).filter((s) => s.active).length, 0)}
              </span>
            </div>
            <div className="mono" style={{ fontSize: 10, color: 'var(--ink-bright)', display: 'flex', justifyContent: 'space-between' }}>
              <span>Notes Piano Roll</span>
              <span style={{ color: 'var(--accent-amber)' }}>{activeBank.notes.length}</span>
            </div>
            <div className="mono" style={{ fontSize: 10, color: 'var(--ink-bright)', display: 'flex', justifyContent: 'space-between' }}>
              <span>Lanes auto actives</span>
              <span style={{ color: '#B49FFF' }}>
                {automationLanes.filter((l) => l.enabled).length} / 4
              </span>
            </div>
          </div>

          <div className="mono" style={{ fontSize: 9.5, color: 'var(--ink-muted)', lineHeight: 1.55, marginTop: 'auto' }}>
            Ajustez Pitch, Decay, Drive et Tone de la voix sélectionnée dans l’<strong>Inspecteur</strong> à droite.
          </div>
        </aside>
      </div>

      {/* Bottom 4-Slot Live Performance Looper */}
      <LooperDock
        slots={loopSlots}
        onRecordToggle={onLooperRecordToggle}
        onPlayToggle={onLooperPlayToggle}
        onClearSlot={onLooperClear}
      />
    </div>
  );
};
