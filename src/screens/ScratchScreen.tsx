import React, { useEffect, useRef } from 'react';
import type { LoopSlot, SampleItem, ScratchDeckState, ScratchTake, ScratchTelemetry } from '../types/sonic';
import type { ScratchGesture } from '../audio/scratchEngine';
import { audioEngine } from '../audio/engine';
import { VinylPlatter } from '../components/VinylPlatter';
import { RotaryKnob } from '../components/RotaryKnob';
import { HardwareFader } from '../components/HardwareFader';
import { StereoVUMeter } from '../components/StereoVUMeter';
import { LooperDock } from '../components/LooperDock';
import { IconPlay, IconRecord, IconStop } from '../components/Icons';

interface ScratchScreenProps {
  samples: SampleItem[];
  deckA: ScratchDeckState;
  deckB: ScratchDeckState;
  crossfader: number;
  crossfaderCurve: number;
  crossfaderReverse: boolean;
  telemetryARef: React.MutableRefObject<ScratchTelemetry>;
  telemetryBRef: React.MutableRefObject<ScratchTelemetry>;
  vuLeft: number;
  vuRight: number;
  peakLeft: number;
  peakRight: number;
  clipLeft: boolean;
  clipRight: boolean;
  isRecordingTake: boolean;
  isPlayingTake: boolean;
  scratchTake: ScratchTake | null;
  loopSlots: LoopSlot[];
  onUpdateDeck: (id: 'A' | 'B', patch: Partial<ScratchDeckState>) => void;
  onScratchStart: (id: 'A' | 'B') => void;
  onScratchRate: (id: 'A' | 'B', rate: number) => void;
  onScratchEnd: (id: 'A' | 'B') => void;
  onCuePress: (id: 'A' | 'B', cueIndex: 0 | 1 | 2, clear?: boolean) => void;
  onTriggerGesture: (id: 'A' | 'B', gesture: ScratchGesture) => void;
  onCrossfaderChange: (pos: number) => void;
  onCurveChange: (curve: number) => void;
  onReverseChange: (rev: boolean) => void;
  onToggleRecordTake: () => void;
  onTogglePlayTake: () => void;
  onClearTake: () => void;
  onLooperRecordToggle: (idx: number) => void;
  onLooperPlayToggle: (idx: number) => void;
  onLooperClear: (idx: number) => void;
}

/**
 * Rolling phase-locked deck waveform strip above each turntable platter.
 */
const DeckWaveformStrip: React.FC<{
  sample: SampleItem | undefined;
  accent: string;
  cuePoints: [number | null, number | null, number | null];
  telemetryRef: React.MutableRefObject<ScratchTelemetry>;
  onSeek: (norm: number) => void;
}> = ({ sample, accent, cuePoints, telemetryRef, onSeek }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !sample) return;
    let raf = 0;

    const render = () => {
      const parent = canvas.parentElement;
      const w = parent ? parent.clientWidth : 300;
      const h = 44;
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

        const peaks = sample.dna.waveformPeaks;
        const barW = w / peaks.length;
        const midY = h / 2;
        const pos = telemetryRef.current.position;

        for (let i = 0; i < peaks.length; i++) {
          const x = i * barW;
          const bh = Math.max(2, peaks[i] * (h - 10));
          const played = i / peaks.length <= pos;
          ctx.fillStyle = played ? accent : 'rgba(220,232,244,0.2)';
          ctx.fillRect(x, midY - bh / 2, Math.max(1, barW - 0.5), bh);
        }

        // Cue markers
        cuePoints.forEach((cp, idx) => {
          if (cp === null) return;
          const cx = cp * w;
          ctx.fillStyle = '#F5A623';
          ctx.fillRect(cx - 0.75, 0, 1.5, h);
          ctx.font = 'bold 8px "JetBrains Mono", monospace';
          ctx.fillText(`C${idx + 1}`, cx + 3, 9);
        });

        // Playhead hairline
        const px = pos * w;
        ctx.fillStyle = '#F1F5F9';
        ctx.fillRect(px - 1, 0, 2, h);
      }
      raf = requestAnimationFrame(render);
    };

    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [sample, accent, cuePoints, telemetryRef]);

  return (
    <canvas
      ref={canvasRef}
      onClick={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        onSeek(Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)));
      }}
      style={{
        width: '100%',
        height: 44,
        display: 'block',
        cursor: 'pointer',
        borderRadius: 3,
        border: '1px solid var(--border-hairline)',
      }}
      title="Cliquez pour positionner le diamant"
    />
  );
};

