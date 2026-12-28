import React from 'react';
import type { AudioTelemetry, KeyboardLayout, MidiDeviceInfo } from '../types/sonic';
import { IconKeyboard, IconMidi } from './Icons';

interface PreferencesModalProps {
  open: boolean;
  mode: 'preferences' | 'onboarding';
  audioTelemetry: AudioTelemetry;
  midiDevices: MidiDeviceInfo[];
  midiStatus: 'idle' | 'unsupported' | 'denied' | 'ready';
  keyboardLayout: KeyboardLayout;
  reducedMotion: boolean;
  onClose: () => void;
  onInitAudio: () => void;
  onScanMidi: () => void;
  onOpenKeyboard: () => void;
  onLayoutChange: (l: KeyboardLayout) => void;
  onReducedMotionChange: (v: boolean) => void;
  onCreateProject: () => void;
}

export const PreferencesModal: React.FC<PreferencesModalProps> = ({
  open,
  mode,
  audioTelemetry,
  midiDevices,
  midiStatus,
  keyboardLayout,
  reducedMotion,
  onClose,
  onInitAudio,
  onScanMidi,
  onOpenKeyboard,
  onLayoutChange,
  onReducedMotionChange,
  onCreateProject,
}) => {
  if (!open) return null;

  const audioRunning = audioTelemetry.state === 'running';

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-chassis" onClick={(e) => e.stopPropagation()}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '14px 18px',
            borderBottom: '1px solid var(--border-hairline)',
            background: 'var(--bg-brushed)',
          }}
        >
          <div>
            <div className="micro-label" style={{ color: 'var(--accent-cyan)' }}>
              {mode === 'onboarding' ? 'CONFIGURATION RAPIDE' : 'PRÉFÉRENCES SYSTÈME'}
            </div>
            <h2 style={{ fontSize: 16, fontWeight: 600, marginTop: 2 }}>
              {mode === 'onboarding'
                ? 'Préparez votre instrument SONIC LAB'
                : 'Audio, MIDI & Accessibilité'}
            </h2>
          </div>
          <button className="hw-btn" onClick={onClose}>
            Fermer
          </button>
        </div>

        <div style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Audio Engine Status */}
          <div className="panel" style={{ padding: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
              <div>
                <div className="micro-label">01 · MOTEUR AUDIO TEMPS RÉEL</div>
                <div style={{ marginTop: 4, fontSize: 13, fontWeight: 500 }}>
                  {audioRunning
                    ? `Actif — ${audioTelemetry.sampleRate} Hz · Latence ~${audioTelemetry.latencyMs} ms`
                    : 'En attente d’activation (cliquez pour déverrouiller la sortie audio)'}
                </div>
                <div style={{ fontSize: 11, color: 'var(--ink-titanium)', marginTop: 3 }}>
                  Prototype navigateur : Web Audio API + AudioWorklet Hermite. La cible native Windows utilisera ASIO / WASAPI Exclusive.
                </div>
              </div>
              <button
                className={`hw-btn ${audioRunning ? 'active-cyan' : 'primary'}`}
                onClick={onInitAudio}
              >
                {audioRunning ? 'Audio actif' : 'Activer l’audio'}
              </button>
            </div>
          </div>

          {/* Real MIDI Status */}
          <div className="panel" style={{ padding: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
              <div>
                <div className="micro-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <IconMidi size={12} /> 02 · PÉRIPHÉRIQUES USB-MIDI (WEB MIDI RÉEL)
                </div>
                <div style={{ marginTop: 4, fontSize: 13, fontWeight: 500 }}>
                  {midiStatus === 'unsupported'
                    ? 'Web MIDI non pris en charge par ce navigateur'
                    : midiStatus === 'denied'
                      ? 'Accès MIDI refusé par le navigateur'
                      : midiDevices.length > 0
                        ? `${midiDevices.length} périphérique(s) détecté(s)`
                        : 'Aucun clavier MIDI détecté (zéro simulation)'}
                </div>
                {midiDevices.length > 0 && (
                  <div className="mono" style={{ fontSize: 10.5, color: 'var(--accent-ok)', marginTop: 4 }}>
                    {midiDevices.map((d) => `${d.name} (${d.manufacturer})`).join(' · ')}
                  </div>
                )}
              </div>
              <button className="hw-btn" onClick={onScanMidi}>
                Scanner MIDI
              </button>
            </div>
          </div>

          {/* Virtual Keyboard Layout */}
          <div className="panel" style={{ padding: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
              <div>
                <div className="micro-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <IconKeyboard size={12} /> 03 · CLAVIER D’ORDINATEUR MUSICAL
                </div>
                <div style={{ fontSize: 12, color: 'var(--ink-titanium)', marginTop: 4 }}>
                  AZERTY : A=DO, Z=RÉ, E=MI, R=FA, T=SOL, Y=LA, U=SI, I=DO aigu (dièses sur rangée supérieure).
                </div>
              </div>
              <div style={{ display: 'flex', gap: 4 }}>
                {(['AZERTY', 'QWERTY'] as KeyboardLayout[]).map((l) => (
                  <button
                    key={l}
                    className={`hw-btn ${keyboardLayout === l ? 'active-cyan' : ''}`}
                    onClick={() => onLayoutChange(l)}
                  >
                    {l}
                  </button>
                ))}
                <button
                  className="hw-btn"
                  onClick={() => {
                    onOpenKeyboard();
                    onClose();
                  }}
                >
                  Tester
                </button>
              </div>
            </div>
          </div>

          {/* Accessibility */}
          <div className="panel" style={{ padding: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div className="micro-label">04 · ACCESSIBILITÉ & MOUVEMENT</div>
              <div style={{ fontSize: 12, color: 'var(--ink-titanium)', marginTop: 3 }}>
                Désactiver les animations non essentielles pour une lisibilité maximale.
              </div>
            </div>
            <button
              className={`hw-btn ${reducedMotion ? 'active-amber' : ''}`}
              onClick={() => onReducedMotionChange(!reducedMotion)}
            >
              {reducedMotion ? 'Animations réduites' : 'Animations actives'}
            </button>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, paddingTop: 4 }}>
            <button className="hw-btn" onClick={onClose}>
              Passer
            </button>
            <button
              className="hw-btn primary"
              onClick={() => {
                onInitAudio();
                onCreateProject();
                onClose();
              }}
            >
              Commencer à créer
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
