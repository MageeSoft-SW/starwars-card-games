import { createContext } from 'react';
import type { PeerConnectionManager, PeerConnectionOptions } from '../utils/peerConnection';

export interface PeerConnectionContextType {
  peerManager: PeerConnectionManager | null;
  initializePeerManager: (options: PeerConnectionOptions) => PeerConnectionManager;
  resetPeerManager: () => void;
}

export const PeerConnectionContext = createContext<PeerConnectionContextType | undefined>(undefined);
