// Online Pazaak over PeerJS, on the same host-authoritative room (src/utils/peerRoom.ts) as
// Sabacc and Dejarik: 6-character room codes, heartbeats, and one guest per table.
// The host runs the authoritative PazaakGame; the guest sends requests and receives state.

import {
  createContext,
  useContext,
  useState,
  useCallback,
  useMemo,
  type ReactNode,
  useRef,
  useLayoutEffect,
  useEffect,
} from 'react';
import { HostRoom, GuestRoom, normaliseCode } from '../utils/peerRoom';
import { useNotifications } from '../hooks/useNotifications';
import type { GameState } from '../games/pazaak/types';
import { PazaakGame } from '../games/pazaak/gameLogic';
import { multiplayerInitialState } from './multiplayerState';

const GAME = 'pazaak';

/** Messages exchanged inside the room. Player names identify seats. */
export type PeerMessage =
  // Guest -> Host: request to perform an action
  | { type: 'CLIENT_ACTION'; action: Record<string, unknown>; timestamp: number }
  // Host -> Guest: authoritative state snapshot
  | { type: 'GAME_STATE_SYNC'; gameState: Record<string, unknown>; version: number; timestamp: number }
  | { type: 'PLAYER_LIST_SYNC'; players: string[]; timestamp: number }
  | { type: 'GAME_START'; timestamp: number }
  | { type: 'PLAYER_READY'; ready: boolean; playerId: string; timestamp: number }
  | { type: 'SIDE_DECK_SELECTED'; cardIds: string[]; playerId: string; timestamp: number }
  // Host -> All: start a completely new game within the same room (back to side deck selection)
  | { type: 'NEW_GAME'; timestamp: number };

type StageStatus = { ready: boolean; sideDecksSelected: boolean; gameReady: boolean };
const NOT_STARTED: StageStatus = { ready: false, sideDecksSelected: false, gameReady: false };

export interface MultiplayerState {
  isConnected: boolean;
  isHost: boolean;
  /** The 6-character room code */
  roomId: string | null;
  peerId: string | null;

  playerName: string;
  connectedPlayers: string[];
  playersReady: Map<string, boolean>;

  gameState: GameState | null;
  gamePhase: string;
  playerSideDecks: Map<string, string[]>; // <playerName, cardIds>
  playerStageStatus: Map<string, StageStatus>;
  lastSyncTimestamp: number;
}

export interface MultiplayerContextValue {
  state: MultiplayerState;

  createRoom: (playerName: string) => Promise<string>;
  joinRoom: (roomId: string, playerName: string) => Promise<void>;
  leaveRoom: () => void;

  selectSideDeck: (cardIds: string[]) => void;
  sendGameAction: (action: Record<string, unknown>) => void;
  setPlayerReady: (ready: boolean) => void;
  startGame: () => void;
  restartGame: () => void;

  isPlayerReady: (playerId: string) => boolean;
  areAllPlayersReady: () => boolean;
  getPlayerStageStatus: (playerName: string) => StageStatus;
  areAllSideDecksSelected: () => boolean;
  getPlayerCount: () => number;
}

const MultiplayerContext = createContext<MultiplayerContextValue | null>(null);

const initialState: MultiplayerState = multiplayerInitialState;

type HostAction =
  | { type: 'drawCard' }
  | { type: 'useSideCard'; cardId: string; modifier?: 'positive' | 'negative'; magnitude?: number }
  | { type: 'stand' }
  | { type: 'endTurn' }
  | { type: 'nextRound' };

/** Apply one player's action to the host's game. */
function applyAction(game: PazaakGame, playerId: string, action: Partial<HostAction> & { cardId?: string; modifier?: 'positive' | 'negative'; magnitude?: number }) {
  switch (action.type) {
    case 'drawCard': game.dealCard(playerId); break;
    case 'useSideCard': if (action.cardId) game.useSideCard(playerId, action.cardId, action.modifier, action.magnitude); break;
    case 'stand': game.stand(playerId); break;
    case 'endTurn': game.endTurn(playerId); break;
    case 'nextRound': game.startNextRound(); break;
  }
}

