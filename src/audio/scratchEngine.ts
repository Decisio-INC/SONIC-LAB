import type { ScratchTelemetry } from '../types/sonic';

/**
 * Inline AudioWorkletProcessor implementing real bidirectional variable-rate
 * vinyl platter playback with 4-point Hermite cubic interpolation.
 * Runs cleanly on the dedicated audio rendering thread (zero GC per block).
 */
const SCRATCH_WORKLET_CODE = `
class SonicScratchProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.left = null;
    this.right = null;
    this.len = 0;
    this.pos = 0;
    this.currentRate = 0;
    this.targetRate = 0;
    this.manualActive = false;
    this.manualRate = 0;
    this.playing = false;
    this.motorOn = true;
    this.looping = true;
    this.loopIn = 0;
    this.loopOut = 1;
    this.crackle = 0;
    this.noiseSeed = 1337;
    this.reportCounter = 0;
    this.angle = 0;

    this.port.onmessage = (e) => {
      const m = e.data;
      if (m.type === 'buffer') {
        this.left = m.left;
        this.right = m.right;
        this.len = m.left.length;
        this.pos = 0;
        this.angle = 0;
      } else if (m.type === 'playing') {
        this.playing = m.value;
      } else if (m.type === 'motor') {
        this.motorOn = m.value;
      } else if (m.type === 'rate') {
        this.targetRate = m.value;
      } else if (m.type === 'manual') {
        this.manualActive = m.active;
        if (typeof m.rate === 'number') this.manualRate = m.rate;
      } else if (m.type === 'seek') {
        this.pos = Math.max(0, Math.min(this.len - 1, m.norm * this.len));
        this.angle = (this.pos / (sampleRate * 1.8)) * Math.PI * 2;
      } else if (m.type === 'loop') {
        this.looping = m.enabled;
        this.loopIn = m.loopIn;
        this.loopOut = m.loopOut;
      } else if (m.type === 'crackle') {
        this.crackle = m.value;
      } else if (m.type === 'impulse') {
        this.currentRate = m.rate;
      }
    };
  }

  hermite(buf, idx) {
    const len = this.len;
    if (len < 4) return 0;
    let i1 = Math.floor(idx);
    const frac = idx - i1;
    const wrap = (n) => {
      n = n % len;
      return n < 0 ? n + len : n;
    };
    const y0 = buf[wrap(i1 - 1)];
    const y1 = buf[wrap(i1)];
    const y2 = buf[wrap(i1 + 1)];
    const y3 = buf[wrap(i1 + 2)];
    const c0 = y1;
    const c1 = 0.5 * (y2 - y0);
    const c2 = y0 - 2.5 * y1 + 2.0 * y2 - 0.5 * y3;
    const c3 = 0.5 * (y3 - y0) + 1.5 * (y1 - y2);
    return ((c3 * frac + c2) * frac + c1) * frac + c0;
  }

  nextRand() {
    this.noiseSeed = (this.noiseSeed * 1664525 + 1013904223) | 0;
    return ((this.noiseSeed >>> 0) / 4294967296);
  }

  process(_inputs, outputs) {
    const out = outputs[0];
    if (!out || out.length === 0) return true;
    const outL = out[0];
    const outR = out[1] || out[0];
    const frames = outL.length;

    if (!this.left || this.len < 4) {
      for (let i = 0; i < frames; i++) {
        outL[i] = 0;
        outR[i] = 0;
      }
      return true;
    }

    const goal = this.manualActive
      ? this.manualRate
      : (this.playing && this.motorOn ? this.targetRate : 0);

    // Torque smoothing: ultra-tight under hand, heavy vinyl inertia on start/brake
    const slew = this.manualActive ? 0.045 : (goal === 0 ? 0.00055 : 0.0022);
    const loopStart = Math.max(0, Math.floor(this.loopIn * this.len));
    const loopEnd = Math.min(this.len - 1, Math.max(loopStart + 64, Math.floor(this.loopOut * this.len)));
    const loopLen = loopEnd - loopStart;
    const omegaBase = (Math.PI * 2) / (sampleRate * 1.8); // 33.3 RPM feel

    for (let i = 0; i < frames; i++) {
      this.currentRate += (goal - this.currentRate) * slew;
      if (Math.abs(this.currentRate) < 0.00015 && goal === 0) {
        this.currentRate = 0;
      }

      const active = Math.abs(this.currentRate) > 0.0004;
      let sL = 0;
      let sR = 0;

      if (active) {
        sL = this.hermite(this.left, this.pos);
        sR = this.hermite(this.right, this.pos);

        // Subtle speed-dependent analog attenuation so slow scrubs stay warm
        const env = Math.min(1, Math.abs(this.currentRate) * 2.2);
        sL *= env;
        sR *= env;
      }

      if (this.crackle > 0.001 && (this.playing || this.manualActive)) {
        const r = this.nextRand();
        const dust = (r - 0.5) * 0.012 * this.crackle;
        const pop = r > 0.9994 ? (this.nextRand() - 0.5) * 0.35 * this.crackle : 0;
        sL += dust + pop;
        sR += dust - pop * 0.6;
      }

      outL[i] = sL;
      outR[i] = sR;

      this.pos += this.currentRate;
      this.angle += this.currentRate * omegaBase;

      if (this.looping && loopLen > 64) {
        if (this.pos >= loopEnd) this.pos = loopStart + ((this.pos - loopStart) % loopLen);
        else if (this.pos < loopStart) this.pos = loopEnd - ((loopStart - this.pos) % loopLen);
      } else {
        if (this.pos >= this.len) this.pos -= this.len;
        if (this.pos < 0) this.pos += this.len;
      }
    }

    this.reportCounter += frames;
    if (this.reportCounter >= 735) {
      this.reportCounter = 0;
      this.port.postMessage({
        position: this.pos / this.len,
        rate: this.currentRate,
        angle: this.angle,
        active: Math.abs(this.currentRate) > 0.002,
      });
    }

    return true;
  }
}

registerProcessor('sonic-scratch-processor', SonicScratchProcessor);
`;

