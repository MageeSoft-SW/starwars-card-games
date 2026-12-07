import { useState } from 'react';
import {
  FluentProvider,
  webLightTheme,
  makeStyles,
  tokens,
  Card,
  CardHeader,
  Text,
  Button,
  Menu,
  MenuTrigger,
  MenuPopover,
  MenuList,
  MenuItem,
  Divider,
  Body1,
  Title1,
  Badge,
} from '@fluentui/react-components';
import {
  Games24Regular,
  Settings24Regular,
  Bot24Regular,
  Group24Regular,
  Navigation24Regular,
} from '@fluentui/react-icons';
import PazaakGameLayout from './games/pazaak/PazaakGameLayout';
import MultiplayerSetup from './components/MultiplayerSetup';
import AppNavigation from './components/AppNavigation';
import { AudioPlayer } from './components/AudioPlayer';
import { NotificationProvider } from './components/NotificationSystem';
import { MultiplayerProvider, useMultiplayer } from './contexts/MultiplayerContext';
import { useNotifications } from './hooks/useNotifications';
import PazaakRules from './games/pazaak/PazaakRules.tsx';
import { SvgDefs } from './components/svg';

type GameMode = 'menu' | 'pazaak' | 'pazaak-multiplayer' | 'pazaak-rules' | 'sabacc-spike' | 'sabacc-kessel';
type ViewMode = 'normal' | 'sidebar'; // New: toggle between normal and sidebar nav

const useStyles = makeStyles({
  appContainer: {
    display: 'flex',
    height: '100vh',
    width: '100vw',
    backgroundColor: tokens.colorNeutralBackground1,
  },
  sidebarLayout: {
    display: 'flex',
    flex: 1,
    minHeight: 0,
  },
  normalLayout: {
    display: 'flex',
    flexDirection: 'column',
    height: '100vh',
    width: '100vw',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: tokens.spacingVerticalM,
    backgroundColor: tokens.colorNeutralBackground2,
    borderBottom: `1px solid ${tokens.colorNeutralStroke1}`,
  },
  headerLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalM,
  },
  headerRight: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalS,
  },
  content: {
    flex: 1,
    minHeight: 0,
    overflow: 'auto',
  },
  gameContent: {
    flex: 1,
    minHeight: 0,
    minWidth: 0,
    overflow: 'hidden',
  },
  menuGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
    gap: tokens.spacingVerticalL,
    maxWidth: '1200px',
    margin: '0 auto',
    padding: tokens.spacingVerticalXL,
  },
  gameCard: {
    cursor: 'pointer',
    transition: 'transform 0.2s ease',
    ':hover': {
      transform: 'scale(1.02)',
    },
  },
  gameTitle: {
    marginBottom: tokens.spacingVerticalS,
  },
  gameDescription: {
    marginBottom: tokens.spacingVerticalM,
  },
  gameActions: {
    display: 'flex',
    gap: tokens.spacingHorizontalS,
    flexWrap: 'wrap',
  },
  comingSoon: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    height: '100%',
    gap: tokens.spacingVerticalM,
  },
});