export const ScratchScreen: React.FC<ScratchScreenProps> = ({
  samples,
  deckA,
  deckB,
  crossfader,
  crossfaderCurve,
  crossfaderReverse,
  telemetryARef,
  telemetryBRef,
  vuLeft,
  vuRight,
  peakLeft,
  peakRight,
  clipLeft,
  clipRight,
  isRecordingTake,
  isPlayingTake,
  scratchTake,
  loopSlots,
  onUpdateDeck,
  onScratchStart,
  onScratchRate,
  onScratchEnd,
  onCuePress,
  onTriggerGesture,
  onCrossfaderChange,
  onCurveChange,
  onReverseChange,
  onToggleRecordTake,
  onTogglePlayTake,
  onClearTake,
  onLooperRecordToggle,
  onLooperPlayToggle,
  onLooperClear,
}) => {
  const renderDeck = (deck: ScratchDeckState, tRef: React.MutableRefObject<ScratchTelemetry>, accent: string) => {
    const sample = samples.find((s) => s.id === deck.sampleId);
    const pitchPct = deck.pitchOffset * deck.pitchRange * 100;

    return (
      <section
        className="panel"
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
          padding: 12,
          borderTop: `2px solid ${accent}`,
          minWidth: 0,
        }}
      >
        {/* Deck Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
            <span
              className="mono"
              style={{
                fontSize: 11,
                fontWeight: 700,
                padding: '2px 7px',
                borderRadius: 2,
                background: `${accent}20`,
                border: `1px solid ${accent}66`,
                color: accent,
              }}
            >
              DECK {deck.id}
            </span>
            <select
              value={deck.sampleId}
              onChange={(e) => onUpdateDeck(deck.id, { sampleId: e.target.value })}
              className="mono"
              style={{
                height: 26,
                background: '#060709',
                border: '1px solid var(--border-hairline)',
                borderRadius: 3,
                padding: '0 8px',
                fontSize: 11,
                color: 'var(--ink-pure)',
                maxWidth: 195,
              }}
            >
              {samples.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <span className="mono" style={{ fontSize: 10, color: 'var(--ink-titanium)' }}>
            {sample ? `${(sample.bpm * (1 + pitchPct / 100)).toFixed(1)} BPM` : '—'}
          </span>
        </div>

        {/* Phase-Locked Rolling Waveform */}
        <DeckWaveformStrip
          sample={sample}
          accent={accent}
          cuePoints={deck.cuePoints}
          telemetryRef={tRef}
          onSeek={(norm) => {
            onScratchStart(deck.id);
            const node = deck.id === 'A' ? audioEngine.deckA : audioEngine.deckB;
            node?.seek(norm);
            node?.setManualScratch(false);
          }}
        />

        {/* Vinyl Platter + Pitch Fader side by side */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 48px', gap: 8, flex: 1, minHeight: 240, alignItems: 'center' }}>
          <VinylPlatter
            deckId={deck.id}
            accent={accent}
            sampleName={sample?.name ?? 'NO DISC'}
            bpm={sample?.bpm ?? 120}
            playing={deck.playing}
            motorOn={deck.motorOn}
            cuePoints={deck.cuePoints}
            telemetryRef={tRef}
            onScratchStart={() => onScratchStart(deck.id)}
            onScratchRate={(r) => onScratchRate(deck.id, r)}
            onScratchEnd={() => onScratchEnd(deck.id)}
          />

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
            <span className="micro-label" style={{ fontSize: 8 }}>PITCH</span>
            <HardwareFader
              orientation="vertical"
              length={156}
              min={-1}
              max={1}
              defaultValue={0}
              value={deck.pitchOffset}
              accent={deck.id === 'A' ? 'cyan' : 'ice'}
              onChange={(pitchOffset) => onUpdateDeck(deck.id, { pitchOffset })}
            />
            <span className="mono" style={{ fontSize: 9.5, color: Math.abs(pitchPct) > 0.1 ? accent : 'var(--ink-titanium)' }}>
              {pitchPct >= 0 ? '+' : ''}{pitchPct.toFixed(1)}%
            </span>
            <button
              className="hw-btn"
              style={{ height: 20, padding: '0 5px', fontSize: 8.5 }}
              onClick={() =>
                onUpdateDeck(deck.id, {
                  pitchRange: deck.pitchRange === 0.08 ? 0.16 : deck.pitchRange === 0.16 ? 0.5 : 0.08,
                })
              }
              title="Changer la plage pitch (±8% / ±16% / ±50%)"
            >
              ±{Math.round(deck.pitchRange * 100)}
            </button>
          </div>
        </div>

        {/* Cue Points + Transport Controls */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', gap: 4 }}>
            <button
              className={`hw-btn ${deck.playing ? 'active-cyan' : 'primary'}`}
              style={{ height: 30, padding: '0 14px', background: deck.playing ? undefined : accent, borderColor: accent }}
              onClick={() => onUpdateDeck(deck.id, { playing: !deck.playing })}
            >
              {deck.playing ? <IconStop size={10} /> : <IconPlay size={11} />}
              {deck.playing ? 'STOP' : 'PLAY'}
            </button>
            <button
              className={`hw-btn ${deck.motorOn ? '' : 'active-amber'}`}
              style={{ height: 30, padding: '0 9px', fontSize: 10 }}
              onClick={() => onUpdateDeck(deck.id, { motorOn: !deck.motorOn })}
              title="Activer/couper le couple moteur (effet freinage vinyle)"
            >
              MTR {deck.motorOn ? 'ON' : 'OFF'}
            </button>
            <button
              className={`hw-btn ${deck.looping ? 'active-cyan' : ''}`}
              style={{ height: 30, padding: '0 8px', fontSize: 10 }}
              onClick={() => onUpdateDeck(deck.id, { looping: !deck.looping })}
            >
              LOOP
            </button>
          </div>

          <div style={{ display: 'flex', gap: 4 }}>
            {([0, 1, 2] as const).map((ci) => {
              const isSet = deck.cuePoints[ci] !== null;
              return (
                <button
                  key={ci}
                  className={`hw-btn ${isSet ? 'active-amber' : ''}`}
                  style={{ height: 30, minWidth: 36, fontSize: 10 }}
                  onClick={(e) => onCuePress(deck.id, ci, e.shiftKey)}
                  title={isSet ? 'Clic: sauter au Cue · Shift+clic: effacer' : 'Clic: mémoriser la position'}
                >
                  C{ci + 1}
                </button>
              );
            })}
          </div>
        </div>

        {/* Real-time AudioWorklet Scratch Gestures */}
        <div
          className="panel-well"
          style={{ padding: '5px 6px', display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'nowrap' }}
        >
          <span className="micro-label" style={{ fontSize: 7.5, marginRight: 2, color: 'var(--accent-amber)', whiteSpace: 'nowrap' }}>
            LIVE
          </span>
          {(['chirp', 'flare', 'transform', 'backspin', 'brake'] as ScratchGesture[]).map((g) => (
            <button
              key={g}
              className="hw-btn"
              style={{ height: 22, padding: '0 6px', fontSize: 9, textTransform: 'uppercase', flex: 1, minWidth: 0 }}
              onClick={() => onTriggerGesture(deck.id, g)}
              title={`Exécuter le geste ${g.toUpperCase()} sur l'AudioWorklet`}
            >
              {g}
            </button>
          ))}
        </div>
      </section>
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', padding: '12px 14px', gap: 10, minHeight: 0 }}>
      {/* Top headline strip + V2 Scratch Take Recorder */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 2px', flexWrap: 'wrap', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="micro-label" style={{ color: 'var(--accent-amber)', letterSpacing: '0.18em' }}>
            SCRATCH ENGINE · DUAL TURNTABLE
          </span>
          <span className="mono" style={{ fontSize: 9.5, color: 'var(--ink-muted)' }}>
            AudioWorklet temps réel · Hermite 4 pts
          </span>
        </div>

        {/* V2 Scratch Automation Take Recorder */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
          <button
            className={`hw-btn ${isRecordingTake ? 'active-alert' : ''}`}
            style={{ height: 24, padding: '0 10px', fontSize: 10 }}
            onClick={onToggleRecordTake}
            title="Enregistrer vos mouvements de plateau et de crossfader en automation"
          >
            <IconRecord size={9} /> {isRecordingTake ? 'Stop Rec Take' : 'Rec Scratch Take'}
          </button>
          <button
            className={`hw-btn ${isPlayingTake ? 'active-cyan' : ''}`}
            style={{ height: 24, padding: '0 10px', fontSize: 10 }}
            disabled={!scratchTake || scratchTake.frames.length === 0}
            onClick={onTogglePlayTake}
            title="Rejouer la prise scratch en boucle sur l'AudioWorklet"
          >
            {isPlayingTake ? <IconStop size={9} /> : <IconPlay size={9} />} {isPlayingTake ? 'Stop Take' : 'Loop Take'}
          </button>
          {scratchTake && (
            <>
              <span className="mono" style={{ fontSize: 9.5, color: 'var(--accent-amber)' }}>
                {(scratchTake.durationMs / 1000).toFixed(1)}s · {scratchTake.frames.length} pts
              </span>
              <button
                className="hw-btn"
                style={{ height: 24, padding: '0 7px', fontSize: 9.5 }}
                onClick={onClearTake}
              >
                Clear
              </button>
            </>
          )}
        </div>
      </div>

      {/* Main Battle Layout: Deck A | Center Mixer | Deck B */}
      <div
        style={{
          flex: 1,
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1fr) 236px minmax(0, 1fr)',
          gap: 10,
          minHeight: 0,
        }}
      >
        {renderDeck(deckA, telemetryARef, '#2CE5D8')}

        {/* Center Precision Battle Mixer */}
        <section
          className="panel"
          style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            padding: '12px 10px',
            gap: 10,
          }}
        >
          <div style={{ textAlign: 'center', borderBottom: '1px solid var(--border-subtle)', paddingBottom: 6 }}>
            <div className="micro-label" style={{ color: 'var(--ink-pure)' }}>BATTLE MIXER</div>
          </div>

          {/* 2-Column EQ + Filter Strip */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
            {[
              { d: deckA, accent: 'cyan' as const },
              { d: deckB, accent: 'ice' as const },
            ].map(({ d, accent }) => (
              <div key={d.id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                <span className="micro-label" style={{ color: accent === 'cyan' ? '#2CE5D8' : '#7AD7FF' }}>
                  CH {d.id}
                </span>
                <RotaryKnob
                  label="HIGH"
                  value={d.eqHigh}
                  min={-12}
                  max={12}
                  defaultValue={0}
                  bipolar
                  size={38}
                  accent={accent}
                  format={(v) => `${v > 0 ? '+' : ''}${Math.round(v)}`}
                  onChange={(eqHigh) => onUpdateDeck(d.id, { eqHigh })}
                />
                <RotaryKnob
                  label="MID"
                  value={d.eqMid}
                  min={-12}
                  max={12}
                  defaultValue={0}
                  bipolar
                  size={38}
                  accent={accent}
                  format={(v) => `${v > 0 ? '+' : ''}${Math.round(v)}`}
                  onChange={(eqMid) => onUpdateDeck(d.id, { eqMid })}
                />
                <RotaryKnob
                  label="LOW"
                  value={d.eqLow}
                  min={-12}
                  max={12}
                  defaultValue={0}
                  bipolar
                  size={38}
                  accent={accent}
                  format={(v) => `${v > 0 ? '+' : ''}${Math.round(v)}`}
                  onChange={(eqLow) => onUpdateDeck(d.id, { eqLow })}
                />
                <RotaryKnob
                  label="FILTER"
                  value={d.filter}
                  min={-1}
                  max={1}
                  defaultValue={0}
                  bipolar
                  size={40}
                  accent="amber"
                  format={(v) => (Math.abs(v) < 0.05 ? 'OFF' : v < 0 ? 'LPF' : 'HPF')}
                  onChange={(filter) => onUpdateDeck(d.id, { filter })}
                />
              </div>
            ))}
          </div>

          {/* Center Stereo Master Ladder & Crackle */}
          <div style={{ display: 'flex', justifyContent: 'space-around', alignItems: 'center', padding: '4px 0' }}>
            <StereoVUMeter
              left={vuLeft}
              right={vuRight}
              peakLeft={peakLeft}
              peakRight={peakRight}
              clipLeft={clipLeft}
              clipRight={clipRight}
              orientation="vertical"
              segments={14}
            />
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
              <RotaryKnob
                label="CRACKLE"
                value={deckA.vinylCrackle}
                min={0}
                max={1}
                defaultValue={0}
                size={36}
                accent="pure"
                format={(v) => `${Math.round(v * 100)}%`}
                onChange={(vinylCrackle) => {
                  onUpdateDeck('A', { vinylCrackle });
                  onUpdateDeck('B', { vinylCrackle });
                }}
              />
              <RotaryKnob
                label="GAIN A"
                value={deckA.gain}
                min={0}
                max={1.4}
                defaultValue={0.9}
                size={34}
                accent="cyan"
                format={(v) => `${Math.round(v * 100)}%`}
                onChange={(gain) => onUpdateDeck('A', { gain })}
              />
              <RotaryKnob
                label="GAIN B"
                value={deckB.gain}
                min={0}
                max={1.4}
                defaultValue={0.9}
                size={34}
                accent="ice"
                format={(v) => `${Math.round(v * 100)}%`}
                onChange={(gain) => onUpdateDeck('B', { gain })}
              />
            </div>
          </div>

          {/* Crossfader Well */}
          <div
            className="panel-well"
            style={{ padding: '10px 10px 12px', display: 'flex', flexDirection: 'column', gap: 8 }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="micro-label" style={{ fontSize: 8 }}>XFADER</span>
              <div style={{ display: 'flex', gap: 3 }}>
                <button
                  className={`hw-btn ${crossfaderCurve > 0.5 ? 'active-amber' : ''}`}
                  style={{ height: 18, padding: '0 6px', fontSize: 8.5 }}
                  onClick={() => onCurveChange(crossfaderCurve > 0.5 ? 0.1 : 0.88)}
                  title="Basculer courbe Douce (Blend) ↔ Franche (Scratch Cut)"
                >
                  {crossfaderCurve > 0.5 ? 'SHARP' : 'BLEND'}
                </button>
                <button
                  className={`hw-btn ${crossfaderReverse ? 'active-uv' : ''}`}
                  style={{ height: 18, padding: '0 6px', fontSize: 8.5 }}
                  onClick={() => onReverseChange(!crossfaderReverse)}
                  title="Inverser le crossfader (mode Hamster)"
                >
                  REV
                </button>
              </div>
            </div>

            <HardwareFader
              orientation="horizontal"
              length={192}
              min={0}
              max={1}
              defaultValue={0.5}
              value={crossfader}
              accent="amber"
              onChange={onCrossfaderChange}
            />

            <div style={{ display: 'flex', justifyContent: 'space-between' }} className="mono">
              <span style={{ fontSize: 9, color: 'var(--accent-cyan)' }}>A</span>
              <span style={{ fontSize: 9, color: 'var(--ink-muted)' }}>
                {Math.round((1 - crossfader) * 100)} / {Math.round(crossfader * 100)}
              </span>
              <span style={{ fontSize: 9, color: 'var(--accent-ice)' }}>B</span>
            </div>
          </div>
        </section>

        {renderDeck(deckB, telemetryBRef, '#7AD7FF')}
      </div>

      {/* V2 Shared 4-Slot Live Performance Looper */}
      <LooperDock
        slots={loopSlots}
        onRecordToggle={onLooperRecordToggle}
        onPlayToggle={onLooperPlayToggle}
        onClearSlot={onLooperClear}
      />
    </div>
  );
};
