import React from 'react';
import type { ModuleId } from '../types/sonic';

interface SpecInfo {
  phase: string;
  title: string;
  tagline: string;
  description: string;
  features: string[];
  accent: string;
}

const MODULE_SPECS: Record<Exclude<ModuleId, 'home' | 'sampler' | 'scratch' | 'beat' | 'synth' | 'fx' | 'granular'>, SpecInfo> = {
  studio: {
    phase: 'VERSION 4 — THE INFINITE STUDIO',
    title: 'STUDIO',
    tagline: 'Arrangement multipiste non-linéaire.',
    description:
      'Timeline professionnelle audio/MIDI/instruments/patterns, groupes, sends, automations fluides et zoom vectoriel HiDPI.',
    features: ['Pistes Audio, MIDI & Bus', 'Clips non-destructifs & warp', 'Enregistrement externe multicanal', 'Export stems 32-bit float'],
    accent: '#2CE5D8',
  },
  live: {
    phase: 'VERSION 4 — THE INFINITE STUDIO',
    title: 'LIVE',
    tagline: 'Performance scénique dépouillée.',
    description:
      'Vue épurée à grands pads pour scènes, macros MIDI Learn, Live Mutation et déclenchements quantifiés au tempo.',
    features: ['Banques de scènes', 'Macros instantanées MIDI Learn', 'Live Mutation temps réel', 'Mode fort contraste scène'],
    accent: '#F5A623',
  },
  mix: {
    phase: 'VERSION 4 — THE INFINITE STUDIO',
    title: 'MIX',
    tagline: 'Console de mixage calibrée.',
    description:
      'Tranches verticales haute densité : faders motorisés log, pan, EQ paramétrique, inserts VST3, sends, VU/Peak meters.',
    features: ['Faders dB calibrés', 'EQ graphique 4 bandes', 'Solo-in-place & Mute groups', 'Hébergement VST3 (C++20/JUCE)'],
    accent: '#2CE5D8',
  },
  library: {
    phase: 'VERSION 1–4 — INTÉGRÉ DANS HOME',
    title: 'LIBRARY',
    tagline: 'Catalogue sonore indexé & Sample DNA.',
    description:
      'L’explorateur de samples fonctionnel est dès maintenant accessible depuis l’écran HOME (import, audition et chargement A/B/Sampler).',
    features: ['Import glisser-déposer WAV/MP3/FLAC', 'Signature spectrale Sample DNA', 'Filtres BPM / Tonalité / Timbre', 'Dossiers locaux (version native)'],
    accent: '#2EE58A',
  },
};

export const RoadmapModuleScreen: React.FC<{
  moduleId: Exclude<ModuleId, 'home' | 'sampler' | 'scratch' | 'beat' | 'synth' | 'fx' | 'granular'>;
  onReturn: (mod: ModuleId) => void;
}> = ({ moduleId, onReturn }) => {
  const spec = MODULE_SPECS[moduleId];

  return (
    <div style={{ padding: '42px 32px', maxWidth: 820, margin: '0 auto' }}>
      <div className="panel" style={{ padding: 28, borderTop: `2px solid ${spec.accent}` }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <span className="mono" style={{ fontSize: 10, color: spec.accent, letterSpacing: '0.16em' }}>
            {spec.phase}
          </span>
          <span
            className="mono"
            style={{
              fontSize: 9,
              padding: '3px 8px',
              borderRadius: 2,
              background: 'rgba(140,107,255,0.14)',
              border: '1px solid rgba(140,107,255,0.35)',
              color: '#C2B2FF',
            }}
          >
            SPÉCIFICATION — PAS ENCORE IMPLÉMENTÉ
          </span>
        </div>

        <h2 style={{ fontSize: 28, fontWeight: 600, letterSpacing: '-0.02em' }}>{spec.title}</h2>
        <p className="editorial" style={{ fontSize: 20, color: 'var(--ink-titanium)', marginTop: 4 }}>
          {spec.tagline}
        </p>

        <p style={{ fontSize: 13, color: 'var(--ink-bright)', lineHeight: 1.6, marginTop: 14 }}>
          {spec.description}
        </p>

        <div className="panel-well" style={{ padding: 14, marginTop: 18 }}>
          <div className="micro-label" style={{ marginBottom: 8 }}>
            ARCHITECTURE PRÉVUE (AUCUN BOUTON FACTICE AFFICHÉ)
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 8 }}>
            {spec.features.map((f) => (
              <div key={f} className="mono" style={{ fontSize: 11, color: 'var(--ink-titanium)', display: 'flex', alignItems: 'center', gap: 7 }}>
                <span style={{ width: 5, height: 5, background: spec.accent, flexShrink: 0 }} />
                {f}
              </div>
            ))}
          </div>
        </div>

        <div style={{ marginTop: 18, fontSize: 11.5, color: 'var(--ink-muted)', lineHeight: 1.5 }}>
          Conformément à la <strong style={{ color: 'var(--ink-bright)' }}>Directive Design Prioritaire</strong>, ce prototype concentre 100 % du DSP temps réel et de l’exigence visuelle sur les trois écrans de référence : <strong>HOME</strong>, <strong>SAMPLER</strong> et <strong>SCRATCH</strong>.
        </div>

        <div style={{ display: 'flex', gap: 8, marginTop: 20 }}>
          <button className="hw-btn primary" onClick={() => onReturn('sampler')}>
            Aller au Sampler
          </button>
          <button className="hw-btn active-amber" onClick={() => onReturn('scratch')}>
            Aller à Scratch
          </button>
          <button className="hw-btn" onClick={() => onReturn('home')}>
            Retour Home
          </button>
        </div>
      </div>
    </div>
  );
};
