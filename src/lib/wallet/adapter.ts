export type NetworkType = 'ton' | 'ethereum' | 'solana' | 'polygon' | 'bsc';

export interface WalletConfig {
  network: NetworkType;
  address: string;
  isConnected: boolean;
  balance?: string;
  chainId?: number;
}

export interface PaymentTransaction {
  network: NetworkType;
  from: string;
  to: string;
  amount: string; // In native currency
  amountUsd: number;
  txHash: string;
  data?: Record<string, any>;
}

export interface WalletAdapter {
  network: NetworkType;
  connect(): Promise<string>; // Returns wallet address
  disconnect(): Promise<void>;
  sendTransaction(to: string, amount: string, memo?: string): Promise<string>; // Returns tx hash
  getBalance(): Promise<string>;
  verifyTransaction(txHash: string): Promise<boolean>;
}

/**
 * Factory to create network-specific wallet adapters
 * Support TON, Ethereum, Solana, etc.
 */
export class WalletAdapterFactory {
  static createAdapter(network: NetworkType): WalletAdapter {
    switch (network) {
      case 'ton':
        return new TonWalletAdapter();
      case 'ethereum':
      case 'polygon':
      case 'bsc':
        return new EthereumWalletAdapter(network);
      case 'solana':
        return new SolanaWalletAdapter();
      default:
        throw new Error(`Unsupported network: ${network}`);
    }
  }
}

/**
 * TON Network Wallet Adapter
 */
class TonWalletAdapter implements WalletAdapter {
  network: NetworkType = 'ton';
  private address: string | null = null;

  async connect(): Promise<string> {
    // Implementation uses TonConnect UI (client-side)
    // This is called from the client; returns address
    throw new Error('Use useTonWallet hook on client instead');
  }

  async disconnect(): Promise<void> {
    this.address = null;
  }

  async sendTransaction(_to: string, _amount: string): Promise<string> {
    throw new Error('Use client-side TonConnect for transactions');
  }

  async getBalance(): Promise<string> {
    throw new Error('Fetch from client-side wallet');
  }

  async verifyTransaction(txHash: string): Promise<boolean> {
    const response = await fetch('/api/miniapp/payments/verify-ton', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ txHash })
    });
    const data = await response.json();
    return data.verified === true;
  }
}

/**
 * Ethereum/Polygon/BSC Wallet Adapter (using ethers.js)
 */
class EthereumWalletAdapter implements WalletAdapter {
  network: NetworkType;
  private address: string | null = null;

  constructor(network: 'ethereum' | 'polygon' | 'bsc') {
    this.network = network;
  }

  async connect(): Promise<string> {
    throw new Error('Use client-side ethers.js or web3.js for Ethereum connections');
  }

  async disconnect(): Promise<void> {
    this.address = null;
  }

  async sendTransaction(_to: string, _amount: string): Promise<string> {
    throw new Error('Use client-side ethers.js for transactions');
  }

  async getBalance(): Promise<string> {
    throw new Error('Fetch from client-side wallet');
  }

  async verifyTransaction(txHash: string): Promise<boolean> {
    const response = await fetch('/api/miniapp/payments/verify-ethereum', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ txHash, network: this.network })
    });
    const data = await response.json();
    return data.verified === true;
  }
}

/**
 * Solana Wallet Adapter
 */
class SolanaWalletAdapter implements WalletAdapter {
  network: NetworkType = 'solana';
  private address: string | null = null;

  async connect(): Promise<string> {
    throw new Error('Use client-side Solana wallet adapters (Phantom, etc)');
  }

  async disconnect(): Promise<void> {
    this.address = null;
  }

  async sendTransaction(_to: string, _amount: string): Promise<string> {
    throw new Error('Use client-side Solana libraries for transactions');
  }

  async getBalance(): Promise<string> {
    throw new Error('Fetch from client-side wallet');
  }

  async verifyTransaction(txHash: string): Promise<boolean> {
    const response = await fetch('/api/miniapp/payments/verify-solana', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ txHash })
    });
    const data = await response.json();
    return data.verified === true;
  }
}
