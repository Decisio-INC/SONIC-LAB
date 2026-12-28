import React, { useRef, useState } from 'react';

interface RotaryKnobProps {
  label: string;
  value: number;
  min: number;
  max: number;
  defaultValue?: number;
  step?: number;
  size?: number;
  accent?: 'cyan' | 'amber' | 'uv' | 'ice' | 'pure';
  bipolar?: boolean;
  unit?: string;
  format?: (val: number) => string;
  onChange: (val: number) => void;
}

const ACCENT_MAP = {
  cyan: '#2CE5D8',
  amber: '#F5A623',
  uv: '#8C6BFF',
  ice: '#7AD7FF',
  pure: '#DCE3EC',
};

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function arcPath(cx: number, cy: number, r: number, startAngle: number, endAngle: number): string {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = Math.abs(endAngle - startAngle) > 180 ? 1 : 0;
  const sweep = endAngle >= startAngle ? 0 : 1;
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} ${sweep} ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

export const RotaryKnob: React.FC<RotaryKnobProps> = ({
  label,
  value,
  min,
  max,
  defaultValue,
  step,
  size = 46,
  accent = 'cyan',
  bipolar = false,
  unit = '',
  format,
  onChange,
}) => {
  const dragRef = useRef<{ startY: number; startVal: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  const clamped = Math.max(min, Math.min(max, value));
  const norm = (clamped - min) / (max - min || 1);
  const startDeg = -135;
  const endDeg = 135;
  const currentDeg = startDeg + norm * (endDeg - startDeg);
  const arcStartDeg = bipolar ? 0 : startDeg;

  const cx = size / 2;
  const cy = size / 2;
  const r = size / 2 - 4;
  const color = ACCENT_MAP[accent];

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { startY: e.clientY, startVal: clamped };
    setDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    const dy = dragRef.current.startY - e.clientY;
    const sensitivity = e.shiftKey ? 0.0016 : 0.0065;
    let next = dragRef.current.startVal + dy * (max - min) * sensitivity;
    if (step) next = Math.round(next / step) * step;
    onChange(Math.max(min, Math.min(max, next)));
  };

  const handlePointerUp = () => {
    dragRef.current = null;
    setDragging(false);
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const delta = (e.deltaY < 0 ? 1 : -1) * (max - min) * (e.shiftKey ? 0.008 : 0.035);
    let next = clamped + delta;
    if (step) next = Math.round(next / step) * step;
    onChange(Math.max(min, Math.min(max, next)));
  };

  const display = format
    ? format(clamped)
    : `${Math.abs(clamped) >= 100 ? Math.round(clamped) : clamped.toFixed(step && step < 1 ? 2 : 1)}${unit}`;

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 3,
        width: Math.max(size + 12, 54),
      }}
      title={`${label} — Glisser verticalement (Shift: fin, double-clic: reset)`}
    >
      <div
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={clamped}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        onDoubleClick={() => defaultValue !== undefined && onChange(defaultValue)}
        onKeyDown={(e) => {
          const inc = (max - min) * (e.shiftKey ? 0.01 : 0.05);
          if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
            e.preventDefault();
            onChange(Math.min(max, clamped + inc));
          } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
            e.preventDefault();
            onChange(Math.max(min, clamped - inc));
          }
        }}
        style={{
          position: 'relative',
          width: size,
          height: size,
          cursor: 'ns-resize',
          touchAction: 'none',
        }}
      >
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          {/* Track background arc */}
          <path
            d={arcPath(cx, cy, r, startDeg, endDeg)}
            fill="none"
            stroke="rgba(220,232,244,0.1)"
            strokeWidth="2.4"
            strokeLinecap="butt"
          />
          {/* Value LED arc */}
          {Math.abs(currentDeg - arcStartDeg) > 1.2 && (
            <path
              d={arcPath(
                cx,
                cy,
                r,
                Math.min(arcStartDeg, currentDeg),
                Math.max(arcStartDeg, currentDeg)
              )}
              fill="none"
              stroke={color}
              strokeWidth="2.4"
              style={{
                filter: dragging ? `drop-shadow(0 0 4px ${color})` : 'none',
              }}
            />
          )}
          {/* Machined recessed collar */}
          <circle
            cx={cx}
            cy={cy}
            r={r - 4.2}
            fill="#07080A"
            stroke="rgba(255,255,255,0.06)"
            strokeWidth="0.8"
          />
        </svg>
        {/* Anodized rotating cap */}
        <div
          style={{
            position: 'absolute',
            inset: 9,
            borderRadius: '50%',
            background:
              'radial-gradient(circle at 32% 28%, #2E3642 0%, #191E25 56%, #0D1014 100%)',
            boxShadow:
              '0 2px 5px rgba(0,0,0,0.85), inset 0 1px 0 rgba(255,255,255,0.14), inset 0 -1px 2px rgba(0,0,0,0.7)',
            border: dragging ? `1px solid ${color}` : '1px solid rgba(220,232,244,0.12)',
            transform: `rotate(${currentDeg}deg)`,
          }}
        >
          <div
            style={{
              position: 'absolute',
              top: 3,
              left: '50%',
              width: 2,
              height: size * 0.2,
              marginLeft: -1,
              borderRadius: 1,
              background: color,
              boxShadow: `0 0 4px ${color}88`,
            }}
          />
        </div>
      </div>

      <span className="micro-label" style={{ fontSize: 8.5, lineHeight: 1 }}>
        {label}
      </span>
      <span
        className="mono"
        style={{
          fontSize: 10,
          lineHeight: 1,
          color: dragging ? color : 'var(--ink-bright)',
        }}
      >
        {display}
      </span>
    </div>
  );
};
