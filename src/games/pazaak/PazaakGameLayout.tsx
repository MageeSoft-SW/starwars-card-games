import React, { useState, useCallback, useEffect } from 'react';
import {
  Card,
  CardHeader,
  Text,
  Button,
  Badge,
  Title3,
  makeStyles,
  tokens,
  FluentProvider,
  Dialog,
  DialogSurface,
  DialogBody,
  DialogTitle,
  DialogContent,
  DialogActions,
} from '@fluentui/react-components';
import { tableTheme } from '../../theme/appTheme';
import {
  Bot24Regular,
  Person24Regular,
  Group24Regular,
} from '@fluentui/react-icons';
import { PazaakGame } from './gameLogic';
import PazaakCardComponent from '../../components/PazaakCard';
import SideDeckSelection from './SideDeckSelection';
import DualCardSelection from '../../components/DualCardSelection';
import { useMultiplayer } from '../../contexts/MultiplayerContext';
import RoundHistory from '../../components/RoundHistory';
import type { GameState } from './types';
import ActionLog from '../../components/ActionLog';
import ResultBanner from '../../components/ResultBanner';
import { BustIcon, DroidIcon, ThinkingIcon, VictoryIcon, VoidIcon } from '../../components/icons/GameIcons';
import { sfx } from '../../audio/sfx';
import { useNewEntries } from '../../audio/useNewEntries';
import { BoardSlot, CardBack, DeckStack, FLUID_TYPE, GameCard, SetMarkers, TableSurface } from '../../components/svg';

// Fluid card sizes: bounded by both viewport width and height so the table fits any screen
const BOARD_CARD_W = 'clamp(52px, min(5.6vw, 9.2vh), 170px)';
const HAND_CARD_W = 'clamp(60px, min(6.4vw, 11vh), 190px)';
const OPP_HAND_CARD_W = 'clamp(40px, min(4vw, 7vh), 120px)';

// Inline style (not className): FluentProvider copies its className onto portal nodes
const TABLE_THEME_STYLE: React.CSSProperties = { height: '100%', width: '100%', backgroundColor: 'transparent' };

