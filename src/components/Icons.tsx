import React from 'react';

interface IconProps {
  size?: number;
  className?: string;
}

/**
 * Bespoke SONIC LAB Brand Mark:
 * Three diffraction-slit acoustic arcs orbiting an amber focal nucleus.
 */
export const SonicLogoMark: React.FC<{ size?: number }> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
    <circle
      cx="16"
      cy="16"
      r="13"
      stroke="rgba(220,232,244,0.18)"
      strokeWidth="1"
    />
    <path
      d="M8.5 7.2A11.5 11.5 0 0 1 26.8 19.6"
      stroke="#2CE5D8"
      strokeWidth="2"
      strokeLinecap="square"
    />
    <path
      d="M23.5 24.8A11.5 11.5 0 0 1 5.2 12.4"
      stroke="#F1F5F9"
      strokeWidth="1.5"
      strokeOpacity="0.65"
      strokeLinecap="square"
    />
    <path
      d="M11.6 11.6A6.4 6.4 0 0 1 22.1 14"
      stroke="#F1F5F9"
      strokeWidth="1.6"
      strokeLinecap="square"
    />
    <path
      d="M20.4 20.4A6.4 6.4 0 0 1 9.9 18"
      stroke="#2CE5D8"
      strokeWidth="1.6"
      strokeLinecap="square"
    />
    <circle cx="16" cy="16" r="2.2" fill="#F5A623" />
  </svg>
);

export const IconHome: React.FC<IconProps> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
    <path d="M3 10.5L12 3l9 7.5" />
    <path d="M5.5 9.5V20h13V9.5" />
    <line x1="12" y1="20" x2="12" y2="14" />
  </svg>
);

export const IconSampler: React.FC<IconProps> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
    <rect x="2.5" y="4" width="19" height="16" rx="1.5" />
    <path d="M4.5 12h2l1.8-4.5 2.4 9 2.2-7 1.6 2.5h5" strokeLinecap="square" />
    <line x1="8.3" y1="4" x2="8.3" y2="20" strokeDasharray="2 2" strokeOpacity="0.45" />
    <line x1="14.5" y1="4" x2="14.5" y2="20" strokeDasharray="2 2" strokeOpacity="0.45" />
  </svg>
);

export const IconScratch: React.FC<IconProps> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
    <circle cx="12" cy="12" r="9" />
    <circle cx="12" cy="12" r="5.5" strokeOpacity="0.55" />
    <circle cx="12" cy="12" r="1.8" fill="currentColor" />
    <line x1="12" y1="12" x2="18.2" y2="7.2" />
  </svg>
);

export const IconStudio: React.FC<IconProps> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
    <line x1="3" y1="6" x2="21" y2="6" strokeOpacity="0.35" />
    <rect x="4" y="4.5" width="7" height="3" fill="currentColor" fillOpacity="0.25" />
    <line x1="3" y1="12" x2="21" y2="12" strokeOpacity="0.35" />
    <rect x="9" y="10.5" width="9" height="3" fill="currentColor" fillOpacity="0.25" />
    <line x1="3" y1="18" x2="21" y2="18" strokeOpacity="0.35" />
    <rect x="5" y="16.5" width="11" height="3" fill="currentColor" fillOpacity="0.25" />
  </svg>
);

export const IconBeat: React.FC<IconProps> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
    <rect x="3" y="5" width="4" height="4" />
    <rect x="10" y="5" width="4" height="4" fill="currentColor" fillOpacity="0.35" />
    <rect x="17" y="5" width="4" height="4" />
    <rect x="3" y="12" width="4" height="4" fill="currentColor" fillOpacity="0.35" />
    <rect x="10" y="12" width="4" height="4" />
    <rect x="17" y="12" width="4" height="4" fill="currentColor" fillOpacity="0.35" />
    <line x1="3" y1="19.5" x2="21" y2="19.5" />
  </svg>
);

export const IconSynth: React.FC<IconProps> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
    <path d="M2 15c2.5-8 5-8 7.5 0s5 8 7.5 0 3.5-6 5-4" />
    <line x1="2" y1="20" x2="22" y2="20" strokeOpacity="0.35" />
  </svg>
);

export const IconFX: React.FC<IconProps> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
    <rect x="2.5" y="7" width="6" height="10" rx="1" />
    <rect x="15.5" y="7" width="6" height="10" rx="1" />
    <path d="M8.5 12h7" />
    <circle cx="12" cy="12" r="1.4" fill="currentColor" />
  </svg>
);

export const IconGranular: React.FC<IconProps> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
    <circle cx="6" cy="9" r="1.5" fill="currentColor" />
    <circle cx="11" cy="6" r="1.1" fill="currentColor" fillOpacity="0.6" />
    <circle cx="12.5" cy="12.5" r="2.2" />
    <circle cx="17.5" cy="8.5" r="1.3" fill="currentColor" />
    <circle cx="8" cy="16.5" r="1.2" fill="currentColor" fillOpacity="0.65" />
    <circle cx="17" cy="16" r="1.6" fill="currentColor" />
  </svg>
);

