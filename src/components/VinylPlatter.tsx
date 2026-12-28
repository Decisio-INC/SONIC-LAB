import React, { useEffect, useRef } from 'react';
import type { ScratchTelemetry } from '../types/sonic';

interface VinylPlatterProps {
  deckId: 'A' | 'B';
  accent: string;
  sampleName: string;
  bpm: number;
  playing: boolean;
  motorOn: boolean;
  cuePoints: [number | null, number | null, number | null];
  telemetryRef: React.MutableRefObject<ScratchTelemetry>;
  onScratchStart: () => void;
  onScratchRate: (rate: number) => void;
  onScratchEnd: () => void;
}

/**
 * Physical turntable vinyl platter rendered at 60fps on HiDPI Canvas.
 * Direct pointer rotation feeds real signed velocity straight into the AudioWorklet.
 */
export const VinylPlatter: React.FC<VinylPlatterProps> = ({
  deckId,
  accent,
  sampleName,
  bpm,
  playing,
  motorOn,
  cuePoints,
  telemetryRef,
  onScratchStart,
  onScratchRate,
  onScratchEnd,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dragRef = useRef<{
    active: boolean;
    lastAngle: number;
    lastTime: number;
    smoothVel: number;
  }>({ active: false, lastAngle: 0, lastTime: 0, smoothVel: 0 });
  const manualAngleRef = useRef<number | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let raf = 0;

    const render = () => {
      const parent = canvas.parentElement;
      const boxSize = parent ? Math.min(parent.clientWidth, parent.clientHeight, 330) : 280;
      const dim = Math.max(190, Math.floor(boxSize));
      const dpr = window.devicePixelRatio || 1;
      if (canvas.width !== dim * dpr || canvas.height !== dim * dpr) {
        canvas.width = dim * dpr;
        canvas.height = dim * dpr;
        canvas.style.width = `${dim}px`;
        canvas.style.height = `${dim}px`;
      }

      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, dim, dim);

        const cx = dim / 2;
        const cy = dim / 2;
        const outerR = dim / 2 - 8;
        const t = telemetryRef.current;
        const angle = dragRef.current.active && manualAngleRef.current !== null ? manualAngleRef.current : t.angle;

        // Recessed platter well shadow
        const wellGrad = ctx.createRadialGradient(cx, cy, outerR * 0.88, cx, cy, outerR + 7);
        wellGrad.addColorStop(0, '#040507');
        wellGrad.addColorStop(1, '#151921');
        ctx.beginPath();
        ctx.arc(cx, cy, outerR + 5, 0, Math.PI * 2);
        ctx.fillStyle = wellGrad;
        ctx.fill();

        // Machined metallic platter rim with strobe dots
        const rimGrad = ctx.createLinearGradient(0, 0, dim, dim);
        rimGrad.addColorStop(0, '#2C3441');
        rimGrad.addColorStop(0.5, '#12161D');
        rimGrad.addColorStop(1, '#313A47');
        ctx.beginPath();
        ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
        ctx.fillStyle = rimGrad;
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Strobe dot ring
        const dotCount = 60;
        const strobeR = outerR - 4.5;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(angle);
        for (let i = 0; i < dotCount; i++) {
          const a = (i / dotCount) * Math.PI * 2;
          const x = Math.cos(a) * strobeR;
          const y = Math.sin(a) * strobeR;
          const major = i % 5 === 0;
          ctx.beginPath();
          ctx.arc(x, y, major ? 1.55 : 0.9, 0, Math.PI * 2);
          ctx.fillStyle = playing && motorOn
            ? (major ? accent : 'rgba(220,232,244,0.38)')
            : (major ? 'rgba(220,232,244,0.28)' : 'rgba(220,232,244,0.12)');
          ctx.fill();
        }

        // Vinyl disc body
        const vinylR = outerR - 10;
        ctx.beginPath();
        ctx.arc(0, 0, vinylR, 0, Math.PI * 2);
        ctx.fillStyle = '#090B0E';
        ctx.fill();

        // Anisotropic studio specular sheen on grooves (two crisp conical wedges)
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, vinylR, 0, Math.PI * 2);
        ctx.clip();
        const sheen = ctx.createConicGradient(angle * 0.12 - 0.8, 0, 0);
        sheen.addColorStop(0.0, 'rgba(255,255,255,0.0)');
        sheen.addColorStop(0.09, 'rgba(220,235,255,0.09)');
        sheen.addColorStop(0.18, 'rgba(255,255,255,0.0)');
        sheen.addColorStop(0.5, 'rgba(255,255,255,0.0)');
        sheen.addColorStop(0.59, 'rgba(220,235,255,0.085)');
        sheen.addColorStop(0.68, 'rgba(255,255,255,0.0)');
        sheen.addColorStop(1.0, 'rgba(255,255,255,0.0)');
        ctx.fillStyle = sheen;
        ctx.fillRect(-vinylR, -vinylR, vinylR * 2, vinylR * 2);

        // Micro-groove concentric etched circles
        const labelR = vinylR * 0.37;
        for (let r = labelR + 6; r < vinylR - 2; r += 3.2) {
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.strokeStyle =
            Math.floor(r) % 16 === 0
              ? 'rgba(255,255,255,0.07)'
              : 'rgba(255,255,255,0.025)';
          ctx.lineWidth = 0.7;
          ctx.stroke();
        }
        ctx.restore();

        // Cue point marker pips embedded on the disc
        cuePoints.forEach((cp, idx) => {
          if (cp === null) return;
          const cpAngle = cp * Math.PI * 2 * 2.2;
          ctx.save();
          ctx.rotate(cpAngle);
          ctx.strokeStyle = '#F5A623';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(labelR + 5, 0);
          ctx.lineTo(labelR + 22, 0);
          ctx.stroke();
          ctx.fillStyle = '#F5A623';
          ctx.font = 'bold 8px "JetBrains Mono", monospace';
          ctx.fillText(`C${idx + 1}`, labelR + 25, 3);
          ctx.restore();
        });

        // Prominent turntable phase marker line (critical visual feedback when scratching!)
        ctx.beginPath();
        ctx.moveTo(labelR + 2, 0);
        ctx.lineTo(vinylR - 2, 0);
        ctx.strokeStyle = dragRef.current.active ? '#F5A623' : accent;
        ctx.lineWidth = 2.6;
        ctx.shadowColor = dragRef.current.active ? '#F5A623' : accent;
        ctx.shadowBlur = dragRef.current.active ? 10 : 6;
        ctx.stroke();
        ctx.shadowBlur = 0;

        // Center record label
        const lblGrad = ctx.createRadialGradient(-8, -8, 2, 0, 0, labelR);
        lblGrad.addColorStop(0, '#1D242E');
        lblGrad.addColorStop(1, '#0F1318');
        ctx.beginPath();
        ctx.arc(0, 0, labelR, 0, Math.PI * 2);
        ctx.fillStyle = lblGrad;
        ctx.fill();
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Inner deck badge typography
        ctx.fillStyle = accent;
        ctx.font = '700 10px "Space Grotesk", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`DECK ${deckId}`, 0, -labelR * 0.42);
        ctx.fillStyle = 'rgba(241,245,249,0.85)';
        ctx.font = '500 8px "JetBrains Mono", monospace';
        const shortName = sampleName.length > 14 ? `${sampleName.slice(0, 13)}…` : sampleName;
        ctx.fillText(shortName.toUpperCase(), 0, labelR * 0.52);
        ctx.fillStyle = 'rgba(140,151,168,0.8)';
        ctx.fillText(`${bpm} BPM`, 0, labelR * 0.72);

        // Center chrome spindle
        ctx.beginPath();
        ctx.arc(0, 0, 7, 0, Math.PI * 2);
        ctx.fillStyle = '#252C36';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.28)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
        ctx.fillStyle = '#DCE3EC';
        ctx.fill();

        ctx.restore();

        // Articulated tonearm tracking real normalized position (fixed to chassis)
        const armPivotX = cx + outerR * 0.84;
        const armPivotY = cy - outerR * 0.78;
        const trackingNorm = Math.max(0, Math.min(1, t.position));
        const armAngle = 0.52 + trackingNorm * 0.28; // pivots smoothly inward

        ctx.save();
        ctx.translate(armPivotX, armPivotY);
        ctx.rotate(armAngle);
        // Tonearm shaft
        ctx.strokeStyle = '#9BA7B8';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-10, outerR * 0.92);
        ctx.stroke();
        // Headshell cartridge
        ctx.fillStyle = '#1C222B';
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1;
        ctx.fillRect(-15, outerR * 0.88, 10, 16);
        ctx.strokeRect(-15, outerR * 0.88, 10, 16);
        // Stylus LED indicator
        ctx.fillStyle = t.active ? accent : '#555E6B';
        ctx.beginPath();
        ctx.arc(-10, outerR * 1.0, 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Pivot gimbal cap
        ctx.beginPath();
        ctx.arc(armPivotX, armPivotY, 13, 0, Math.PI * 2);
        ctx.fillStyle = '#191E26';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(armPivotX, armPivotY, 5, 0, Math.PI * 2);
        ctx.fillStyle = '#2E3643';
        ctx.fill();
      }

      raf = requestAnimationFrame(render);
    };

    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [deckId, accent, sampleName, bpm, playing, motorOn, cuePoints, telemetryRef]);

  const getPointerAngle = (e: React.PointerEvent<HTMLCanvasElement>): number => {
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    return Math.atan2(e.clientY - cy, e.clientX - cx);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const a = getPointerAngle(e);
    dragRef.current = {
      active: true,
      lastAngle: a,
      lastTime: performance.now(),
      smoothVel: 0,
    };
    manualAngleRef.current = telemetryRef.current.angle;
    onScratchStart();
    onScratchRate(0);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active) return;
    const now = performance.now();
    const a = getPointerAngle(e);
    let dAngle = a - dragRef.current.lastAngle;
    while (dAngle > Math.PI) dAngle -= Math.PI * 2;
    while (dAngle < -Math.PI) dAngle += Math.PI * 2;
    const dt = Math.max(0.004, (now - dragRef.current.lastTime) / 1000);

    // 33.3 RPM base angular velocity is (2π / 1.8) ≈ 3.49 rad/s
    const omegaBase = (Math.PI * 2) / 1.8;
    const rawRate = Math.max(-6, Math.min(6, dAngle / dt / omegaBase));
    dragRef.current.smoothVel = dragRef.current.smoothVel * 0.35 + rawRate * 0.65;
    dragRef.current.lastAngle = a;
    dragRef.current.lastTime = now;

    if (manualAngleRef.current !== null) {
      manualAngleRef.current += dAngle;
    }
    onScratchRate(dragRef.current.smoothVel);
  };

  const handlePointerUp = () => {
    if (!dragRef.current.active) return;
    dragRef.current.active = false;
    manualAngleRef.current = null;
    onScratchEnd();
  };

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: '100%',
        height: '100%',
        minHeight: 220,
        position: 'relative',
      }}
      title="Saisissez le plateau pour scratcher en temps réel (AudioWorklet Hermite)"
    >
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        style={{
          cursor: 'grab',
          touchAction: 'none',
          display: 'block',
        }}
      />
    </div>
  );
};
