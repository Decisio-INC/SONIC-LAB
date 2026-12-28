import type { BeatBank, MixerChannelState, StudioRow } from '../types/sonic';
import { triggerDrumVoice, triggerPianoSynthNote } from './drumEngine';

export interface OfflineBounceOptions {
  bpm: number;
  swing: number;
  patternLength: 16 | 32;
  bank: BeatBank;
  studioRows: StudioRow[];
  songMode: boolean;
  mixerChannels: MixerChannelState[];
  masterVolume: number;
  bars?: number;
  sampleRate?: number;
}

/**
 * True faster-than-real-time OfflineAudioContext arrangement renderer.
 * Bounces the actual 8-bar composition (Drums + Swing + Ratchets + Piano Roll + Mixer EQ/Pan/Gain + Master Limiter)
 * into a genuine stereo AudioBuffer ready for 16-bit PCM .WAV download.
 */
export async function renderArrangementOffline(opts: OfflineBounceOptions): Promise<AudioBuffer> {
  const sr = opts.sampleRate ?? 48000;
  const bars = opts.bars ?? 8;
  const stepSec = 60 / opts.bpm / 4; // 16th note
  const totalSteps = bars * 16;
  const tailSec = 1.6;
  const durationSec = totalSteps * stepSec + tailSec;
  const totalFrames = Math.ceil(sr * durationSec);

  const offline = new OfflineAudioContext(2, totalFrames, sr);

  const master = offline.createGain();
  master.gain.value = Math.max(0.05, Math.min(1.35, opts.masterVolume));

  const limiter = offline.createDynamicsCompressor();
  limiter.threshold.value = -1.5;
  limiter.knee.value = 6;
  limiter.ratio.value = 12;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.08;

  master.connect(limiter);
  limiter.connect(offline.destination);

  const makeBus = (id: 'drums' | 'synth') => {
    const ch = opts.mixerChannels.find((c) => c.id === id);
    const anySolo = opts.mixerChannels.some((c) => c.solo);
    const audible = !ch?.muted && (!anySolo || ch?.solo);
    const input = offline.createGain();
    const eqLow = offline.createBiquadFilter();
    eqLow.type = 'lowshelf';
    eqLow.frequency.value = 140;
    eqLow.gain.value = ch?.eqLow ?? 0;
    const eqMid = offline.createBiquadFilter();
    eqMid.type = 'peaking';
    eqMid.frequency.value = 1100;
    eqMid.gain.value = ch?.eqMid ?? 0;
    const eqHigh = offline.createBiquadFilter();
    eqHigh.type = 'highshelf';
    eqHigh.frequency.value = 4500;
    eqHigh.gain.value = ch?.eqHigh ?? 0;
    const pan = offline.createStereoPanner();
    pan.pan.value = ch?.pan ?? 0;
    const g = offline.createGain();
    g.gain.value = audible ? (ch?.gain ?? 0.9) : 0;

    input.connect(eqLow).connect(eqMid).connect(eqHigh).connect(pan).connect(g).connect(master);
    return input;
  };

  const drumsBus = makeBus('drums');
  const synthBus = makeBus('synth');
  const anyDrumSolo = opts.bank.tracks.some((t) => t.solo);

  const isRowActive = (id: StudioRow['id'], barIdx: number) =>
    !opts.songMode ||
    (opts.studioRows.find((r) => r.id === id)?.bars[barIdx % 8] ?? false);

  for (let s = 0; s < totalSteps; s++) {
    const barIdx = Math.floor(s / 16);
    const pStep = s % opts.patternLength;
    const isOdd = s % 2 === 1;
    const swingOffset = isOdd ? stepSec * opts.swing * 0.5 : 0;
    const absTime = s * stepSec + swingOffset;

    if (isRowActive('drums', barIdx)) {
      for (const tr of opts.bank.tracks) {
        if (tr.muted || (anyDrumSolo && !tr.solo)) continue;
        const st = tr.steps[pStep];
        if (!st?.active) continue;
        if (st.probability < 1 && Math.random() > st.probability) continue;
        const hits = st.ratchet || 1;
        for (let h = 0; h < hits; h++) {
          triggerDrumVoice(
            offline,
            drumsBus,
            tr,
            st.velocity * (h === 0 ? 1 : 0.72),
            st.accent && h === 0,
            (h / hits) * stepSec,
            absTime
          );
        }
      }
    }

    if (isRowActive('synth', barIdx)) {
      const noteStep = s % 16;
      for (const n of opts.bank.notes) {
        if (n.startStep === noteStep) {
          triggerPianoSynthNote(
            offline,
            synthBus,
            n.midi,
            stepSec * n.length * 0.92,
            n.velocity,
            3200,
            absTime
          );
        }
      }
    }
  }

  return await offline.startRendering();
}
