import type { FxModuleState, FxModuleType } from '../types/sonic';

export function createInitialFxModules(): FxModuleState[] {
  return [
    { id: 'filter', label: 'FILTER', enabled: false, color: '#2CE5D8', mix: 1, p1: 0.75, p2: 0.22, p3: 0 },
    { id: 'drive', label: 'DRIVE', enabled: false, color: '#F5A623', mix: 0.65, p1: 0.38, p2: 0.65, p3: 0 },
    { id: 'chorus', label: 'CHORUS', enabled: false, color: '#7AD7FF', mix: 0.45, p1: 0.28, p2: 0.52, p3: 0 },
    { id: 'phaser', label: 'PHASER', enabled: false, color: '#8C6BFF', mix: 0.5, p1: 0.32, p2: 0.6, p3: 0.42 },
    { id: 'bitcrush', label: 'BITCRUSH', enabled: false, color: '#FF7B54', mix: 0.55, p1: 0.42, p2: 0.5, p3: 0 },
    { id: 'delay', label: 'ECHO', enabled: false, color: '#2EE58A', mix: 0.36, p1: 0.36, p2: 0.42, p3: 0.5 },
  ];
}

function makeQuantizeCurve(bitsNorm: number): Float32Array<ArrayBuffer> {
  const bits = Math.max(2, Math.round(12 - bitsNorm * 9.5));
  const steps = Math.pow(2, bits);
  const n = 512;
  const arr = new ArrayBuffer(n * 4);
  const c = new Float32Array(arr);
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    c[i] = Math.round(x * steps) / steps;
  }
  return c;
}

function makeSatCurve(driveNorm: number): Float32Array<ArrayBuffer> {
  const k = 1 + driveNorm * 32;
  const n = 512;
  const arr = new ArrayBuffer(n * 4);
  const c = new Float32Array(arr);
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    c[i] = Math.tanh(x * k) / Math.tanh(k);
  }
  return c;
}

interface FxNodeWrapper {
  input: GainNode;
  output: GainNode;
  update: (state: FxModuleState) => void;
}

/**
 * Genuine real-time modular reorderable Master FX Rack graph.
 * Every module uses true dry/wet parallel routing so bypassing or reordering is glitch-free.
 */
export class ModularFxRack {
  readonly input: GainNode;
  readonly output: GainNode;
  private ctx: AudioContext;
  private nodes: Record<FxModuleType, FxNodeWrapper>;
  private currentOrder: FxModuleType[] = [];

  constructor(ctx: AudioContext) {
    this.ctx = ctx;
    this.input = ctx.createGain();
    this.output = ctx.createGain();

    this.nodes = {
      filter: this.buildFilterNode(),
      drive: this.buildDriveNode(),
      chorus: this.buildChorusNode(),
      phaser: this.buildPhaserNode(),
      bitcrush: this.buildBitcrushNode(),
      delay: this.buildDelayNode(),
    };
  }

  private buildFilterNode(): FxNodeWrapper {
    const input = this.ctx.createGain();
    const output = this.ctx.createGain();
    const dry = this.ctx.createGain();
    const wet = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 8000;

    input.connect(dry).connect(output);
    input.connect(filter).connect(wet).connect(output);

    return {
      input,
      output,
      update: (st) => {
        const t = this.ctx.currentTime;
        const w = st.enabled ? st.mix : 0;
        dry.gain.setTargetAtTime(1 - w, t, 0.015);
        wet.gain.setTargetAtTime(w, t, 0.015);
        filter.type = st.p3 < 0.34 ? 'lowpass' : st.p3 < 0.67 ? 'bandpass' : 'highpass';
        filter.frequency.setTargetAtTime(80 * Math.pow(200, st.p1), t, 0.02);
        filter.Q.setTargetAtTime(0.6 + st.p2 * 13, t, 0.02);
      },
    };
  }

  private buildDriveNode(): FxNodeWrapper {
    const input = this.ctx.createGain();
    const output = this.ctx.createGain();
    const dry = this.ctx.createGain();
    const wet = this.ctx.createGain();
    const shaper = this.ctx.createWaveShaper();
    const tone = this.ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 6000;

    input.connect(dry).connect(output);
    input.connect(shaper).connect(tone).connect(wet).connect(output);

    return {
      input,
      output,
      update: (st) => {
        const t = this.ctx.currentTime;
        const w = st.enabled ? st.mix : 0;
        dry.gain.setTargetAtTime(1 - w, t, 0.015);
        wet.gain.setTargetAtTime(w * 0.85, t, 0.015);
        shaper.curve = makeSatCurve(st.p1);
        tone.frequency.setTargetAtTime(900 + st.p2 * 14000, t, 0.02);
      },
    };
  }

