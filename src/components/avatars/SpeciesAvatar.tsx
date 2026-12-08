import React, { useId } from 'react';
import { SPECIES_PALETTE, type Species } from './roster';

// Original head-and-shoulders portraits, one per species, drawn as simple shapes in a
// circle so they stay readable from ~24px nameplates up to 4K. 64×64 viewBox.

interface PortraitProps { skin: string; shade: string; eye: string }

const Eyes: React.FC<{ y: number; dx?: number; r?: number; fill?: string }> = ({ y, dx = 5, r = 1.6, fill = '#0d1117' }) => (
  <>
    <circle cx={32 - dx} cy={y} r={r} fill={fill} />
    <circle cx={32 + dx} cy={y} r={r} fill={fill} />
  </>
);

const PORTRAITS: Record<Species, React.FC<PortraitProps>> = {
  twilek: ({ skin, shade, eye }) => (
    <>
      <ellipse cx="32" cy="27" rx="11" ry="13" fill={skin} />
      {/* head-tails draped over the shoulders */}
      <path d="M24 20 C15 24 14 40 17 60 C21 60 24 46 26 33 Z" fill={skin} stroke={shade} strokeWidth="0.8" />
      <path d="M40 20 C49 24 50 38 47 54 C44 54 41 44 38 33 Z" fill={skin} stroke={shade} strokeWidth="0.8" />
      <path d="M21.5 20 Q32 14 42.5 20" stroke={shade} strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <Eyes y={28} fill={eye} />
      <path d="M29 35 Q32 37 35 35" stroke={shade} strokeWidth="1.2" fill="none" strokeLinecap="round" />
    </>
  ),
  trandoshan: ({ skin, shade, eye }) => (
    <>
      <path d="M20 30 C19 15 45 15 44 30 C44 40 39 47 32 47 C25 47 20 40 20 30 Z" fill={skin} />
      <path d="M21 25 Q26 20 31 25 M33 25 Q38 20 43 25" stroke={shade} strokeWidth="2.2" fill="none" strokeLinecap="round" />
      <circle cx="26.5" cy="28" r="2.6" fill={eye} />
      <circle cx="37.5" cy="28" r="2.6" fill={eye} />
      <rect x="26" y="25.6" width="1" height="4.8" rx="0.5" fill="#0d1117" />
      <rect x="37" y="25.6" width="1" height="4.8" rx="0.5" fill="#0d1117" />
      <path d="M25 40 Q32 43 39 40" stroke={shade} strokeWidth="1.4" fill="none" strokeLinecap="round" />
      {[[24, 34], [40, 34], [28, 19], [36, 19], [32, 17]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.1" fill={shade} />)}
    </>
  ),
  bothan: ({ skin, shade, eye }) => (
    <>
      <path d="M21 22 L16 5 L28 16 Z M43 22 L48 5 L36 16 Z" fill={skin} stroke={shade} strokeWidth="0.8" strokeLinejoin="round" />
      <path d="M19.5 15 L17.6 9 L23 13.5 Z M44.5 15 L46.4 9 L41 13.5 Z" fill={shade} />
      <ellipse cx="32" cy="28" rx="12" ry="13" fill={skin} />
      <ellipse cx="32" cy="35" rx="7" ry="5.5" fill="#e7cfa6" />
      <path d="M28 40 L32 52 L36 40 Z" fill={shade} />
      <path d="M30 32 L34 32 L32 34.5 Z" fill="#2a1a10" />
      <Eyes y={27} fill={eye} />
    </>
  ),
  duros: ({ skin, shade, eye }) => (
    <>
      <ellipse cx="32" cy="26" rx="12.5" ry="16" fill={skin} />
      <ellipse cx="32" cy="16" rx="8" ry="4" fill="#ffffff" opacity="0.12" />
      <ellipse cx="26" cy="28" rx="3.8" ry="2.6" fill={eye} />
      <ellipse cx="38" cy="28" rx="3.8" ry="2.6" fill={eye} />
      <path d="M28 37 Q32 38.5 36 37" stroke={shade} strokeWidth="1.4" fill="none" strokeLinecap="round" />
    </>
  ),
  ithorian: ({ skin, shade, eye }) => (
    <>
      <path d="M28 30 C27 40 27 46 26 50 L38 50 C37 46 37 40 36 30 Z" fill={skin} />
      <path d="M8 23 C8 14 20 11 32 14 C44 11 56 14 56 23 C56 30 46 31 40 32 Q32 36 24 32 C18 31 8 30 8 23 Z" fill={skin} />
      <path d="M12 26 Q32 30 52 26" stroke={shade} strokeWidth="1.2" fill="none" />
      <circle cx="12.5" cy="21" r="2.4" fill={eye} />
      <circle cx="51.5" cy="21" r="2.4" fill={eye} />
      <path d="M29 40 Q32 42 35 40 M29 44 Q32 46 35 44" stroke={shade} strokeWidth="1" fill="none" />
    </>
  ),
  rodian: ({ skin, shade, eye }) => (
    <>
      <path d="M19 22 L10 16 L18 30 Z M45 22 L54 16 L46 30 Z" fill={skin} stroke={shade} strokeWidth="0.8" strokeLinejoin="round" />
      <path d="M20 26 C20 12 44 12 44 26 C44 34 38 40 32 44 C26 40 20 34 20 26 Z" fill={skin} />
      <path d="M28 14 L27 9 M32 13 L32 8 M36 14 L37 9" stroke={shade} strokeWidth="1.6" strokeLinecap="round" />
      <ellipse cx="25.5" cy="26" rx="4.6" ry="5.6" fill={eye} />
      <ellipse cx="38.5" cy="26" rx="4.6" ry="5.6" fill={eye} />
      <circle cx="24" cy="24" r="1.2" fill="#ffffff" opacity="0.7" />
      <circle cx="37" cy="24" r="1.2" fill="#ffffff" opacity="0.7" />
      <ellipse cx="32" cy="40" rx="3" ry="2.2" fill={shade} />
    </>
  ),
  zabrak: ({ skin, shade, eye }) => (
    <>
      <ellipse cx="32" cy="28" rx="11" ry="13.5" fill={skin} />
      {[[24, 18], [28, 15], [32, 14], [36, 15], [40, 18]].map(([x, y]) => (
        <path key={x} d={`M${x - 1.6} ${y + 1.5} L${x} ${y - 4} L${x + 1.6} ${y + 1.5} Z`} fill="#efe3c8" stroke={shade} strokeWidth="0.5" />
      ))}
      <path d="M24 24 L29 26 M40 24 L35 26 M32 19 L32 24 M26 33 L28 37 M38 33 L36 37" stroke={shade} strokeWidth="1.3" strokeLinecap="round" />
      <Eyes y={28} fill={eye} />
      <path d="M29.5 36 L34.5 36" stroke={shade} strokeWidth="1.2" strokeLinecap="round" />
    </>
  ),
  gran: ({ skin, shade, eye }) => (
    <>
      {[[24, 6], [32, 4], [40, 6]].map(([x, y]) => (
        <g key={x}>
          <path d={`M32 18 Q${(32 + x) / 2} ${y + 6} ${x} ${y + 2}`} stroke={skin} strokeWidth="2.6" fill="none" strokeLinecap="round" />
          <circle cx={x} cy={y + 2} r="2.6" fill={skin} />
          <circle cx={x} cy={y + 2} r="1.3" fill={eye} />
        </g>
      ))}
      <path d="M21 26 C21 16 43 16 43 26 C43 32 38 36 36 44 C34 48 30 48 28 44 C26 36 21 32 21 26 Z" fill={skin} />
      <path d="M20 22 L13 20 L20 28 Z M44 22 L51 20 L44 28 Z" fill={skin} stroke={shade} strokeWidth="0.8" />
      <ellipse cx="32" cy="42" rx="4.2" ry="3" fill={shade} />
      <path d="M28 30 Q32 32 36 30" stroke={shade} strokeWidth="1" fill="none" />
    </>
  ),
};

export interface SpeciesAvatarProps {
  species: Species;
  /** CSS size, e.g. '2.4em' or 'calc(var(--u) * 4)' */
  size?: string;
  /** Accessible name; omit when a visible name sits next to the avatar */
  label?: string;
  className?: string;
}

/** Circular species portrait for an AI opponent. */
export const SpeciesAvatar: React.FC<SpeciesAvatarProps> = ({ species, size = '2.5em', label, className }) => {
  const id = useId().replace(/:/g, '');
  const p = SPECIES_PALETTE[species];
  const Portrait = PORTRAITS[species];
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className={className}
      style={{ flex: '0 0 auto', display: 'block' }}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="35%" r="70%">
          <stop offset="0%" stopColor={p.bg} />
          <stop offset="100%" stopColor="#060a10" />
        </radialGradient>
        <clipPath id={`${id}-clip`}><circle cx="32" cy="32" r="30" /></clipPath>
      </defs>
      <circle cx="32" cy="32" r="31" fill={`url(#${id}-bg)`} />
      <g clipPath={`url(#${id}-clip)`}>
        <path d="M6 66 C8 52 20 47 32 47 C44 47 56 52 58 66 Z" fill={p.cloth} />
        <path d="M24 48 L32 58 L40 48" stroke={p.trim} strokeWidth="2" fill="none" strokeLinejoin="round" />
        <Portrait skin={p.skin} shade={p.shade} eye={p.eye} />
      </g>
      <circle cx="32" cy="32" r="30.5" fill="none" stroke={p.trim} strokeWidth="2" opacity="0.9" />
    </svg>
  );
};

export default SpeciesAvatar;
