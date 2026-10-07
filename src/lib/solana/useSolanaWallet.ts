import { useState, useEffect, useCallback, useSyncExternalStore } from 'react';

export interface SolanaWalletConnection {
  address: string | null;
  isConnected: boolean;
  isLoading: boolean;
  provider: any;
}

const subscribeNothing = () => () => {};
// The server cannot see injected wallets; report "present" there so the first
// client render matches, then let the client correct it right after hydration.
const serverHasProvider = () => true;

export const useSolanaWallet = () => {
  const [wallet, setWallet] = useState<SolanaWalletConnection>({
    address: null,
    isConnected: false,
    isLoading: true,
    provider: null
  });

  const getProvider = useCallback(() => {
    if (typeof window !== 'undefined') {
      // Check for Phantom
      if ('solana' in window) {
        const provider = (window as any).solana;
        if (provider?.isPhantom) {
          return provider;
        }
      }
      
      // Check for OKX Wallet
      if ('okxwallet' in window && (window as any).okxwallet?.solana) {
        return (window as any).okxwallet.solana;
      }

      // Check for generic standard wallet
      if ('solana' in window) {
        return (window as any).solana;
      }
    }
    return null;
  }, []);

  const hasProvider = useSyncExternalStore(
    subscribeNothing,
    () => getProvider() !== null,
    serverHasProvider,
  );

  useEffect(() => {
    const provider = getProvider();
    
    if (provider) {
      const handleConnect = (publicKey: any) => {
        setWallet({
          address: publicKey.toString(),
          isConnected: true,
          isLoading: false,
          provider
        });
      };

      const handleDisconnect = () => {
        setWallet({
          address: null,
          isConnected: false,
          isLoading: false,
          provider: null
        });
      };

      provider.on('connect', handleConnect);
      provider.on('disconnect', handleDisconnect);

      // Attempt to eager connect
      provider.connect({ onlyIfTrusted: true })
        .then(({ publicKey }: { publicKey: any }) => {
          handleConnect(publicKey);
        })
        .catch(() => {
          setWallet(prev => ({ ...prev, isLoading: false, provider }));
        });

      return () => {
        provider.removeListener('connect', handleConnect);
        provider.removeListener('disconnect', handleDisconnect);
      };
    }
  }, [getProvider]);

  const connect = useCallback(async () => {
    const provider = getProvider();
    if (!provider) {
      // If no provider, redirect to Phantom or show error
      // In a TWA, we might want to use deep links
      const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
      if (isMobile) {
        const url = encodeURIComponent(window.location.href);
        const ref = encodeURIComponent(window.location.origin);
        window.location.href = `https://phantom.app/ul/browse/${url}?ref=${ref}`;
      } else {
        window.open('https://phantom.app/', '_blank');
      }
      return null;
    }

    try {
      const resp = await provider.connect();
      return resp.publicKey.toString();
    } catch (err) {
      console.error('Solana connection error:', err);
      throw err;
    }
  }, [getProvider]);

  const disconnect = useCallback(async () => {
    const provider = getProvider();
    if (provider) {
      await provider.disconnect();
    }
  }, [getProvider]);

  const signMessage = useCallback(async (message: string) => {
    const provider = getProvider();
    if (!provider) throw new Error('Wallet not connected');
    
    const encodedMessage = new TextEncoder().encode(message);
    const signedMessage = await provider.signMessage(encodedMessage, 'utf8');
    return signedMessage;
  }, [getProvider]);

  // Nothing can connect without an injected provider, so stop showing the
  // loading state as soon as we know there isn't one.
  const connection = hasProvider ? wallet : { ...wallet, isLoading: false };

  return {
    ...connection,
    connect,
    disconnect,
    signMessage
  };
};
