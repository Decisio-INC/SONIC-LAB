# SONIC LAB — Design System (`Obsidian Monograph v1.0`)

## 1. Principes
- **BEAUTY** : matérialité sombre de console de mastering, reflets d'arête 1px, hiérarchie chirurgicale.
- **PRECISION** : chiffres tabulaires (`JetBrains Mono`), graduations calibrées, feedback temps réel < 16 ms.
- **PARSIMONY** : aucune décoration gratuite ; la couleur lumineuse porte toujours un sens audio.

## 2. Tokens chromatiques
| Token | Hex / Valeur | Rôle strict |
|---|---|---|
| `--bg-void` | `#060708` | Cavités d'écran, puits de platine, fond de waveform |
| `--bg-obsidian` | `#0B0D10` | Châssis global |
| `--bg-graphite` | `#12151A` | Panneaux et modules mats |
| `--bg-elevated` | `#181C23` | Tranches actives, capots métalliques |
| `--border-hairline` | `rgba(220, 232, 244, 0.08)` | Séparation de modules 1px |
| `--border-spec` | `rgba(220, 232, 244, 0.14)` | Biseau supérieur capte-lumière |
| `--ink-pure` | `#F1F5F9` | Valeurs actives, titres principaux |
| `--ink-titanium` | `#8A94A3` | Libellés techniques |
| `--ink-muted` | `#555E6B` | Règles temporelles, états inactifs |
| `--accent-cyan` | `#2CE5D8` | Piste active, signal principal, Deck A |
| `--accent-ice` | `#7AD7FF` | Trace harmonique secondaire, Deck B |
| `--accent-amber` | `#F5A623` | Performance, cue points, armement |
| `--accent-uv` | `#8C6BFF` | Traitements expérimentaux (`SAMPLE DNA`, `DESTROY & REBUILD`) |
| `--accent-ok` | `#2EE58A` | Audio/MIDI opérationnel |
| `--accent-alert` | `#FF4D5E` | Clip, alerte, déconnexion |

## 3. Typographie
- **UI & Navigation** : `Space Grotesk` (400, 500, 600, 700)
- **Valeurs & Mesures** : `JetBrains Mono` (400, 500, 600) — `font-variant-numeric: tabular-nums` obligatoire
- **Voix éditoriale** : `Instrument Serif` (italique) — microcopy signature uniquement

## 4. Composants matériels
- `RotaryKnob` : drag vertical, `Shift` = précision fine (`×0.15`), molette, double-clic = reset valeur par défaut, arc LED calibré.
- `HardwareFader` : rail encastré, graduations dB/%, capot brossé avec fente centrale.
- `VelocityPad` : matrice 4×4, strip LED de tranche, indicateur MIDI, waveform miniature interne, états idle/hover/active/selected/playing.
- `StereoVUMeter` : échelle LED stéréo `-48 dB` → `0 dB` + clip hold pilotée par de véritables `AnalyserNode` L/R.
- `VinylPlatter` : Canvas HiDPI 60fps à anneau stroboscopique, micro-sillons anisotropes, marqueur de phase, bras pivotant, marqueurs cue et capture pointeur bidirectionnelle.

## 5. Responsive Desktop & Accessibilité
- Optimisé `1920×1080`, `2560×1440`, `3840×2160` (densité fluide via `clamp()` et unités CSS).
- Respect strict de `prefers-reduced-motion` + option manuelle de réduction des animations dans les préférences.
- Focus clavier visible, contrastes >= 4.5:1 sur les informations primaires.
