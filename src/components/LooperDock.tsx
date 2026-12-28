import React from 'react';
import type { LoopSlot } from '../types/sonic';
import { IconPlay, IconRecord, IconStop } from './Icons';

interface LooperDockProps {
  slots: LoopSlot[];
  onRecordToggle: (index: number) => void;
  onPlayToggle: (index: number) => void;
  onClearSlot: (index: number) => void;
}

export const LooperDock: React.FC<LooperDockProps> = ({
  slots,
  onRecordToggle,
  onPlayToggle,
  onClearSlot,
}) => (
  <section
    className="panel"
    style={{
      display: 'grid',
      gridTemplateColumns: '110px repeat(4, minmax(0, 1fr))',
      gap: 8,
      alignItems: 'center',
      padding: '7px 10px',
    }}
  >
    <div>
      <div className="micro-label" style={{ color: 'var(--accent-amber)', fontSize: 8.5 }}>
        LIVE LOOPER
      </div>
      <div className="mono" style={{ fontSize: 9, color: 'var(--ink-muted)', marginTop: 2 }}>
        4 SLOTS · MASTER
      </div>
    </div>

    {slots.map((slot) => {
      const isRec = slot.state === 'recording';
      const isPlay = slot.state === 'playing';
      const isReady = slot.state === 'ready';
      return (
        <div
          key={slot.index}
          className="panel-well"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 6,
            padding: '5px 8px',
            borderColor: isRec
              ? 'rgba(255,77,94,0.7)'
              : isPlay
                ? `${slot.color}88`
                : 'var(--border-hairline)',
          }}
        >
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <span
                className="led"
                style={{
                  background: isRec
                    ? '#FF4D5E'
                    : isPlay
                      ? slot.color
                      : isReady
                        ? 'var(--accent-amber)'
                        : 'var(--ink-dim)',
                  boxShadow: isRec
                    ? '0 0 6px #FF4D5E'
                    : isPlay
                      ? `0 0 6px ${slot.color}`
                      : 'none',
                }}
              />
              <span className="mono" style={{ fontSize: 10, fontWeight: 600, color: 'var(--ink-pure)' }}>
                {slot.label}
              </span>
            </div>
            <div className="mono" style={{ fontSize: 8.5, color: 'var(--ink-muted)', marginTop: 1 }}>
              {isRec
                ? 'REC…'
                : isPlay
                  ? `LOOP · ${slot.durationSec.toFixed(1)}s`
                  : isReady
                    ? `PRÊT · ${slot.durationSec.toFixed(1)}s`
                    : 'VIDE'}
            </div>
          </div>

          <div style={{ display: 'flex', gap: 3 }}>
            <button
              className={`hw-btn icon-only ${isRec ? 'active-alert' : ''}`}
              style={{ height: 22, width: 22 }}
              onClick={() => onRecordToggle(slot.index)}
              title={isRec ? 'Arrêter la capture et boucler' : 'Capturer le Master dans ce slot'}
            >
              <IconRecord size={9} />
            </button>
            <button
              className={`hw-btn icon-only ${isPlay ? 'active-cyan' : ''}`}
              style={{ height: 22, width: 22 }}
              disabled={!slot.buffer}
              onClick={() => onPlayToggle(slot.index)}
              title={isPlay ? 'Stopper la boucle' : 'Lancer la boucle'}
            >
              {isPlay ? <IconStop size={8} /> : <IconPlay size={9} />}
            </button>
            {slot.buffer && (
              <button
                className="hw-btn icon-only"
                style={{ height: 22, width: 20, fontSize: 11, color: 'var(--ink-muted)' }}
                onClick={() => onClearSlot(slot.index)}
                title="Vider le slot"
              >
                ×
              </button>
            )}
          </div>
        </div>
      );
    })}
  </section>
);
