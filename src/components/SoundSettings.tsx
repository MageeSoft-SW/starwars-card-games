import React from 'react';
import { Button, Label, Popover, PopoverSurface, PopoverTrigger, Slider, Switch, Tooltip, makeStyles, tokens } from '@fluentui/react-components';
import { Speaker224Regular, SpeakerMute24Regular } from '@fluentui/react-icons';
import { sfx } from '../audio/sfx';
import { useSfxSettings } from '../audio/useSfxSettings';

const useStyles = makeStyles({
  surface: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalS, minWidth: '240px' },
  row: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: tokens.spacingHorizontalM },
});

/** Header control for the synthesised sound effects (separate from the music player). */
export const SoundSettings: React.FC = () => {
  const styles = useStyles();
  const [settings, update] = useSfxSettings();
  return (
    <Popover withArrow positioning="below-end">
      <PopoverTrigger disableButtonEnhancement>
        <Tooltip content="Sound effects" relationship="label">
          <Button appearance="subtle" icon={settings.muted ? <SpeakerMute24Regular /> : <Speaker224Regular />} />
        </Tooltip>
      </PopoverTrigger>
      <PopoverSurface className={styles.surface}>
        <div className={styles.row}>
          <Label weight="semibold">Sound effects</Label>
          <Switch checked={!settings.muted} onChange={(_, d) => update({ muted: !d.checked })} aria-label="Sound effects on" />
        </div>
        <Label htmlFor="sfx-volume" size="small">Volume</Label>
        <Slider
          id="sfx-volume"
          min={0}
          max={100}
          value={Math.round(settings.volume * 100)}
          disabled={settings.muted}
          onChange={(_, d) => update({ volume: d.value / 100 })}
        />
        <Button size="small" disabled={settings.muted} onClick={() => sfx.win()}>Test sound</Button>
      </PopoverSurface>
    </Popover>
  );
};

export default SoundSettings;
