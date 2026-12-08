// Online Dejarik over PeerJS: the host plays Blue and runs the authoritative game; the guest
// plays Red and sees the board turned so their pieces are at the bottom. Dejarik has no hidden
// information, so both players receive the full state; the host only accepts Red's actions
// from the guest.

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Badge, Button, Input, Spinner, Text, Tooltip, makeStyles, tokens } from '@fluentui/react-components';
import { ArrowRight24Regular, Book20Regular, Copy20Regular, Dismiss20Regular, Home20Regular, People20Regular } from '@fluentui/react-icons';
import { OptionPills, SetupScreen, SetupSection } from '../../components/setup/SetupScreen';
import { HostRoom, GuestRoom, normaliseCode, type RoomMember } from '../../utils/peerRoom';
import { TEAM_COLOR } from './DejarikArt';
import type { Side } from './board';
import type { DejarikAction, DejarikState } from './engine';
import { DejarikGame } from './gameLogic';
import { DejarikMatch } from './DejarikMatch';
import { guestMayAct } from './online';

const GAME = 'dejarik';
const NAME_KEY = 'swcg.playerName';

type FirstChoice = 'host' | 'guest' | 'random';
type HostToGuest =
  | { type: 'lobby'; first: FirstChoice }
  | { type: 'state'; state: DejarikState }
  | { type: 'error'; message: string };
type GuestToHost = { type: 'action'; action: DejarikAction };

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
  dot: { width: '12px', height: '12px', borderRadius: '50%', flexShrink: 0 },
  error: { color: tokens.colorPaletteRedForeground1 },
  status: { display: 'inline-flex', alignItems: 'center', gap: '6px', color: tokens.colorNeutralForeground3 },
});

const readName = () => { try { return localStorage.getItem(NAME_KEY) ?? ''; } catch { return ''; } };
const saveName = (n: string) => { try { localStorage.setItem(NAME_KEY, n); } catch { /* ignore */ } };

interface Props { onExit: () => void; onOpenRules: () => void }

