import React from 'react';
import { FluentProvider, Text, makeStyles, tokens } from '@fluentui/react-components';
import { FLUID_TYPE, TableSurface } from '../svg';
import { tableTheme } from '../../theme/appTheme';
import RankEmblem from './RankEmblem';
import { RANKS, type Difficulty } from './ranks';

const useStyles = makeStyles({
  root: {
    ...FLUID_TYPE,
    position: 'relative',
    height: '100%',
    overflow: 'hidden',
    backgroundColor: '#05090f',
    color: tokens.colorNeutralForeground1,
  },
  scroll: {
    position: 'relative',
    zIndex: 1,
    height: '100%',
    overflowY: 'auto',
    boxSizing: 'border-box',
    padding: 'clamp(20px, calc(3 * var(--vw)), 96px) clamp(16px, calc(4 * var(--vw)), 120px)',
    display: 'flex',
    flexDirection: 'column',
    gap: 'clamp(20px, calc(2.4 * var(--vw)), 64px)',
    maxWidth: '2200px',
    margin: '0 auto',
  },
  eyebrow: {
    color: tokens.colorBrandForeground1,
    fontWeight: tokens.fontWeightSemibold,
    letterSpacing: '0.18em',
    textTransform: 'uppercase',
    fontSize: tokens.fontSizeBase300,
  },
  title: {
    fontFamily: '"Orbitron", "Segoe UI", system-ui, sans-serif',
    fontWeight: 800,
    fontSize: 'clamp(32px, calc(3.6 * var(--vw)), 104px)',
    lineHeight: 1.05,
    margin: 0,
    color: '#eaf5ff',
    textShadow: '0 0 28px rgba(90, 180, 255, 0.45)',
  },
  lead: { fontSize: tokens.fontSizeBase500, color: tokens.colorNeutralForeground2, maxWidth: '70ch' },
  head: { display: 'flex', flexDirection: 'column', gap: 'clamp(8px, calc(1 * var(--vw)), 24px)' },
  sectionTitle: {
    fontSize: tokens.fontSizeBase400,
    fontWeight: tokens.fontWeightSemibold,
    letterSpacing: '0.12em',
    textTransform: 'uppercase',
    color: tokens.colorNeutralForeground2,
  },
  section: { display: 'flex', flexDirection: 'column', gap: 'clamp(10px, calc(1 * var(--vw)), 24px)' },
  ranks: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))',
    gap: 'clamp(12px, calc(1.6 * var(--vw)), 40px)',
  },
  rank: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    textAlign: 'center',
    gap: 'clamp(8px, calc(0.8 * var(--vw)), 20px)',
    padding: 'clamp(16px, calc(2 * var(--vw)), 48px) clamp(14px, calc(1.4 * var(--vw)), 36px)',
    borderRadius: tokens.borderRadiusXLarge,
    border: '1px solid rgba(127, 216, 255, 0.18)',
    backgroundColor: 'rgba(12, 22, 36, 0.62)',
    backdropFilter: 'blur(6px)',
    cursor: 'pointer',
    color: 'inherit',
    font: 'inherit',
    transition: 'transform 200ms ease, box-shadow 200ms ease, border-color 200ms ease, background-color 200ms ease',
    ':hover': { transform: 'translateY(-4px)' },
    ':focus-visible': { outline: '2px solid #7fd8ff', outlineOffset: '3px' },
  },
  rankName: {
    fontFamily: '"Orbitron", system-ui, sans-serif',
    fontWeight: 800,
    fontSize: 'clamp(22px, calc(1.8 * var(--vw)), 52px)',
    letterSpacing: '0.06em',
    textTransform: 'uppercase',
  },
  tagline: { fontSize: tokens.fontSizeBase400, fontWeight: tokens.fontWeightSemibold },
  desc: { fontSize: tokens.fontSizeBase300, color: tokens.colorNeutralForeground2, maxWidth: '40ch' },
  pips: { display: 'flex', gap: '8px' },
  pip: { width: 'clamp(10px, calc(0.7 * var(--vw)), 18px)', height: 'clamp(10px, calc(0.7 * var(--vw)), 18px)', transform: 'rotate(45deg)', border: '2px solid currentColor' },
  footer: { display: 'flex', gap: tokens.spacingHorizontalM, flexWrap: 'wrap', alignItems: 'center' },
});

