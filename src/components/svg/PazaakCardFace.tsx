import React from 'react';
import { CardFrame } from './CardFrame';
import { ACCENTS, DEF, FONT_DISPLAY, type Accent } from './theme';

export type PazaakFaceVariant =
  | 'main'
  | 'positive'
  | 'negative'
  | 'dual'
  | 'flip_2_4'
  | 'flip_3_6'
  | 'double'
  | 'tiebreaker'
  | 'variable';

interface PazaakCardFaceProps {
  variant: PazaakFaceVariant;
  /** Signed value for cards on the board, magnitude for side cards in hand. */
  value: number;
  /** True when the card sits on the board with a resolved value (shows the signed number). */
  resolved?: boolean;
}

const accentFor = (variant: PazaakFaceVariant, value: number, resolved: boolean): { accent: Accent; split?: Accent } => {
  switch (variant) {
    case 'main':
      return { accent: value < 0 ? 'minus' : 'main' };
    case 'positive':
      return { accent: 'plus' };
    case 'negative':
      return { accent: 'minus' };
    case 'dual':
      return resolved ? { accent: value < 0 ? 'minus' : 'plus' } : { accent: 'plus', split: 'minus' };
    default:
      return { accent: 'special' };
  }
};

const fmtSigned = (v: number) => (v > 0 ? `+${v}` : `${v}`);

/** Up / down chevrons that mark a card's polarity in the top band. */
const Polarity: React.FC<{ up?: boolean; down?: boolean; color: string }> = ({ up, down, color }) => (
  <g fill={color} filter={`url(#${DEF.glow})`}>
    {up && <path d={down ? 'M41 11 L45 5 L49 11 Z' : 'M46 11 L50 5 L54 11 Z'} />}
    {down && <path d={up ? 'M51 5 L55 11 L59 5 Z' : 'M46 5 L50 11 L54 5 Z'} />}
  </g>
);

/** Two curved arrows chasing each other: the flip glyph. */
const FlipGlyph: React.FC<{ color: string }> = ({ color }) => (
  <g fill="none" stroke={color} strokeWidth="2.4" strokeLinecap="round" filter={`url(#${DEF.glow})`}>
    <path d="M36 60 A15 15 0 0 1 62 52" />
    <path d="M58 47 L63 52 L56 55" />
    <path d="M64 70 A15 15 0 0 1 38 78" />
    <path d="M42 83 L37 78 L44 75" />
  </g>
);

export const PazaakCardFace: React.FC<PazaakCardFaceProps> = ({ variant, value, resolved = false }) => {
  const { accent, split } = accentFor(variant, value, resolved);
  const c = ACCENTS[accent];
  const abs = Math.abs(value);

  let center: React.ReactNode;
  let corner = '';
  let caption = '';
  let polarity: { up?: boolean; down?: boolean } = {};

  const bigText = (text: string, size = 38, y = 82) => (
    <text
      x="50" y={y} textAnchor="middle" fontFamily={FONT_DISPLAY} fontWeight="800" fontSize={size}
      fill="#ffffff" stroke={c.glow} strokeWidth="0.6" filter={`url(#${DEF.glow})`}
    >
      {text}
    </text>
  );

  if (resolved && variant !== 'main') {
    // A side card already placed on the board: show the value it contributed
    center = bigText(fmtSigned(value), String(fmtSigned(value)).length > 2 ? 32 : 38);
    corner = fmtSigned(value);
    caption = variant === 'tiebreaker' ? 'TIEBREAK' : variant === 'double' ? 'DOUBLE' : variant === 'variable' ? 'VARIABLE' : value < 0 ? 'MINUS' : 'PLUS';
    polarity = { up: value > 0, down: value < 0 };
  } else {
    switch (variant) {
      case 'main':
        center = bigText(`${value}`, abs >= 10 || value < 0 ? 36 : 44, 86);
        corner = `${value}`;
        caption = 'MAIN';
        if (value < 0) polarity = { down: true };
        break;
      case 'positive':
        center = bigText(`+${abs}`);
        corner = `+${abs}`;
        caption = 'PLUS';
        polarity = { up: true };
        break;
      case 'negative':
        center = bigText(`-${abs}`);
        corner = `-${abs}`;
        caption = 'MINUS';
        polarity = { down: true };
        break;
      case 'dual':
        center = bigText(`±${abs}`);
        corner = `±${abs}`;
        caption = 'DUAL';
        polarity = { up: true, down: true };
        break;
      case 'variable':
        center = (
          <g>
            {bigText('±1', 28, 66)}
            {bigText('±2', 28, 100)}
            <line x1="30" y1="76" x2="70" y2="76" stroke={c.glow} strokeWidth="1" strokeOpacity="0.7" />
          </g>
        );
        corner = '±½';
        caption = 'VARIABLE';
        polarity = { up: true, down: true };
        break;
      case 'tiebreaker':
        center = (
          <g>
            {bigText('±1', 34, 72)}
            <rect x="34" y="82" width="32" height="18" rx="4" fill="#000" fillOpacity="0.35" stroke={c.glow} strokeWidth="1" />
            <text x="50" y="95.5" textAnchor="middle" fontFamily={FONT_DISPLAY} fontWeight="800" fontSize="12" fill={c.glow}>T</text>
          </g>
        );
        corner = 'T';
        caption = 'TIEBREAK';
        polarity = { up: true, down: true };
        break;
      case 'double':
        center = bigText('×2', 40);
        corner = '×2';
        caption = 'DOUBLE';
        break;
      case 'flip_2_4':
      case 'flip_3_6': {
        const [a, b] = variant === 'flip_2_4' ? [2, 4] : [3, 6];
        center = (
          <g>
            <FlipGlyph color={c.glow} />
            <text x="50" y="72" textAnchor="middle" fontFamily={FONT_DISPLAY} fontWeight="800" fontSize="16" fill="#fff">
              {a}&amp;{b}
            </text>
          </g>
        );
        corner = `${a}&${b}`;
        caption = 'FLIP';
        break;
      }
    }
  }

  return (
    <CardFrame accent={accent} splitAccent={split}>
      <Polarity {...polarity} color={c.glow} />
      {/* corner indices */}
      <text x="9" y="13" fontFamily={FONT_DISPLAY} fontWeight="700" fontSize="8.5" fill={c.glow}>{corner}</text>
      <text
        x="91" y="127" fontFamily={FONT_DISPLAY} fontWeight="700" fontSize="8.5" fill={c.glow}
        textAnchor="start" transform="rotate(180 91 127)"
      >
        {corner}
      </text>
      {center}
      {/* caption band */}
      <text
        x="50" y="134" textAnchor="middle" fontFamily={FONT_DISPLAY} fontWeight="600" fontSize="6"
        letterSpacing="1.4" fill="#c8d3e2" fillOpacity="0.85"
      >
        {caption}
      </text>
    </CardFrame>
  );
};

export default PazaakCardFace;
