// Online Corellian Spike Sabacc: one player hosts and runs the authoritative game; up to five
// friends join with a room code. Every guest only ever receives their own redacted view, so
// nobody's browser holds another player's hand. Empty seats can be filled with AI, and a player
// who drops out is taken over by the AI so the table never stalls.

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Badge, Button, Input, Spinner, Text, Tooltip, makeStyles, tokens } from '@fluentui/react-components';
import { ArrowRight24Regular, Book20Regular, Copy20Regular, Dismiss20Regular, Home20Regular, People20Regular } from '@fluentui/react-icons';
import { OptionPills, RankPicker, SetupScreen, SetupSection } from '../../components/setup/SetupScreen';
import { SABACC_OPPONENTS } from '../../components/avatars/roster';
import { HostRoom, GuestRoom, normaliseCode, type RoomMember } from '../../utils/peerRoom';
import { SabaccGame } from './gameLogic';
import { SabaccMatch } from './SabaccMatch';
import type { Difficulty, SabaccAction, SabaccState, SeatSetup } from './types';

const GAME = 'sabacc';
const MAX_SEATS = 6;
const HOST_ID = 'player-0';
const AI_DELAY_MS = 900;
const NAME_KEY = 'swcg.playerName';

type HostToGuest =
  | { type: 'lobby'; handsPerMatch: number | null; aiSeats: number }
  | { type: 'start'; seatId: string }
  | { type: 'view'; view: SabaccState }
  | { type: 'error'; message: string };
type GuestToHost = { type: 'action'; action: SabaccAction };

const useStyles = makeStyles({
  cta: { minHeight: 'clamp(44px, calc(3 * var(--vw)), 80px)', paddingInline: 'clamp(20px, calc(1.8 * var(--vw)), 48px)', fontSize: tokens.fontSizeBase500 },
  row: { display: 'flex', gap: tokens.spacingHorizontalM, flexWrap: 'wrap', alignItems: 'center' },
  input: { minWidth: 'min(320px, 100%)', fontSize: tokens.fontSizeBase500 },
  code: {
    fontFamily: '"Orbitron", "Share Tech Mono", monospace',
    fontSize: 'clamp(32px, calc(3 * var(--vw)), 84px)',
    letterSpacing: '0.18em',
    color: '#ffcc47',
    textShadow: '0 0 24px rgba(255, 204, 71, 0.45)',
  },
  seats: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalS, maxWidth: '560px' },
  seat: {
    display: 'flex', alignItems: 'center', gap: tokens.spacingHorizontalM, padding: '8px 14px',
    borderRadius: tokens.borderRadiusLarge, border: '1px solid rgba(255, 204, 71, 0.2)', backgroundColor: 'rgba(12, 22, 36, 0.62)',
  },
  error: { color: tokens.colorPaletteRedForeground1 },
  status: { display: 'inline-flex', alignItems: 'center', gap: '6px', color: tokens.colorNeutralForeground3 },
});

const readName = () => { try { return localStorage.getItem(NAME_KEY) ?? ''; } catch { return ''; } };
const saveName = (n: string) => { try { localStorage.setItem(NAME_KEY, n); } catch { /* ignore */ } };

interface Props { onExit: () => void; onOpenRules: () => void }

