import React from 'react';
import { Text, makeStyles, tokens } from '@fluentui/react-components';

export type LogTone = 'neutral' | 'brand' | 'good' | 'bad' | 'gold';

export interface LogEntry {
  key: string;
  icon: React.ReactNode;
  tone?: LogTone;
  who: string;
  text: React.ReactNode;
  /** Optional trailing value, e.g. a score */
  value?: React.ReactNode;
}

const TONE_COLORS: Record<LogTone, string> = {
  neutral: '#9fb0c4',
  brand: '#78b4f1',
  good: '#4fe39a',
  bad: '#ff7b7b',
  gold: '#ffcc47',
};

const useStyles = makeStyles({
  list: {
    listStyle: 'none',
    margin: 0,
    padding: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: '2px',
    overflowY: 'auto',
    minHeight: 0,
  },
  row: {
    display: 'grid',
    gridTemplateColumns: 'auto 1fr auto',
    alignItems: 'center',
    gap: '0.6em',
    padding: '0.35em 0.5em',
    borderRadius: tokens.borderRadiusMedium,
    ':first-child': { backgroundColor: 'rgba(120, 180, 241, 0.08)' },
  },
  badge: {
    width: '1.9em',
    height: '1.9em',
    borderRadius: '0.5em',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    border: '1px solid currentColor',
    backgroundColor: 'rgba(3, 8, 14, 0.4)',
  },
  text: { fontSize: tokens.fontSizeBase200, lineHeight: 1.35, color: tokens.colorNeutralForeground2 },
  who: { color: tokens.colorNeutralForeground1, fontWeight: tokens.fontWeightSemibold },
  value: {
    fontFamily: '"Orbitron", system-ui, sans-serif',
    fontWeight: 700,
    fontSize: tokens.fontSizeBase200,
    color: tokens.colorNeutralForeground1,
  },
});

/** Compact, icon-led activity log shared by every game (newest first). */
export const GameLog: React.FC<{ entries: LogEntry[]; label?: string; className?: string }> = ({ entries, label = 'Game log', className }) => {
  const styles = useStyles();
  return (
    <ul className={`${styles.list} ${className ?? ''}`} aria-label={label}>
      {entries.map(e => (
        <li key={e.key} className={styles.row}>
          <span className={styles.badge} style={{ color: TONE_COLORS[e.tone ?? 'neutral'] }}>{e.icon}</span>
          <Text className={styles.text}>
            <span className={styles.who}>{e.who}</span> {e.text}
          </Text>
          {e.value !== undefined ? <span className={styles.value}>{e.value}</span> : <span />}
        </li>
      ))}
    </ul>
  );
};

export default GameLog;