export type ScratchGesture = 'chirp' | 'flare' | 'transform' | 'backspin' | 'brake';

const workletPromiseForCtx = new WeakMap<AudioContext, Promise<boolean>>();

export async function ensureScratchWorklet(ctx: AudioContext): Promise<boolean> {
  const existing = workletPromiseForCtx.get(ctx);
  if (existing) return existing;
  if (!ctx.audioWorklet) return false;

  const promise = (async () => {
    const blob = new Blob([SCRATCH_WORKLET_CODE], { type: 'application/javascript' });
    const url = URL.createObjectURL(blob);
    try {
      await ctx.audioWorklet.addModule(url);
      return true;
    } catch {
      workletPromiseForCtx.delete(ctx);
      return false;
    } finally {
      URL.revokeObjectURL(url);
    }
  })();

  workletPromiseForCtx.set(ctx, promise);
  return promise;
}

export class ScratchDeckNode {
  readonly id: 'A' | 'B';
  private ctx: AudioContext;
  private worklet: AudioWorkletNode | null = null;
  private gainNode: GainNode;
  private faderNode: GainNode;
  private eqLow: BiquadFilterNode;
  private eqMid: BiquadFilterNode;
  private eqHigh: BiquadFilterNode;
  private djFilter: BiquadFilterNode;
  private activeGestureTimer: number | null = null;
  telemetry: ScratchTelemetry = { position: 0, rate: 0, angle: 0, active: false };
  private onTelemetry?: (t: ScratchTelemetry) => void;