const useStyles = makeStyles({
  tableContainer: {
    ...FLUID_TYPE,
    position: 'relative',
    backgroundColor: '#05090f',
    color: tokens.colorNeutralForeground1,
  },
  gameContainer: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    width: '100%',
    backgroundColor: tokens.colorNeutralBackground1,
    overflow: 'hidden',
  },
  sessionIndicator: {
    position: 'fixed',
    top: tokens.spacingVerticalL,
    right: tokens.spacingVerticalL,
    zIndex: 1000,
    padding: tokens.spacingVerticalS,
    backgroundColor: tokens.colorBrandBackground,
    borderRadius: tokens.borderRadiusLarge,
    border: `2px solid ${tokens.colorBrandStroke1}`,
    boxShadow: tokens.shadow16,
  },
  sessionInfo: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalXS,
    alignItems: 'center',
  },
  gameBoard: {
    flex: 1,
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) minmax(240px, 19vw) minmax(0, 1fr)',
    gridTemplateRows: 'minmax(0, 1fr)',
    gap: 'clamp(8px, 1vw, 28px)',
    padding: 'clamp(8px, 1vw, 28px)',
    height: '100%',
    boxSizing: 'border-box',
    position: 'relative',
    zIndex: 1,
    width: '100%',
    overflow: 'hidden',
    maxWidth: '2600px',
    margin: '0 auto',
  },
  playerArea: {
    gridColumn: '1',
    gridRow: '1',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'safe center',
    gap: 'clamp(10px, 1.6vh, 36px)',
    backgroundColor: 'rgba(12, 22, 36, 0.62)',
    backdropFilter: 'blur(6px)',
    border: '1px solid rgba(127, 216, 255, 0.22)',
    borderRadius: tokens.borderRadiusXLarge,
    padding: 'clamp(12px, 1.4vw, 36px)',
    overflowY: 'auto',
  // Ensure absolutely positioned badges (turn / status) anchor correctly even when not active
  position: 'relative',
  },
  centerArea: {
    gridColumn: '2',
    gridRow: '1',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'safe center',
    alignItems: 'center',
    gap: 'clamp(10px, 1.4vh, 28px)',
    backgroundColor: 'rgba(12, 22, 36, 0.5)',
    backdropFilter: 'blur(6px)',
    border: '1px solid rgba(127, 216, 255, 0.18)',
    borderRadius: tokens.borderRadiusXLarge,
    padding: tokens.spacingVerticalL,
    maxHeight: '100%',
    overflowY: 'auto',
    overflowX: 'hidden',
  },
  primaryActions: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalXS,
    justifyContent: 'flex-start',
    width: '100%',
    maxWidth: 'clamp(180px, 13vw, 400px)',
  },
  secondaryActions: {
    display: 'flex',
    flexDirection: 'row',
    gap: tokens.spacingHorizontalS,
    justifyContent: 'center',
    width: '100%',
  },
  opponentArea: {
    gridColumn: '3',
    gridRow: '1',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'safe center',
    gap: 'clamp(10px, 1.6vh, 36px)',
    backgroundColor: 'rgba(12, 22, 36, 0.62)',
    backdropFilter: 'blur(6px)',
    border: '1px solid rgba(127, 216, 255, 0.22)',
    borderRadius: tokens.borderRadiusXLarge,
    padding: 'clamp(12px, 1.4vw, 36px)',
    overflowY: 'auto',
  position: 'relative',
  },
  playingField: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: tokens.spacingVerticalM,
    backgroundColor: tokens.colorNeutralBackground3,
    border: `2px solid ${tokens.colorNeutralStroke1}`,
    borderRadius: tokens.borderRadiusLarge,
    padding: tokens.spacingVerticalXL,
    overflow: 'auto',
    minHeight: '400px',
  },
  gameTable: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: tokens.spacingVerticalL,
    width: '100%',
    maxWidth: '800px',
  },
  playerGameArea: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: tokens.spacingVerticalM,
    width: '100%',
  },
  cardSequence: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, auto)',
    gridTemplateRows: 'repeat(3, auto)',
    gap: 'clamp(4px, 0.6vw, 16px)',
    padding: 'clamp(6px, 0.8vw, 20px)',
    backgroundColor: 'rgba(3, 8, 14, 0.45)',
    borderRadius: tokens.borderRadiusXLarge,
    border: '1px solid rgba(127, 216, 255, 0.15)',
    justifyItems: 'center',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playerHand: {
    display: 'flex',
    gap: 'clamp(6px, 0.8vw, 20px)',
    justifyContent: 'center',
    marginTop: tokens.spacingVerticalXS,
  },
  scoreDisplay: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalM,
  },
  rightSidebar: {
    gridColumn: '3',
    gridRow: '1 / 3',
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalM,
    padding: tokens.spacingVerticalM,
    overflow: 'hidden',
  },
  playerSection: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalS,
    backgroundColor: tokens.colorNeutralBackground2,
    border: `1px solid ${tokens.colorNeutralStroke1}`,
    borderRadius: tokens.borderRadiusLarge,
    padding: tokens.spacingVerticalM,
    minHeight: '280px',
  },
  playerInfo: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: tokens.spacingVerticalXS,
    marginBottom: tokens.spacingVerticalS,
  },
  playerName: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalS,
  },
  cardGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(60px, 1fr))',
    gap: tokens.spacingHorizontalXS,
    width: '100%',
    minHeight: '100px',
  },
  sideCards: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, 1fr)',
    gap: tokens.spacingHorizontalXS,
    width: '100%',
    maxHeight: '200px',
    overflow: 'auto',
  },
  hiddenCard: {
  width: '80px',
  height: '110px',
    backgroundColor: tokens.colorNeutralBackground6,
    border: `2px solid ${tokens.colorNeutralStroke2}`,
    borderRadius: tokens.borderRadiusMedium,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  roundIndicators: {
    display: 'flex',
    gap: tokens.spacingHorizontalS,
    marginTop: tokens.spacingVerticalS,
  },
  roundIndicator: {
    width: '20px',
    height: '20px',
    borderRadius: '50%',
    border: `2px solid ${tokens.colorNeutralStroke2}`,
    backgroundColor: tokens.colorNeutralBackground1,
  },
  roundWon: {
    backgroundColor: tokens.colorPaletteGreenBackground3,
    border: `2px solid ${tokens.colorPaletteGreenBorder2}`,
  },
  opponentSideCards: {
    display: 'flex',
    gap: 'clamp(4px, 0.6vw, 16px)',
    marginTop: tokens.spacingVerticalXS,
    justifyContent: 'center',
  },
  opponentSideCard: {
  width: '80px',
  height: '110px',
    backgroundColor: tokens.colorNeutralBackground6,
    border: `2px solid ${tokens.colorNeutralStroke2}`,
    borderRadius: tokens.borderRadiusMedium,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  usedOpponentCard: {
    opacity: 0.9,
    backgroundColor: tokens.colorPaletteGreenBackground2,
    border: `2px solid ${tokens.colorPaletteGreenBorder2}`,
  },
  deckCard: {
    width: '100px',
    height: '140px',
    backgroundColor: tokens.colorBrandBackground,
    border: `2px solid ${tokens.colorBrandStroke1}`,
    borderRadius: tokens.borderRadiusMedium,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    transition: 'transform 0.2s ease',
    ':hover': {
      transform: 'scale(1.05)',
    },
  },
  deckCardDisabled: {
    width: '100px',
    height: '140px',
    backgroundColor: tokens.colorBrandBackground,
    border: `2px solid ${tokens.colorBrandStroke1}`,
    borderRadius: tokens.borderRadiusMedium,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'not-allowed',
    opacity: 0.6,
  },
  deckCardIcon: {
    fontSize: '32px',
    color: 'white',
  },
  deckArea: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: tokens.spacingVerticalXS,
    marginBottom: tokens.spacingVerticalL,
  },
  centerActions: {
    display: 'flex',
    gap: tokens.spacingHorizontalM,
    marginTop: tokens.spacingVerticalM,
  },
  scoreBadge: {
    fontSize: tokens.fontSizeBase300,
    fontWeight: tokens.fontWeightSemibold,
  },
  actionButton: {
    width: '100%',
    minHeight: 'clamp(36px, 2.6vw, 72px)',
    fontSize: 'clamp(14px, 0.95vw, 26px)',
    fontWeight: tokens.fontWeightSemibold,
  },
  bigScore: {
    fontFamily: '"Orbitron", system-ui, sans-serif',
    fontWeight: 800,
    fontSize: 'clamp(28px, 2.6vw, 72px)',
    lineHeight: 1,
    minWidth: '2ch',
    textAlign: 'center',
    padding: '0.15em 0.35em',
    borderRadius: '0.25em',
    border: '1px solid rgba(127, 216, 255, 0.35)',
    backgroundColor: 'rgba(3, 8, 14, 0.6)',
    color: '#cfe8ff',
    textShadow: '0 0 12px rgba(90, 180, 255, 0.7)',
  },
  bigScore20: {
    color: '#b9ffd6',
    border: '1px solid rgba(79, 227, 154, 0.7)',
    textShadow: '0 0 14px rgba(79, 227, 154, 0.9)',
  },
  bigScoreBust: {
    color: '#ffd0d0',
    border: '1px solid rgba(255, 98, 98, 0.7)',
    textShadow: '0 0 14px rgba(255, 98, 98, 0.9)',
  },
  seatName: {
    fontSize: 'clamp(18px, 1.4vw, 38px)',
    fontWeight: tokens.fontWeightSemibold,
  },
  sectionLabel: {
    fontSize: 'clamp(13px, 0.85vw, 22px)',
    fontWeight: tokens.fontWeightSemibold,
    color: tokens.colorNeutralForeground2,
    textAlign: 'center',
    letterSpacing: '0.04em',
    textTransform: 'uppercase',
    margin: 0,
  },
  gameStatus: {
    textAlign: 'center',
    padding: tokens.spacingVerticalM,
  },
  sidebarCard: {
    padding: tokens.spacingVerticalM,
  },
  sideCardsSection: {
    marginTop: tokens.spacingVerticalS,
  },
  deckAreaStyle: {
    cursor: 'default',
    opacity: 0.6,
  },
  winnerText: {
    display: 'block',
    margin: `${tokens.spacingVerticalM} 0`,
  },
  centerInfo: {
    textAlign: 'center',
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalXS,
    padding: tokens.spacingVerticalM,
    backgroundColor: tokens.colorNeutralBackground2,
    borderRadius: tokens.borderRadiusMedium,
    border: `1px solid ${tokens.colorNeutralStroke2}`,
    width: '100%',
    maxWidth: 'clamp(240px, 16vw, 480px)',
    boxSizing: 'border-box',
  },
  compactHistory: {
    marginTop: tokens.spacingVerticalM,
    width: '100%',
    maxWidth: '280px',
  },
  aiThinking: {
    color: tokens.colorBrandForeground1,
    backgroundColor: tokens.colorNeutralBackground2,
    padding: tokens.spacingVerticalS,
    borderRadius: tokens.borderRadiusMedium,
    border: `1px solid ${tokens.colorBrandStroke1}`,
    textAlign: 'center',
    animation: 'pulse 1.5s ease-in-out infinite',
  },
  noCardsText: {
    color: tokens.colorNeutralForeground3,
  },
  gameOverOverlay: {
    position: 'absolute',
    inset: 0,
    zIndex: 1000,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(2, 5, 10, 0.6)',
    backdropFilter: 'blur(3px)',
  },
  gameOverCard: {
    padding: 'clamp(20px, 2vw, 48px)',
    textAlign: 'center',
    minWidth: 'clamp(300px, 24vw, 640px)',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: tokens.spacingVerticalM,
  },
  playAgainButton: {
    marginTop: tokens.spacingVerticalM,
  },
  newGameActions: {
    display: 'flex',
    gap: tokens.spacingHorizontalM,
    justifyContent: 'center',
    marginTop: tokens.spacingVerticalM,
  },
  hotkeyLegend: {
    marginBottom: tokens.spacingVerticalS,
    backgroundColor: tokens.colorNeutralBackground2,
    padding: tokens.spacingVerticalXS,
    borderRadius: tokens.borderRadiusSmall,
    border: `1px solid ${tokens.colorNeutralStroke2}`,
    textAlign: 'center',
  },
  selectionContainer: {
    height: '100%',
    minHeight: 0,
  },
  menuContainer: {
    padding: tokens.spacingVerticalXL,
    maxWidth: '600px',
    margin: '0 auto',
  },
  menuCardContent: {
    padding: tokens.spacingVerticalM,
  },
  menuActions: {
    display: 'flex',
    gap: tokens.spacingHorizontalM,
    justifyContent: 'center',
  },
  menuDivider: {
    margin: `${tokens.spacingVerticalL} 0`,
  },
  menuDescription: {
    marginBottom: tokens.spacingVerticalL,
  },
  difficultySection: {
    marginBottom: tokens.spacingVerticalL,
    textAlign: 'center',
  },
  difficultyButtons: {
    display: 'flex',
    gap: tokens.spacingHorizontalS,
    justifyContent: 'center',
    marginTop: tokens.spacingVerticalS,
  },
  gridSlot: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  slotNumber: {
    color: tokens.colorNeutralForeground3,
  },
  aiAction: {
    color: tokens.colorPaletteBlueForeground2,
    backgroundColor: tokens.colorPaletteBlueBackground2,
    padding: tokens.spacingVerticalXS,
    borderRadius: tokens.borderRadiusSmall,
    textAlign: 'center',
    maxWidth: '250px',
    width: '100%',
  },
  // AI action history styles removed - actions now logged to console
  usedCardInfo: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
  },
  activePlayer: {
    boxShadow: '0 0 0 2px rgba(90, 180, 255, 0.85), 0 0 24px rgba(90, 180, 255, 0.35)',
    position: 'relative',
  },
  standingOutline: {
    boxShadow: '0 0 0 2px rgba(79, 227, 154, 0.85), 0 0 20px rgba(79, 227, 154, 0.3)',
  },
  inactivePlayer: {
    opacity: 0.85,
  },
  turnBadge: {
    position: 'absolute',
    top: tokens.spacingVerticalXS,
    left: tokens.spacingHorizontalXS,
    zIndex: 10,
  },
  statusBadge: {
    position: 'absolute',
    top: tokens.spacingVerticalXS,
    right: tokens.spacingHorizontalXS,
    zIndex: 10,
  },
});

interface PazaakGameLayoutProps {
  initialMode?: 'singleplayer' | 'multiplayer';
  /** Navigate to the app-level multiplayer setup screen (host/join). */
  onOpenMultiplayer?: () => void;
  /** Return to the app's main menu. */
  onExit?: () => void;
}

