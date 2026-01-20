import { useState, useEffect, useCallback } from 'react';
import { TonConnectUI } from '@tonconnect/ui';

export interface TonWalletConnection {
  address: string | null;
  isConnected: boolean;
  isLoading: boolean;
  wallet: any;
}

let tonConnectUI: TonConnectUI | null = null;

export const getTonConnectUI = () => {
  if (!tonConnectUI) {
    try {
      // Determine manifest URL - prioritize environment variable, then fallback to relative path
      // Strip any accidental backticks or quotes
      let manifestUrl = (process.env.NEXT_PUBLIC_TON_CONNECT_MANIFEST || '/tonconnect-manifest.json').replace(/[`'"]/g, '').trim();
      
      // Ensure manifestUrl is absolute (TON Connect requires absolute URLs)
      if (manifestUrl.startsWith('/')) {
        const origin = typeof window !== 'undefined' ? window.location.origin : 'https://boost-pilot-three.vercel.app';
        manifestUrl = `${origin}${manifestUrl}`;
      }
      
      // For client-side development on localhost, we might need to handle it specially
      // but generally the manifest must be publicly accessible for TON wallets to work
      if (typeof window !== 'undefined') {
        const isDev = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
        if (isDev && !process.env.NEXT_PUBLIC_TON_CONNECT_MANIFEST) {
          // If no manifest URL provided in dev, try to use the local one but warn
          manifestUrl = `${window.location.protocol}//${window.location.host}/tonconnect-manifest.json`;
          console.warn('TonConnect: Using local manifest URL in development. This may fail if the wallet cannot reach your local machine.');
        }
      }
      
      tonConnectUI = new TonConnectUI({
        manifestUrl: manifestUrl,
      });
      console.log('TonConnect initialized with manifest URL:', manifestUrl);
    } catch (error) {
      console.error('Failed to initialize TonConnect:', error);
    }
  }
  return tonConnectUI;
};

export const useTonWallet = () => {
  const [wallet, setWallet] = useState<TonWalletConnection>({
    address: null,
    isConnected: false,
    isLoading: true,
    wallet: null
  });

  useEffect(() => {
    const initTonConnect = async () => {
      try {
        const ui = getTonConnectUI();
        if (!ui) {
          throw new Error('Failed to initialize TonConnect');
        }
        
        // Restore connection if previously connected
        if (ui.account) {
          setWallet({
            address: ui.account.address,
            isConnected: true,
            isLoading: false,
            wallet: ui.wallet
          });
        } else {
          setWallet(prev => ({ ...prev, isLoading: false }));
        }

        // Subscribe to wallet changes
        const unsubscribe = ui.onStatusChange(account => {
          if (account) {
            setWallet({
              address: account.account?.address || '',
              isConnected: true,
              isLoading: false,
              wallet: ui.wallet
            });
          } else {
            setWallet({
              address: null,
              isConnected: false,
              isLoading: false,
              wallet: null
            });
          }
        });

        return unsubscribe;
      } catch (error) {
        console.error('TonConnect init error:', error);
        setWallet(prev => ({ ...prev, isLoading: false }));
      }
    };

    let unsubscribe: (() => void) | undefined;
    initTonConnect().then(unsub => { unsubscribe = unsub; });

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, []);

  const connect = useCallback(async () => {
    try {
      const ui = getTonConnectUI();
      if (!ui) {
        throw new Error('TonConnect not initialized');
      }
      console.log('Attempting to connect wallet...');
      const result = await ui.connectWallet();
      console.log('Wallet connection result:', result);
      return result;
    } catch (error) {
      console.error('Connection error:', error);
      if (error instanceof Error) {
        if (error.message === 'Wallet connection was closed') {
          console.log('Wallet connection was closed by user');
        } else {
          throw error;
        }
      } else {
        throw error;
      }
    }
  }, []);

  const disconnect = useCallback(async () => {
    try {
      const ui = getTonConnectUI();
      if (ui) {
        await ui.disconnect();
        console.log('Wallet disconnected');
      }
    } catch (error) {
      console.error('Disconnect error:', error);
    }
  }, []);

  const sendTransaction = useCallback(async (transaction: any) => {
    try {
      const ui = getTonConnectUI();
      if (!ui || !ui.account) {
        throw new Error('Wallet not connected');
      }
      console.log('Sending transaction:', transaction);
      const result = await ui.sendTransaction(transaction);
      console.log('Transaction result:', result);
      return result;
    } catch (error) {
      console.error('Transaction error:', error);
      throw error;
    }
  }, []);

  return {
    ...wallet,
    connect,
    disconnect,
    sendTransaction
  };
};