const DejarikOnline: React.FC<Props> = ({ onExit, onOpenRules }) => {
  const styles = useStyles();
  const [name, setName] = useState(readName);
  const [joinCode, setJoinCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [first, setFirst] = useState<FirstChoice>('host');

  const [role, setRole] = useState<'none' | 'host' | 'guest'>('none');
  const [opponent, setOpponent] = useState<RoomMember | null>(null);
  const [hostName, setHostName] = useState('');
  const [code, setCode] = useState('');
  const [view, setView] = useState<DejarikState | null>(null);

  const hostRoom = useRef<HostRoom<GuestToHost, HostToGuest> | null>(null);
  const guestRoom = useRef<GuestRoom<GuestToHost> | null>(null);
  const game = useRef<DejarikGame | null>(null);

  // ---------------- host ----------------

  const push = useCallback(() => {
    const g = game.current;
    if (!g) return;
    const state = g.getState();
    setView(state);
    hostRoom.current?.broadcast({ type: 'state', state: { ...state, error: undefined } });
  }, []);

  const createRoom = async () => {
    const n = name.trim() || 'Host';
    saveName(n);
    setBusy(true);
    setError(null);
    try {
      const room = await HostRoom.open<GuestToHost, HostToGuest>(GAME, n, 1, {
        onMembers: m => setOpponent(m[0] ?? null),
        onMessage: (from, body) => {
          const g = game.current;
          if (!g || body.type !== 'action') return;
          const action = guestMayAct(g.getState(), body.action);
          if (!action) { room.send(from.peerId, { type: 'error', message: 'Not your turn' }); return; }
          const next = g.dispatch(action);
          if (next.error) room.send(from.peerId, { type: 'error', message: next.error });
          push();
        },
        onLeave: m => {
          const g = game.current;
          if (g && !g.getState().over) {
            g.dispatch({ type: 'RESIGN', side: 'red' });
            setNotice(`${m.name} left the table.`);
            push();
          }
        },
      });
      hostRoom.current = room;
      setCode(room.code);
      setHostName(n);
      setRole('host');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (role === 'host' && !view) hostRoom.current?.broadcast({ type: 'lobby', first });
  }, [role, view, first, opponent]);

  const startHostedGame = () => {
    const room = hostRoom.current;
    const guest = room?.members()[0];
    if (!room || !guest) return;
    const firstSide: Side = first === 'host' ? 'blue' : first === 'guest' ? 'red' : Math.random() < 0.5 ? 'blue' : 'red';
    game.current = new DejarikGame({ blue: { name: hostName, isAI: false }, red: { name: guest.name, isAI: false } }, firstSide);
    room.setAccepting(false);
    setNotice(null);
    push();
  };

  const hostDispatch = useCallback((action: DejarikAction) => {
    const g = game.current;
    if (!g) return;
    // The host only moves Blue
    if (action.type === 'RESIGN') g.dispatch({ type: 'RESIGN', side: 'blue' });
    else if (g.getState().toMove === 'blue') g.dispatch(action);
    push();
  }, [push]);

  const backToLobby = () => {
    game.current = null;
    hostRoom.current?.setAccepting(true);
    setView(null);
  };

  // ---------------- guest ----------------

  const joinRoom = async () => {
    const n = name.trim() || 'Guest';
    const c = normaliseCode(joinCode);
    if (c.length !== 6) { setError('Room codes are 6 characters.'); return; }
    saveName(n);
    setBusy(true);
    setError(null);
    try {
      const room = await GuestRoom.join<HostToGuest, GuestToHost>(GAME, c, n, {
        onMembers: h => setHostName(h),
        onMessage: body => {
          if (body.type === 'lobby') { setFirst(body.first); setView(null); }
          else if (body.type === 'state') setView(body.state);
          else if (body.type === 'error') setView(v => (v ? { ...v, error: body.message } : v));
        },
        onClosed: reason => {
          guestRoom.current = null;
          setRole('none');
          setView(null);
          setError(reason);
        },
      });
      guestRoom.current = room;
      setCode(c);
      setRole('guest');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const guestDispatch = useCallback((action: DejarikAction) => {
    guestRoom.current?.send({ type: 'action', action });
  }, []);

  // ---------------- leaving ----------------

  const leave = useCallback(() => {
    hostRoom.current?.close();
    guestRoom.current?.close();
    hostRoom.current = null;
    guestRoom.current = null;
    game.current = null;
    setRole('none');
    setView(null);
    setOpponent(null);
    setCode('');
  }, []);

  useEffect(() => () => { hostRoom.current?.close(); guestRoom.current?.close(); }, []);

  const exit = () => { leave(); onExit(); };

  // ---------------- screens ----------------

  if (view) {
    return (
      <DejarikMatch
        view={view}
        mySides={[role === 'host' ? 'blue' : 'red']}
        dispatch={role === 'host' ? hostDispatch : guestDispatch}
        onExit={exit}
        onOpenRules={onOpenRules}
        onPlayAgain={role === 'host' && opponent ? startHostedGame : undefined}
        onChangeSettings={role === 'host' ? backToLobby : undefined}
        waitingText={role === 'guest' ? 'Waiting for the host…' : undefined}
        status={(
          <Tooltip content={notice ?? `Online room ${code}`} relationship="description">
            <Text size={200} className={styles.status}><People20Regular /> Room {code}{notice ? ` · ${notice}` : ''}</Text>
          </Tooltip>
        )}
      />
    );
  }

  const nameField = (
    <Input className={styles.input} size="large" value={name} maxLength={24} placeholder="Your name" aria-label="Your name" onChange={(_, d) => setName(d.value)} />
  );

  if (role === 'none') {
    return (
      <SetupScreen
        eyebrow="Dejarik · online"
        title="Challenge a friend"
        lead="Host a board and share the room code, or join a friend's board. The host plays Blue, the guest plays Red."
        accent="#7fd8ff"
        footer={(
          <>
            <Button size="large" appearance="subtle" className={styles.cta} icon={<Book20Regular />} onClick={onOpenRules}>How to play</Button>
            <Button size="large" appearance="subtle" className={styles.cta} icon={<Home20Regular />} onClick={onExit}>Back</Button>
          </>
        )}
      >
        <SetupSection title="Your name">{nameField}</SetupSection>
        <SetupSection title="Host a board">
          <div className={styles.row}>
            <Button appearance="primary" size="large" className={styles.cta} disabled={busy} onClick={createRoom} icon={<ArrowRight24Regular />} iconPosition="after">Create room</Button>
          </div>
        </SetupSection>
        <SetupSection title="Join a board">
          <div className={styles.row}>
            <Input
              className={styles.input}
              size="large"
              value={joinCode}
              maxLength={8}
              placeholder="Room code"
              aria-label="Room code"
              onChange={(_, d) => setJoinCode(d.value.toUpperCase())}
              onKeyDown={e => { if (e.key === 'Enter') void joinRoom(); }}
            />
            <Button size="large" className={styles.cta} disabled={busy || normaliseCode(joinCode).length !== 6} onClick={joinRoom}>Join</Button>
          </div>
        </SetupSection>
        {busy && <Spinner size="small" label="Connecting…" />}
        {error && <Text className={styles.error} role="alert">{error}</Text>}
      </SetupScreen>
    );
  }

  const firstLabel = (f: FirstChoice) => (f === 'host' ? `${hostName || 'Host'} (Blue)` : f === 'guest' ? `${opponent?.name ?? 'Guest'} (Red)` : 'Random');
  return (
    <SetupScreen
      eyebrow="Dejarik · online lobby"
      title={role === 'host' ? 'Your board is open' : `${hostName || 'The host'}'s board`}
      lead={role === 'host'
        ? 'Share this room code. Your friend chooses Dejarik → Multiplayer → Join and types it in.'
        : 'You are Red. The host will start the game.'}
      accent="#7fd8ff"
      footer={(
        <>
          {role === 'host' && (
            <Button appearance="primary" size="large" className={styles.cta} disabled={!opponent} onClick={startHostedGame} icon={<ArrowRight24Regular />} iconPosition="after">
              Start the board
            </Button>
          )}
          <Button size="large" appearance="subtle" className={styles.cta} icon={<Dismiss20Regular />} onClick={leave}>{role === 'host' ? 'Close room' : 'Leave'}</Button>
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
          <div className={styles.seat}>
            <span className={styles.dot} style={{ backgroundColor: TEAM_COLOR.blue }} />
            <Text weight="semibold">{hostName}</Text><Badge appearance="tint">Blue · host</Badge>{role === 'host' && <Text size={200}>you</Text>}
          </div>
          <div className={styles.seat}>
            <span className={styles.dot} style={{ backgroundColor: TEAM_COLOR.red }} />
            {opponent || role === 'guest'
              ? <><Text weight="semibold">{opponent?.name ?? name}</Text><Badge appearance="tint">Red</Badge>{role === 'guest' && <Text size={200}>you</Text>}</>
              : <Text>Waiting for a challenger…</Text>}
          </div>
        </div>
      </SetupSection>

      <SetupSection title="Who goes first">
        {role === 'host'
          ? <OptionPills label="Who goes first" value={first} onChange={setFirst} options={(['host', 'guest', 'random'] as FirstChoice[]).map(f => ({ value: f, label: firstLabel(f) }))} />
          : <Text size={400}>{firstLabel(first)}</Text>}
      </SetupSection>
      {notice && <Text>{notice}</Text>}
    </SetupScreen>
  );
};

export default DejarikOnline;