const SabaccOnline: React.FC<Props> = ({ onExit, onOpenRules }) => {
  const styles = useStyles();
  const [name, setName] = useState(readName);
  const [joinCode, setJoinCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Host settings (guests see them in the lobby)
  const [handsPerMatch, setHandsPerMatch] = useState<number | null>(10);
  const [aiSeats, setAiSeats] = useState(0);
  const [aiDifficulty, setAiDifficulty] = useState<Difficulty>('medium');

  const [role, setRole] = useState<'none' | 'host' | 'guest'>('none');
  const [members, setMembers] = useState<RoomMember[]>([]);
  const [hostName, setHostName] = useState('');
  const [code, setCode] = useState('');
  const [view, setView] = useState<SabaccState | null>(null);
  const [mySeat, setMySeat] = useState<string>(HOST_ID);

  const hostRoom = useRef<HostRoom<GuestToHost, HostToGuest> | null>(null);
  const guestRoom = useRef<GuestRoom<GuestToHost> | null>(null);
  const game = useRef<SabaccGame | null>(null);
  const seatOfPeer = useRef(new Map<string, string>());
  const [tick, setTick] = useState(0); // bumps after every host-side state change

  // ---------------- host ----------------

  /** Send every seat its own view. The acting guest alone sees its error. */
  const pushViews = useCallback((errorFor?: { peerId: string; message: string }) => {
    const g = game.current;
    const room = hostRoom.current;
    if (!g || !room) return;
    const hostView = g.getView(HOST_ID);
    setView(errorFor ? { ...hostView, error: undefined } : hostView);
    for (const [peerId, seatId] of seatOfPeer.current) {
      room.send(peerId, { type: 'view', view: { ...g.getView(seatId), error: undefined } });
    }
    if (errorFor) room.send(errorFor.peerId, { type: 'error', message: errorFor.message });
    setTick(t => t + 1);
  }, []);

  const createRoom = async () => {
    const n = name.trim() || 'Host';
    saveName(n);
    setBusy(true);
    setError(null);
    try {
      const room = await HostRoom.open<GuestToHost, HostToGuest>(GAME, n, MAX_SEATS - 1, {
        onMembers: m => {
          setMembers(m);
          // Keep the AI fill within the free seats
          setAiSeats(a => Math.min(a, MAX_SEATS - 1 - m.length));
        },
        onMessage: (from, body) => {
          const g = game.current;
          const seatId = seatOfPeer.current.get(from.peerId);
          if (!g || !seatId || body.type !== 'action') return;
          const action = body.action;
          if (action.type === 'NEXT_HAND' || action.type === 'START_HAND') return; // host only
          // Never trust the seat named in the message: act for the sender's own seat
          const next = g.dispatch({ ...action, playerId: seatId } as SabaccAction);
          pushViews(next.error ? { peerId: from.peerId, message: next.error } : undefined);
        },
        onLeave: m => {
          const seatId = seatOfPeer.current.get(m.peerId);
          seatOfPeer.current.delete(m.peerId);
          if (game.current && seatId) {
            game.current.convertToAI(seatId, 'medium');
            setNotice(`${m.name} left. The AI is playing their seat.`);
            pushViews();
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

  // Tell guests about the table settings while in the lobby
  useEffect(() => {
    if (role === 'host' && !view) hostRoom.current?.broadcast({ type: 'lobby', handsPerMatch, aiSeats });
  }, [role, view, handsPerMatch, aiSeats, members]);

  const startHostedMatch = () => {
    const room = hostRoom.current;
    if (!room) return;
    const guests = room.members();
    const seats: SeatSetup[] = [
      { name: hostName, isAI: false },
      ...guests.map(m => ({ name: m.name, isAI: false })),
      ...Array.from({ length: aiSeats }, (_, i) => ({ name: SABACC_OPPONENTS[i].name, isAI: true, aiDifficulty })),
    ];
    const g = new SabaccGame(seats, { handsPerMatch });
    game.current = g;
    seatOfPeer.current = new Map(guests.map((m, i) => [m.peerId, `player-${i + 1}`]));
    room.setAccepting(false);
    for (const [peerId, seatId] of seatOfPeer.current) room.send(peerId, { type: 'start', seatId });
    setMySeat(HOST_ID);
    setNotice(null);
    pushViews();
  };

  // The host runs the AI seats. This keeps going even if the host switches screens,
  // because the other players are waiting on it.
  useEffect(() => {
    const g = game.current;
    if (role !== 'host' || !g || !g.isAITurn()) return;
    const t = setTimeout(() => { g.processAITurn(); pushViews(); }, AI_DELAY_MS);
    return () => clearTimeout(t);
  }, [role, tick, pushViews]);

  const hostDispatch = useCallback((action: SabaccAction) => {
    const g = game.current;
    if (!g) return;
    g.dispatch(action);
    pushViews();
  }, [pushViews]);

  const backToLobby = () => {
    game.current = null;
    seatOfPeer.current.clear();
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
        onMembers: (h, m) => { setHostName(h); setMembers(m); },
        onMessage: body => {
          if (body.type === 'lobby') { setHandsPerMatch(body.handsPerMatch); setAiSeats(body.aiSeats); setView(null); }
          else if (body.type === 'start') setMySeat(body.seatId);
          else if (body.type === 'view') setView(body.view);
          else if (body.type === 'error') setView(v => (v ? { ...v, error: body.message } : v));
        },
        onClosed: reason => {
          guestRoom.current = null;
          setRole('none');
          setView(null);
          setMembers([]);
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

  const guestDispatch = useCallback((action: SabaccAction) => {
    guestRoom.current?.send({ type: 'action', action });
  }, []);

  // ---------------- leaving ----------------

  const leave = useCallback(() => {
    hostRoom.current?.close();
    guestRoom.current?.close();
    hostRoom.current = null;
    guestRoom.current = null;
    game.current = null;
    seatOfPeer.current.clear();
    setRole('none');
    setView(null);
    setMembers([]);
    setCode('');
  }, []);

  // Close the connection if this screen is discarded
  useEffect(() => () => { hostRoom.current?.close(); guestRoom.current?.close(); }, []);

  const exit = () => { leave(); onExit(); };

  // ---------------- screens ----------------

  if (view) {
    const humans = members.length + 1;
    return (
      <SabaccMatch
        view={view}
        myId={mySeat}
        dispatch={role === 'host' ? hostDispatch : guestDispatch}
        onExit={exit}
        onOpenRules={onOpenRules}
        canControlMatch={role === 'host'}
        onPlayAgain={role === 'host' ? startHostedMatch : undefined}
        onChangeSettings={role === 'host' ? backToLobby : undefined}
        status={(
          <Tooltip content={notice ?? `Online room ${code}`} relationship="description">
            <span className={styles.status}><People20Regular /> Room {code} · {humans} online{notice ? ' · a seat is AI-controlled' : ''}</span>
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
        eyebrow="Corellian Spike Sabacc · online"
        title="Play Sabacc with friends"
        lead="Host a table and share the room code, or join a friend's table. Up to six players; the host can fill empty seats with AI. Your hand is only ever sent to your own browser."
        accent="#ffcc47"
        footer={(
          <>
            <Button size="large" appearance="subtle" className={styles.cta} icon={<Book20Regular />} onClick={onOpenRules}>How to play</Button>
            <Button size="large" appearance="subtle" className={styles.cta} icon={<Home20Regular />} onClick={onExit}>Back</Button>
          </>
        )}
      >
        <SetupSection title="Your name">{nameField}</SetupSection>
        <SetupSection title="Host a table">
          <div className={styles.row}>
            <Button appearance="primary" size="large" className={styles.cta} disabled={busy} onClick={createRoom} icon={<ArrowRight24Regular />} iconPosition="after">Create room</Button>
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

  // Lobby (host or guest)
  const freeSeats = MAX_SEATS - 1 - members.length;
  const seatCount = 1 + members.length + aiSeats;
  return (
    <SetupScreen
      eyebrow="Corellian Spike Sabacc · online lobby"
      title={role === 'host' ? 'Your table is open' : `${hostName || 'The host'}'s table`}
      lead={role === 'host'
        ? 'Share this room code. Friends choose Sabacc → Multiplayer → Join and type it in.'
        : 'You are seated. The host will start the match when everyone is here.'}
      accent="#ffcc47"
      footer={(
        <>
          {role === 'host' && (
            <Button appearance="primary" size="large" className={styles.cta} disabled={seatCount < 2} onClick={startHostedMatch} icon={<ArrowRight24Regular />} iconPosition="after">
              Deal the first hand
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

      <SetupSection title={`Players (${seatCount} of ${MAX_SEATS})`}>
        <div className={styles.seats}>
          <div className={styles.seat}><Text weight="semibold">{hostName}</Text><Badge appearance="tint" color="warning">Host</Badge>{role === 'host' && <Text size={200}>you</Text>}</div>
          {members.map(m => (
            <div key={m.peerId} className={styles.seat}>
              <Text weight="semibold">{m.name}</Text>
              {role === 'guest' && m.peerId === guestRoom.current?.myPeerId && <Text size={200}>you</Text>}
            </div>
          ))}
          {Array.from({ length: aiSeats }, (_, i) => (
            <div key={`ai-${i}`} className={styles.seat}><Text>{SABACC_OPPONENTS[i].name}</Text><Badge appearance="tint">AI</Badge></div>
          ))}
          {seatCount < 2 && <Text size={300}>Waiting for at least one more player, or add an AI seat.</Text>}
        </div>
      </SetupSection>

      {role === 'host' ? (
        <>
          <SetupSection title="AI players in empty seats">
            <OptionPills
              label="AI players"
              value={Math.min(aiSeats, freeSeats)}
              onChange={setAiSeats}
              options={Array.from({ length: freeSeats + 1 }, (_, n) => ({ value: n, label: String(n), hint: n === 0 ? 'Humans only' : undefined }))}
            />
          </SetupSection>
          {aiSeats > 0 && (
            <SetupSection title="AI rank">
              <RankPicker value={aiDifficulty} onChange={setAiDifficulty} />
            </SetupSection>
          )}
          <SetupSection title="Match length">
            <OptionPills
              label="Match length"
              value={handsPerMatch}
              onChange={setHandsPerMatch}
              options={[
                { value: 5, label: '5', hint: 'hands' },
                { value: 10, label: '10', hint: 'hands' },
                { value: null, label: 'All in', hint: 'Until one player has every credit' },
              ]}
            />
          </SetupSection>
        </>
      ) : (
        <Text size={400}>Match: {handsPerMatch === null ? 'all in' : `${handsPerMatch} hands`}{aiSeats > 0 ? ` · ${aiSeats} AI player${aiSeats === 1 ? '' : 's'}` : ''}</Text>
      )}
      {notice && <Text>{notice}</Text>}
    </SetupScreen>
  );
};

export default SabaccOnline;
