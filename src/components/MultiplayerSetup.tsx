// Online Pazaak lobby. Same flow and look as the Sabacc and Dejarik online screens:
// your name, host a table (6-character room code) or join one, then the lobby, then side decks.

import React, { useMemo, useState } from 'react';
import { Badge, Button, Input, Spinner, Text, Tooltip, makeStyles, tokens } from '@fluentui/react-components';
import { ArrowRight24Regular, Book20Regular, Copy20Regular, Dismiss20Regular, People20Regular } from '@fluentui/react-icons';
import { useMultiplayer } from '../contexts/MultiplayerContext';
import SideDeckSelection from '../games/pazaak/SideDeckSelection';
import { PazaakGame } from '../games/pazaak/gameLogic';
import { normaliseCode } from '../utils/peerRoom';
import { SetupScreen, SetupSection } from './setup/SetupScreen';
import { CheckIcon, WaitingIcon } from './icons/GameIcons';

const NAME_KEY = 'swcg.playerName';
const readName = () => { try { return localStorage.getItem(NAME_KEY) ?? ''; } catch { return ''; } };
const saveName = (n: string) => { try { localStorage.setItem(NAME_KEY, n); } catch { /* ignore */ } };

const useStyles = makeStyles({
  cta: { minHeight: 'clamp(44px, calc(3 * var(--vw)), 80px)', paddingInline: 'clamp(20px, calc(1.8 * var(--vw)), 48px)', fontSize: tokens.fontSizeBase500 },
  row: { display: 'flex', gap: tokens.spacingHorizontalM, flexWrap: 'wrap', alignItems: 'center' },
  input: { minWidth: 'min(320px, 100%)', fontSize: tokens.fontSizeBase500 },
  code: {
    fontFamily: '"Orbitron", "Share Tech Mono", monospace',
    fontSize: 'clamp(32px, calc(3 * var(--vw)), 84px)',
    letterSpacing: '0.18em',
    color: '#7fd8ff',
    textShadow: '0 0 24px rgba(127, 216, 255, 0.45)',
  },
  seats: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalS, maxWidth: '560px' },
  seat: {
    display: 'flex', alignItems: 'center', gap: tokens.spacingHorizontalM, padding: '8px 14px',
    borderRadius: tokens.borderRadiusLarge, border: '1px solid rgba(127, 216, 255, 0.2)', backgroundColor: 'rgba(12, 22, 36, 0.62)',
  },
  // Side deck phase: a slim status strip above the deck builder, which takes the rest of the height
  deckPhase: { display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, backgroundColor: '#05090f' },
  strip: {
    flexShrink: 0,
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 'clamp(8px, calc(1 * var(--vw)), 24px)',
    padding: 'clamp(6px, calc(0.5 * var(--vw)), 12px) clamp(12px, calc(1.4 * var(--vw)), 32px)',
    borderBottom: '1px solid rgba(127, 216, 255, 0.18)',
    color: tokens.colorNeutralForeground1,
  },
  stripRoom: { display: 'inline-flex', alignItems: 'center', gap: '6px', color: '#7fd8ff', fontFamily: '"Orbitron", "Share Tech Mono", monospace', letterSpacing: '0.12em' },
  stripPlayer: { display: 'inline-flex', alignItems: 'center', gap: '6px' },
  stripSpacer: { flex: 1 },
  builder: { flex: 1, minHeight: 0 },
  error: { color: tokens.colorPaletteRedForeground1 },
});

interface MultiplayerSetupProps {
  onExit: () => void;
  onOpenRules: () => void;
}

