import { useState, useEffect, useCallback } from 'react';
import { TonConnectUI } from '@tonconnect/ui';

export interface TonWalletConnection {
  address: string | null;
  isConnected: boolean;
  isLoading: boolean;
  wallet: any;
}

const TON_CONNECT_MANIFEST_URL = process.env.NEXT_PUBLIC_TON_CONNECT_MANIFEST || 'https://ton-connect.github.io/manifest.json';

let tonConnectUI: TonConnectUI | null = null;

export const getTonConnectUI = () => {
  if (!tonConnectUI) {
    tonConnectUI = new TonConnectUI({
      manifestUrl: TON_CONNECT_MANIFEST_URL,
      buttonRootId: 'ton-connect-button'
    });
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
      await ui.connectWallet();
    } catch (error) {
      if (error instanceof Error && error.message === 'Wallet connection was closed') {
        console.log('Wallet connection was closed by user');
      } else {
        console.error('Connection error:', error);
        throw error;
      }
    }
  }, []);

  const disconnect = useCallback(async () => {
    try {
      const ui = getTonConnectUI();
      await ui.disconnect();
    } catch (error) {
      console.error('Disconnect error:', error);
    }
  }, []);

  const sendTransaction = useCallback(async (transaction: any) => {
    try {
      const ui = getTonConnectUI();
      if (!ui.account) {
        throw new Error('Wallet not connected');
      }
      const result = await ui.sendTransaction(transaction);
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
