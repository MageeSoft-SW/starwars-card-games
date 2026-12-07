import { useContext } from 'react';
import { PeerConnectionContext, type PeerConnectionContextType } from '../contexts/peerConnectionContextValue';

export const usePeerConnection = (): PeerConnectionContextType => {
  const context = useContext(PeerConnectionContext);
  if (context === undefined) {
    throw new Error('usePeerConnection must be used within a PeerConnectionProvider');
  }
  return context;
};
