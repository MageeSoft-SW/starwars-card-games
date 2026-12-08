import React, { useState } from 'react';
import { Button, Divider, Text, makeStyles, tokens } from '@fluentui/react-components';
import type { GameState } from '../games/pazaak/types';
import { GameLog, type LogEntry, type LogTone } from './GameLog';
import { BustIcon, DotIcon, DrawIcon, EndTurnIcon, PerfectIcon, SideCardIcon, StandIcon, VictoryIcon } from './icons/GameIcons';

interface ActionLogProps {
  gameState: GameState;
  /** Number of entries shown before "Show all" (default 25) */
  max?: number;
}

const useStyles = makeStyles({
  root: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalXS, width: '100%', minHeight: 0 },
  title: { fontWeight: tokens.fontWeightSemibold, fontSize: tokens.fontSizeBase300 },
});

type HistoryItem = NonNullable<GameState['actionHistory']>[number];

/** `you` picks second-person verbs ("You stand") instead of third person ("Varro stands"). */
function describe(a: HistoryItem, you: boolean): { icon: React.ReactNode; tone: LogTone; text: string } {
  const v = (third: string, second: string) => (you ? second : third);
  switch (a.action) {
    case 'draw': return { icon: <DrawIcon />, tone: 'brand', text: `drew ${a.detail ?? ''}` };
    case 'side': return { icon: <SideCardIcon />, tone: 'gold', text: `played ${a.detail ?? 'a side card'}` };
    case 'stand': return { icon: <StandIcon />, tone: 'good', text: v('stands', 'stand') };
    case 'endTurn': return { icon: <EndTurnIcon />, tone: 'neutral', text: v('ends the turn', 'end the turn') };
    case 'bust': return { icon: <BustIcon />, tone: 'bad', text: v('busts', 'bust') };
    case 'autoStand': return { icon: <PerfectIcon />, tone: 'good', text: v('hits 20 and stands', 'hit 20 and stand') };
    case 'fullBoard': return { icon: <VictoryIcon />, tone: 'gold', text: v('fills the board and wins the round', 'fill the board and win the round') };
    case 'forfeit': return { icon: <BustIcon />, tone: 'bad', text: v('forfeits the match', 'forfeit the match') };
    default: return { icon: <DotIcon />, tone: 'neutral', text: a.action };
  }
}

/** Pazaak activity log (newest first) with game icons. */
export const ActionLog: React.FC<ActionLogProps> = ({ gameState, max = 25 }) => {
  const styles = useStyles();
  const [expanded, setExpanded] = useState(false);
  const history = gameState.actionHistory ?? [];
  if (history.length === 0) return null;
  const visible = (expanded ? history : history.slice(-max)).slice().reverse();

  const entries: LogEntry[] = visible.map((a, i) => {
    const d = describe(a, a.playerName === 'You');
    return { key: `${a.ts}-${i}`, icon: d.icon, tone: d.tone, who: a.playerName, text: d.text, value: a.scoreAfter };
  });

  return (
    <div className={styles.root}>
      <Text className={styles.title}>Recent actions</Text>
      <GameLog entries={entries} label="Recent actions" />
      {history.length > max && (
        <>
          <Divider />
          <Button appearance="subtle" size="small" onClick={() => setExpanded(e => !e)}>
            {expanded ? 'Show fewer' : `Show all (${history.length})`}
          </Button>
        </>
      )}
    </div>
  );
};

export default ActionLog;
