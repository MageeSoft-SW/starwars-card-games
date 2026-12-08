import React from 'react';
import { Text, makeStyles, tokens } from '@fluentui/react-components';
import type { LogTone } from './GameLog';

const COLORS: Record<LogTone, string> = {
  neutral: '#9fb0c4',
  brand: '#78b4f1',
  good: '#4fe39a',
  bad: '#ff7b7b',
  gold: '#ffcc47',
};

const useStyles = makeStyles({
  root: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: tokens.spacingVerticalS, textAlign: 'center' },
  emblem: {
    width: 'clamp(56px, calc(4.4 * var(--vw)), 110px)',
    height: 'clamp(56px, calc(4.4 * var(--vw)), 110px)',
    borderRadius: '50%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    border: '2px solid currentColor',
    backgroundColor: 'rgba(3, 8, 14, 0.55)',
    animationName: { from: { transform: 'scale(0.6)', opacity: 0 }, to: { transform: 'scale(1)', opacity: 1 } },
    animationDuration: '320ms',
    animationTimingFunction: 'cubic-bezier(.2,.9,.3,1.3)',
  },
  title: {
    fontFamily: '"Orbitron", system-ui, sans-serif',
    fontWeight: 800,
    fontSize: 'clamp(20px, calc(1.6 * var(--vw)), 40px)',
    letterSpacing: '0.04em',
    textTransform: 'uppercase',
  },
  subtitle: { fontSize: tokens.fontSizeBase400, color: tokens.colorNeutralForeground2 },
});

/** Large icon emblem + title used for round / hand / match results. */
export const ResultBanner: React.FC<{ icon: React.ReactNode; tone: LogTone; title: React.ReactNode; subtitle?: React.ReactNode }> = ({ icon, tone, title, subtitle }) => {
  const styles = useStyles();
  const color = COLORS[tone];
  return (
    <div className={styles.root}>
      <span className={styles.emblem} style={{ color, boxShadow: `0 0 24px ${color}55` }}>{icon}</span>
      <Text className={styles.title} style={{ color }}>{title}</Text>
      {subtitle && <Text className={styles.subtitle}>{subtitle}</Text>}
    </div>
  );
};

export default ResultBanner;