export const MultiplayerProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [state, setState] = useState<MultiplayerState>(initialState);
  const stateRef = useRef(state);
  useLayoutEffect(() => { stateRef.current = state; }, [state]);

  const hostRoomRef = useRef<HostRoom<PeerMessage, PeerMessage> | null>(null);
  const guestRoomRef = useRef<GuestRoom<PeerMessage> | null>(null);
  const pazaakGameRef = useRef<PazaakGame | null>(null); // Host authoritative game instance
  const versionRef = useRef(0);

  const { showToast } = useNotifications();

  const sendToAll = (message: PeerMessage) => hostRoomRef.current?.broadcast(message);
  const sendToHost = (message: PeerMessage) => guestRoomRef.current?.send(message);

  const broadcastGameState = useCallback(() => {
    const game = pazaakGameRef.current;
    if (!game) return null;
    const gameState = game.getState();
    versionRef.current += 1;
    sendToAll({ type: 'GAME_STATE_SYNC', gameState: gameState as unknown as Record<string, unknown>, version: versionRef.current, timestamp: Date.now() });
    return gameState;
  }, []);

  /** Process a message. On the host, `from` is the sending guest's name (or the host's own). */
  const handleMessage = useCallback((message: PeerMessage, from?: string) => {
    const currentState = stateRef.current;

    switch (message.type) {
      case 'PLAYER_LIST_SYNC':
        setState(prev => {
          const stages = new Map(prev.playerStageStatus);
          message.players.forEach(p => { if (!stages.has(p)) stages.set(p, NOT_STARTED); });
          return { ...prev, connectedPlayers: message.players, isConnected: true, playerStageStatus: stages };
        });
        break;

      case 'PLAYER_READY': {
        // The host trusts the connection, not the claimed player id
        const playerId = from ?? message.playerId;
        const { ready } = message;
        if (currentState.isHost) sendToAll({ type: 'PLAYER_READY', playerId, ready, timestamp: Date.now() });
        setState(prev => {
          const playersReady = new Map(prev.playersReady);
          playersReady.set(playerId, ready);
          const stages = new Map(prev.playerStageStatus);
          stages.set(playerId, { ...(stages.get(playerId) ?? NOT_STARTED), ready });
          return { ...prev, playersReady, playerStageStatus: stages };
        });
        break;
      }

      case 'GAME_START':
        // Host creates the game now so side deck ids map to its generated side cards
        if (currentState.isHost && !pazaakGameRef.current) pazaakGameRef.current = new PazaakGame(currentState.connectedPlayers);
        setState(prev => ({ ...prev, gamePhase: 'side-deck', playersReady: new Map() }));
        break;

      case 'SIDE_DECK_SELECTED': {
        const playerId = from ?? message.playerId;
        const { cardIds } = message;
        let playing: GameState | null = null;

        if (currentState.isHost) {
          sendToAll({ type: 'SIDE_DECK_SELECTED', playerId, cardIds, timestamp: Date.now() });
          const game = pazaakGameRef.current;
          const playerIndex = currentState.connectedPlayers.indexOf(playerId);
          if (game && playerIndex >= 0) {
            try { game.selectSideCards(`player-${playerIndex}`, cardIds); } catch (e) { console.error('Side deck selection rejected:', e); }
            if (game.getState().gamePhase === 'playing') playing = broadcastGameState();
          }
        }

        setState(prev => {
          const playerSideDecks = new Map(prev.playerSideDecks);
          playerSideDecks.set(playerId, cardIds);
          const stages = new Map(prev.playerStageStatus);
          stages.set(playerId, { ready: true, sideDecksSelected: true, gameReady: false });
          if (playing) {
            prev.connectedPlayers.forEach(p => stages.set(p, { ready: true, sideDecksSelected: true, gameReady: true }));
            return { ...prev, playerSideDecks, playerStageStatus: stages, gameState: playing, gamePhase: 'playing' };
          }
          return { ...prev, playerSideDecks, playerStageStatus: stages };
        });
        break;
      }

      case 'CLIENT_ACTION': {
        const game = pazaakGameRef.current;
        if (!currentState.isHost || !game || !from) break;
        // A guest can only ever act for their own seat, never the host's (player-0)
        const idx = currentState.connectedPlayers.indexOf(from);
        if (idx <= 0) break;
        try {
          applyAction(game, `player-${idx}`, message.action as Partial<HostAction>);
          const gameState = broadcastGameState();
          if (gameState) setState(prev => ({ ...prev, gameState }));
        } catch (e) {
          console.error('Failed to apply client action:', e);
        }
        break;
      }

      case 'GAME_STATE_SYNC':
        if (message.timestamp > currentState.lastSyncTimestamp) {
          setState(prev => ({
            ...prev,
            gameState: message.gameState as unknown as GameState,
            lastSyncTimestamp: message.timestamp,
            gamePhase: 'playing',
          }));
        }
        break;

      case 'NEW_GAME':
        setState(prev => ({
          ...prev,
          gameState: null,
          gamePhase: 'side-deck',
          playerSideDecks: new Map(),
          playersReady: new Map(),
          playerStageStatus: new Map(prev.connectedPlayers.map(p => [p, NOT_STARTED])),
        }));
        break;
    }
  }, [broadcastGameState]);

  const closeRooms = () => {
    hostRoomRef.current?.close();
    guestRoomRef.current?.close();
    hostRoomRef.current = null;
    guestRoomRef.current = null;
    pazaakGameRef.current = null;
  };

  const createRoom = useCallback(async (playerName: string): Promise<string> => {
    closeRooms();
    try {
      const room = await HostRoom.open<PeerMessage, PeerMessage>(GAME, playerName, 1, {
        onMembers: members => {
          const current = stateRef.current;
          for (const m of members) {
            if (current.connectedPlayers.includes(m.name)) {
              if (m.name === current.playerName) room.kick(m.peerId, `${m.name} is already at this table. Pick another name.`);
              continue;
            }
            const players = [...current.connectedPlayers, m.name];
            setState(prev => ({
              ...prev,
              connectedPlayers: players,
              playerStageStatus: new Map(prev.playerStageStatus).set(m.name, NOT_STARTED),
            }));
            stateRef.current = { ...current, connectedPlayers: players };
            room.broadcast({ type: 'PLAYER_LIST_SYNC', players, timestamp: Date.now() });
            showToast({ type: 'info', title: 'Player Joined', message: `${m.name} has joined the game` });
          }
        },
        onMessage: (from, body) => handleMessage(body, from.name),
        onLeave: member => {
          const current = stateRef.current;
          if (!current.connectedPlayers.includes(member.name)) return;
          const players = current.connectedPlayers.filter(p => p !== member.name);
          // A game in progress cannot continue without the opponent: reopen the lobby
          pazaakGameRef.current = null;
          room.setAccepting(true);
          setState(prev => {
            const playersReady = new Map(prev.playersReady); playersReady.delete(member.name);
            const playerSideDecks = new Map(prev.playerSideDecks); playerSideDecks.delete(member.name);
            const stages = new Map(prev.playerStageStatus); stages.delete(member.name);
            return { ...prev, connectedPlayers: players, playersReady, playerSideDecks, playerStageStatus: stages, gameState: null, gamePhase: 'menu' };
          });
          room.broadcast({ type: 'PLAYER_LIST_SYNC', players, timestamp: Date.now() });
          showToast({ type: 'warning', title: 'Player Left', message: `${member.name} has left the game` });
        },
      });
      hostRoomRef.current = room;
      versionRef.current = 0;
      setState({
        ...initialState,
        isHost: true,
        roomId: room.code,
        peerId: 'host',
        playerName,
        isConnected: true,
        connectedPlayers: [playerName],
        playerStageStatus: new Map([[playerName, NOT_STARTED]]),
      });
      return room.code;
    } catch (error) {
      showToast({ type: 'error', title: 'Connection Error', message: (error as Error).message });
      throw error;
    }
  }, [handleMessage, showToast]);

  const joinRoom = useCallback(async (roomId: string, playerName: string) => {
    closeRooms();
    const code = normaliseCode(roomId);
    try {
      const room = await GuestRoom.join<PeerMessage, PeerMessage>(GAME, code, playerName, {
        onMembers: () => { /* the host sends PLAYER_LIST_SYNC with the seat order */ },
        onMessage: body => handleMessage(body),
        onClosed: reason => {
          guestRoomRef.current = null;
          setState(initialState);
          showToast({ type: 'warning', title: 'Disconnected', message: reason });
        },
      });
      guestRoomRef.current = room;
      setState({
        ...initialState,
        isHost: false,
        roomId: code,
        peerId: room.myPeerId,
        playerName,
        isConnected: false, // becomes true on PLAYER_LIST_SYNC
      });
    } catch (error) {
      showToast({ type: 'error', title: 'Connection Error', message: (error as Error).message });
      throw error;
    }
  }, [handleMessage, showToast]);

  const leaveRoom = useCallback(() => {
    closeRooms();
    setState(initialState);
  }, []);

  useEffect(() => () => closeRooms(), []);

  const setPlayerReady = useCallback((ready: boolean) => {
    const { isHost, playerName } = stateRef.current;
    if (!playerName) return;
    const message: PeerMessage = { type: 'PLAYER_READY', ready, playerId: playerName, timestamp: Date.now() };
    if (isHost) handleMessage(message, playerName);
    else sendToHost(message);
  }, [handleMessage]);

  const startGame = useCallback(() => {
    if (!stateRef.current.isHost || !hostRoomRef.current) return;
    hostRoomRef.current.setAccepting(false);
    const message: PeerMessage = { type: 'GAME_START', timestamp: Date.now() };
    sendToAll(message);
    handleMessage(message);
  }, [handleMessage]);

  const restartGame = useCallback(() => {
    const { isHost, connectedPlayers } = stateRef.current;
    if (!isHost || !hostRoomRef.current) return;
    pazaakGameRef.current = new PazaakGame(connectedPlayers);
    const message: PeerMessage = { type: 'NEW_GAME', timestamp: Date.now() };
    sendToAll(message);
    handleMessage(message);
  }, [handleMessage]);

  const selectSideDeck = useCallback((cardIds: string[]) => {
    const { isHost, playerName } = stateRef.current;
    if (!playerName) return;
    const message: PeerMessage = { type: 'SIDE_DECK_SELECTED', playerId: playerName, cardIds, timestamp: Date.now() };
    if (isHost) handleMessage(message, playerName);
    else sendToHost(message);
  }, [handleMessage]);

  const sendGameAction = useCallback((action: Record<string, unknown>) => {
    if (stateRef.current.isHost) {
      const game = pazaakGameRef.current;
      if (!game) return;
      try {
        applyAction(game, 'player-0', action as Partial<HostAction>);
        const gameState = broadcastGameState();
        if (gameState) setState(prev => ({ ...prev, gameState }));
      } catch (e) {
        console.error('Host failed to process action:', e);
      }
    } else {
      sendToHost({ type: 'CLIENT_ACTION', action, timestamp: Date.now() });
    }
  }, [broadcastGameState]);

  const value = useMemo<MultiplayerContextValue>(() => ({
    state,
    createRoom,
    joinRoom,
    leaveRoom,
    setPlayerReady,
    startGame,
    restartGame,
    selectSideDeck,
    sendGameAction,
    isPlayerReady: (playerId: string) => state.playersReady.get(playerId) || false,
    areAllPlayersReady: () => state.connectedPlayers.length >= 2 && state.connectedPlayers.every(p => state.playersReady.get(p)),
    getPlayerStageStatus: (playerName: string) => state.playerStageStatus.get(playerName) ?? NOT_STARTED,
    areAllSideDecksSelected: () => state.connectedPlayers.length >= 2 && state.connectedPlayers.every(p => state.playerSideDecks.has(p)),
    getPlayerCount: () => state.connectedPlayers.length,
  }), [state, createRoom, joinRoom, leaveRoom, setPlayerReady, startGame, restartGame, selectSideDeck, sendGameAction]);

  return <MultiplayerContext.Provider value={value}>{children}</MultiplayerContext.Provider>;
};

export const useMultiplayer = (): MultiplayerContextValue => {
  const context = useContext(MultiplayerContext);
  if (!context) throw new Error('useMultiplayer must be used within a MultiplayerProvider');
  return context;
};
