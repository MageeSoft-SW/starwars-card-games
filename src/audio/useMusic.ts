import { useEffect, useState } from 'react';
import { music, type MusicState } from './music';

export function useMusic(): MusicState {
  const [state, setState] = useState<MusicState>(music.getState());
  useEffect(() => music.subscribe(setState), []);
  return state;
}
