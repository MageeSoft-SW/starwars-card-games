import React from 'react';
import { Badge, Button, Text, makeStyles, tokens } from '@fluentui/react-components';
import { Book20Regular, Bot20Regular, Group20Regular } from '@fluentui/react-icons';
import { FLUID_TYPE, GameCard, PazaakCardFace, SabaccCardFace, TableSurface } from './svg';
import { useThemeMode } from '../theme/useThemeMode';
import type { Route } from '../navigation';

interface HomePageProps {
  onNavigate: (route: Route) => void;
}

const useStyles = makeStyles({
  page: {
    ...FLUID_TYPE,
    minHeight: '100%',
    display: 'flex',
    flexDirection: 'column',
  },
  hero: {
    position: 'relative',
    overflow: 'hidden',
    padding: 'clamp(28px, calc(5 * var(--vw)), 140px) clamp(16px, calc(4 * var(--vw)), 120px)',
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1.25fr) minmax(0, 1fr)',
    alignItems: 'center',
    gap: 'clamp(24px, calc(4 * var(--vw)), 120px)',
    '@media (max-width: 900px)': { gridTemplateColumns: '1fr' },
  },
  heroLight: {
    backgroundImage: `radial-gradient(circle at 75% 40%, ${tokens.colorBrandBackground2} 0%, transparent 55%), linear-gradient(180deg, ${tokens.colorNeutralBackground2} 0%, ${tokens.colorNeutralBackground1} 100%)`,
  },
  heroText: { position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', gap: 'clamp(12px, calc(1.4 * var(--vw)), 36px)', maxWidth: 'min(100%, 70ch)' },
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
    fontSize: 'clamp(34px, calc(3.6 * var(--vw)), 104px)',
    lineHeight: 1.02,
    margin: 0,
    letterSpacing: '-0.01em',
  },
  titleDark: { color: '#eaf5ff', textShadow: '0 0 28px rgba(90, 180, 255, 0.45)' },
  lead: { fontSize: tokens.fontSizeBase500, lineHeight: 1.5, color: tokens.colorNeutralForeground2 },
  ctas: { display: 'flex', gap: tokens.spacingHorizontalM, flexWrap: 'wrap' },
  cta: { minHeight: 'clamp(40px, calc(2.8 * var(--vw)), 72px)', paddingInline: 'clamp(16px, calc(1.4 * var(--vw)), 36px)', fontSize: tokens.fontSizeBase400 },
  fan: {
    position: 'relative',
    zIndex: 1,
    height: 'clamp(220px, calc(26 * var(--vw)), 720px)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    '@media (max-width: 900px)': { height: 'clamp(200px, calc(50 * var(--vw)), 360px)' },
  },
  fanCard: {
    position: 'absolute',
    transition: 'transform 300ms ease',
    animationName: {
      from: { opacity: 0, transform: 'translateY(30px) rotate(0deg)' },
    },
    animationDuration: '600ms',
    animationTimingFunction: 'cubic-bezier(.2,.8,.2,1)',
    animationFillMode: 'backwards',
  },
  section: {
    padding: 'clamp(24px, calc(3 * var(--vw)), 96px) clamp(16px, calc(4 * var(--vw)), 120px)',
    display: 'flex',
    flexDirection: 'column',
    gap: 'clamp(16px, calc(1.6 * var(--vw)), 40px)',
  },
  sectionTitle: { fontSize: tokens.fontSizeBase600, fontWeight: tokens.fontWeightSemibold, margin: 0 },
  tiles: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))',
    gap: 'clamp(16px, calc(1.6 * var(--vw)), 40px)',
  },
  tile: {
    display: 'flex',
    flexDirection: 'column',
    borderRadius: tokens.borderRadiusXLarge,
    overflow: 'hidden',
    border: `1px solid ${tokens.colorNeutralStroke2}`,
    backgroundColor: tokens.colorNeutralBackground2,
    boxShadow: tokens.shadow8,
    transition: 'transform 200ms ease, box-shadow 200ms ease',
    ':hover': { transform: 'translateY(-4px)', boxShadow: tokens.shadow28 },
  },
  tileArt: {
    position: 'relative',
    height: 'clamp(150px, calc(12 * var(--vw)), 340px)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 'clamp(6px, calc(0.6 * var(--vw)), 16px)',
    overflow: 'hidden',
    backgroundColor: '#05090f',
  },
  tileBody: { padding: 'clamp(16px, calc(1.4 * var(--vw)), 36px)', display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalS, flex: 1 },
  tileHead: { display: 'flex', alignItems: 'center', gap: tokens.spacingHorizontalS, flexWrap: 'wrap' },
  tileTitle: { fontSize: tokens.fontSizeBase500, fontWeight: tokens.fontWeightSemibold },
  meta: { color: tokens.colorNeutralForeground3, fontSize: tokens.fontSizeBase200, letterSpacing: '0.04em' },
  actions: { display: 'flex', gap: tokens.spacingHorizontalS, flexWrap: 'wrap', marginTop: 'auto', paddingTop: tokens.spacingVerticalS },
  dim: { opacity: 0.55, filter: 'grayscale(0.4)' },
});

