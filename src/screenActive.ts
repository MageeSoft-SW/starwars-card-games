import { createContext, useContext } from 'react';

/**
 * Game screens stay mounted (paused) when the player navigates away, so a match is never lost.
 * Paused screens read this to ignore hotkeys, stop AI timers and stay silent.
 */
export const ScreenActiveContext = createContext(true);
export const useScreenActive = () => useContext(ScreenActiveContext);