  constructor(ctx: AudioContext, id: 'A' | 'B', destination: AudioNode, onTelemetry?: (t: ScratchTelemetry) => void) {
    this.ctx = ctx;
    this.id = id;
    this.onTelemetry = onTelemetry;

    this.eqLow = ctx.createBiquadFilter();
    this.eqLow.type = 'lowshelf';
    this.eqLow.frequency.value = 180;

    this.eqMid = ctx.createBiquadFilter();
    this.eqMid.type = 'peaking';
    this.eqMid.frequency.value = 1100;
    this.eqMid.Q.value = 1.1;

    this.eqHigh = ctx.createBiquadFilter();
    this.eqHigh.type = 'highshelf';
    this.eqHigh.frequency.value = 4200;

    this.djFilter = ctx.createBiquadFilter();
    this.djFilter.type = 'allpass';
    this.djFilter.frequency.value = 1000;

    this.gainNode = ctx.createGain();
    this.gainNode.gain.value = 0.9;

    this.faderNode = ctx.createGain();
    this.faderNode.gain.value = id === 'A' ? 1 : 0;

    this.eqLow.connect(this.eqMid);
    this.eqMid.connect(this.eqHigh);
    this.eqHigh.connect(this.djFilter);
    this.djFilter.connect(this.gainNode);
    this.gainNode.connect(this.faderNode);
    this.faderNode.connect(destination);
  }

  async initWorklet(buffer?: AudioBuffer): Promise<void> {
    if (this.worklet) {
      if (buffer) this.loadBuffer(buffer);
      return;
    }
    const ok = await ensureScratchWorklet(this.ctx);
    if (!ok) return;

    this.worklet = new AudioWorkletNode(this.ctx, 'sonic-scratch-processor', {
      numberOfInputs: 0,
      numberOfOutputs: 1,
      outputChannelCount: [2],
    });
    this.worklet.port.onmessage = (e) => {
      this.telemetry = e.data as ScratchTelemetry;
      this.onTelemetry?.(this.telemetry);
    };
    this.worklet.connect(this.eqLow);

    if (buffer) {
      this.loadBuffer(buffer);
    }
  }

  loadBuffer(buffer: AudioBuffer): void {
    if (!this.worklet) return;
    const L = new Float32Array(buffer.getChannelData(0));
    const R =
      buffer.numberOfChannels > 1
        ? new Float32Array(buffer.getChannelData(1))
        : new Float32Array(L);
    this.worklet.port.postMessage({ type: 'buffer', left: L, right: R }, [L.buffer, R.buffer]);
  }

  setPlaying(playing: boolean): void {
    this.worklet?.port.postMessage({ type: 'playing', value: playing });
  }

  setMotor(on: boolean): void {
    this.worklet?.port.postMessage({ type: 'motor', value: on });
  }

  setRate(rate: number): void {
    this.worklet?.port.postMessage({ type: 'rate', value: rate });
  }

  setManualScratch(active: boolean, rate = 0): void {
    this.worklet?.port.postMessage({ type: 'manual', active, rate });
  }

  seek(norm: number): void {
    this.worklet?.port.postMessage({ type: 'seek', norm });
  }

  setLoop(enabled: boolean, loopIn: number, loopOut: number): void {
    this.worklet?.port.postMessage({ type: 'loop', enabled, loopIn, loopOut });
  }

  setCrackle(value: number): void {
    this.worklet?.port.postMessage({ type: 'crackle', value });
  }

  setGain(val: number): void {
    this.gainNode.gain.setTargetAtTime(val, this.ctx.currentTime, 0.015);
  }

  setCrossfaderGain(val: number): void {
    this.faderNode.gain.setTargetAtTime(val, this.ctx.currentTime, 0.004);
  }

  setEQ(lowDb: number, midDb: number, highDb: number): void {
    const t = this.ctx.currentTime;
    this.eqLow.gain.setTargetAtTime(lowDb, t, 0.02);
    this.eqMid.gain.setTargetAtTime(midDb, t, 0.02);
    this.eqHigh.gain.setTargetAtTime(highDb, t, 0.02);
  }