const FAN: Array<{ kind: 'pazaak' | 'sabacc'; variant?: Parameters<typeof PazaakCardFace>[0]['variant']; value: number; suit?: 'circle' | 'triangle' | 'square' | null; rotate: number; x: number; y: number; delay: number }> = [
  { kind: 'sabacc', value: -7, suit: 'triangle', rotate: -24, x: -64, y: 26, delay: 0 },
  { kind: 'pazaak', variant: 'positive', value: 4, rotate: -12, x: -32, y: 8, delay: 80 },
  { kind: 'sabacc', value: 0, suit: null, rotate: 0, x: 0, y: 0, delay: 160 },
  { kind: 'pazaak', variant: 'dual', value: 3, rotate: 12, x: 32, y: 8, delay: 240 },
  { kind: 'sabacc', value: 7, suit: 'circle', rotate: 24, x: 64, y: 26, delay: 320 },
];

const HomePage: React.FC<HomePageProps> = ({ onNavigate }) => {
  const styles = useStyles();
  const { resolved } = useThemeMode();
  const dark = resolved === 'dark';

  return (
    <div className={styles.page}>
      <section className={`${styles.hero} ${dark ? '' : styles.heroLight}`} aria-labelledby="home-title">
        {dark && <TableSurface />}
        <div className={styles.heroText}>
          <Text className={styles.eyebrow}>Cantina table games</Text>
          <h1 id="home-title" className={`${styles.title} ${dark ? styles.titleDark : ''}`}>Star Wars Card Games</h1>
          <Text className={styles.lead}>
            Pull up a chair at the cantina. Beat the house at Pazaak, bluff your way through a hand of Corellian Spike Sabacc,
            outthink a holo-board opponent at Dejarik, or challenge a friend online.
          </Text>
          <div className={styles.ctas}>
            <Button appearance="primary" size="large" className={styles.cta} icon={<Bot20Regular />} onClick={() => onNavigate('pazaak')}>Play Pazaak</Button>
            <Button size="large" className={styles.cta} icon={<Bot20Regular />} onClick={() => onNavigate('sabacc')}>Play Sabacc</Button>
            <Button size="large" className={styles.cta} icon={<Bot20Regular />} onClick={() => onNavigate('dejarik')}>Play Dejarik</Button>
          </div>
        </div>
        <div className={styles.fan} aria-hidden="true">
          {FAN.map((c, i) => (
            <div
              key={i}
              className={styles.fanCard}
              style={{
                transform: `translate(${c.x * 1.6}%, ${c.y}%) rotate(${c.rotate}deg)`,
                animationDelay: `${c.delay}ms`,
                zIndex: i === 2 ? 5 : 5 - Math.abs(i - 2),
              }}
            >
              <GameCard width="clamp(96px, calc(10 * var(--vw)), 280px)" label="">
                {c.kind === 'pazaak'
                  ? <PazaakCardFace variant={c.variant!} value={c.value} />
                  : <SabaccCardFace value={c.value} suit={c.suit ?? null} />}
              </GameCard>
            </div>
          ))}
        </div>
      </section>

      <section className={styles.section} aria-labelledby="games-title">
        <h2 id="games-title" className={styles.sectionTitle}>Games</h2>
        <div className={styles.tiles}>
          <article className={styles.tile}>
            <div className={styles.tileArt}>
              <TableSurface />
              {[{ v: 'main', n: 9 }, { v: 'main', n: 7 }, { v: 'positive', n: 4 }].map((c, i) => (
                <div key={i} style={{ position: 'relative', zIndex: 1 }}>
                  <GameCard width="clamp(54px, calc(4.6 * var(--vw)), 130px)" label="">
                    <PazaakCardFace variant={c.v as 'main' | 'positive'} value={c.n} resolved={c.v !== 'main'} />
                  </GameCard>
                </div>
              ))}
            </div>
            <div className={styles.tileBody}>
              <div className={styles.tileHead}>
                <Text className={styles.tileTitle}>Pazaak</Text>
                <Badge appearance="tint" color="success">Available</Badge>
              </div>
              <Text className={styles.meta}>1 V 1 · VS AI · ONLINE</Text>
              <Text>Get as close to 20 as you can without going over, using the main deck and a hand of four side cards.</Text>
              <div className={styles.actions}>
                <Button appearance="primary" icon={<Bot20Regular />} onClick={() => onNavigate('pazaak')}>Play vs AI</Button>
                <Button icon={<Group20Regular />} onClick={() => onNavigate('pazaak-multiplayer')}>Multiplayer</Button>
                <Button appearance="subtle" icon={<Book20Regular />} onClick={() => onNavigate('pazaak-rules')}>Rules</Button>
              </div>
            </div>
          </article>

          <article className={styles.tile}>
            <div className={styles.tileArt}>
              <TableSurface accent="#ffcc47" />
              {[{ v: 5, s: 'square' }, { v: 0, s: null }, { v: -5, s: 'triangle' }].map((c, i) => (
                <div key={i} style={{ position: 'relative', zIndex: 1 }}>
                  <GameCard width="clamp(54px, calc(4.6 * var(--vw)), 130px)" label="">
                    <SabaccCardFace value={c.v} suit={c.s as 'square' | 'triangle' | null} />
                  </GameCard>
                </div>
              ))}
            </div>
            <div className={styles.tileBody}>
              <div className={styles.tileHead}>
                <Text className={styles.tileTitle}>Corellian Spike Sabacc</Text>
                <Badge appearance="tint" color="success">Available</Badge>
              </div>
              <Text className={styles.meta}>2–6 PLAYERS · VS AI · ONLINE</Text>
              <Text>Get your hand as close to zero as you can across three rounds of trading, betting and spike dice. A Sabacc wins the Sabacc pot.</Text>
              <div className={styles.actions}>
                <Button appearance="primary" icon={<Bot20Regular />} onClick={() => onNavigate('sabacc')}>Play vs AI</Button>
                <Button icon={<Group20Regular />} onClick={() => onNavigate('sabacc-multiplayer')}>Multiplayer</Button>
                <Button appearance="subtle" icon={<Book20Regular />} onClick={() => onNavigate('sabacc-rules')}>Rules</Button>
              </div>
            </div>
          </article>

          <article className={styles.tile}>
            <div className={styles.tileArt}>
              <TableSurface accent="#7fd8ff" />
              <svg viewBox="-60 -60 120 120" style={{ position: 'relative', zIndex: 1, height: '80%' }} aria-hidden="true">
                <g fill="none" stroke="#7fd8ff" strokeOpacity="0.6">
                  <circle r="54" strokeWidth="1.5" />
                  <circle r="34" strokeWidth="1.2" />
                  <circle r="14" strokeWidth="1.2" />
                  {Array.from({ length: 12 }, (_, i) => {
                    const a = (i * Math.PI) / 6;
                    return <line key={i} x1={14 * Math.cos(a)} y1={14 * Math.sin(a)} x2={54 * Math.cos(a)} y2={54 * Math.sin(a)} strokeWidth="0.8" />;
                  })}
                </g>
              </svg>
            </div>
            <div className={styles.tileBody}>
              <div className={styles.tileHead}>
                <Text className={styles.tileTitle}>Dejarik</Text>
                <Badge appearance="tint" color="success">Available</Badge>
              </div>
              <Text className={styles.meta}>1 V 1 · VS AI · SAME SCREEN · ONLINE</Text>
              <Text>The holographic strategy game played on a round board: four creatures a side. Move or attack, chain your captures, and take every enemy creature.</Text>
              <div className={styles.actions}>
                <Button appearance="primary" icon={<Bot20Regular />} onClick={() => onNavigate('dejarik')}>Play</Button>
                <Button icon={<Group20Regular />} onClick={() => onNavigate('dejarik-multiplayer')}>Multiplayer</Button>
                <Button appearance="subtle" icon={<Book20Regular />} onClick={() => onNavigate('dejarik-rules')}>Rules</Button>
              </div>
            </div>
          </article>

          <article className={styles.tile}>
            <div className={`${styles.tileArt} ${styles.dim}`}>
              <TableSurface accent="#ff6262" />
              {[{ v: 3, s: 'circle' }, { v: -3, s: 'square' }].map((c, i) => (
                <div key={i} style={{ position: 'relative', zIndex: 1 }}>
                  <GameCard width="clamp(54px, calc(4.6 * var(--vw)), 130px)" label="">
                    <SabaccCardFace value={c.v} suit={c.s as 'circle' | 'square'} />
                  </GameCard>
                </div>
              ))}
            </div>
            <div className={styles.tileBody}>
              <div className={styles.tileHead}>
                <Text className={styles.tileTitle}>Kessel Sabacc</Text>
                <Badge appearance="tint" color="warning">Coming soon</Badge>
              </div>
              <Text className={styles.meta}>2–4 PLAYERS</Text>
              <Text>A faster Sabacc variant with impostor cards and two-card hands.</Text>
            </div>
          </article>
        </div>
      </section>
    </div>
  );
};

export default HomePage;
