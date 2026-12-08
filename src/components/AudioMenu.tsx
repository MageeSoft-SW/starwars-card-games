import React from 'react';
import {
  Button,
  Divider,
  Label,
  Popover,
  PopoverSurface,
  PopoverTrigger,
  Slider,
  Switch,
  Text,
  Tooltip,
  makeStyles,
  tokens,
} from '@fluentui/react-components';
import { MusicNote2Regular, Speaker224Regular, SpeakerMute24Regular } from '@fluentui/react-icons';
import { sfx } from '../audio/sfx';
import { music } from '../audio/music';
import { useMusic } from '../audio/useMusic';
import { useSfxSettings } from '../audio/useSfxSettings';

const useStyles = makeStyles({
  surface: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalS, width: '280px' },
  row: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: tokens.spacingHorizontalM },
  heading: { display: 'flex', alignItems: 'center', gap: tokens.spacingHorizontalS, fontWeight: tokens.fontWeightSemibold },
  hint: { color: tokens.colorNeutralForeground3, fontSize: tokens.fontSizeBase200 },
});

/** One header button for all audio: background music and sound effects. */
export const AudioMenu: React.FC = () => {
  const styles = useStyles();
  const m = useMusic();
  const [fx, setFx] = useSfxSettings();
  const allOff = (!m.enabled || m.volume === 0) && (fx.muted || fx.volume === 0);
  const musicOn = m.enabled && !m.error;

  return (
    <Popover withArrow positioning="below-end">
      <PopoverTrigger disableButtonEnhancement>
        <Tooltip content="Audio" relationship="label">
          <Button appearance="subtle" icon={allOff ? <SpeakerMute24Regular /> : <Speaker224Regular />} aria-label="Audio settings" />
        </Tooltip>
      </PopoverTrigger>
      <PopoverSurface className={styles.surface} aria-label="Audio settings">
        <div className={styles.row}>
          <Label className={styles.heading}><MusicNote2Regular /> Music</Label>
          <Switch checked={musicOn} disabled={m.error} onChange={(_, d) => music.setEnabled(d.checked)} aria-label="Music on" />
        </div>
        <Slider
          aria-label="Music volume"
          min={0}
          max={100}
          value={Math.round(m.volume * 100)}
          disabled={!musicOn}
          onChange={(_, d) => music.setVolume(d.value / 100)}
        />
        {m.error && <Text className={styles.hint}>The music file could not be loaded.</Text>}

        <Divider />

        <div className={styles.row}>
          <Label className={styles.heading}><Speaker224Regular /> Sound effects</Label>
          <Switch checked={!fx.muted} onChange={(_, d) => setFx({ muted: !d.checked })} aria-label="Sound effects on" />
        </div>
        <Slider
          aria-label="Sound effects volume"
          min={0}
          max={100}
          value={Math.round(fx.volume * 100)}
          disabled={fx.muted}
          onChange={(_, d) => setFx({ volume: d.value / 100 })}
        />
        <Button size="small" disabled={fx.muted} onClick={() => sfx.win()}>Test sound</Button>
      </PopoverSurface>
    </Popover>
  );
};

export default AudioMenu;