/** Full-screen, dark, table-themed setup layout shared by every vs-AI game. */
export const SetupScreen: React.FC<{
  eyebrow: string;
  title: string;
  lead: React.ReactNode;
  accent?: string;
  children: React.ReactNode;
  footer: React.ReactNode;
}> = ({ eyebrow, title, lead, accent, children, footer }) => {
  const styles = useStyles();
  return (
    <FluentProvider theme={tableTheme} style={{ height: '100%', backgroundColor: 'transparent' }}>
      <div className={styles.root}>
        <TableSurface accent={accent} />
        <div className={styles.scroll}>
          <header className={styles.head}>
            <Text className={styles.eyebrow}>{eyebrow}</Text>
            <h1 className={styles.title}>{title}</h1>
            <Text className={styles.lead}>{lead}</Text>
          </header>
          {children}
          <footer className={styles.footer}>{footer}</footer>
        </div>
      </div>
    </FluentProvider>
  );
};

export const SetupSection: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => {
  const styles = useStyles();
  return (
    <section className={styles.section} aria-label={title}>
      <Text className={styles.sectionTitle}>{title}</Text>
      {children}
    </section>
  );
};

/** Choose an opponent rank (Padawan / Knight / Master). Behaves as a radio group. */
export const RankPicker: React.FC<{ value: Difficulty; onChange: (d: Difficulty) => void }> = ({ value, onChange }) => {
  const styles = useStyles();
  return (
    <div className={styles.ranks} role="radiogroup" aria-label="Opponent rank">
      {RANKS.map(r => {
        const active = r.difficulty === value;
        return (
          <button
            key={r.difficulty}
            type="button"
            role="radio"
            aria-checked={active}
            className={styles.rank}
            onClick={() => onChange(r.difficulty)}
            style={active ? {
              borderColor: r.color,
              boxShadow: `0 0 0 1px ${r.color}, 0 0 36px ${r.color}40`,
              backgroundColor: 'rgba(14, 28, 46, 0.85)',
            } : undefined}
          >
            <RankEmblem difficulty={r.difficulty} color={r.color} active={active} size="clamp(84px, calc(7 * var(--vw)), 200px)" />
            <span className={styles.rankName} style={{ color: r.color }}>{r.title}</span>
            <span className={styles.pips} style={{ color: r.color }} aria-label={`${r.pips} of 3`}>
              {[1, 2, 3].map(i => <span key={i} className={styles.pip} style={{ backgroundColor: i <= r.pips ? r.color : 'transparent', opacity: i <= r.pips ? 1 : 0.35 }} />)}
            </span>
            <span className={styles.tagline}>{r.tagline}</span>
            <span className={styles.desc}>{r.description}</span>
          </button>
        );
      })}
    </div>
  );
};

const usePillStyles = makeStyles({
  row: { display: 'flex', gap: 'clamp(8px, calc(0.8 * var(--vw)), 20px)', flexWrap: 'wrap' },
  pill: {
    minWidth: 'clamp(64px, calc(5 * var(--vw)), 150px)',
    padding: 'clamp(10px, calc(0.9 * var(--vw)), 24px) clamp(14px, calc(1.2 * var(--vw)), 32px)',
    borderRadius: tokens.borderRadiusXLarge,
    border: '1px solid rgba(127, 216, 255, 0.22)',
    backgroundColor: 'rgba(12, 22, 36, 0.62)',
    color: 'inherit',
    cursor: 'pointer',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '4px',
    transition: 'border-color 150ms ease, box-shadow 150ms ease, transform 150ms ease',
    ':hover': { transform: 'translateY(-2px)' },
    ':focus-visible': { outline: '2px solid #7fd8ff', outlineOffset: '3px' },
  },
  active: {
    border: '1px solid #5ab4ff',
    boxShadow: '0 0 0 1px #5ab4ff, 0 0 22px rgba(90, 180, 255, 0.35)',
    backgroundColor: 'rgba(14, 28, 46, 0.9)',
  },
  label: { fontFamily: '"Orbitron", system-ui, sans-serif', fontWeight: 800, fontSize: tokens.fontSizeBase500 },
  hint: { fontSize: tokens.fontSizeBase200, color: tokens.colorNeutralForeground3 },
});

/** Large single-choice selector used on setup screens. */
export function OptionPills<T extends string | number | null>({ options, value, onChange, label }: {
  options: Array<{ value: T; label: React.ReactNode; hint?: string }>;
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  const styles = usePillStyles();
  return (
    <div className={styles.row} role="radiogroup" aria-label={label}>
      {options.map(o => (
        <button
          key={String(o.value)}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          className={`${styles.pill} ${o.value === value ? styles.active : ''}`}
          onClick={() => onChange(o.value)}
        >
          <span className={styles.label}>{o.label}</span>
          {o.hint && <span className={styles.hint}>{o.hint}</span>}
        </button>
      ))}
    </div>
  );
}