const MultiplayerSetup: React.FC<MultiplayerSetupProps> = ({ onExit, onOpenRules }) => {
  const styles = useStyles();
  const [name, setName] = useState(readName);
  const [joinCode, setJoinCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { state, createRoom, joinRoom, leaveRoom, setPlayerReady, startGame, isPlayerReady, areAllPlayersReady, selectSideDeck } = useMultiplayer();

  // One random side-deck pool per side-deck phase
  const inDeckPhase = state.gamePhase === 'side-deck';
  const sideCards = useMemo(() => PazaakGame.generateSideDeckForUI(), [inDeckPhase]);

  const host = async () => {
    const n = name.trim() || 'Host';
    saveName(n);
    setBusy(true);
    setError(null);
    try { await createRoom(n); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };

  const join = async () => {
    const n = name.trim() || 'Guest';
    const c = normaliseCode(joinCode);
    if (c.length !== 6) { setError('Room codes are 6 characters.'); return; }
    saveName(n);
    setBusy(true);
    setError(null);
    try { await joinRoom(c, n); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };

  const exit = () => { leaveRoom(); onExit(); };
  const code = state.roomId ?? '';

  // ---------------- side deck selection ----------------
  if (state.gamePhase === 'side-deck') {
    const mineChosen = state.playerSideDecks.has(state.playerName);
    return (
      <div className={styles.deckPhase}>
        <div className={styles.strip}>
          <span className={styles.stripRoom}><People20Regular /> Room {code}</span>
          {state.connectedPlayers.map(p => {
            const ready = state.playerSideDecks.has(p);
            return (
              <span key={p} className={styles.stripPlayer}>
                <Text weight="semibold">{p}{p === state.playerName ? ' (you)' : ''}</Text>
                <Badge appearance={ready ? 'filled' : 'outline'} color={ready ? 'success' : 'warning'} icon={ready ? <CheckIcon /> : <WaitingIcon />}>
                  {ready ? 'Side deck ready' : 'Choosing'}
                </Badge>
              </span>
            );
          })}
          <span className={styles.stripSpacer} />
          <Button size="small" appearance="subtle" icon={<Dismiss20Regular />} onClick={leaveRoom}>Leave</Button>
        </div>
        <div className={styles.builder}>
          {mineChosen ? (
            <SetupScreen
              eyebrow="Pazaak · online"
              title="Side deck locked in"
              lead="Waiting for your opponent to finish choosing their side deck."
              footer={<Spinner size="small" label="Waiting…" />}
            >
              {null}
            </SetupScreen>
          ) : (
            <SideDeckSelection playerName={state.playerName} sideCards={sideCards} onSelectionComplete={selectSideDeck} />
          )}
        </div>
      </div>
    );
  }

  const nameField = (
    <Input className={styles.input} size="large" value={name} maxLength={24} placeholder="Your name" aria-label="Your name" onChange={(_, d) => setName(d.value)} />
  );

  // ---------------- host or join ----------------
  if (!state.roomId) {
    return (
      <SetupScreen
        eyebrow="Pazaak · online"
        title="Challenge a friend"
        lead="Host a table and share the room code, or join a friend's table."
        footer={(
          <>
            <Button size="large" appearance="subtle" className={styles.cta} icon={<Book20Regular />} onClick={onOpenRules}>How to play</Button>
            <Button size="large" appearance="subtle" className={styles.cta} onClick={onExit}>Back</Button>
          </>
        )}
      >
        <SetupSection title="Your name">{nameField}</SetupSection>
        <SetupSection title="Host a table">
          <div className={styles.row}>
            <Button appearance="primary" size="large" className={styles.cta} disabled={busy} onClick={host} icon={<ArrowRight24Regular />} iconPosition="after">Create room</Button>
          </div>
        </SetupSection>
        <SetupSection title="Join a table">
          <div className={styles.row}>
            <Input
              className={styles.input}
              size="large"
              value={joinCode}
              maxLength={8}
              placeholder="Room code"
              aria-label="Room code"
              onChange={(_, d) => setJoinCode(d.value.toUpperCase())}
              onKeyDown={e => { if (e.key === 'Enter') void join(); }}
            />
            <Button size="large" className={styles.cta} disabled={busy || normaliseCode(joinCode).length !== 6} onClick={join}>Join</Button>
          </div>
        </SetupSection>
        {busy && <Spinner size="small" label="Connecting…" />}
        {error && <Text className={styles.error} role="alert">{error}</Text>}
      </SetupScreen>
    );
  }

  // ---------------- lobby ----------------
  const me = state.playerName;
  const meReady = isPlayerReady(me);
  const full = state.connectedPlayers.length >= 2;
  return (
    <SetupScreen
      eyebrow="Pazaak · online lobby"
      title={state.isHost ? 'Your table is open' : `${state.connectedPlayers[0] ?? 'The host'}'s table`}
      lead={state.isHost
        ? 'Share this room code. Your friend chooses Pazaak → Multiplayer → Join and types it in. When you are both ready, start the game.'
        : state.isConnected ? 'Mark yourself ready. The host will start the game.' : 'Connecting to the table…'}
      footer={(
        <>
          <Button appearance={meReady ? 'outline' : 'primary'} size="large" className={styles.cta} disabled={!full} onClick={() => setPlayerReady(!meReady)}>
            {meReady ? 'Not ready' : 'Ready'}
          </Button>
          {state.isHost && (
            <Button appearance="primary" size="large" className={styles.cta} disabled={!full || !areAllPlayersReady()} onClick={startGame} icon={<ArrowRight24Regular />} iconPosition="after">
              Start the game
            </Button>
          )}
          <Button size="large" appearance="subtle" className={styles.cta} icon={<Dismiss20Regular />} onClick={leaveRoom}>{state.isHost ? 'Close room' : 'Leave'}</Button>
          <Button size="large" appearance="subtle" className={styles.cta} onClick={exit}>Back</Button>
        </>
      )}
    >
      <SetupSection title="Room code">
        <div className={styles.row}>
          <span className={styles.code} aria-label={`Room code ${code.split('').join(' ')}`}>{code}</span>
          <Tooltip content="Copy room code" relationship="label">
            <Button icon={<Copy20Regular />} onClick={() => { void navigator.clipboard?.writeText(code); }} />
          </Tooltip>
        </div>
      </SetupSection>

      <SetupSection title="Players">
        <div className={styles.seats}>
          {state.connectedPlayers.map((p, i) => (
            <div key={p} className={styles.seat}>
              <Text weight="semibold">{p}</Text>
              {i === 0 && <Badge appearance="tint">host</Badge>}
              {isPlayerReady(p) && <Badge appearance="filled" color="success">Ready</Badge>}
              {p === me && <Text size={200}>you</Text>}
            </div>
          ))}
          {!full && <div className={styles.seat}><Text>Waiting for a challenger…</Text></div>}
        </div>
      </SetupSection>
    </SetupScreen>
  );
};

export default MultiplayerSetup;
