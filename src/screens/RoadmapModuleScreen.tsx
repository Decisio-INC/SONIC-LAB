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

const MODULE_SPECS: Record<Exclude<ModuleId, 'home' | 'sampler' | 'scratch'>, SpecInfo> = {
  studio: {
    phase: 'VERSION 4 — THE INFINITE STUDIO',
    title: 'STUDIO',
    tagline: 'Arrangement multipiste non-linéaire.',
    description:
      'Timeline professionnelle audio/MIDI/instruments/patterns, groupes, sends, automations fluides et zoom vectoriel HiDPI.',
    features: ['Pistes Audio, MIDI & Bus', 'Clips non-destructifs & warp', 'Enregistrement externe multicanal', 'Export stems 32-bit float'],
    accent: '#2CE5D8',
  },
  beat: {
    phase: 'VERSION 2 — THE BEAT & SCRATCH ENGINE',
    title: 'BEAT LAB',
    tagline: 'Rythmique polyrythmique & groove.',
    description:
      'Séquenceur étendu avec probabilités par pas, micro-timing, accents, ratchets et variations génératives INFINITE GROOVE.',
    features: ['Step Sequencer étendu', 'Micro-timing & swing par piste', 'Probabilités & fills', 'Infinite Groove engine'],
    accent: '#F5A623',
  },
  synth: {
    phase: 'VERSION 3 — THE SOUND DESIGN LAB',
    title: 'SYNTH LAB',
    tagline: 'Synthèse hybride hardware-grade.',
    description:
      'Trois moteurs unifiés (Analogique virtuel ZDF, FM 4 opérateurs, Wavetable) avec matrice de modulation directe.',
    features: ['Oscillateurs anti-aliasés PolyBLEP', 'Filtres Zero-Delay Feedback', 'Enveloppes ADSR + LFO multiples', 'Morphing wavetable'],
    accent: '#7AD7FF',
  },
  fx: {
    phase: 'VERSION 3 — THE SOUND DESIGN LAB',
    title: 'FX LAB',
    tagline: 'Chaînage modulaire de traitements.',
    description:
      'Environnement node-based permettant de câbler, réordonner, dupliquer, bypasser et automatiser les processeurs DSP.',
    features: ['Routage série / parallèle', 'Drive analogique, Chorus, Phaser', 'Spectral Freeze & Bitcrush', 'Presets modulaires'],
    accent: '#8C6BFF',
  },
  granular: {
    phase: 'VERSION 3 — THE SOUND DESIGN LAB',
    title: 'GRANULAR — SOUND PARTICLES',
    tagline: 'Sculpture directe des grains sonores.',
    description:
      'Nuage granulaire interactif en temps réel : taille, densité, dispersion, panoramique et pitch par particule.',
    features: ['Nuage GPU 2D temps réel', 'Jusqu’à 128 grains simultanés', 'Dispersion stéréo & pitch drift', 'Freeze de texture live'],
    accent: '#8C6BFF',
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
  moduleId: Exclude<ModuleId, 'home' | 'sampler' | 'scratch'>;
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