  setDjFilter(norm: number): void {
    const t = this.ctx.currentTime;
    if (Math.abs(norm) < 0.04) {
      this.djFilter.type = 'allpass';
      this.djFilter.Q.value = 0.7;
    } else if (norm < 0) {
      this.djFilter.type = 'lowpass';
      const f = 140 * Math.pow(130, 1 + norm);
      this.djFilter.frequency.setTargetAtTime(Math.max(120, Math.min(18000, f)), t, 0.02);
      this.djFilter.Q.setTargetAtTime(2.6, t, 0.02);
    } else {
      this.djFilter.type = 'highpass';
      const f = 80 * Math.pow(90, norm);
      this.djFilter.frequency.setTargetAtTime(Math.max(60, Math.min(8500, f)), t, 0.02);
      this.djFilter.Q.setTargetAtTime(2.2, t, 0.02);
    }
  }

  /**
   * Perform genuine real-time turntablism gestures directly on the AudioWorklet velocity & fader.
   */
  triggerGesture(gesture: ScratchGesture, onRestoreGain: () => void): void {
    this.stopGesture();
    const start = performance.now();
    const run = () => {
      const dt = (performance.now() - start) / 1000;
      if (gesture === 'backspin') {
        if (dt > 0.75) {
          this.setManualScratch(false);
          onRestoreGain();
          return;
        }
        const rate = -4.6 * Math.exp(-dt * 2.5);
        this.setManualScratch(true, rate);
      } else if (gesture === 'brake') {
        if (dt > 0.9) {
          this.setManualScratch(false);
          return;
        }
        const rate = Math.max(0, 1 - dt / 0.85);
        this.setManualScratch(true, rate);
      } else if (gesture === 'chirp') {
        if (dt > 0.56) {
          this.setManualScratch(false);
          onRestoreGain();
          return;
        }
        const cycle = (dt * 7.1) % 1;
        const rate = cycle < 0.5 ? 2.1 : -2.1;
        this.setManualScratch(true, rate);
        this.faderNode.gain.setTargetAtTime(cycle > 0.25 && cycle < 0.78 ? 1 : 0, this.ctx.currentTime, 0.002);
      } else if (gesture === 'flare') {
        if (dt > 0.72) {
          this.setManualScratch(false);
          onRestoreGain();
          return;
        }
        const cycle = (dt * 5.6) % 1;
        const rate = Math.sin(cycle * Math.PI * 2) * 1.9;
        this.setManualScratch(true, rate);
        const cut = Math.abs(Math.sin(cycle * Math.PI * 4)) > 0.3 ? 1 : 0;
        this.faderNode.gain.setTargetAtTime(cut, this.ctx.currentTime, 0.002);
      } else if (gesture === 'transform') {
        if (dt > 0.8) {
          this.setManualScratch(false);
          onRestoreGain();
          return;
        }
        const gate = Math.floor(dt * 16) % 2 === 0 ? 1 : 0;
        this.setManualScratch(true, 1.0 + Math.sin(dt * 10) * 0.22);
        this.faderNode.gain.setTargetAtTime(gate, this.ctx.currentTime, 0.0015);
      }
      this.activeGestureTimer = requestAnimationFrame(run);
    };
    this.activeGestureTimer = requestAnimationFrame(run);
  }

  stopGesture(): void {
    if (this.activeGestureTimer !== null) {
      cancelAnimationFrame(this.activeGestureTimer);
      this.activeGestureTimer = null;
    }
  }

  dispose(): void {
    this.stopGesture();
    this.worklet?.disconnect();
    this.eqLow.disconnect();
    this.eqMid.disconnect();
    this.eqHigh.disconnect();
    this.djFilter.disconnect();
    this.gainNode.disconnect();
    this.faderNode.disconnect();
  }
}
