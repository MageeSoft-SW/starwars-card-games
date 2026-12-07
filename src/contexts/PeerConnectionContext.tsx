import React, { useCallback, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { PeerConnectionManager } from '../utils/peerConnection';
import type { PeerConnectionOptions } from '../utils/peerConnection';
import { PeerConnectionContext } from './peerConnectionContextValue';

export const PeerConnectionProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  // State drives re-renders for consumers; the ref lets callbacks reach the live instance for cleanup.
  const [peerManager, setPeerManager] = useState<PeerConnectionManager | null>(null);
  const peerManagerRef = useRef<PeerConnectionManager | null>(null);

  const initializePeerManager = useCallback((options: PeerConnectionOptions) => {
    // Always create a fresh connection for better reliability
    peerManagerRef.current?.disconnect();
    const manager = new PeerConnectionManager(options);
    peerManagerRef.current = manager;
    setPeerManager(manager);
    return manager;
  }, []);

  const resetPeerManager = useCallback(() => {
    if (peerManagerRef.current) {
      peerManagerRef.current.disconnect();
      peerManagerRef.current = null;
      setPeerManager(null);
    }
  }, []);

  const value = useMemo(
    () => ({ peerManager, initializePeerManager, resetPeerManager }),
    [peerManager, initializePeerManager, resetPeerManager],
  );

  return (
    <PeerConnectionContext.Provider value={value}>
      {children}
    </PeerConnectionContext.Provider>
  );
};
