import React, { useEffect, useRef } from 'react';
import type {
  AudioTelemetry,
  MidiDeviceInfo,
  ModuleId,
  ProjectSummary,
  SampleItem,
} from '../types/sonic';
import { audioEngine } from '../audio/engine';
import { formatTime } from '../audio/dsp';
import {
  IconMidi,
  IconPlay,
  IconSampler,
  IconScratch,
  IconSpark,
  IconUpload,
} from '../components/Icons';

interface HomeScreenProps {
  samples: SampleItem[];
  recentProjects: ProjectSummary[];
  audioTelemetry: AudioTelemetry;
  midiDevices: MidiDeviceInfo[];
  midiStatus: 'idle' | 'unsupported' | 'denied' | 'ready';
  onStartIdea: (idea: 'sample' | 'beat' | 'scratch' | 'texture' | 'silence') => void;
  onNavigate: (mod: ModuleId) => void;
  onLoadSampleToSampler: (sampleId: string) => void;
  onLoadSampleToDeck: (sampleId: string, deck: 'A' | 'B') => void;
  onAuditionSample: (sample: SampleItem) => void;
  onImportFile: () => void;
  onOpenProject: (p: ProjectSummary) => void;
  onOpenOnboarding: () => void;
  onInitAudio: () => void;
}

/**
 * Live subtle acoustic FFT horizon line inside the HOME hero.
 */
const HeroAcousticRibbon: React.FC<{ active: boolean }> = ({ active }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const fft = new Uint8Array(new ArrayBuffer(256));
    let raf = 0;
    let phase = 0;

    const draw = () => {
      const parent = canvas.parentElement;
      const w = parent ? parent.clientWidth : 600;
      const h = 68;
      const dpr = window.devicePixelRatio || 1;
      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
      }
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, w, h);

        if (active) audioEngine.getFftData(fft);
        phase += 0.018;

        // Baseline
        ctx.strokeStyle = 'rgba(220,232,244,0.08)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, h / 2);
        ctx.lineTo(w, h / 2);
        ctx.stroke();

        // Harmonic standing wave driven by real FFT when active
        ctx.beginPath();
        const pts = 96;
        for (let i = 0; i <= pts; i++) {
          const u = i / pts;
          const x = u * w;
          const bin = Math.min(fft.length - 1, Math.floor(u * 90));
          const energy = active ? fft[bin] / 255 : 0;
          const env = Math.sin(u * Math.PI);
          const idle = Math.sin(u * Math.PI * 5 + phase) * 5 + Math.sin(u * Math.PI * 11 - phase * 1.4) * 2.5;
          const y = h / 2 + (idle * 0.65 + Math.sin(u * Math.PI * 16 + phase * 2) * energy * 24) * env;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = active ? '#2CE5D8' : 'rgba(44, 229, 216, 0.55)';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // Subtle secondary trace
        ctx.beginPath();
        for (let i = 0; i <= pts; i++) {
          const u = i / pts;
          const x = u * w;
          const env = Math.sin(u * Math.PI);
          const y = h / 2 + Math.cos(u * Math.PI * 7 - phase * 0.8) * 6 * env;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = 'rgba(122, 215, 255, 0.25)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [active]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: '100%', height: 68, display: 'block', pointerEvents: 'none' }}
    />
  );
};

