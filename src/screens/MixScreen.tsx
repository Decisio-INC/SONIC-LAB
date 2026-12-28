import React, { useEffect, useState } from 'react';
import type { MixerBusId, MixerChannelState } from '../types/sonic';
import { audioEngine } from '../audio/engine';
import { RotaryKnob } from '../components/RotaryKnob';
import { HardwareFader } from '../components/HardwareFader';
import { StereoVUMeter } from '../components/StereoVUMeter';
import { IconUpload } from '../components/Icons';

interface MixScreenProps {
  channels: MixerChannelState[];
  masterVolume: number;
  vuLeft: number;
  vuRight: number;
  peakLeft: number;
  peakRight: number;
  clipLeft: boolean;
  clipRight: boolean;
  onUpdateChannel: (id: MixerBusId, patch: Partial<MixerChannelState>) => void;
  onMasterVolumeChange: (val: number) => void;
  onResetMixer: () => void;
  onExportWav: () => void;
}

const VerticalBusMeter: React.FC<{ level: number; color: string }> = ({ level, color }) => {
  const segs = 16;
  const lit = Math.round(Math.min(1, level) * segs);
  return (
    <div style={{ display: 'flex', flexDirection: 'column-reverse', gap: 2, padding: '3px 2px', background: '#050608', border: '1px solid var(--border-subtle)', borderRadius: 2 }}>
      {Array.from({ length: segs }, (_, i) => {
        const ratio = (i + 1) / segs;
        const c = ratio > 0.88 ? '#FF4D5E' : ratio > 0.72 ? '#F5A623' : color;
        return (
          <div
            key={i}
            style={{
              width: 7,
              height: 5,
              borderRadius: 0.5,
              background: i < lit ? c : 'rgba(220,232,244,0.07)',
              boxShadow: i < lit && ratio > 0.72 ? `0 0 4px ${c}` : 'none',
            }}
          />
        );
      })}
    </div>
  );
};

