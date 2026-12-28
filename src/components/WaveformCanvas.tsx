import React, { useEffect, useRef, useState } from 'react';
import type { SampleItem, SliceMarker } from '../types/sonic';

interface WaveformCanvasProps {
  sample: SampleItem;
  slices: SliceMarker[];
  selectedSliceIndex: number;
  trimStart: number;
  trimEnd: number;
  loopEnabled: boolean;
  loopStart: number;
  loopEnd: number;
  zoom: number;       // 1..8
  scrollOffset: number; // 0..1
  reverse: boolean;
  showSlices: boolean;
  playingSliceIndex: number | null;
  minHeight?: number;
  onSelectSlice: (idx: number, trigger?: boolean) => void;
  onTrimChange: (start: number, end: number) => void;
  onSliceBoundaryChange?: (idx: number, startNorm: number) => void;
  onDropFile?: (file: File) => void;
}

export const WaveformCanvas: React.FC<WaveformCanvasProps> = ({
  sample,
  slices,
  selectedSliceIndex,
  trimStart,
  trimEnd,
  loopEnabled,
  loopStart,
  loopEnd,
  zoom,
  scrollOffset,
  reverse,
  showSlices,
  playingSliceIndex,
  minHeight = 190,
  onSelectSlice,
  onTrimChange,
  onSliceBoundaryChange,
  onDropFile,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 800, h: 240 });
  const [dragTarget, setDragTarget] = useState<null | 'trimStart' | 'trimEnd' | number>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const r = entries[0]?.contentRect;
      if (r) setSize({ w: Math.max(200, Math.floor(r.width)), h: Math.max(140, Math.floor(r.height)) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const visibleSpan = 1 / Math.max(1, zoom);
  const viewStart = Math.max(0, Math.min(1 - visibleSpan, scrollOffset * (1 - visibleSpan)));
  const viewEnd = viewStart + visibleSpan;

  const normToX = (norm: number, w: number) => ((norm - viewStart) / visibleSpan) * w;
  const xToNorm = (x: number, w: number) =>
    Math.max(0, Math.min(1, viewStart + (x / w) * visibleSpan));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = size.w * dpr;
    canvas.height = size.h * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);

    const W = size.w;
    const H = size.h;
    const rulerH = 22;
    const bodyTop = rulerH;
    const bodyH = H - rulerH;
    const midY = bodyTop + bodyH / 2;

    // Deep recessed acoustic screen background
    ctx.fillStyle = '#060709';
    ctx.fillRect(0, 0, W, H);

    // Subtle calibration grid
    ctx.strokeStyle = 'rgba(220,232,244,0.045)';
    ctx.lineWidth = 1;
    const gridSteps = 16;
    for (let i = 0; i <= gridSteps; i++) {
      const gx = (i / gridSteps) * W;
      ctx.beginPath();
      ctx.moveTo(gx, bodyTop);
      ctx.lineTo(gx, H);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(0, midY);
    ctx.lineTo(W, midY);
    ctx.strokeStyle = 'rgba(220,232,244,0.08)';
    ctx.stroke();

    // Ruler strip
    ctx.fillStyle = '#0C0F13';
    ctx.fillRect(0, 0, W, rulerH);
    ctx.strokeStyle = 'rgba(220,232,244,0.1)';
    ctx.beginPath();
    ctx.moveTo(0, rulerH - 0.5);
    ctx.lineTo(W, rulerH - 0.5);
    ctx.stroke();

    ctx.fillStyle = '#6B7687';
    ctx.font = '10px "JetBrains Mono", monospace';
    const rulerTicks = 8;
    for (let i = 0; i < rulerTicks; i++) {
      const tNorm = viewStart + (i / rulerTicks) * visibleSpan;
      const rx = (i / rulerTicks) * W;
      ctx.fillStyle = 'rgba(220,232,244,0.18)';
      ctx.fillRect(rx, rulerH - 6, 1, 6);
      ctx.fillStyle = '#738094';
      ctx.fillText(`${(tNorm * sample.durationSec).toFixed(2)}s`, rx + 4, 14);
    }

    // Active slice highlight wash
    if (showSlices && slices[selectedSliceIndex]) {
      const sl = slices[selectedSliceIndex];
      const sx = Math.max(0, normToX(sl.start, W));
      const ex = Math.min(W, normToX(sl.end, W));
      if (ex > sx) {
        ctx.fillStyle =
          playingSliceIndex === selectedSliceIndex
            ? 'rgba(44, 229, 216, 0.16)'
            : 'rgba(44, 229, 216, 0.08)';
        ctx.fillRect(sx, bodyTop, ex - sx, bodyH);
      }
    }

    // Loop band
    if (loopEnabled) {
      const lx = normToX(loopStart, W);
      const rx = normToX(loopEnd, W);
      ctx.fillStyle = 'rgba(122, 215, 255, 0.07)';
      ctx.fillRect(lx, bodyTop, rx - lx, bodyH);
      ctx.strokeStyle = 'rgba(122, 215, 255, 0.45)';
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(lx, bodyTop + 1, rx - lx, bodyH - 2);
      ctx.setLineDash([]);
    }

    // Draw high-resolution dual-pass stereo waveform from actual AudioBuffer
    const data = sample.buffer.getChannelData(0);
    const len = data.length;
    const startIdx = Math.floor(viewStart * len);
    const endIdx = Math.min(len, Math.ceil(viewEnd * len));
    const samplesPerPx = Math.max(1, (endIdx - startIdx) / W);

    // Build filled envelope path
    const topPts: Array<[number, number]> = [];
    const botPts: Array<[number, number]> = [];
    const ampScale = bodyH * 0.43;

    for (let x = 0; x < W; x++) {
      const rawStart = startIdx + Math.floor(x * samplesPerPx);
      const rawEnd = Math.min(len, rawStart + Math.max(1, Math.floor(samplesPerPx)));
      let minV = 0;
      let maxV = 0;
      const stride = Math.max(1, Math.floor((rawEnd - rawStart) / 24));
      for (let i = rawStart; i < rawEnd; i += stride) {
        const idx = reverse ? len - 1 - i : i;
        const v = data[idx] ?? 0;
        if (v < minV) minV = v;
        if (v > maxV) maxV = v;
      }
      topPts.push([x, midY - maxV * ampScale]);
      botPts.push([x, midY - minV * ampScale]);
    }

    // Subtle body fill
    ctx.beginPath();
    topPts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    for (let i = botPts.length - 1; i >= 0; i--) ctx.lineTo(botPts[i][0], botPts[i][1]);
    ctx.closePath();

    const waveGrad = ctx.createLinearGradient(0, bodyTop, 0, H);
    waveGrad.addColorStop(0, `${sample.color}70`);
    waveGrad.addColorStop(0.5, `${sample.color}28`);
    waveGrad.addColorStop(1, `${sample.color}70`);
    ctx.fillStyle = waveGrad;
    ctx.fill();

    // Crisp peak trace outline
    ctx.strokeStyle = sample.color;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    topPts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.stroke();
    ctx.beginPath();
    botPts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.stroke();

    // Masked out-of-trim regions
    const tStartX = normToX(trimStart, W);
    const tEndX = normToX(trimEnd, W);
    ctx.fillStyle = 'rgba(4, 5, 7, 0.72)';
    if (tStartX > 0) ctx.fillRect(0, bodyTop, tStartX, bodyH);
    if (tEndX < W) ctx.fillRect(tEndX, bodyTop, W - tEndX, bodyH);

    // Slice markers & labels
    if (showSlices) {
      slices.forEach((sl, idx) => {
        const sx = normToX(sl.start, W);
        if (sx < -4 || sx > W + 4) return;
        const isSel = idx === selectedSliceIndex;
        const isPlay = idx === playingSliceIndex;
        ctx.strokeStyle = isPlay
          ? '#F5A623'
          : isSel
            ? '#2CE5D8'
            : 'rgba(245, 166, 35, 0.55)';
        ctx.lineWidth = isSel || isPlay ? 1.6 : 1;
        ctx.beginPath();
        ctx.moveTo(sx, bodyTop);
        ctx.lineTo(sx, H);
        ctx.stroke();

        // Slice tab flag
        ctx.fillStyle = isPlay ? '#F5A623' : isSel ? '#2CE5D8' : '#1B212A';
        ctx.fillRect(sx, bodyTop, 28, 15);
        ctx.strokeStyle = isSel ? '#2CE5D8' : 'rgba(245, 166, 35, 0.55)';
        ctx.lineWidth = 0.8;
        ctx.strokeRect(sx, bodyTop, 28, 15);
        ctx.fillStyle = isSel || isPlay ? '#041212' : '#F5A623';
        ctx.font = 'bold 9px "JetBrains Mono", monospace';
        ctx.fillText(sl.label, sx + 4, bodyTop + 11);
      });
    }

    // Trim handle bars
    [
      { x: tStartX, side: 'L' },
      { x: tEndX, side: 'R' },
    ].forEach(({ x, side }) => {
      if (x < -10 || x > W + 10) return;
      ctx.strokeStyle = '#F1F5F9';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, bodyTop);
      ctx.lineTo(x, H);
      ctx.stroke();
      ctx.fillStyle = '#F1F5F9';
      ctx.beginPath();
      if (side === 'L') {
        ctx.moveTo(x, H);
        ctx.lineTo(x + 9, H);
        ctx.lineTo(x, H - 10);
      } else {
        ctx.moveTo(x, H);
        ctx.lineTo(x - 9, H);
        ctx.lineTo(x, H - 10);
      }
      ctx.closePath();
      ctx.fill();
    });
  }, [
    size,
    sample,
    slices,
    selectedSliceIndex,
    playingSliceIndex,
    trimStart,
    trimEnd,
    loopEnabled,
    loopStart,
    loopEnd,
    zoom,
    scrollOffset,
    reverse,
    showSlices,
  ]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const norm = xToNorm(x, rect.width);

    const tStartX = normToX(trimStart, rect.width);
    const tEndX = normToX(trimEnd, rect.width);
    if (Math.abs(x - tStartX) < 10) {
      e.currentTarget.setPointerCapture(e.pointerId);
      setDragTarget('trimStart');
      return;
    }
    if (Math.abs(x - tEndX) < 10) {
      e.currentTarget.setPointerCapture(e.pointerId);
      setDragTarget('trimEnd');
      return;
    }

    if (showSlices && onSliceBoundaryChange) {
      for (let i = 1; i < slices.length; i++) {
        const sx = normToX(slices[i].start, rect.width);
        if (Math.abs(x - sx) < 7) {
          e.currentTarget.setPointerCapture(e.pointerId);
          setDragTarget(i);
          return;
        }
      }
    }

    // Otherwise select & audition clicked slice
    const clickedIdx = slices.findIndex((s) => norm >= s.start && norm <= s.end);
    if (clickedIdx >= 0) {
      onSelectSlice(clickedIdx, true);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragTarget === null) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const norm = xToNorm(e.clientX - rect.left, rect.width);
    if (dragTarget === 'trimStart') {
      onTrimChange(Math.min(norm, trimEnd - 0.03), trimEnd);
    } else if (dragTarget === 'trimEnd') {
      onTrimChange(trimStart, Math.max(norm, trimStart + 0.03));
    } else if (typeof dragTarget === 'number' && onSliceBoundaryChange) {
      onSliceBoundaryChange(dragTarget, norm);
    }
  };

  return (
    <div
      ref={containerRef}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragOver(false);
        const f = e.dataTransfer.files?.[0];
        if (f && onDropFile) onDropFile(f);
      }}
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        minHeight,
        border: isDragOver ? '1px solid var(--accent-cyan)' : '1px solid var(--border-hairline)',
        borderRadius: 3,
        overflow: 'hidden',
        background: '#060709',
        boxShadow: 'var(--shadow-recess)',
      }}
    >
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={() => setDragTarget(null)}
        onPointerCancel={() => setDragTarget(null)}
        style={{
          display: 'block',
          width: '100%',
          height: '100%',
          cursor: dragTarget !== null ? 'ew-resize' : 'crosshair',
          touchAction: 'none',
        }}
      />
      {isDragOver && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: 'rgba(11,13,16,0.82)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none',
          }}
        >
          <span className="mono" style={{ color: 'var(--accent-cyan)', fontSize: 12, letterSpacing: '0.12em' }}>
            DÉPOSEZ UN FICHIER AUDIO (.WAV / .MP3 / .OGG / .FLAC)
          </span>
        </div>
      )}
    </div>
  );
};