export const IconLive: React.FC<IconProps> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
    <rect x="4" y="4" width="6.5" height="6.5" rx="0.8" />
    <rect x="13.5" y="4" width="6.5" height="6.5" rx="0.8" />
    <rect x="4" y="13.5" width="6.5" height="6.5" rx="0.8" />
    <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="0.8" fill="currentColor" fillOpacity="0.3" />
  </svg>
);

export const IconMix: React.FC<IconProps> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
    <line x1="6" y1="4" x2="6" y2="20" />
    <rect x="4" y="8" width="4" height="3" fill="currentColor" />
    <line x1="12" y1="4" x2="12" y2="20" />
    <rect x="10" y="13" width="4" height="3" fill="currentColor" />
    <line x1="18" y1="4" x2="18" y2="20" />
    <rect x="16" y="6" width="4" height="3" fill="currentColor" />
  </svg>
);

export const IconLibrary: React.FC<IconProps> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
    <path d="M3 6.5h6l2 2h10V19H3V6.5z" />
    <line x1="7" y1="13" x2="17" y2="13" strokeOpacity="0.5" />
  </svg>
);

export const IconPlay: React.FC<IconProps> = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="currentColor">
    <path d="M4 2.5l9.5 5.5L4 13.5z" />
  </svg>
);

export const IconStop: React.FC<IconProps> = ({ size = 12 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="currentColor">
    <rect x="3" y="3" width="10" height="10" />
  </svg>
);

export const IconRecord: React.FC<IconProps> = ({ size = 12 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="currentColor">
    <circle cx="8" cy="8" r="5" />
  </svg>
);

export const IconLoop: React.FC<IconProps> = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6">
    <path d="M3 10a5 5 0 0 1 5-5h6l-2.5-2.5" />
    <path d="M17 10a5 5 0 0 1-5 5H6l2.5 2.5" />
  </svg>
);

export const IconUndo: React.FC<IconProps> = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6">
    <path d="M7 5L3 9l4 4" />
    <path d="M3 9h9a4 4 0 0 1 0 8H9" />
  </svg>
);

export const IconRedo: React.FC<IconProps> = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6">
    <path d="M13 5l4 4-4 4" />
    <path d="M17 9H8a4 4 0 0 0 0 8h3" />
  </svg>
);

export const IconMetronome: React.FC<IconProps> = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5">
    <path d="M6 17L9 3h2l3 14H6z" />
    <line x1="10" y1="13" x2="15.5" y2="6" />
  </svg>
);

export const IconKeyboard: React.FC<IconProps> = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.4">
    <rect x="2" y="4.5" width="16" height="11" rx="1" />
    <line x1="6" y1="4.5" x2="6" y2="11" strokeWidth="2" />
    <line x1="10" y1="4.5" x2="10" y2="11" strokeWidth="2" />
    <line x1="14" y1="4.5" x2="14" y2="11" strokeWidth="2" />
    <line x1="8" y1="11" x2="8" y2="15.5" strokeOpacity="0.45" />
    <line x1="12" y1="11" x2="12" y2="15.5" strokeOpacity="0.45" />
  </svg>
);

export const IconInspector: React.FC<IconProps> = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.4">
    <rect x="2.5" y="3.5" width="15" height="13" rx="1" />
    <line x1="12.5" y1="3.5" x2="12.5" y2="16.5" />
  </svg>
);

export const IconSettings: React.FC<IconProps> = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5">
    <circle cx="10" cy="10" r="2.7" />
    <circle cx="10" cy="10" r="6.8" strokeDasharray="3 3" />
  </svg>
);

export const IconUpload: React.FC<IconProps> = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5">
    <path d="M10 13V4M6.5 7.5L10 4l3.5 3.5" />
    <path d="M3.5 13v2.5h13V13" />
  </svg>
);

export const IconSpark: React.FC<IconProps> = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5">
    <path d="M10 2.5l1.6 5.2L16.8 10l-5.2 1.6L10 16.8l-1.6-5.2L3.2 10l5.2-2.3L10 2.5z" />
  </svg>
);

export const IconReverse: React.FC<IconProps> = ({ size = 13 }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6">
    <path d="M16 10H4m4-4l-4 4 4 4" />
  </svg>
);

export const IconMidi: React.FC<IconProps> = ({ size = 13 }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5">
    <circle cx="10" cy="10" r="7.5" />
    <circle cx="6.8" cy="9" r="0.9" fill="currentColor" />
    <circle cx="13.2" cy="9" r="0.9" fill="currentColor" />
    <circle cx="8" cy="12.5" r="0.9" fill="currentColor" />
    <circle cx="12" cy="12.5" r="0.9" fill="currentColor" />
    <circle cx="10" cy="7.2" r="0.9" fill="currentColor" />
  </svg>
);