export const HomeScreen: React.FC<HomeScreenProps> = ({
  samples,
  recentProjects,
  audioTelemetry,
  midiDevices,
  midiStatus,
  onStartIdea,
  onNavigate,
  onLoadSampleToSampler,
  onLoadSampleToDeck,
  onAuditionSample,
  onImportFile,
  onOpenProject,
  onOpenOnboarding,
  onInitAudio,
}) => {
  const audioRunning = audioTelemetry.state === 'running';

  const ideaStarters: Array<{
    id: 'sample' | 'beat' | 'scratch' | 'texture' | 'silence';
    code: string;
    title: string;
    sub: string;
    meta: string;
    accent: string;
  }> = [
    {
      id: 'sample',
      code: '01',
      title: 'Start with a sample',
      sub: 'Découpez Nocturne Break 124 sur ses transitoires et jouez les pads.',
      meta: 'SAMPLER · 124 BPM',
      accent: '#2CE5D8',
    },
    {
      id: 'scratch',
      code: '02',
      title: 'Move the sound',
      sub: 'Double platine vinyle temps réel · Fresh Cut × Nocturne Break.',
      meta: 'SCRATCH · HERMITE DSP',
      accent: '#F5A623',
    },
    {
      id: 'beat',
      code: '03',
      title: 'Start with a beat',
      sub: 'BEAT LAB V2 : 8 voix analog/FM, 32 pas, ratchets, Piano Roll & Infinite Groove.',
      meta: 'BEAT LAB · 124 BPM',
      accent: '#2EE58A',
    },
    {
      id: 'texture',
      code: '04',
      title: 'Start with a texture',
      sub: 'GRANULAR V3 : nuage SOUND PARTICLES sur Sub-Glass Chord Fm9 avec Freeze.',
      meta: 'GRANULAR · Fm9',
      accent: '#8C6BFF',
    },
    {
      id: 'silence',
      code: '05',
      title: 'Start from silence',
      sub: 'Initialise une session vierge. Déposez votre propre fichier audio.',
      meta: 'BLANK SESSION',
      accent: '#8C97A8',
    },
  ];

  return (
    <div style={{ padding: '22px 26px 32px', maxWidth: 1480, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 22 }}>
      {/* Editorial Hero — Brand Monograph */}
      <section
        className="panel"
        style={{
          position: 'relative',
          overflow: 'hidden',
          padding: '28px 30px 20px',
          background:
            'linear-gradient(135deg, #10141A 0%, #0A0C0F 58%, #0E1319 100%)',
          borderColor: 'var(--border-spec)',
        }}
      >
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1.3fr) minmax(260px, 0.7fr)',
            gap: 24,
            alignItems: 'center',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
              <span className="micro-label" style={{ color: 'var(--accent-cyan)', letterSpacing: '0.2em' }}>
                SONIC LAB · REFERENCE EDITION
              </span>
              <span style={{ width: 28, height: 1, background: 'var(--border-strong)' }} />
              <span className="micro-label" style={{ color: 'var(--ink-muted)' }}>
                THE INFINITE SOUND CREATION SYSTEM
              </span>
            </div>

            <h1
              style={{
                fontSize: 'clamp(28px, 3.2vw, 44px)',
                fontWeight: 600,
                letterSpacing: '-0.025em',
                lineHeight: 1.04,
                color: 'var(--ink-pure)',
              }}
            >
              CREATE WITHOUT LIMITS.
            </h1>

            <p
              className="editorial"
              style={{
                fontSize: 'clamp(19px, 1.9vw, 24px)',
                color: 'rgba(220, 232, 244, 0.72)',
                marginTop: 8,
              }}
            >
              Bienvenue dans votre univers sonore — every sound has another possibility.
            </p>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 18 }}>
              <button
                className="hw-btn primary"
                style={{ height: 34, padding: '0 16px' }}
                onClick={() => onStartIdea('sample')}
              >
                <IconSampler size={15} /> Ouvrir le Sampler
              </button>
              <button
                className="hw-btn active-amber"
                style={{ height: 34, padding: '0 16px' }}
                onClick={() => onStartIdea('scratch')}
              >
                <IconScratch size={15} /> Ouvrir Scratch
              </button>
              <button
                className="hw-btn"
                style={{ height: 34, padding: '0 14px' }}
                onClick={onImportFile}
              >
                <IconUpload size={14} /> Importer un audio
              </button>
              {!audioRunning && (
                <button
                  className="hw-btn"
                  style={{ height: 34, padding: '0 14px', borderColor: 'rgba(44,229,216,0.4)', color: 'var(--accent-cyan)' }}
                  onClick={onInitAudio}
                >
                  <IconPlay size={12} /> Activer le moteur DSP
                </button>
              )}
            </div>
          </div>

          {/* Right side: subtle live System Health Card */}
          <div
            className="panel-well"
            style={{
              padding: 14,
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="micro-label">ÉTAT DU SYSTÈME</span>
              <span className="status-pill mono" style={{ fontSize: 10, color: audioRunning ? 'var(--accent-ok)' : 'var(--accent-amber)' }}>
                <span className={`led ${audioRunning ? 'ok' : 'amber'}`} />
                {audioRunning ? 'MOTEUR ACTIF' : 'STANDBY'}
              </span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div>
                <div className="micro-label" style={{ fontSize: 8.5, color: 'var(--ink-muted)' }}>ÉCHANTILLONNAGE</div>
                <div className="mono" style={{ fontSize: 14, fontWeight: 600, marginTop: 2 }}>
                  {(audioTelemetry.sampleRate / 1000).toFixed(1)} kHz
                </div>
              </div>
              <div>
                <div className="micro-label" style={{ fontSize: 8.5, color: 'var(--ink-muted)' }}>LATENCE</div>
                <div className="mono" style={{ fontSize: 14, fontWeight: 600, marginTop: 2, color: 'var(--accent-cyan)' }}>
                  {audioRunning ? `${audioTelemetry.latencyMs} ms` : '—'}
                </div>
              </div>
              <div>
                <div className="micro-label" style={{ fontSize: 8.5, color: 'var(--ink-muted)' }}>USB-MIDI</div>
                <div className="mono" style={{ fontSize: 12, marginTop: 2, display: 'flex', alignItems: 'center', gap: 5 }}>
                  <IconMidi size={11} />
                  {midiDevices.length > 0
                    ? `${midiDevices.length} actif(s)`
                    : midiStatus === 'unsupported'
                      ? 'N/A'
                      : '0 détecté'}
                </div>
              </div>
              <div>
                <div className="micro-label" style={{ fontSize: 8.5, color: 'var(--ink-muted)' }}>SAMPLES PRÊTS</div>
                <div className="mono" style={{ fontSize: 14, fontWeight: 600, marginTop: 2 }}>
                  {samples.length}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--border-subtle)', paddingTop: 8 }}>
              <span className="mono" style={{ fontSize: 9.5, color: 'var(--ink-muted)' }}>
                Cible native : C++20 / JUCE / ASIO
              </span>
              <button
                className="mono"
                style={{ fontSize: 9.5, color: 'var(--accent-cyan)', textDecoration: 'underline' }}
                onClick={onOpenOnboarding}
              >
                Configurer
              </button>
            </div>
          </div>
        </div>

        {/* Acoustic FFT horizon line */}
        <div style={{ marginTop: 14, borderTop: '1px solid var(--border-subtle)', paddingTop: 6 }}>
          <HeroAcousticRibbon active={audioRunning} />
        </div>
      </section>

      {/* IDEA STARTER */}
      <section>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <IconSpark size={13} />
            <span className="micro-label" style={{ color: 'var(--ink-pure)', fontSize: 10.5 }}>
              IDEA STARTER
            </span>
          </div>
          <span className="editorial" style={{ fontSize: 14, color: 'var(--ink-titanium)' }}>
            Start with an idea.
          </span>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
            gap: 10,
          }}
        >
          {ideaStarters.map((item) => (
            <button
              key={item.id}
              onClick={() => onStartIdea(item.id)}
              className="panel"
              style={{
                textAlign: 'left',
                padding: '13px 13px 12px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                minHeight: 112,
                borderTop: `2px solid ${item.accent}`,
                transition: 'transform 140ms var(--ease-snappy), border-color 140ms, background 140ms',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = '#171B22';
                e.currentTarget.style.transform = 'translateY(-1px)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'var(--bg-graphite)';
                e.currentTarget.style.transform = 'translateY(0)';
              }}
            >
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <span className="mono" style={{ fontSize: 10, color: item.accent, fontWeight: 600 }}>
                    {item.code}
                  </span>
                  <span className="mono" style={{ fontSize: 8.5, color: 'var(--ink-muted)', letterSpacing: '0.08em' }}>
                    {item.meta}
                  </span>
                </div>
                <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--ink-pure)' }}>
                  {item.title}
                </div>
                <p style={{ fontSize: 11.5, color: 'var(--ink-titanium)', marginTop: 4, lineHeight: 1.42 }}>
                  {item.sub}
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Bottom split: Library + Recent Projects */}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.35fr) minmax(280px, 0.65fr)', gap: 16 }}>
        {/* Sample Library (real preview & direct load) */}
        <section className="panel" style={{ overflow: 'hidden' }}>
          <div className="panel-header">
            <span className="micro-label" style={{ color: 'var(--ink-pure)' }}>
              BIBLIOTHÈQUE SONORE INTÉGRÉE ({samples.length})
            </span>
            <span className="mono" style={{ fontSize: 9.5, color: 'var(--ink-muted)' }}>
              Synthèse studio stéréo offline · Cliquez pour écouter
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {samples.map((s, idx) => (
              <div
                key={s.id}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '28px minmax(0, 1.4fr) 110px 64px 58px 180px',
                  alignItems: 'center',
                  gap: 10,
                  padding: '9px 12px',
                  borderBottom: idx < samples.length - 1 ? '1px solid var(--border-subtle)' : 'none',
                  background: idx % 2 === 0 ? 'transparent' : 'rgba(255,255,255,0.01)',
                }}
              >
                <button
                  className="hw-btn icon-only"
                  style={{ height: 24, width: 24, color: s.color }}
                  onClick={() => onAuditionSample(s)}
                  title={`Écouter ${s.name}`}
                >
                  <IconPlay size={10} />
                </button>

                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 12.5, fontWeight: 500, color: 'var(--ink-pure)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {s.name}
                  </div>
                  <div className="mono" style={{ fontSize: 9, color: 'var(--ink-muted)', textTransform: 'uppercase' }}>
                    {s.category} · {s.source} · {s.dna.spectralCentroidHz} Hz
                  </div>
                </div>

                {/* Mini real waveform preview */}
                <svg width="104" height="24" viewBox="0 0 104 24" aria-hidden="true">
                  {s.dna.waveformPeaks
                    .filter((_, i) => i % 8 === 0)
                    .map((pk, i) => {
                      const barH = Math.max(2, pk * 20);
                      return (
                        <rect
                          key={i}
                          x={i * 3.25}
                          y={12 - barH / 2}
                          width="2"
                          height={barH}
                          fill={s.color}
                          fillOpacity={0.78}
                        />
                      );
                    })}
                </svg>

                <span className="mono" style={{ fontSize: 10.5, color: 'var(--ink-bright)' }}>
                  {s.bpm} BPM
                </span>

                <span className="mono" style={{ fontSize: 10, color: 'var(--ink-titanium)' }}>
                  {formatTime(s.durationSec).slice(3)}
                </span>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 4 }}>
                  <button
                    className="hw-btn"
                    style={{ height: 23, padding: '0 8px', fontSize: 9.5 }}
                    onClick={() => onLoadSampleToSampler(s.id)}
                  >
                    Sampler
                  </button>
                  <button
                    className="hw-btn"
                    style={{ height: 23, padding: '0 6px', fontSize: 9.5, color: 'var(--accent-cyan)' }}
                    onClick={() => onLoadSampleToDeck(s.id, 'A')}
                    title="Charger sur Platine A"
                  >
                    A
                  </button>
                  <button
                    className="hw-btn"
                    style={{ height: 23, padding: '0 6px', fontSize: 9.5, color: 'var(--accent-ice)' }}
                    onClick={() => onLoadSampleToDeck(s.id, 'B')}
                    title="Charger sur Platine B"
                  >
                    B
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Recent Sessions & Quick Access */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <section className="panel" style={{ overflow: 'hidden' }}>
            <div className="panel-header">
              <span className="micro-label" style={{ color: 'var(--ink-pure)' }}>
                SESSIONS RÉCENTES
              </span>
              <span className="mono" style={{ fontSize: 9, color: 'var(--ink-muted)' }}>
                localStorage
              </span>
            </div>
            <div style={{ padding: 8, display: 'flex', flexDirection: 'column', gap: 4 }}>
              {recentProjects.length === 0 ? (
                <div style={{ padding: 14, color: 'var(--ink-muted)', fontSize: 11.5 }}>
                  Aucune session sauvegardée. Vos modifications sont enregistrées automatiquement.
                </div>
              ) : (
                recentProjects.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => onOpenProject(p)}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '8px 10px',
                      borderRadius: 3,
                      textAlign: 'left',
                      background: 'rgba(255,255,255,0.02)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--ink-pure)' }}>{p.name}</div>
                      <div className="mono" style={{ fontSize: 9.5, color: 'var(--ink-muted)', marginTop: 2 }}>
                        {p.bpm} BPM · {p.musicalKey} · {p.lastModule.toUpperCase()}
                      </div>
                    </div>
                    <span className="mono" style={{ fontSize: 9, color: 'var(--ink-titanium)' }}>
                      {p.updatedAt}
                    </span>
                  </button>
                ))
              )}
            </div>
          </section>

          <section className="panel" style={{ padding: 14 }}>
            <div className="micro-label" style={{ marginBottom: 8 }}>
              ARCHITECTURE DE RÉFÉRENCE
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 11.5, color: 'var(--ink-titanium)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>01 · HOME</span>
                <span className="mono" style={{ fontSize: 9.5, color: 'var(--accent-ok)' }}>LIVE</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>02 · SAMPLER & SAMPLE DNA</span>
                <span className="mono" style={{ fontSize: 9.5, color: 'var(--accent-ok)' }}>LIVE DSP</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>03 · SCRATCH (AudioWorklet + Take Rec)</span>
                <span className="mono" style={{ fontSize: 9.5, color: 'var(--accent-ok)' }}>LIVE DSP</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>04 · BEAT LAB V2 (Drums · Piano · Auto)</span>
                <span className="mono" style={{ fontSize: 9.5, color: 'var(--accent-ok)' }}>LIVE DSP</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>05 · V3 LAB (Synth · FX · Granular)</span>
                <span className="mono" style={{ fontSize: 9.5, color: 'var(--accent-ok)' }}>LIVE DSP</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>06 · V4 STUDIO (Mix · Live · Library)</span>
                <button
                  className="mono"
                  style={{ fontSize: 9.5, color: 'var(--accent-ok)', textDecoration: 'underline' }}
                  onClick={() => onNavigate('mix')}
                >
                  11/11 LIVE
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
