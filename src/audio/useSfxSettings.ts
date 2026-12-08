import { useEffect, useState } from 'react';
import { sfx, type SfxSettings } from './sfx';

export function useSfxSettings(): [SfxSettings, (next: Partial<SfxSettings>) => void] {
  const [settings, setSettings] = useState<SfxSettings>(sfx.getSettings());
  useEffect(() => sfx.subscribe(setSettings), []);
  return [settings, (next) => sfx.setSettings(next)];
}
