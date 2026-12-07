import React from 'react';
import { ACCENTS, DEF, type Accent } from './theme';
import { CHIP_COLORS } from './chipColors';

/**
 * Gradients, patterns and filters shared by every SVG card/chip/table on the page.
 * Rendered once near the app root; individual graphics reference them by id.
 */
export const SvgDefs: React.FC = () => (
  <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id={DEF.body} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#222b3a" />
        <stop offset="0.55" stopColor="#141a24" />
        <stop offset="1" stopColor="#0b0f16" />
      </linearGradient>

      <linearGradient id={DEF.rim} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#eef3f9" />
        <stop offset="0.25" stopColor="#8a96a8" />
        <stop offset="0.5" stopColor="#d5dde8" />
        <stop offset="0.75" stopColor="#5f6b7d" />
        <stop offset="1" stopColor="#c3ccd8" />
      </linearGradient>

      <linearGradient id={DEF.sheen} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#ffffff" stopOpacity="0.28" />
        <stop offset="0.35" stopColor="#ffffff" stopOpacity="0.04" />
        <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
      </linearGradient>

      {(Object.keys(ACCENTS) as Accent[]).map(accent => (
        <linearGradient key={accent} id={DEF.panel(accent)} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={ACCENTS[accent].from} />
          <stop offset="1" stopColor={ACCENTS[accent].to} />
        </linearGradient>
      ))}

      {Object.entries(CHIP_COLORS).map(([name, c]) => (
        <radialGradient key={name} id={DEF.chipFace(name)} cx="0.4" cy="0.35" r="0.75">
          <stop offset="0" stopColor={c.light} />
          <stop offset="0.7" stopColor={c.base} />
          <stop offset="1" stopColor={c.dark} />
        </radialGradient>
      ))}

      <filter id={DEF.glow} x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="2.2" result="blur" />
        <feMerge>
          <feMergeNode in="blur" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>

      <filter id={DEF.softShadow} x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="1.5" stdDeviation="1.5" floodColor="#000" floodOpacity="0.55" />
      </filter>

      <pattern id={DEF.hex} width="12" height="20.78" patternUnits="userSpaceOnUse" patternTransform="scale(1.6)">
        <path
          d="M6 0 L12 3.46 L12 10.39 L6 13.86 L0 10.39 L0 3.46 Z M6 13.86 L6 20.78"
          fill="none"
          stroke="#7fd8ff"
          strokeOpacity="0.07"
          strokeWidth="0.6"
        />
      </pattern>

      <pattern id={DEF.backWeave} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width="8" height="8" fill="#101826" />
        <path d="M0 4 H8 M4 0 V8" stroke="#2c4a6e" strokeWidth="0.8" />
      </pattern>
    </defs>
  </svg>
);

export default SvgDefs;
