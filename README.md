# SONIC LAB

> **CREATE WITHOUT LIMITS.**  
> *The Infinite Sound Creation System.*

Prototype de référence interactif et temps réel centré sur les trois écrans fondateurs :
- **HOME** — Centre de création, *Idea Starter*, bibliothèque audio et diagnostic réel du moteur.
- **SAMPLER** — Waveform interactive, détection réelle de transitoires (`SLICE MATRIX`), analyse `SAMPLE DNA`, `DESTROY & REBUILD`, 16 pads polyphoniques, filtre/ADSR/drive/delay/reverb, séquenceur 16 pas.
- **SCRATCH** — Double platine vinyle temps réel propulsée par un `AudioWorklet` bidirectionnel à interpolation cubique d'Hermite 4 points, crossfader courbe réglable/reverse, cue points, gestes live (`CHIRP`, `FLARE`, `TRANSFORM`, `BACKSPIN`, `BRAKE`).

## Fonctionnalités audio réelles
- Synthèse offline de 5 samples de studio stéréo prêts à jouer dès l'ouverture.
- Import glisser-déposer de fichiers `.wav`, `.mp3`, `.ogg`, `.flac`, `.m4a`.
- Enregistrement micro/ligne (`MediaStream`) et resampling interne du master.
- Clavier virtuel polyphonique configurable **AZERTY** (`A Z E R T Y U I` + dièses) et **QWERTY**, vélocité, octave, mode accords et arpégiateur synchronisé au tempo.
- Détection **Web MIDI** réelle (`navigator.requestMIDIAccess`) sans aucun périphérique factice.
- Sauvegarde persistante locale (`localStorage`) avec état en direct et Undo/Redo cohérent.

## Lancer le projet
```bash
npm install
npm run dev
```

## Build production
```bash
npm run build
```

## Documentation
- [Design System Obsidian Monograph](./docs/DESIGN_SYSTEM.md)
- [Architecture cible C++20 / JUCE 8 / ASIO / VST3](./docs/ARCHITECTURE_JUCE.md)