const AppContent = () => {
  const styles = useStyles();
  const [currentGame, setCurrentGame] = useState<GameMode>('menu');
  const [viewMode, setViewMode] = useState<ViewMode>('normal');
  // Rules view now navigated instead of modal

  const handleGameSelect = (game: GameMode) => {
    console.log('[App] Selecting game:', game);
    setCurrentGame(game);
  };

  const handleMultiplayerGameStart = () => {
    // Retained for compatibility; actual transition determined by multiplayer context phase
    console.log('🎮 Multiplayer start callback fired');
  };

  const handleBackToMenu = () => {
    setCurrentGame('menu');
  };

  // No modal handlers needed for rules

  const toggleViewMode = () => {
    setViewMode(viewMode === 'normal' ? 'sidebar' : 'normal');
  };

    const { showToast } = useNotifications();
    const multiplayer = useMultiplayer();

    const renderGameMenu = () => (
      <div className={styles.menuGrid}>
        {/* Pazaak Game Card */}
        <Card className={styles.gameCard}>
          <CardHeader
            header={
              <div>
                <div className={styles.gameTitle}>
                  <Title1>Pazaak</Title1>
                  <Badge appearance="filled" color="success">Available</Badge>
                </div>
                <Body1 className={styles.gameDescription}>
                  Classic card game from Knights of the Old Republic. 
                  Reach exactly 20 points without going over using number cards and side deck modifiers.
                </Body1>
                <div className={styles.gameActions}>
                  <Button
                    appearance="primary"
                    icon={<Bot24Regular />}
                    onClick={() => {
                      handleGameSelect('pazaak');
                      showToast({
                        type: 'success',
                        title: 'Game Starting',
                        message: 'Loading Pazaak vs AI...'
                      });
                    }}
                  >
                    Play vs AI
                  </Button>
                  <Button
                    appearance="secondary"
                    icon={<Group24Regular />}
                    onClick={() => {
                      handleGameSelect('pazaak-multiplayer');
                      showToast({
                        type: 'success',
                        title: 'Multiplayer Starting',
                        message: 'Loading Pazaak Multiplayer...'
                      });
                    }}
                  >
                    Multiplayer
                  </Button>
                  <Button
                    appearance="outline"
                    onClick={() => handleGameSelect('pazaak-rules')}
                  >
                    Rules
                  </Button>
                </div>
              </div>
            }
          />
        </Card>

        {/* Corellian Spike Sabacc Card */}
        <Card className={styles.gameCard}>
          <CardHeader
            header={
              <div>
                <div className={styles.gameTitle}>
                  <Title1>Corellian Spike Sabacc</Title1>
                  <Badge appearance="filled" color="warning">Coming Soon</Badge>
                </div>
                <Body1 className={styles.gameDescription}>
                  The variant seen in Solo and Galaxy's Edge. 
                  Use 62 cards to get closest to zero with positive and negative values.
                </Body1>
                <div className={styles.gameActions}>
                  <Button icon={<Bot24Regular />} disabled>Play vs AI</Button>
                  <Button icon={<Group24Regular />} disabled>Multiplayer</Button>
                </div>
              </div>
            }
          />
        </Card>

        {/* Kessel Sabacc Card */}
        <Card className={styles.gameCard}>
          <CardHeader
            header={
              <div>
                <div className={styles.gameTitle}>
                  <Title1>Kessel Sabacc</Title1>
                  <Badge appearance="filled" color="warning">Coming Soon</Badge>
                </div>
                <Body1 className={styles.gameDescription}>
                  Ubisoft variant inspired by Corellian Spike. 
                  Strategic gameplay with unique card mechanics and betting rounds.
                </Body1>
                <div className={styles.gameActions}>
                  <Button icon={<Bot24Regular />} disabled>Play vs AI</Button>
                  <Button icon={<Group24Regular />} disabled>Multiplayer</Button>
                </div>
              </div>
            }
          />
        </Card>
      </div>
    );

    const renderCurrentGame = () => {
      switch (currentGame) {
        case 'pazaak':
          return (
            <PazaakGameLayout
              onOpenMultiplayer={() => handleGameSelect('pazaak-multiplayer')}
              onExit={handleBackToMenu}
            />
          );
        case 'pazaak-multiplayer':
          return multiplayer.state.gamePhase === 'playing'
            ? (
              <PazaakGameLayout
                initialMode="multiplayer"
                onOpenMultiplayer={() => handleGameSelect('pazaak-multiplayer')}
                onExit={handleBackToMenu}
              />
            )
            : <MultiplayerSetup onGameStart={handleMultiplayerGameStart} />;
        case 'pazaak-rules':
          return (
            <PazaakRules
              onBack={() => handleBackToMenu()}
              onPlayAI={() => handleGameSelect('pazaak')}
              onPlayPvP={() => handleGameSelect('pazaak-multiplayer')}
            />
          );
        case 'sabacc-spike':
        case 'sabacc-kessel':
          return (
            <div className={styles.comingSoon}>
              <Text size={600}>Coming Soon!</Text>
              <Button onClick={handleBackToMenu}>Back to Menu</Button>
            </div>
          );
        default:
          return renderGameMenu();
      }
    };

    const header = (
      <div className={styles.header}>
          <div className={styles.headerLeft}>
            <Games24Regular />
            <Title1>Star Wars Card Games</Title1>

            <Button
              icon={<Navigation24Regular />}
              appearance="subtle"
              onClick={toggleViewMode}
            >
              {viewMode === 'normal' ? 'Sidebar View' : 'Hide Sidebar'}
            </Button>
          </div>
          <div className={styles.headerRight}>
            {/* Settings Menu */}
            <Menu>
              <MenuTrigger disableButtonEnhancement>
                <Button icon={<Settings24Regular />} />
              </MenuTrigger>
              <MenuPopover>
                <MenuList>
                  <MenuItem disabled>Sound Effects</MenuItem>
                  <MenuItem disabled>Background Music</MenuItem>
                  <Divider />
                  <MenuItem onClick={() => handleGameSelect('pazaak-rules')}>Game Rules</MenuItem>
                </MenuList>
              </MenuPopover>
            </Menu>

            {/* Back to Menu (only show when in a game) */}
            {currentGame !== 'menu' && (
              <Button onClick={handleBackToMenu}>
                Back to Menu
              </Button>
            )}
        </div>
      </div>
    );

    const content = (
      <div className={currentGame === 'menu' ? styles.content : styles.gameContent}>
        {renderCurrentGame()}
      </div>
    );

    return (
      <div className={styles.normalLayout}>
        {header}
        {viewMode === 'sidebar' ? (
          <div className={styles.sidebarLayout}>
            <AppNavigation currentGame={currentGame} onGameSelect={handleGameSelect} />
            {content}
          </div>
        ) : content}
      </div>
    );
};

function App() {
  const styles = useStyles();
  return (
    <FluentProvider theme={webLightTheme}>
      <NotificationProvider>
        <MultiplayerProvider>
          <div className={styles.appContainer}>
            <SvgDefs />
            <AppContent />
            <AudioPlayer 
              title="Card Game Music"
              autoPlay={true}
              loop={true}
              volume={0.3}
            />
          </div>
        </MultiplayerProvider>
      </NotificationProvider>
    </FluentProvider>
  );
}

export default App;
