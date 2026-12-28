import type { DrumTrack, DrumVoiceType } from '../types/sonic';

function makeSoftClipCurve(amount: number): Float32Array<ArrayBuffer> {
  const k = 1 + amount * 22;
  const n = 256;
  const buf = new ArrayBuffer(n * 4);
  const c = new Float32Array(buf);
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    c[i] = Math.tanh(x * k) / Math.tanh(k);
  }
  return c;
}

let cachedNoiseBuf: AudioBuffer | null = null;
function getNoiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  if (cachedNoiseBuf && cachedNoiseBuf.sampleRate === ctx.sampleRate) {
    return cachedNoiseBuf;
  }
  const len = Math.floor(ctx.sampleRate * 1.0);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    d[i] = Math.random() * 2 - 1;
  }
  cachedNoiseBuf = buf;
  return buf;
}

/**
 * Genuine real-time synthesized analog/FM Drum Machine voice engine.
 * Every voice routes through per-track pan, gain, tone, and soft-clip saturation.
 */
export function triggerDrumVoice(
  ctx: BaseAudioContext,
  destination: AudioNode,
  track: DrumTrack,
  velocity = 0.9,
  accent = false,
  timeOffsetSec = 0,
  absoluteTime?: number
): void {
  const t = absoluteTime !== undefined
    ? Math.max(ctx.currentTime, absoluteTime + Math.max(0, timeOffsetSec))
    : ctx.currentTime + Math.max(0, timeOffsetSec);
  const vel = Math.max(0.1, Math.min(1.25, velocity * (accent ? 1.24 : 1.0) * track.gain));
  const pitchMul = Math.pow(2, track.pitch / 12);
  const decay = Math.max(0.03, Math.min(1.5, track.decay));

  const outGain = ctx.createGain();
  outGain.gain.value = Math.min(1.4, vel);

  const panner = ctx.createStereoPanner();
  panner.pan.value = Math.max(-1, Math.min(1, track.pan));

  const drive = ctx.createWaveShaper();
  drive.curve = makeSoftClipCurve(track.drive);

  outGain.connect(drive);
  drive.connect(panner);
  panner.connect(destination);

  const cleanup = (endTime: number) => {
    if (typeof (ctx as AudioContext).destination?.context === 'undefined' || !('close' in ctx)) return;
    setTimeout(() => {
      try {
        outGain.disconnect();
        drive.disconnect();
        panner.disconnect();
      } catch {
        // already disconnected
      }
    }, Math.max(120, (endTime - ctx.currentTime + 0.15) * 1000));
  };

  const voice: DrumVoiceType = track.voice;

  if (voice === 'kick') {
    const osc = ctx.createOscillator();
    const click = ctx.createBufferSource();
    click.buffer = getNoiseBuffer(ctx);
    const clickBp = ctx.createBiquadFilter();
    clickBp.type = 'bandpass';
    clickBp.frequency.value = 1800 + track.tone * 2400;
    const clickGain = ctx.createGain();

    const env = ctx.createGain();
    osc.type = 'sine';
    const baseF = 48 * pitchMul;
    osc.frequency.setValueAtTime(baseF * 3.3, t);
    osc.frequency.exponentialRampToValueAtTime(baseF, t + 0.055);
    osc.frequency.exponentialRampToValueAtTime(baseF * 0.85, t + decay);

    env.gain.setValueAtTime(0.001, t);
    env.gain.linearRampToValueAtTime(1.0, t + 0.004);
    env.gain.exponentialRampToValueAtTime(0.001, t + decay);

    clickGain.gain.setValueAtTime(0.28 * (0.4 + track.tone), t);
    clickGain.gain.exponentialRampToValueAtTime(0.001, t + 0.018);

    osc.connect(env).connect(outGain);
    click.connect(clickBp).connect(clickGain).connect(outGain);

    osc.start(t);
    click.start(t);
    const end = t + decay + 0.04;
    osc.stop(end);
    click.stop(t + 0.03);
    cleanup(end);
    return;
  }

  if (voice === 'snare') {
    const body = ctx.createOscillator();
    const bodyEnv = ctx.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime(215 * pitchMul, t);
    body.frequency.exponentialRampToValueAtTime(118 * pitchMul, t + 0.06);
    bodyEnv.gain.setValueAtTime(0.75, t);
    bodyEnv.gain.exponentialRampToValueAtTime(0.001, t + decay * 0.55);

    const noise = ctx.createBufferSource();
    noise.buffer = getNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'highpass';
    bp.frequency.value = 1100 + track.tone * 2200;
    const nEnv = ctx.createGain();
    nEnv.gain.setValueAtTime(0.68, t);
    nEnv.gain.exponentialRampToValueAtTime(0.001, t + decay);

    body.connect(bodyEnv).connect(outGain);
    noise.connect(bp).connect(nEnv).connect(outGain);
    const end = t + decay + 0.04;
    body.start(t);
    noise.start(t);
    body.stop(end);
    noise.stop(end);
    cleanup(end);
    return;
  }

  if (voice === 'clap') {
    const noise = ctx.createBufferSource();
    noise.buffer = getNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = (1350 + track.tone * 1400) * pitchMul;
    bp.Q.value = 1.6;
    const env = ctx.createGain();
    // Classic 3-burst analog clap transient
    env.gain.setValueAtTime(0.001, t);
    for (let b = 0; b < 3; b++) {
      const bt = t + b * 0.011;
      env.gain.linearRampToValueAtTime(0.72, bt + 0.002);
      env.gain.linearRampToValueAtTime(0.18, bt + 0.009);
    }
    env.gain.linearRampToValueAtTime(0.85, t + 0.036);
    env.gain.exponentialRampToValueAtTime(0.001, t + decay);

    noise.connect(bp).connect(env).connect(outGain);
    const end = t + decay + 0.04;
    noise.start(t);
    noise.stop(end);
    cleanup(end);
    return;
  }

  if (voice === 'ch' || voice === 'oh') {
    const noise = ctx.createBufferSource();
    noise.buffer = getNoiseBuffer(ctx);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = (5600 + track.tone * 3600) * Math.max(0.6, Math.min(1.5, pitchMul));
    const metal = ctx.createOscillator();
    metal.type = 'square';
    metal.frequency.value = 3980 * pitchMul;
    const mGain = ctx.createGain();
    mGain.gain.value = 0.06;

    const env = ctx.createGain();
    const d = voice === 'ch' ? Math.min(0.14, decay) : Math.max(0.18, decay);
    env.gain.setValueAtTime(0.55, t);
    env.gain.exponentialRampToValueAtTime(0.001, t + d);

    noise.connect(hp).connect(env);
    metal.connect(mGain).connect(hp);
    env.connect(outGain);
    const end = t + d + 0.03;
    noise.start(t);
    metal.start(t);
    noise.stop(end);
    metal.stop(end);
    cleanup(end);
    return;
  }

  if (voice === 'tom') {
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'sine';
    const f = 112 * pitchMul;
    osc.frequency.setValueAtTime(f * 1.9, t);
    osc.frequency.exponentialRampToValueAtTime(f, t + 0.08);
    env.gain.setValueAtTime(0.85, t);
    env.gain.exponentialRampToValueAtTime(0.001, t + decay);
    osc.connect(env).connect(outGain);
    const end = t + decay + 0.04;
    osc.start(t);
    osc.stop(end);
    cleanup(end);
    return;
  }

  if (voice === 'rim') {
    const o1 = ctx.createOscillator();
    const o2 = ctx.createOscillator();
    const env = ctx.createGain();
    o1.type = 'triangle';
    o2.type = 'square';
    o1.frequency.value = 480 * pitchMul;
    o2.frequency.value = 1660 * pitchMul;
    const g2 = ctx.createGain();
    g2.gain.value = 0.25 + track.tone * 0.3;
    env.gain.setValueAtTime(0.75, t);
    env.gain.exponentialRampToValueAtTime(0.001, t + Math.min(0.09, decay));
    o1.connect(env);
    o2.connect(g2).connect(env);
    env.connect(outGain);
    const end = t + Math.min(0.11, decay + 0.02);
    o1.start(t);
    o2.start(t);
    o1.stop(end);
    o2.stop(end);
    cleanup(end);
    return;
  }

  // perc (FM metallic hit)
  const car = ctx.createOscillator();
  const mod = ctx.createOscillator();
  const mGain = ctx.createGain();
  const env = ctx.createGain();
  const f = 290 * pitchMul;
  car.frequency.value = f;
  mod.frequency.value = f * (1.7 + track.tone * 1.6);
  mGain.gain.setValueAtTime(f * 3.2, t);
  mGain.gain.exponentialRampToValueAtTime(10, t + decay * 0.65);
  env.gain.setValueAtTime(0.62, t);
  env.gain.exponentialRampToValueAtTime(0.001, t + decay);
  mod.connect(mGain).connect(car.frequency);
  car.connect(env).connect(outGain);
  const end = t + decay + 0.04;
  car.start(t);
  mod.start(t);
  car.stop(end);
  mod.stop(end);
  cleanup(end);
}

