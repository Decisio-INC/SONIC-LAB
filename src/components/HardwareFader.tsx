import React, { useRef, useState } from 'react';

interface HardwareFaderProps {
  value: number;
  min: number;
  max: number;
  defaultValue?: number;
  orientation?: 'vertical' | 'horizontal';
  length?: number;
  accent?: 'cyan' | 'amber' | 'ice' | 'pure';
  label?: string;
  readout?: string;
  reverse?: boolean;
  onChange: (val: number) => void;
}

const COLORS = {
  cyan: '#2CE5D8',
  amber: '#F5A623',
  ice: '#7AD7FF',
  pure: '#DCE3EC',
};

export const HardwareFader: React.FC<HardwareFaderProps> = ({
  value,
  min,
  max,
  defaultValue,
  orientation = 'horizontal',
  length = 160,
  accent = 'cyan',
  label,
  readout,
  reverse = false,
  onChange,
}) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);

  const clamped = Math.max(min, Math.min(max, value));
  const norm = (clamped - min) / (max - min || 1);
  const color = COLORS[accent];
  const isHoriz = orientation === 'horizontal';

  const updateFromClient = (clientX: number, clientY: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    let t = isHoriz
      ? (clientX - rect.left) / rect.width
      : 1 - (clientY - rect.top) / rect.height;
    if (reverse) t = 1 - t;
    t = Math.max(0, Math.min(1, t));
    onChange(min + t * (max - min));
  };

  const posPct = (reverse ? 1 - norm : norm) * 100;

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: isHoriz ? 'column' : 'column',
        alignItems: 'center',
        gap: 4,
        width: isHoriz ? length : 'auto',
      }}
    >
      {(label || readout) && (
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            width: '100%',
            gap: 8,
            alignItems: 'baseline',
          }}
        >
          {label && <span className="micro-label" style={{ fontSize: 8.5 }}>{label}</span>}
          {readout && (
            <span className="mono" style={{ fontSize: 10, color: dragging ? color : 'var(--ink-bright)' }}>
              {readout}
            </span>
          )}
        </div>
      )}

      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-label={label || 'Fader'}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={clamped}
        onPointerDown={(e) => {
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          setDragging(true);
          updateFromClient(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (!dragging) return;
          updateFromClient(e.clientX, e.clientY);
        }}
        onPointerUp={() => setDragging(false)}
        onPointerCancel={() => setDragging(false)}
        onDoubleClick={() => defaultValue !== undefined && onChange(defaultValue)}
        style={{
          position: 'relative',
          width: isHoriz ? '100%' : 28,
          height: isHoriz ? 28 : length,
          background: '#07090B',
          border: '1px solid var(--border-hairline)',
          boxShadow: 'var(--shadow-recess)',
          borderRadius: 3,
          cursor: isHoriz ? 'ew-resize' : 'ns-resize',
          touchAction: 'none',
        }}
      >
        {/* Calibrated ruler ticks */}
        {Array.from({ length: 9 }, (_, i) => {
          const pct = (i / 8) * 100;
          const major = i === 0 || i === 4 || i === 8;
          return (
            <div
              key={i}
              style={
                isHoriz
                  ? {
                      position: 'absolute',
                      left: `${pct}%`,
                      top: major ? 3 : 6,
                      bottom: major ? 3 : 6,
                      width: 1,
                      background: major ? 'rgba(220,232,244,0.22)' : 'rgba(220,232,244,0.08)',
                    }
                  : {
                      position: 'absolute',
                      top: `${pct}%`,
                      left: major ? 3 : 6,
                      right: major ? 3 : 6,
                      height: 1,
                      background: major ? 'rgba(220,232,244,0.22)' : 'rgba(220,232,244,0.08)',
                    }
              }
            />
          );
        })}

        {/* Recessed fader slot */}
        <div
          style={
            isHoriz
              ? {
                  position: 'absolute',
                  left: 10,
                  right: 10,
                  top: '50%',
                  height: 3,
                  marginTop: -1.5,
                  background: '#020304',
                  boxShadow: 'inset 0 1px 2px #000',
                }
              : {
                  position: 'absolute',
                  top: 10,
                  bottom: 10,
                  left: '50%',
                  width: 3,
                  marginLeft: -1.5,
                  background: '#020304',
                  boxShadow: 'inset 1px 0 2px #000',
                }
          }
        />

        {/* Machined metal fader cap */}
        <div
          style={
            isHoriz
              ? {
                  position: 'absolute',
                  top: 3,
                  bottom: 3,
                  width: 18,
                  left: `calc(${Math.max(4, Math.min(96, posPct))}% - 9px)`,
                  borderRadius: 2,
                  background: 'linear-gradient(90deg, #1B2028 0%, #3A4352 48%, #1C212A 100%)',
                  border: dragging ? `1px solid ${color}` : '1px solid rgba(255,255,255,0.2)',
                  boxShadow: '0 2px 6px rgba(0,0,0,0.85)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }
              : {
                  position: 'absolute',
                  left: 3,
                  right: 3,
                  height: 16,
                  top: `calc(${Math.max(5, Math.min(95, 100 - posPct))}% - 8px)`,
                  borderRadius: 2,
                  background: 'linear-gradient(180deg, #394250 0%, #1F252E 52%, #14181F 100%)',
                  border: dragging ? `1px solid ${color}` : '1px solid rgba(255,255,255,0.2)',
                  boxShadow: '0 2px 6px rgba(0,0,0,0.85)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }
          }
        >
          <div
            style={
              isHoriz
                ? { width: 2, height: 14, background: color, boxShadow: `0 0 5px ${color}` }
                : { height: 2, width: 14, background: color, boxShadow: `0 0 5px ${color}` }
            }
          />
        </div>
      </div>
    </div>
  );
};
