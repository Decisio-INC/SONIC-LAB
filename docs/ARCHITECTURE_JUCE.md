# SONIC LAB — Architecture C++20 / JUCE 8 (Cible Windows Native)

Ce document décrit le portage direct du moteur DSP validé dans le prototype temps réel (`src/audio/`) vers l'application Windows native professionnelle.

## 1. Contraintes temps réel strictes
Dans `AudioProcessor::processBlock()` / `audioDeviceIOCallbackWithContext()`:
- **Aucune** allocation mémoire (`malloc`, `new`, `std::vector::push_back`).
- **Aucun** verrou bloquant (`std::mutex`, `CriticalSection`).
- **Aucune** E/S disque, journalisation ou requête réseau.
- Dénormaux neutralisés (`juce::ScopedNoDenormals`).

## 2. Séparation des modules
```
sonic-lab-native/
├── CMakeLists.txt                # C++20, JUCE 8, ASIO SDK, VST3 Hosting
├── src/
│   ├── engine/
│   │   ├── AudioEngine.h/.cpp    # AudioDeviceManager (ASIO / WASAPI Exclusive)
│   │   ├── CommandQueue.h        # Ring buffer SPSC lock-free UI -> Audio
│   │   ├── TelemetryQueue.h      # Ring buffer SPSC lock-free Audio -> UI (60Hz)
│   │   ├── HermiteScratchDeck.h  # Interpolation cubique 4 points bidirectionnelle
│   │   ├── PolySamplerVoice.h    # Voice allocator 32 voix, choke groups, ADSR
│   │   ├── EffectsGraph.h        # Biquad ZDF, soft-clip tanh, delay, convolver
│   │   └── MidiRouter.h          # Détection hot-plug USB-MIDI, MIDI Clock, Learn
│   ├── analysis/
│   │   ├── TransientDetector.h   # Flux spectral + zero-crossing snap
│   │   └── SampleDnaAnalyzer.h   # RMS, Peak, Crest, Centroid, BPM, Pitch
│   ├── hosting/
│   │   └── Vst3PluginHost.h      # Scan & instanciation VST3 sandboxes
│   ├── project/
│   │   └── ProjectStore.h        # Format .slp (ZIP atomique + SHA-256 + autosave)
│   └── ui/
│       └── MainLookAndFeel.h     # Tokens Obsidian Monograph en JUCE LookAndFeel_V4
└── tests/
    └── DspUnitTests.cpp          # Catch2: Hermite, onsets, zero-alloc guard
```

## 3. Compilation cible (prérequis non installés sur ce poste)
1. Installer Visual Studio 2022 Build Tools (`Desktop development with C++`).
2. Installer CMake >= 3.25 et Ninja.
3. Cloner JUCE 8 dans `external/JUCE` (+ ASIO SDK sous licence Steinberg).
4. `cmake -B build -G Ninja -DCMAKE_BUILD_TYPE=Release && cmake --build build`.