export const MixScreen: React.FC<MixScreenProps> = ({
  channels,
  masterVolume,
  vuLeft,
  vuRight,
  peakLeft,
  peakRight,
  clipLeft,
  clipRight,
  onUpdateChannel,
  onMasterVolumeChange,
  onResetMixer,
  onExportWav,
}) => {
  const [busLevels, setBusLevels] = useState<Record<MixerBusId, number>>({
    sampler: 0,
    drums: 0,
    synth: 0,
    granular: 0,
    scratch: 0,
    looper: 0,
    fxret: 0,
  });

  useEffect(() => {
    const id = window.setInterval(() => {
      setBusLevels(audioEngine.getBusLevels());
    }, 60);
    return () => window.clearInterval(id);
  }, []);

  const toDbLabel = (gain: number) => {
    if (gain <= 0.01) return '-∞ dB';
    const db = 20 * Math.log10(gain);
    return `${db > 0 ? '+' : ''}${db.toFixed(1)} dB`;
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', padding: '12px 14px', gap: 10, minHeight: 0 }}>
      <div
        className="panel"
        style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '7px 12px', flexWrap: 'wrap', gap: 8 }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="micro-label" style={{ color: 'var(--accent-cyan)', letterSpacing: '0.16em' }}>
            MIX CONSOLE · 7 BUS + MASTER
          </span>
          <span className="mono" style={{ fontSize: 10, color: 'var(--ink-muted)' }}>
            EQ 3 bandes, Pan, Mute/Solo & VU mètres temps réel
          </span>
        </div>

        <div style={{ display: 'flex', gap: 6 }}>
          <button className="hw-btn" onClick={onResetMixer}>
            Reset Console
          </button>
          <button className="hw-btn primary" onClick={onExportWav}>
            <IconUpload size={12} /> Export .WAV
          </button>
        </div>
      </div>

      {/* Console Strip Bank */}
      <div
        style={{
          flex: 1,
          display: 'grid',
          gridTemplateColumns: 'repeat(7, minmax(104px, 1fr)) minmax(134px, 1.15fr)',
          gap: 8,
          overflowX: 'auto',
          minHeight: 0,
        }}
      >
        {channels.map((ch) => (
          <section
            key={ch.id}
            className="panel"
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '10px 8px',
              gap: 8,
              borderTop: `2px solid ${ch.muted ? 'var(--ink-dim)' : ch.color}`,
            }}
          >
            <div style={{ width: '100%', textAlign: 'center', borderBottom: '1px solid var(--border-subtle)', paddingBottom: 6 }}>
              <div className="mono" style={{ fontSize: 10, fontWeight: 700, color: ch.muted ? 'var(--ink-muted)' : ch.color }}>
                {ch.label}
              </div>
            </div>

            {/* 3-Band EQ */}
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
              <RotaryKnob label="HIGH" value={ch.eqHigh} min={-12} max={12} defaultValue={0} bipolar size={34} accent="pure" format={(v) => `${v > 0 ? '+' : ''}${Math.round(v)}`} onChange={(eqHigh) => onUpdateChannel(ch.id, { eqHigh })} />
              <RotaryKnob label="MID" value={ch.eqMid} min={-12} max={12} defaultValue={0} bipolar size={34} accent="pure" format={(v) => `${v > 0 ? '+' : ''}${Math.round(v)}`} onChange={(eqMid) => onUpdateChannel(ch.id, { eqMid })} />
              <RotaryKnob label="LOW" value={ch.eqLow} min={-12} max={12} defaultValue={0} bipolar size={34} accent="pure" format={(v) => `${v > 0 ? '+' : ''}${Math.round(v)}`} onChange={(eqLow) => onUpdateChannel(ch.id, { eqLow })} />
              <RotaryKnob label="PAN" value={ch.pan} min={-1} max={1} defaultValue={0} bipolar size={34} accent="cyan" format={(v) => (Math.abs(v) < 0.04 ? 'C' : v < 0 ? `L${Math.round(-v * 100)}` : `R${Math.round(v * 100)}`)} onChange={(pan) => onUpdateChannel(ch.id, { pan })} />
            </div>

            {/* Fader + Bus Meter */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '4px 0' }}>
              <HardwareFader
                orientation="vertical"
                length={146}
                min={0}
                max={1.35}
                defaultValue={0.9}
                value={ch.gain}
                accent={ch.id === 'drums' ? 'amber' : 'cyan'}
                onChange={(gain) => onUpdateChannel(ch.id, { gain })}
              />
              <VerticalBusMeter level={busLevels[ch.id] ?? 0} color={ch.color} />
            </div>

            <div className="mono" style={{ fontSize: 9.5, color: 'var(--ink-bright)' }}>
              {toDbLabel(ch.gain)}
            </div>

            {/* Mute / Solo */}
            <div style={{ display: 'flex', gap: 4, width: '100%' }}>
              <button
                className={`hw-btn ${ch.muted ? 'active-alert' : ''}`}
                style={{ flex: 1, height: 22, padding: 0, fontSize: 9.5 }}
                onClick={() => onUpdateChannel(ch.id, { muted: !ch.muted })}
              >
                M
              </button>
              <button
                className={`hw-btn ${ch.solo ? 'active-amber' : ''}`}
                style={{ flex: 1, height: 22, padding: 0, fontSize: 9.5 }}
                onClick={() => onUpdateChannel(ch.id, { solo: !ch.solo })}
              >
                S
              </button>
            </div>
          </section>
        ))}

        {/* Master Strip */}
        <section
          className="panel"
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '10px 10px',
            gap: 10,
            background: 'linear-gradient(180deg, #161B23 0%, #0E1116 100%)',
            borderTop: '2px solid #F1F5F9',
          }}
        >
          <div style={{ width: '100%', textAlign: 'center', borderBottom: '1px solid var(--border-spec)', paddingBottom: 6 }}>
            <div className="mono" style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--ink-pure)' }}>
              MASTER BUS
            </div>
            <div className="mono" style={{ fontSize: 8.5, color: 'var(--ink-muted)' }}>
              SOFT CLIP · LIMITER
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <HardwareFader
              orientation="vertical"
              length={240}
              min={0}
              max={1.35}
              defaultValue={0.85}
              value={masterVolume}
              accent="amber"
              onChange={onMasterVolumeChange}
            />
            <StereoVUMeter
              left={vuLeft}
              right={vuRight}
              peakLeft={peakLeft}
              peakRight={peakRight}
              clipLeft={clipLeft}
              clipRight={clipRight}
              orientation="vertical"
              segments={22}
            />
          </div>

          <div className="mono" style={{ fontSize: 12, fontWeight: 600, color: 'var(--accent-amber)' }}>
            {toDbLabel(masterVolume)}
          </div>

          <button
            className="hw-btn active-cyan"
            style={{ width: '100%', height: 26, fontSize: 9.5 }}
            onClick={onExportWav}
          >
            Bounce .WAV
          </button>
        </section>
      </div>
    </div>
  );
};