const PazaakGameLayout: React.FC<PazaakGameLayoutProps> = ({ initialMode = 'singleplayer', onExit }) => {
  const styles = useStyles();
  const multiplayer = useMultiplayer();
  const [game, setGame] = useState<PazaakGame | null>(null);
  const [localGameState, setGameState] = useState<GameState | null>(null);
  const [gameMode, setGameMode] = useState<'menu' | 'vsAI' | 'multiplayer'>(
    initialMode === 'multiplayer' ? 'multiplayer' : 'menu'
  );
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium');
  const [endTurnDialogOpen, setEndTurnDialogOpen] = useState(false);
  const [standDialogOpen, setStandDialogOpen] = useState(false);
  const [pendingStandScore, setPendingStandScore] = useState<number | null>(null);
  const [pendingEndTurnScore, setPendingEndTurnScore] = useState<number | null>(null);

  // In a live multiplayer match the host-synced state is authoritative; otherwise use the local engine state
  const gameState: GameState | null =
    multiplayer.state.gamePhase === 'playing' && multiplayer.state.gameState
      ? multiplayer.state.gameState
      : localGameState;

  // ---- Sound: react to game events (the engine itself is silent) ----
  const localPlayerId = multiplayer.state.gamePhase === 'playing'
    ? (multiplayer.state.isHost ? 'player-0' : 'player-1')
    : gameState?.players.find(p => p.id !== 'ai-player')?.id;

  useNewEntries(gameState?.actionHistory, e => `${e.ts}|${e.playerId}|${e.action}|${e.detail ?? ''}|${e.scoreAfter ?? ''}`, e => {
    switch (e.action) {
      case 'draw': sfx.cardDraw(); break;
      case 'side':
        sfx.sideCard();
        if (e.playerId === 'ai-player') sfx.droid();
        break;
      case 'stand': sfx.stand(); break;
      case 'endTurn': sfx.endTurn(); break;
      case 'bust': sfx.bust(); break;
      case 'autoStand':
      case 'fullBoard': sfx.perfect(); break;
    }
  });

  useNewEntries(gameState?.roundResults, r => `${r.roundNumber}|${JSON.stringify(r.playerScores)}|${r.winnerId ?? 'void'}`, r => {
    if (r.isVoid) sfx.voided();
    else if (r.winnerId === localPlayerId) sfx.win();
    else sfx.lose();
  });

  const prevTurnRef = React.useRef<string | undefined>(undefined);
  const currentTurnId = gameState?.gamePhase === 'playing' ? gameState.players[gameState.currentPlayerIndex]?.id : undefined;
  useEffect(() => {
    if (currentTurnId && currentTurnId === localPlayerId && prevTurnRef.current && prevTurnRef.current !== localPlayerId) {
      sfx.yourTurn();
    }
    prevTurnRef.current = currentTurnId;
  }, [currentTurnId, localPlayerId]);

  // Auto-process AI turns when it's the AI's turn
  useEffect(() => {
    if (!game || !gameState) return;

    if (game.isAITurn() && gameState.gamePhase === 'playing') {
      const timeoutId = setTimeout(() => {
        const aiState = game.processAITurn();
        setGameState(aiState);
      }, 2000); // Increased to 2 seconds for better UX

      return () => clearTimeout(timeoutId);
    }
  }, [game, gameState]);

  const mapCardVariantForDisplay = (card: { isMainDeck: boolean; variant?: string; value: number }): 'positive' | 'negative' | 'dual' | 'flip_2_4' | 'flip_3_6' | 'double' | 'tiebreaker' | 'variable' | undefined => {
    if (card.isMainDeck) return undefined;

    // For effect cards created from side cards, map back to appropriate display variant
    if (card.variant === 'side') {
      return card.value > 0 ? 'positive' : 'negative';
    }

    return card.variant as 'positive' | 'negative' | 'dual' | 'flip_2_4' | 'flip_3_6' | 'double' | 'tiebreaker' | 'variable' | undefined;
  };

  const handleStartVsAI = useCallback(() => {
    const newGame = new PazaakGame(['Player'], difficulty);
    setGame(newGame);
    setGameState(newGame.getState());
    setGameMode('vsAI');
  }, [difficulty]);


  // Leaving a multiplayer screen should go back to the app menu, not the vs-AI menu
  const exitMultiplayer = useCallback(() => {
    if (onExit) {
      onExit();
    } else {
      setGameMode('menu');
    }
  }, [onExit]);

  const handleSideCardsSelected = useCallback((selectedCardIds: string[]) => {
    if (game && gameState) {
      const humanPlayer = gameState.players.find(p => p.id !== 'ai-player') || gameState.players[0];
      const newState = game.selectSideCards(humanPlayer.id, selectedCardIds);
      setGameState(newState);
    }
  }, [game, gameState]);

  const handleDrawCard = useCallback(() => {
    if (gameMode === 'multiplayer' && multiplayer.state.isConnected) {
      multiplayer.sendGameAction({ type: 'drawCard' });
      return;
    }

    if (game && gameState) {
      const currentPlayer = gameState.players[gameState.currentPlayerIndex];
      if (currentPlayer.id !== 'ai-player') {
        const newState = game.dealCard(currentPlayer.id);
        setGameState(newState);
      }
    }
  }, [game, gameState, gameMode, multiplayer]);

  const handleUseSideCard = useCallback((cardId: string) => {
    console.log('handleUseSideCard called with:', cardId);

    if (gameMode === 'multiplayer' && multiplayer.state.isConnected) {
      multiplayer.sendGameAction({ type: 'useSideCard', cardId });
      return;
    }

    if (game && gameState) {
      const currentPlayer = gameState.players[gameState.currentPlayerIndex];
      console.log('Current player:', currentPlayer.name, 'id:', currentPlayer.id);

      if (currentPlayer.id !== 'ai-player') {
        const sideCard = currentPlayer.dealtSideCards.find(c => c.id === cardId);
        console.log('Side card found:', sideCard);
        console.log('Side card variant:', sideCard?.variant);

        if (sideCard && (sideCard.variant === 'dual' || sideCard.variant === 'tiebreaker' || sideCard.variant === 'variable')) {
          // Dialog will be handled by the DualCardSelection component wrapper
          console.log('Dual card click - dialog will be handled by DualCardSelection component');
        } else {
          // For non-dual cards, use with default positive modifier
          console.log('Using side card directly:', sideCard);
          const newState = game.useSideCard(currentPlayer.id, cardId, 'positive');
          setGameState(newState);
        }
      } else {
        console.log('Not human player turn, ignoring click');
      }
    } else {
      console.log('Game or gameState not available');
    }
  }, [game, gameState, gameMode, multiplayer]);

  const handleDualCardSelection = useCallback((cardId: string, modifier: 'positive' | 'negative', magnitude?: number) => {
    if (gameMode === 'multiplayer' && multiplayer.state.isConnected) {
      multiplayer.sendGameAction({ type: 'useSideCard', cardId, modifier, magnitude });
      return;
    }

    if (game && gameState) {
      const currentPlayer = gameState.players[gameState.currentPlayerIndex];
      if (currentPlayer.id !== 'ai-player') {
        setGameState(game.useSideCard(currentPlayer.id, cardId, modifier, magnitude));
      }
    }
  }, [game, gameState, gameMode, multiplayer]);

  const handleStand = useCallback(() => {
    if (gameMode === 'multiplayer' && multiplayer.state.isConnected) {
      multiplayer.sendGameAction({ type: 'stand' });
      return;
    }

    if (game && gameState) {
      const currentPlayer = gameState.players[gameState.currentPlayerIndex];
      if (currentPlayer.id !== 'ai-player') {
        if (currentPlayer.score < 18) {
          setPendingStandScore(currentPlayer.score);
          setStandDialogOpen(true);
          return;
        }
        const newState = game.stand(currentPlayer.id);
        setGameState(newState);
      }
    }
  }, [game, gameState, gameMode, multiplayer]);

  const handleEndTurn = useCallback(() => {
    if (gameMode === 'multiplayer' && multiplayer.state.isConnected) {
      multiplayer.sendGameAction({ type: 'endTurn' });
      return;
    }

    if (game && gameState) {
      const currentPlayer = gameState.players[gameState.currentPlayerIndex];
      if (currentPlayer.id !== 'ai-player') {
        if (currentPlayer.score >= 18) {
          setPendingEndTurnScore(currentPlayer.score);
          setEndTurnDialogOpen(true);
          return;
        }
        setGameState(game.endTurn(currentPlayer.id));
      }
    }
  }, [game, gameState, gameMode, multiplayer]);

  const confirmEndTurn = useCallback(() => {
    if (!game || !gameState) return;
    const currentPlayer = gameState.players[gameState.currentPlayerIndex];
    if (currentPlayer.id === 'ai-player') return;
    const newState = game.endTurn(currentPlayer.id);
    setGameState(newState);
    setEndTurnDialogOpen(false);
    setPendingEndTurnScore(null);
  }, [game, gameState]);

  const confirmStand = useCallback(() => {
    if (!game || !gameState) return;
    const currentPlayer = gameState.players[gameState.currentPlayerIndex];
    if (currentPlayer.id === 'ai-player') return;
    const newState = game.stand(currentPlayer.id);
    setGameState(newState);
    setStandDialogOpen(false);
    setPendingStandScore(null);
  }, [game, gameState]);

  const handleNextRound = useCallback(() => {
    if (gameMode === 'multiplayer' && multiplayer.state.isConnected) {
      multiplayer.sendGameAction({ type: 'nextRound' });
      return;
    }

    if (game && gameState) {
      const newState = game.startNextRound();
      setGameState(newState);
    }
  }, [game, gameState, gameMode, multiplayer]);

  // Keyboard hotkeys: D draw, E end turn, S stand, 1-4 use side deck card (simple variants only)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // Avoid when focusing inputs / dialogs
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.getAttribute('contenteditable') === 'true')) return;

      const key = e.key.toLowerCase();

      // Multiplayer context calculations
      if (gameMode === 'multiplayer') {
        const mState = multiplayer.state.gameState;
        if (!mState || multiplayer.state.gamePhase !== 'playing') return;
        const localIndex = multiplayer.state.connectedPlayers.indexOf(multiplayer.state.playerName);
        if (localIndex < 0) return;
        const localPlayer = mState.players[localIndex];
        const isLocalTurn = mState.currentPlayerIndex === localIndex;
        const canDraw = isLocalTurn && !localPlayer.isStanding && !mState.turnHasDrawn && localPlayer.score < 20 && localPlayer.hand.length < 9;
        const canStand = isLocalTurn && !localPlayer.isStanding && mState.turnHasDrawn;
        const canEndTurn = isLocalTurn && !localPlayer.isStanding && mState.turnHasDrawn;
        const canUseSide = (cardIdx: number) => {
          if (!isLocalTurn || localPlayer.isStanding || !mState.turnHasDrawn || mState.turnUsedSideCard) return false;
            const card = localPlayer.dealtSideCards[cardIdx];
            if (!card || card.isUsed) return false;
            // Skip complex cards (dual / tiebreaker / variable) for hotkey to avoid needing modifier dialogs
            if (card.variant === 'dual' || card.variant === 'tiebreaker' || card.variant === 'variable') return false;
            return localPlayer.hand.length < 9;
        };

        switch (key) {
          case 'd':
            if (canDraw) { e.preventDefault(); multiplayer.sendGameAction({ type: 'drawCard' }); }
            break;
          case 'e':
            if (canEndTurn) { e.preventDefault(); multiplayer.sendGameAction({ type: 'endTurn' }); }
            break;
          case 's':
            if (canStand) { e.preventDefault(); multiplayer.sendGameAction({ type: 'stand' }); }
            break;
          case '1':
          case '2':
          case '3':
          case '4': {
            const idx = parseInt(key, 10) - 1;
            if (canUseSide(idx)) {
              e.preventDefault();
              const card = localPlayer.dealtSideCards[idx];
              multiplayer.sendGameAction({ type: 'useSideCard', cardId: card.id });
            }
            break; }
        }
        return; // done multiplayer
      }

      // Singleplayer (vs AI)
      if (!game || !gameState || gameState.gamePhase !== 'playing') return;
      const humanPlayer = gameState.players.find(p => p.id !== 'ai-player') || gameState.players[0];
      const isPlayerTurn = gameState.players[gameState.currentPlayerIndex].id === humanPlayer.id;
      const canDraw = isPlayerTurn && !humanPlayer.isStanding && !gameState.turnHasDrawn && humanPlayer.score < 20 && humanPlayer.hand.length < 9;
      const canStand = isPlayerTurn && !humanPlayer.isStanding && gameState.turnHasDrawn;
      const canEndTurn = isPlayerTurn && !humanPlayer.isStanding && gameState.turnHasDrawn;
      const canUseSide = (cardIdx: number) => {
        if (!isPlayerTurn || humanPlayer.isStanding || !gameState.turnHasDrawn || gameState.turnUsedSideCard) return false;
        const card = humanPlayer.dealtSideCards[cardIdx];
        if (!card || card.isUsed) return false;
        if (card.variant === 'dual' || card.variant === 'tiebreaker' || card.variant === 'variable') return false;
        return humanPlayer.hand.length < 9;
      };
      switch (key) {
        case 'd':
          if (canDraw) { e.preventDefault(); handleDrawCard(); }
          break;
        case 'e':
          if (canEndTurn) { e.preventDefault(); handleEndTurn(); }
          break;
        case 's':
          if (canStand) { e.preventDefault(); handleStand(); }
          break;
        case '1':
        case '2':
        case '3':
        case '4': {
          const idx = parseInt(key, 10) - 1;
          if (canUseSide(idx)) {
            e.preventDefault();
            const card = humanPlayer.dealtSideCards[idx];
            handleUseSideCard(card.id);
          }
          break; }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [game, gameState, gameMode, multiplayer, multiplayer.state.gameState, multiplayer.state.gamePhase, multiplayer.state.connectedPlayers, multiplayer.state.playerName, handleDrawCard, handleEndTurn, handleStand, handleUseSideCard]);

  // Show initial singleplayer menu; allow multiplayer path even before a local game instance exists
  if (gameMode === 'menu' || (gameMode !== 'multiplayer' && !game)) {
    return (
      <div className={styles.gameContainer}>
        <div className={styles.menuContainer}>
          <Card>
            <CardHeader header={<Title3>Pazaak vs AI</Title3>} />
            <div className={styles.menuCardContent}>
              <Text className={styles.menuDescription}>
                Choose how strong the computer plays, then build your side deck.
              </Text>

              {/* Difficulty Selection */}
              <div className={styles.difficultySection}>
                <Text weight="semibold" size={400}>AI Difficulty</Text>
                <div className={styles.difficultyButtons}>
                  <Button
                    appearance={difficulty === 'easy' ? 'primary' : 'secondary'}
                    size="medium"
                    onClick={() => setDifficulty('easy')}
                  >
                    Easy
                  </Button>
                  <Button
                    appearance={difficulty === 'medium' ? 'primary' : 'secondary'}
                    size="medium"
                    onClick={() => setDifficulty('medium')}
                  >
                    Medium
                  </Button>
                  <Button
                    appearance={difficulty === 'hard' ? 'primary' : 'secondary'}
                    size="medium"
                    onClick={() => setDifficulty('hard')}
                  >
                    Hard
                  </Button>
                </div>
                <Text size={200} style={{ marginTop: tokens.spacingVerticalXS, color: tokens.colorNeutralForeground3 }}>
                  {difficulty === 'easy' && 'AI makes more mistakes and uses fewer side cards'}
                  {difficulty === 'medium' && 'Balanced AI with good strategic play'}
                  {difficulty === 'hard' && 'Expert AI with optimal decisions and strategic side card usage'}
                </Text>
              </div>

              <div className={styles.menuActions}>
                <Button
                  appearance="primary"
                  size="large"
                  onClick={handleStartVsAI}
                  icon={<Bot24Regular />}
                >
                  Start game
                </Button>
              </div>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  // Handle multiplayer mode
  if (gameMode === 'multiplayer') {
    console.log('PazaakGameLayout multiplayer mode - state check:', {
      isConnected: multiplayer.state.isConnected,
      gamePhase: multiplayer.state.gamePhase,
      connectedPlayers: multiplayer.state.connectedPlayers,
      isHost: multiplayer.state.isHost,
      hasGameState: !!multiplayer.state.gameState
    });

    // Check if we have an active multiplayer connection
    if (!multiplayer.state.isConnected) {
      console.log('No multiplayer connection - redirecting to error screen');
      return (
        <div className={styles.gameContainer}>
          <div className={styles.menuContainer}>
            <Card>
              <CardHeader header={<Title3>Multiplayer Pazaak</Title3>} />
              <div className={styles.menuCardContent}>
                <Text className={styles.menuDescription}>
                  No active multiplayer connection. Please return to the main menu to create or join a game.
                </Text>
                <div className={styles.menuActions}>
                  <Button
                    appearance="primary"
                    size="large"
                    onClick={exitMultiplayer}
                  >
                    Back to Menu
                  </Button>
                </div>
              </div>
            </Card>
          </div>
        </div>
      );
    }

    // Show waiting for game to start
    if (multiplayer.state.gamePhase === 'waiting' || multiplayer.state.gamePhase === 'menu') {
      return (
        <div className={styles.gameContainer}>
          <div className={styles.menuContainer}>
            <Card>
              <CardHeader header={<Title3>Multiplayer Pazaak</Title3>} />
              <div className={styles.menuCardContent}>
                <Text className={styles.menuDescription}>
                  Waiting for {multiplayer.state.isHost ? 'opponent' : 'host'} to start the game...
                </Text>
                <Text>
                  Room ID: {multiplayer.state.roomId}
                </Text>
                <Text>
                  Players: {multiplayer.state.connectedPlayers.length}/2
                </Text>
                {multiplayer.state.isHost && multiplayer.state.connectedPlayers.length === 2 && (
                  <div className={styles.menuActions}>
                    <Button
                      appearance="primary"
                      size="large"
                      onClick={() => multiplayer.startGame()}
                    >
                      Start Game
                    </Button>
                  </div>
                )}
                <div className={styles.menuActions}>
                  <Button
                    appearance="secondary"
                    size="large"
                    onClick={() => {
                      multiplayer.leaveRoom();
                      exitMultiplayer();
                    }}
                  >
                    Leave Game
                  </Button>
                </div>
              </div>
            </Card>
          </div>
        </div>
      );
    }

    // Show side deck selection if needed (support both naming styles)
    if (multiplayer.state.gamePhase === 'sideDeckSelection' || multiplayer.state.gamePhase === 'side-deck') {
      const playerHasSelected = multiplayer.state.playerSideDecks.has(multiplayer.state.playerName);
      const allSelected = multiplayer.state.connectedPlayers.length >= 2 && multiplayer.state.connectedPlayers.every(p => multiplayer.state.playerSideDecks.has(p));
      if (!playerHasSelected) {
        // For multiplayer, we need to create a mock player with side cards
        const mockPlayer = {
          id: multiplayer.state.peerId || 'player',
          name: multiplayer.state.playerName,
          hand: [],
          sideCards: [], // This will be populated by the component
          selectedSideCards: [],
          dealtSideCards: [],
          score: 0,
          sets: 0,
          isStanding: false
        };

        return (
          <div className={styles.gameContainer}>
            <div className={styles.selectionContainer}>
              <SideDeckSelection
                playerName={multiplayer.state.playerName}
                sideCards={mockPlayer.sideCards}
                onSelectionComplete={(selectedCardIds: string[]) => {
                  // Send authoritative side deck selection to host
                  multiplayer.selectSideDeck(selectedCardIds);
                }}
              />
            </div>
          </div>
        );
      }

      // Waiting for other player to select deck
      if (!allSelected) {
        return (
          <div className={styles.gameContainer}>
            <div className={styles.menuContainer}>
              <Card>
                <CardHeader header={<Title3>Waiting for Opponent</Title3>} />
                <div className={styles.menuCardContent}>
                  <Text className={styles.menuDescription}>
                    Your side deck is selected. Waiting for opponent to select their deck...
                  </Text>
                </div>
              </Card>
            </div>
          </div>
        );
      }
    }

    // If in playing phase and we have authoritative state, render board
    if (multiplayer.state.gamePhase === 'playing') {
      if (!multiplayer.state.gameState) {
        return (
          <div className={styles.gameContainer}>
            <div className={styles.menuContainer}>
              <Card>
                <CardHeader header={<Title3>Initializing Multiplayer Game</Title3>} />
                <div className={styles.menuCardContent}>
                  <Text>Waiting for host to broadcast game state...</Text>
                </div>
              </Card>
            </div>
          </div>
        );
      }
      const mState = multiplayer.state.gameState;
      if (mState.players.some(p => p.id === 'ai-player')) {
        // Fallback to singleplayer rendering below (should not happen in pure PvP)
      } else {
        const players = mState.players;
        const localPlayerIndex = multiplayer.state.connectedPlayers.indexOf(multiplayer.state.playerName);
        const localPlayer = players[localPlayerIndex] || players[0];
        const opponentPlayer = players[(localPlayerIndex === 0 ? 1 : 0)] || players[1];
        const isLocalTurn = mState.currentPlayerIndex === localPlayerIndex;
        const canDrawCard = mState.gamePhase === 'playing' && isLocalTurn && !localPlayer.isStanding && localPlayer.score < 20 && localPlayer.hand.length < 9 && !mState.turnHasDrawn;
        // Official rule: you may Stand only after you've drawn a main deck card this turn
        const canStand = mState.gamePhase === 'playing' && isLocalTurn && !localPlayer.isStanding && mState.turnHasDrawn;
        const canUseSideCard = mState.gamePhase === 'playing' && isLocalTurn && !localPlayer.isStanding && mState.turnHasDrawn && !mState.turnUsedSideCard && localPlayer.dealtSideCards.some(c => !c.isUsed) && localPlayer.hand.length < 9;
        const canEndTurn = mState.gamePhase === 'playing' && isLocalTurn && !localPlayer.isStanding && mState.turnHasDrawn;
        const mapVar = (card: { isMainDeck: boolean; variant?: string; value: number }): 'positive' | 'negative' | 'dual' | 'flip_2_4' | 'flip_3_6' | 'double' | 'tiebreaker' | 'variable' | undefined => {
          if (card.isMainDeck) return undefined;
          if (card.variant === 'side') return card.value > 0 ? 'positive' : 'negative';
          if (!card.variant) return undefined;
          type V = 'positive' | 'negative' | 'dual' | 'flip_2_4' | 'flip_3_6' | 'double' | 'tiebreaker' | 'variable';
          const guard = (v: string): v is V => (
            v === 'positive' || v === 'negative' || v === 'dual' || v === 'flip_2_4' || v === 'flip_3_6' || v === 'double' || v === 'tiebreaker' || v === 'variable'
          );
          return card.variant && guard(card.variant) ? card.variant : undefined;
        };
        return (
          <FluentProvider theme={tableTheme} style={TABLE_THEME_STYLE}>
          <div className={`${styles.gameContainer} ${styles.tableContainer}`}>
            <TableSurface />
            <div className={styles.sessionIndicator}>
              <div className={styles.sessionInfo}>
                <Badge appearance="filled" color="success">{multiplayer.state.isHost ? 'Hosting' : 'Client'}</Badge>
                <Text size={200}>Room: {multiplayer.state.roomId}</Text>
                <Text size={200}>{multiplayer.state.connectedPlayers.length} player{multiplayer.state.connectedPlayers.length !== 1 ? 's' : ''}</Text>
              </div>
            </div>
            <div className={styles.gameBoard}>
              <div className={`${styles.playerArea} ${isLocalTurn ? styles.activePlayer : styles.inactivePlayer}`}>
                {isLocalTurn && <Badge color="brand" className={styles.turnBadge}>Your Turn</Badge>}
                <div className={styles.scoreDisplay}>
                  <div className={styles.playerName}>
                    <Person24Regular />
                    <Title3>{localPlayer.name}</Title3>
                  </div>
                  <Badge appearance="filled" color={localPlayer.score === 20 ? 'success' : localPlayer.score > 20 ? 'danger' : 'brand'} size="extra-large" className={styles.scoreBadge}>{localPlayer.score}</Badge>
                </div>
                <div>
                  <Text as="p" block className={styles.sectionLabel} style={{ marginBottom: tokens.spacingVerticalXS }}>Rounds Won</Text>
                  <SetMarkers won={localPlayer.sets} />
                </div>
                <div className={styles.cardSequence}>
                  {Array.from({ length: 9 }, (_, idx) => {
                    const card = localPlayer.hand[idx];
                    return (
                      <div key={idx} className={styles.gridSlot}>
                        {card ? <PazaakCardComponent value={card.value} isMainDeck={card.isMainDeck} variant={mapVar(card)} width={BOARD_CARD_W} onBoard /> : <BoardSlot index={idx + 1} width={BOARD_CARD_W} />}
                      </div>
                    );
                  })}
                </div>
                <div>
                  <Text as="p" block className={styles.sectionLabel} style={{ marginBottom: tokens.spacingVerticalS }}>Your Hand</Text>
                  <div className={styles.playerHand}>
                    {localPlayer.dealtSideCards.map((card, idx) => {
                      if (card.variant === 'dual' || card.variant === 'tiebreaker' || card.variant === 'variable') {
                        return (
                          <DualCardSelection key={idx} card={card} onSelect={(cardId, modifier, magnitude) => multiplayer.sendGameAction({ type: 'useSideCard', cardId, modifier, magnitude })}>
                            <PazaakCardComponent value={card.value} isMainDeck={false} variant={card.variant} disabled={!canUseSideCard || card.isUsed} isUsed={card.isUsed} width={HAND_CARD_W} />
                          </DualCardSelection>
                        );
                      }
                      return <PazaakCardComponent key={idx} value={card.value} isMainDeck={false} variant={card.variant} onClick={() => multiplayer.sendGameAction({ type: 'useSideCard', cardId: card.id })} disabled={!canUseSideCard || card.isUsed} isUsed={card.isUsed} width={HAND_CARD_W} />;
                    })}
                  </div>
                </div>
              </div>
              <div className={styles.centerArea}>
                <div className={styles.primaryActions}>
                  {(multiplayer.state.gamePhase === 'playing') && (
                    <div className={styles.hotkeyLegend}>
                      <Text size={200} weight="semibold">Hotkeys: D=Draw • E=End Turn • S=Stand • 1-4=Side Card</Text>
                    </div>
                  )}
                  <Button appearance="primary" onClick={() => multiplayer.sendGameAction({ type: 'drawCard' })} disabled={!canDrawCard} title={canDrawCard ? 'Draw one main deck card (D)' : 'You can only draw once per turn or after standing/busting'}>Draw (D)</Button>
                  {!localPlayer.isStanding && <Button appearance="secondary" onClick={() => multiplayer.sendGameAction({ type: 'endTurn' })} disabled={!canEndTurn} title={canEndTurn ? 'End your turn without standing (E)' : 'Must draw before you can end turn'}>End Turn (E)</Button>}
                  <Button appearance="secondary" onClick={() => multiplayer.sendGameAction({ type: 'stand' })} disabled={!canStand} title={canStand ? 'Stand with your current total (S)' : 'Draw first before you can stand'}>Stand (S)</Button>
                </div>
                <div className={styles.centerInfo}>
                  <Text weight="semibold" size={400}>Round {mState.round}</Text>
                  <Text size={300}>Main Deck: {mState.mainDeck.length} cards</Text>
                  <Text size={300} weight="semibold">{mState.gamePhase === 'playing' ? `${players[mState.currentPlayerIndex].name}'s Turn` : 'Game Paused'}</Text>
                  {localPlayer.score > 20 && <Text size={300} color="red">BUSTED ({localPlayer.score})</Text>}
                  {opponentPlayer && opponentPlayer.score > 20 && <Text size={300} color="red">{opponentPlayer.name} BUSTED ({opponentPlayer.score})</Text>}
                  {mState.roundResults.length > 0 && (
                    <div className={styles.compactHistory}>
                      <RoundHistory players={players} roundResults={mState.roundResults} isCompact={true} />
                    </div>
                  )}
                </div>
                <div className={styles.secondaryActions}>
                  <Button appearance="outline" size="medium" onClick={() => multiplayer.leaveRoom()}>Leave</Button>
                </div>
              </div>
              {opponentPlayer && (
                <div className={`${styles.opponentArea} ${!isLocalTurn ? styles.activePlayer : styles.inactivePlayer}`}>
                  {!isLocalTurn && <Badge color="brand" className={styles.turnBadge}>Their Turn</Badge>}
                  <div className={styles.scoreDisplay}>
                    <div className={styles.playerName}>
                      <Group24Regular />
                      <Title3>{opponentPlayer.name}</Title3>
                    </div>
                    <Badge appearance="filled" color={opponentPlayer.score === 20 ? 'success' : opponentPlayer.score > 20 ? 'danger' : 'brand'} size="extra-large" className={styles.scoreBadge}>{opponentPlayer.score}</Badge>
                  </div>
                  <div>
                    <Text as="p" block className={styles.sectionLabel} style={{ marginBottom: tokens.spacingVerticalXS }}>Rounds Won</Text>
                    <SetMarkers won={opponentPlayer.sets} />
                  </div>
                  <div className={styles.cardSequence}>
                    {Array.from({ length: 9 }, (_, idx) => {
                      const card = opponentPlayer.hand[idx];
                      return (
                        <div key={idx} className={styles.gridSlot}>
                          {card ? <PazaakCardComponent value={card.value} isMainDeck={card.isMainDeck} variant={mapVar(card)} width={BOARD_CARD_W} onBoard /> : <BoardSlot index={idx + 1} width={BOARD_CARD_W} />}
                        </div>
                      );
                    })}
                  </div>
                  <div>
                    <Text size={300} weight="semibold" style={{ textAlign: 'center', marginBottom: tokens.spacingVerticalS }}>{opponentPlayer.name}'s Hand</Text>
                    <div className={styles.opponentSideCards}>
                      {opponentPlayer.dealtSideCards.map((card, idx) => (
                        card.isUsed
                          ? <PazaakCardComponent key={idx} value={card.value} isMainDeck={false} variant={card.variant} width={OPP_HAND_CARD_W} isUsed />
                          : <GameCard key={idx} width={OPP_HAND_CARD_W} label="Hidden side card"><CardBack /></GameCard>
                      ))}
                    </div>
                  </div>
                </div>
              )}
              {mState.gamePhase === 'roundEnd' && (
                <div className={styles.gameOverOverlay}>
                  <Card className={styles.gameOverCard}>
                    <ResultBanner
                      icon={<VictoryIcon size="55%" />}
                      tone="gold"
                      title={`Round ${mState.round} complete`}
                    />
                    <Button appearance="primary" size="large" onClick={() => multiplayer.sendGameAction({ type: 'nextRound' })} className={styles.playAgainButton}>Next Round</Button>
                  </Card>
                </div>
              )}
              {mState.gamePhase === 'gameEnd' && mState.winner && (
                <div className={styles.gameOverOverlay}>
                  <Card className={styles.gameOverCard}>
                    <ResultBanner
                      icon={<VictoryIcon size="55%" />}
                      tone="gold"
                      title="Match over"
                      subtitle={`${mState.winner.name} wins the match`}
                    />
                    <div className={styles.newGameActions}>
                      {multiplayer.state.isHost && (
                        <Button appearance="primary" size="large" onClick={() => multiplayer.restartGame()} className={styles.playAgainButton}>New Game</Button>
                      )}
                      <Button appearance="secondary" size="large" onClick={() => multiplayer.leaveRoom()} className={styles.playAgainButton}>Exit</Button>
                    </div>
                  </Card>
                </div>
              )}
            </div>
          </div>
          </FluentProvider>
        );
      }
    }
    // If none of the above, show generic state
    return (
      <div className={styles.gameContainer}>
        <div className={styles.menuContainer}>
          <Card>
            <CardHeader header={<Title3>Multiplayer Pazaak</Title3>} />
            <div className={styles.menuCardContent}>
              <Text className={styles.menuDescription}>State: {multiplayer.state.gamePhase}</Text>
              <div className={styles.menuActions}>
                <Button appearance="primary" size="large" onClick={exitMultiplayer}>Back to Menu</Button>
              </div>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  if (!gameState) return null;

  const currentPlayer = gameState.players[gameState.currentPlayerIndex];
  const humanPlayer = gameState.players.find(p => p.id !== 'ai-player') || gameState.players[0];
  const aiPlayer = gameState.players.find(p => p.id === 'ai-player');

  // Button logic based on game rules
  // After earlier multiplayer-specific returns, remaining UI logic is singleplayer vs AI
  const isMultiplayerMode = false;
  const isPlayerTurn = isMultiplayerMode
    ? (multiplayer.state.isHost ? gameState.currentPlayerIndex === 0 : gameState.currentPlayerIndex === 1)
    : (gameState.currentPlayerIndex === 0 ? humanPlayer.id === gameState.players[0].id : humanPlayer.id === gameState.players[gameState.currentPlayerIndex].id);

  const canDrawCard = gameState.gamePhase === 'playing' &&
    isPlayerTurn &&
    !humanPlayer.isStanding &&
    humanPlayer.score < 20 &&
    humanPlayer.hand.length < 9 &&
    !gameState.turnHasDrawn;

  const canUseSideCard = gameState.gamePhase === 'playing' &&
    isPlayerTurn &&
    !humanPlayer.isStanding &&
    gameState.turnHasDrawn &&
    !gameState.turnUsedSideCard &&
    humanPlayer.dealtSideCards.some(card => !card.isUsed) &&
    // A full board only has room for flip cards (they add no card)
    (humanPlayer.hand.length < 9 || humanPlayer.dealtSideCards.some(card => !card.isUsed && card.variant.startsWith('flip')));

  // Official rule: Stand only after drawing this turn (turnHasDrawn)
  const canStand = gameState.gamePhase === 'playing' && isPlayerTurn && !humanPlayer.isStanding && gameState.turnHasDrawn;
  const standDisabledReason = !isPlayerTurn ? 'Not your turn' : humanPlayer.isStanding ? 'Already standing' : !gameState.turnHasDrawn ? 'Draw first this turn (you ended last turn without standing)' : '';

  const canEndTurn = gameState.gamePhase === 'playing' && isPlayerTurn && !humanPlayer.isStanding && gameState.turnHasDrawn;

  // Show side deck selection if:
  // 1. Game is in sideDeckSelection phase AND
  // 2. Human player hasn't selected their side cards yet (length !== 10) AND
  // 3. Human player doesn't have dealt side cards (not ready for main game)
  const shouldShowSideDeckSelection = (
    (gameState.gamePhase === 'sideDeckSelection' || gameState.gamePhase === 'side-deck') &&
    humanPlayer.selectedSideCards.length !== 10 &&
    humanPlayer.dealtSideCards.length === 0
  );

  // Debug logging for multiplayer troubleshooting
  console.log('PazaakGameLayout state check:', {
    gamePhase: gameState.gamePhase,
    humanPlayerSelectedCards: humanPlayer.selectedSideCards.length,
    humanPlayerDealtCards: humanPlayer.dealtSideCards.length,
    shouldShowSideDeckSelection
  });

  if (shouldShowSideDeckSelection) {
    return (
      <div className={styles.gameContainer}>
        <div className={styles.selectionContainer}>
          <SideDeckSelection
            playerName={humanPlayer.name}
            sideCards={humanPlayer.sideCards}
            onSelectionComplete={handleSideCardsSelected}
          />
        </div>
      </div>
    );
  }

  return (
    <FluentProvider theme={tableTheme} style={TABLE_THEME_STYLE}>
    <div className={`${styles.gameContainer} ${styles.tableContainer}`}>
      <TableSurface />
      {/* End Turn Confirmation Dialog */}
      <Dialog open={endTurnDialogOpen} onOpenChange={(_, data) => { if (!data.open) { setEndTurnDialogOpen(false); setPendingEndTurnScore(null); } }}>
        <DialogSurface>
          <DialogBody>
            <DialogTitle>End Turn at {pendingEndTurnScore}</DialogTitle>
            <DialogContent>
              You'll be forced to draw at the start of your next turn (rule: must draw before standing). If you want to lock this score you must Stand now. Proceed to end turn?
            </DialogContent>
            <DialogActions>
              <Button appearance="secondary" onClick={() => { setEndTurnDialogOpen(false); setPendingEndTurnScore(null); }}>Cancel</Button>
              <Button appearance="primary" onClick={confirmEndTurn}>End Turn</Button>
            </DialogActions>
          </DialogBody>
        </DialogSurface>
      </Dialog>
      {/* Stand Confirmation Dialog (scores < 18) */}
      <Dialog open={standDialogOpen} onOpenChange={(_, data) => { if (!data.open) { setStandDialogOpen(false); setPendingStandScore(null); } }}>
        <DialogSurface>
          <DialogBody>
            <DialogTitle>Stand at {pendingStandScore}</DialogTitle>
            <DialogContent>
              You won't draw again this round. Are you sure you want to lock in {pendingStandScore}? You can still End Turn instead and keep drawing next turn.
            </DialogContent>
            <DialogActions>
              <Button appearance="secondary" onClick={() => { setStandDialogOpen(false); setPendingStandScore(null); }}>Cancel</Button>
              <Button appearance="primary" onClick={confirmStand}>Stand</Button>
            </DialogActions>
          </DialogBody>
        </DialogSurface>
      </Dialog>
      {/* Session Indicator - only show if in multiplayer mode */}
      {multiplayer.state.isConnected && (
        <div className={styles.sessionIndicator}>
          <div className={styles.sessionInfo}>
            <Badge appearance="filled" color="success">
              {multiplayer.state.isHost ? 'Hosting' : 'Client'}
            </Badge>
            <Text size={200}>Room: {multiplayer.state.roomId}</Text>
            <Text size={200}>
              {multiplayer.state.connectedPlayers.length} player{multiplayer.state.connectedPlayers.length !== 1 ? 's' : ''}
            </Text>
          </div>
        </div>
      )}

      {/* Game Board */}
      <div className={styles.gameBoard}>

        {/* Player Area - Left */}
        <div className={`${styles.playerArea} ${isPlayerTurn ? styles.activePlayer : styles.inactivePlayer} ${humanPlayer.isStanding ? styles.standingOutline : ''}`}>
          {isPlayerTurn && <Badge color="brand" className={styles.turnBadge}>Your Turn</Badge>}
          {(humanPlayer.isStanding || humanPlayer.score > 20) && <Badge color={humanPlayer.score>20?'danger':'success'} className={styles.statusBadge}>{humanPlayer.score>20?(humanPlayer.isStanding?'Busted':'Over 20'):'Standing'}</Badge>}
          <div className={styles.scoreDisplay}>
            <div className={styles.playerName}>
              <Person24Regular />
              <Text className={styles.seatName}>{humanPlayer.name}</Text>
            </div>
            <span
              className={`${styles.bigScore} ${humanPlayer.score === 20 ? styles.bigScore20 : humanPlayer.score > 20 ? styles.bigScoreBust : ''}`}
              aria-label={`Score ${humanPlayer.score}`}
            >
              {humanPlayer.score}
            </span>
          </div>

          {/* Rounds Won Indicators */}
          <div>
            <Text as="p" block className={styles.sectionLabel} style={{ marginBottom: tokens.spacingVerticalXS }}>
              Rounds Won
            </Text>
            <div className={styles.roundIndicators}><SetMarkers won={humanPlayer.sets} /></div>
          </div>

          {/* Player's Card Sequence - 3x3 Grid */}
          <div className={styles.cardSequence}>
            {Array.from({ length: 9 }, (_, index) => {
              const card = humanPlayer.hand[index];
              return (
                <div key={index} className={styles.gridSlot}>
                  {card ? (
                    <PazaakCardComponent value={card.value} isMainDeck={card.isMainDeck} variant={mapCardVariantForDisplay(card)} width={BOARD_CARD_W} onBoard />
                  ) : (
                    <BoardSlot index={index + 1} width={BOARD_CARD_W} />
                  )}
                </div>
              );
            })}
          </div>

          {/* Player's Hand (Side Cards) */}
          <div>
            <Text as="p" block className={styles.sectionLabel} style={{ marginBottom: tokens.spacingVerticalS }}>
              Your Hand
            </Text>
            <div className={styles.playerHand}>
              {humanPlayer.dealtSideCards && humanPlayer.dealtSideCards.length > 0 ? (humanPlayer.dealtSideCards.map((card, index) => {
                // For dual cards, wrap with dialog and remove onClick
                if (card.variant === 'dual' || card.variant === 'tiebreaker' || card.variant === 'variable') {
                  return (
                    <DualCardSelection
                      key={index}
                      card={card}
                      onSelect={handleDualCardSelection}
                    >
                      <PazaakCardComponent
                        value={card.value}
                        isMainDeck={false}
                        variant={card.variant}
                        disabled={!canUseSideCard || card.isUsed}
                        isUsed={card.isUsed}
                        width={HAND_CARD_W}
                      // No onClick for dual cards - handled by DialogTrigger
                      />
                    </DualCardSelection>
                  );
                }

                // For regular cards, use normal onClick
                return (
                  <PazaakCardComponent
                    key={index}
                    value={card.value}
                    isMainDeck={false}
                    variant={card.variant}
                    onClick={() => handleUseSideCard(card.id)}
                    disabled={!canUseSideCard || card.isUsed}
                    isUsed={card.isUsed}
                    width={HAND_CARD_W}
                  />
                );
              })
              ) : (
                Array.from({ length: 4 }, (_, index) => (
                  <GameCard key={index} width={HAND_CARD_W} label="Side card not dealt yet"><CardBack /></GameCard>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Center Area - Game Controls */}
        <div className={styles.centerArea}>
          <DeckStack count={gameState.mainDeck.length} onClick={handleDrawCard} disabled={!canDrawCard} />
          {/* Primary Game Controls */}
          <div className={styles.primaryActions}>
            {gameState.gamePhase === 'playing' && (
              <div className={styles.hotkeyLegend}>
                <Text size={200} weight="semibold">Hotkeys: D=Draw • E=End Turn • S=Stand • 1-4=Side Card</Text>
              </div>
            )}
            <Button appearance="primary" className={styles.actionButton} onClick={handleDrawCard} disabled={!canDrawCard} title={canDrawCard ? 'Draw one main deck card (D)' : 'Already drew this turn / cannot draw now'}>Draw (D)</Button>
            {!humanPlayer.isStanding && <Button appearance="secondary" className={styles.actionButton} onClick={handleEndTurn} disabled={!canEndTurn} title={canEndTurn ? 'End your turn without standing (E)' : 'Draw first to unlock'}>End Turn (E)</Button>}
            <Button appearance="secondary" className={styles.actionButton} onClick={handleStand} disabled={!canStand} title={canStand ? 'Stand with current score (S)' : standDisabledReason}>Stand (S)</Button>
          </div>

          {/* Round Info */}
          <div className={styles.centerInfo}>
            <div>
              <Text weight="semibold" size={400}>Round {gameState.round}</Text>
            </div>
            <div>
              <Text size={300}>Main Deck: {gameState.mainDeck.length} cards</Text>
            </div>
            <div>
              <Text size={300} weight="semibold">
                {gameState.gamePhase === 'playing' ?
                  `${currentPlayer.name}'s Turn` :
                  'Game Paused'
                }
              </Text>
            </div>

            {/* Status Messages */}
            {humanPlayer.score > 20 && (
              <div>
                <Text size={300} color="red">
                  {gameState.gamePhase === 'playing' && !humanPlayer.isStanding
                    ? `Over 20 (${humanPlayer.score}) — play a side card to recover, or you bust when your turn ends`
                    : `${humanPlayer.name} BUSTED! (${humanPlayer.score})`}
                </Text>
              </div>
            )}
            {aiPlayer && aiPlayer.score > 20 && (
              <div>
                <Text size={300} color="red">
                  {aiPlayer.name} BUSTED! ({aiPlayer.score})
                </Text>
              </div>
            )}

            {/* AI Feedback Section */}
            {currentPlayer.id === 'ai-player' && gameState.gamePhase === 'playing' && (
              <div className={styles.aiThinking}>
                <Text size={300} weight="semibold" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5em' }}>
                  <DroidIcon /> Computer is thinking <ThinkingIcon />
                </Text>
              </div>
            )}
            {gameState.aiLastAction && (
              <div className={styles.aiAction}>
                <Text size={300} weight="semibold" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5em' }}>
                  <DroidIcon /> {gameState.aiLastAction}
                </Text>
              </div>
            )}
            {!gameState.turnHasDrawn && !humanPlayer.isStanding && isPlayerTurn && (
              <Text size={200}>Draw a card to start your turn (D).</Text>
            )}

            {/* Compact Round History */}
            {gameState.roundResults.length > 0 && (
              <div className={styles.compactHistory}>
                <RoundHistory
                  players={gameState.players}
                  roundResults={gameState.roundResults}
                  isCompact={true}
                />
              </div>
            )}
          </div>

          <ActionLog gameState={gameState} />
          <div className={styles.secondaryActions}>
            <Button appearance="outline" size="medium" onClick={() => game && setGameState(game.forfeit(humanPlayer.id))}>Forfeit</Button>
          </div>
        </div>

        {/* Opponent Area - Right */}
        {aiPlayer && (
          <div className={`${styles.opponentArea} ${!isPlayerTurn ? styles.activePlayer : styles.inactivePlayer} ${aiPlayer.isStanding ? styles.standingOutline : ''}`}>
            {!isPlayerTurn && <Badge color="brand" className={styles.turnBadge}>Their Turn</Badge>}
            {aiPlayer.isStanding && <Badge color={aiPlayer.score>20?'danger':'success'} className={styles.statusBadge}>{aiPlayer.score>20?'Busted':'Standing'}</Badge>}
            <div className={styles.scoreDisplay}>
              <div className={styles.playerName}>
                <Bot24Regular />
                <Text className={styles.seatName}>{aiPlayer.name}</Text>
              </div>
            <span
              className={`${styles.bigScore} ${aiPlayer.score === 20 ? styles.bigScore20 : aiPlayer.score > 20 ? styles.bigScoreBust : ''}`}
              aria-label={`Score ${aiPlayer.score}`}
            >
              {aiPlayer.score}
            </span>
            </div>

            {/* Rounds Won Indicators */}
            <div>
              <Text as="p" block className={styles.sectionLabel} style={{ marginBottom: tokens.spacingVerticalXS }}>
                Rounds Won
              </Text>
              <div className={styles.roundIndicators}><SetMarkers won={aiPlayer.sets} /></div>
            </div>

            {/* Opponent's Card Sequence - 3x3 Grid */}
            <div className={styles.cardSequence}>
              {Array.from({ length: 9 }, (_, index) => {
                const card = aiPlayer.hand[index];
                return (
                  <div key={index} className={styles.gridSlot}>
                    {card ? (
                      <PazaakCardComponent value={card.value} isMainDeck={card.isMainDeck} variant={mapCardVariantForDisplay(card)} width={BOARD_CARD_W} onBoard />
                    ) : (
                      <BoardSlot index={index + 1} width={BOARD_CARD_W} />
                    )}
                  </div>
                );
              })}
            </div>

            {/* Opponent's Side Cards (Hidden/Used) */}
            <div>
              <Text as="p" block className={styles.sectionLabel} style={{ marginBottom: tokens.spacingVerticalS }}>
                Computer's Hand ({aiPlayer.dealtSideCards.filter(c => !c.isUsed).length}/4 left)
              </Text>
              <div className={styles.opponentSideCards}>
                {aiPlayer.dealtSideCards && aiPlayer.dealtSideCards.length > 0 ? (
                  aiPlayer.dealtSideCards.map((card, index) => (
                    card.isUsed
                      ? <PazaakCardComponent key={index} value={card.value} isMainDeck={false} variant={card.variant} width={OPP_HAND_CARD_W} isUsed />
                      : <GameCard key={index} width={OPP_HAND_CARD_W} label="Hidden side card"><CardBack /></GameCard>
                  ))
                ) : (
                  Array.from({ length: 4 }, (_, index) => (
                    <GameCard key={index} width={OPP_HAND_CARD_W} label="Hidden side card"><CardBack /></GameCard>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* AI Action History - Removed from UI, now logged to console */}

        {/* Round End Overlay */}
        {gameState.gamePhase === 'roundEnd' && (
          <div className={styles.gameOverOverlay}>
            <Card className={styles.gameOverCard}>
              {(() => {
                const lastResult = gameState.roundResults[gameState.roundResults.length - 1];
                if (!lastResult || lastResult.isVoid) {
                  return (
                    <ResultBanner
                      icon={<VoidIcon size="55%" />}
                      tone="neutral"
                      title={`Round ${gameState.round} void`}
                      subtitle="Tied with no tiebreaker. The round will be replayed."
                    />
                  );
                }
                const winner = gameState.players.find(p => p.id === lastResult.winnerId);
                const youWon = winner?.id === humanPlayer.id;
                return (
                  <ResultBanner
                    icon={youWon ? <VictoryIcon size="55%" /> : <BustIcon size="55%" />}
                    tone={youWon ? 'gold' : 'bad'}
                    title={youWon ? `You win round ${gameState.round}` : `${winner?.name ?? 'Opponent'} wins round ${gameState.round}`}
                    subtitle={`${humanPlayer.name} ${lastResult.playerScores[humanPlayer.id]} · ${aiPlayer?.name ?? 'Opponent'} ${aiPlayer ? lastResult.playerScores[aiPlayer.id] : ''}`}
                  />
                );
              })()}
              <Button
                appearance="primary"
                size="large"
                onClick={handleNextRound}
                className={styles.playAgainButton}
              >
                {(() => {
                  const lastResult = gameState.roundResults[gameState.roundResults.length - 1];
                  return lastResult?.isVoid ? 'Restart Round' : 'Next Round';
                })()}
              </Button>
            </Card>
          </div>
        )}

        {/* Game End Overlay */}
        {gameState.gamePhase === 'gameEnd' && gameState.winner && (
          <div className={styles.gameOverOverlay}>
            <Card className={styles.gameOverCard}>
              <ResultBanner
                icon={<VictoryIcon size="55%" />}
                tone={gameState.winner.id === humanPlayer.id ? 'gold' : 'bad'}
                title={gameState.winner.id === humanPlayer.id ? 'You win the match' : `${gameState.winner.name} wins the match`}
                subtitle={`Sets ${gameState.players.map(p => `${p.name} ${p.sets}`).join(' · ')}`}
              />
              <Button
                appearance="primary"
                size="large"
                onClick={() => { setGame(null); setGameState(null); setGameMode('menu'); }}
                className={styles.playAgainButton}
              >
                Play Again
              </Button>
            </Card>
          </div>
        )}
      </div>
    </div>
    </FluentProvider>
  );
};

export default PazaakGameLayout;