  private buildChorusNode(): FxNodeWrapper {
    const input = this.ctx.createGain();
    const output = this.ctx.createGain();
    const dry = this.ctx.createGain();
    const wet = this.ctx.createGain();
    const dL = this.ctx.createDelay(0.1);
    const dR = this.ctx.createDelay(0.1);
    dL.delayTime.value = 0.018;
    dR.delayTime.value = 0.027;

    const lfo = this.ctx.createOscillator();
    const gL = this.ctx.createGain();
    const gR = this.ctx.createGain();
    lfo.frequency.value = 1.2;
    gL.gain.value = 0.005;
    gR.gain.value = -0.005;
    lfo.connect(gL).connect(dL.delayTime);
    lfo.connect(gR).connect(dR.delayTime);
    lfo.start();

    const pL = this.ctx.createStereoPanner();
    const pR = this.ctx.createStereoPanner();
    pL.pan.value = -0.7;
    pR.pan.value = 0.7;

    input.connect(dry).connect(output);
    input.connect(dL).connect(pL).connect(wet);
    input.connect(dR).connect(pR).connect(wet);
    wet.connect(output);

    return {
      input,
      output,
      update: (st) => {
        const t = this.ctx.currentTime;
        const w = st.enabled ? st.mix : 0;
        dry.gain.setTargetAtTime(1 - w * 0.45, t, 0.015);
        wet.gain.setTargetAtTime(w * 0.72, t, 0.015);
        lfo.frequency.setTargetAtTime(0.2 + st.p1 * 5.2, t, 0.02);
        const depth = 0.001 + st.p2 * 0.011;
        gL.gain.setTargetAtTime(depth, t, 0.02);
        gR.gain.setTargetAtTime(-depth, t, 0.02);
      },
    };
  }

  private buildPhaserNode(): FxNodeWrapper {
    const input = this.ctx.createGain();
    const output = this.ctx.createGain();
    const dry = this.ctx.createGain();
    const wet = this.ctx.createGain();
    const fb = this.ctx.createGain();
    fb.gain.value = 0.45;

    const stages = [320, 740, 1480, 2960].map((f) => {
      const ap = this.ctx.createBiquadFilter();
      ap.type = 'allpass';
      ap.frequency.value = f;
      ap.Q.value = 1.2;
      return ap;
    });
    for (let i = 0; i < stages.length - 1; i++) {
      stages[i].connect(stages[i + 1]);
    }
    stages[stages.length - 1].connect(fb).connect(stages[0]);

    const lfo = this.ctx.createOscillator();
    const lfoG = this.ctx.createGain();
    lfo.frequency.value = 0.6;
    lfoG.gain.value = 900;
    lfo.connect(lfoG);
    stages.forEach((ap) => lfoG.connect(ap.frequency));
    lfo.start();

    input.connect(dry).connect(output);
    input.connect(stages[0]);
    stages[stages.length - 1].connect(wet).connect(output);

    return {
      input,
      output,
      update: (st) => {
        const t = this.ctx.currentTime;
        const w = st.enabled ? st.mix : 0;
        dry.gain.setTargetAtTime(1 - w * 0.5, t, 0.015);
        wet.gain.setTargetAtTime(w * 0.78, t, 0.015);
        lfo.frequency.setTargetAtTime(0.12 + st.p1 * 4.5, t, 0.02);
        lfoG.gain.setTargetAtTime(180 + st.p2 * 1800, t, 0.02);
        fb.gain.setTargetAtTime(st.p3 * 0.75, t, 0.02);
      },
    };
  }

  private buildBitcrushNode(): FxNodeWrapper {
    const input = this.ctx.createGain();
    const output = this.ctx.createGain();
    const dry = this.ctx.createGain();
    const wet = this.ctx.createGain();
    const shaper = this.ctx.createWaveShaper();
    shaper.curve = makeQuantizeCurve(0.4);

    input.connect(dry).connect(output);
    input.connect(shaper).connect(wet).connect(output);

    return {
      input,
      output,
      update: (st) => {
        const t = this.ctx.currentTime;
        const w = st.enabled ? st.mix : 0;
        dry.gain.setTargetAtTime(1 - w, t, 0.015);
        wet.gain.setTargetAtTime(w, t, 0.015);
        shaper.curve = makeQuantizeCurve(st.p1);
      },
    };
  }

  private buildDelayNode(): FxNodeWrapper {
    const input = this.ctx.createGain();
    const output = this.ctx.createGain();
    const dry = this.ctx.createGain();
    const wet = this.ctx.createGain();
    const delay = this.ctx.createDelay(1.2);
    const fb = this.ctx.createGain();
    const damp = this.ctx.createBiquadFilter();
    damp.type = 'lowpass';
    damp.frequency.value = 4500;

    input.connect(dry).connect(output);
    input.connect(delay).connect(damp).connect(wet).connect(output);
    damp.connect(fb).connect(delay);

    return {
      input,
      output,
      update: (st) => {
        const t = this.ctx.currentTime;
        const w = st.enabled ? st.mix : 0;
        dry.gain.setTargetAtTime(1, t, 0.015);
        wet.gain.setTargetAtTime(w * 0.72, t, 0.02);
        delay.delayTime.setTargetAtTime(0.06 + st.p1 * 0.72, t, 0.04);
        fb.gain.setTargetAtTime(Math.min(0.84, st.p2 * 0.84), t, 0.02);
        damp.frequency.setTargetAtTime(800 + st.p3 * 12000, t, 0.02);
      },
    };
  }

  syncChain(modules: FxModuleState[]): void {
    const nextOrder = modules.map((m) => m.id);
    const orderChanged =
      nextOrder.length !== this.currentOrder.length ||
      nextOrder.some((id, idx) => id !== this.currentOrder[idx]);

    if (orderChanged) {
      try {
        this.input.disconnect();
      } catch {
        // ignored
      }
      Object.values(this.nodes).forEach((w) => {
        try {
          w.output.disconnect();
        } catch {
          // ignored
        }
      });

      let prev: AudioNode = this.input;
      for (const m of modules) {
        const wrapper = this.nodes[m.id];
        prev.connect(wrapper.input);
        prev = wrapper.output;
      }
      prev.connect(this.output);
      this.currentOrder = nextOrder;
    }

    for (const m of modules) {
      this.nodes[m.id].update(m);
    }
  }
}