/**
 * Polyphonic Analog Sub/Saw Synth voice for the V2 Piano Roll.
 */
export function triggerPianoSynthNote(
  ctx: BaseAudioContext,
  destination: AudioNode,
  midiNote: number,
  durationSec: number,
  velocity = 0.8,
  filterCutoff = 3200,
  absoluteTime?: number
): void {
  const t = absoluteTime !== undefined ? Math.max(ctx.currentTime, absoluteTime) : ctx.currentTime;
  const freq = 440 * Math.pow(2, (midiNote - 69) / 12);

  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  osc1.type = 'sawtooth';
  osc2.type = 'triangle';
  osc1.frequency.setValueAtTime(freq, t);
  osc2.frequency.setValueAtTime(freq * 0.5, t); // warm sub octave
  osc1.detune.value = 6;

  const subGain = ctx.createGain();
  subGain.gain.value = 0.45;

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  const peakF = Math.min(14000, Math.max(240, filterCutoff * 1.6));
  filter.frequency.setValueAtTime(peakF, t);
  filter.frequency.exponentialRampToValueAtTime(Math.max(180, filterCutoff * 0.55), t + Math.min(0.32, durationSec));
  filter.Q.value = 2.4;

  const env = ctx.createGain();
  const peak = Math.max(0.04, Math.min(0.36, velocity * 0.3));
  env.gain.setValueAtTime(0.0001, t);
  env.gain.linearRampToValueAtTime(peak, t + 0.01);
  env.gain.exponentialRampToValueAtTime(peak * 0.55, t + Math.min(0.14, durationSec * 0.5));
  env.gain.setTargetAtTime(0.0001, t + Math.max(0.04, durationSec - 0.04), 0.055);

  osc1.connect(filter);
  osc2.connect(subGain).connect(filter);
  filter.connect(env).connect(destination);

  const end = t + durationSec + 0.25;
  osc1.start(t);
  osc2.start(t);
  osc1.stop(end);
  osc2.stop(end);

  if ('close' in ctx) {
    setTimeout(() => {
      try {
        filter.disconnect();
        env.disconnect();
      } catch {
        // ignored
      }
    }, (end - ctx.currentTime + 0.1) * 1000);
  }
}
