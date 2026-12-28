import React from 'react';

interface StereoVUMeterProps {
  left: number;      // 0..1 RMS
  right: number;     // 0..1 RMS
  peakLeft: number;  // 0..1 peak hold
  peakRight: number; // 0..1 peak hold
  clipLeft: boolean;
  clipRight: boolean;
  orientation?: 'horizontal' | 'vertical';
  segments?: number;
}

export const StereoVUMeter: React.FC<StereoVUMeterProps> = ({
  left,
  right,
  peakLeft,
  peakRight,
  clipLeft,
  clipRight,
  orientation = 'horizontal',
  segments = 16,
}) => {
  const isHoriz = orientation === 'horizontal';

  const renderBar = (level: number, peak: number, clip: boolean) => {
    const litCount = Math.round(Math.min(1, level) * segments);
    const peakIdx = Math.min(segments - 1, Math.round(Math.min(1, peak) * segments) - 1);

    return (
      <div
        style={{
          display: 'flex',
          flexDirection: isHoriz ? 'row' : 'column-reverse',
          gap: 1.5,
          alignItems: 'center',
        }}
      >
        {Array.from({ length: segments }, (_, i) => {
          const ratio = (i + 1) / segments;
          const isLit = i < litCount;
          const isPeak = i === peakIdx && peak > 0.04;
          const segColor =
            ratio > 0.9 || (clip && i === segments - 1)
              ? '#FF4D5E'
              : ratio > 0.72
                ? '#F5A623'
                : '#2CE5D8';
          return (
            <div
              key={i}
              style={{
                width: isHoriz ? 4 : 6,
                height: isHoriz ? 5 : 4,
                borderRadius: 0.5,
                background: isLit || isPeak ? segColor : 'rgba(220,232,244,0.08)',
                boxShadow:
                  isLit && ratio > 0.72 ? `0 0 4px ${segColor}99` : 'none',
                opacity: isLit ? 1 : isPeak ? 0.85 : 1,
              }}
            />
          );
        })}
      </div>
    );
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: isHoriz ? 'column' : 'row',
        gap: 2.5,
        padding: '3px 5px',
        background: '#050608',
        border: '1px solid var(--border-hairline)',
        borderRadius: 3,
      }}
      title="Sortie Master stéréo (temps réel)"
    >
      {renderBar(left, peakLeft, clipLeft)}
      {renderBar(right, peakRight, clipRight)}
    </div>
  );
};
