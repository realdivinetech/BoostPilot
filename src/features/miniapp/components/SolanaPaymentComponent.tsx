import React, { useState, useEffect } from 'react';
import { Wallet, Zap, Check, AlertCircle, Loader2, LogOut, Copy, ShieldCheck } from 'lucide-react';
import { formatPrice } from '../utils';
import { useSolanaWallet } from '@/lib/solana/useSolanaWallet';

interface SolanaPaymentProps {
  theme: 'dark' | 'light';
  paymentAmount: number;
  onPaymentSuccess: (amountUsd: number) => void;
  onPaymentError: (error: string) => void;
  triggerHaptic: (style: 'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'error' | 'selection') => void;
}

export const SolanaPaymentComponent: React.FC<SolanaPaymentProps> = ({
  theme,
  paymentAmount,
  onPaymentSuccess,
  onPaymentError,
  triggerHaptic
}) => {
  const { address, isConnected, connect, disconnect } = useSolanaWallet();
  const [loading, setLoading] = useState(false);
  const [txHash, setTxHash] = useState<string>('');
  const [txStatus, setTxStatus] = useState<'pending' | 'verifying' | 'success' | 'failed' | null>(null);
  const [verificationProgress, setVerificationProgress] = useState(0);
  const [solPrice, setSolPrice] = useState<number | null>(null);
  const [_showManualInput, _setShowManualInput] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);

  const reportError = (message: string) => {
    setPaymentError(message);
    onPaymentError(message);
  };

  // Estimate SOL amount needed
  const solAmount = solPrice ? (paymentAmount / solPrice).toFixed(4) : '...';
  const recipientAddress = process.env.NEXT_PUBLIC_SOL_WALLET_ADDRESS || 'Configure SOL Wallet';

  useEffect(() => {
    const fetchPrice = async () => {
      try {
        const res = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=solana&vs_currencies=usd');
        if (!res.ok) throw new Error('Coingecko failed');
        const data = await res.json();
        const price = data['solana']?.usd;
        if (price) {
          setSolPrice(price);
          return;
        }
      } catch (error) {
        console.error('Price fetch error:', error);
        if (!solPrice) setSolPrice(150); // Fallback
      }
    };
    fetchPrice();
    const interval = setInterval(fetchPrice, 30000);
    return () => clearInterval(interval);
  }, [solPrice]);

  const handleCopyAddress = () => {
    navigator.clipboard.writeText(recipientAddress);
    triggerHaptic('success');
  };

  const handleVerifyManual = async () => {
    if (!txHash || txHash.length < 32) {
      reportError('Please enter a valid Solana transaction hash');
      return;
    }

    try {
      setLoading(true);
      setPaymentError(null);
      triggerHaptic('selection');
      await verifyTransaction(txHash);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Verification failed';
      reportError(message);
    } finally {
      setLoading(false);
    }
  };

  const verifyTransaction = async (hash: string) => {
    setTxStatus('verifying');
    setVerificationProgress(0);

    const maxAttempts = 24;
    let attempts = 0;

    const poll = async () => {
      try {
        setVerificationProgress((prev) => Math.min(prev + 4, 95));

        const response = await fetch('/api/miniapp/payments/verify-solana', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ txHash: hash })
        });

        const data = await response.json();

        if (data.verified) {
          setVerificationProgress(100);
          setTxStatus('success');
          triggerHaptic('success');
          
          // Call process-crypto endpoint (which handles Solana)
          try {
            await fetch('/api/miniapp/payments/process-crypto', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                txHash: hash,
                amountUsd: data.amountUsd,
                amount: data.amount,
                price: data.solPrice,
                network: 'solana'
              })
            });
          } catch (err) {
            console.error('Payment processing error:', err);
          }
          
          onPaymentSuccess(data.amountUsd);
          return;
        }

        attempts++;
        if (attempts < maxAttempts) {
          const delay = Math.min(2000 * Math.pow(1.5, attempts), 30000);
          setTimeout(poll, delay);
        } else {
          setTxStatus('failed');
          reportError('Transaction verification timeout. If you sent the payment, please contact support.');
          triggerHaptic('error');
        }
      } catch (error) {
        console.error('Verification error:', error);
        attempts++;
        if (attempts < maxAttempts) {
          setTimeout(poll, 5000);
        } else {
          setTxStatus('failed');
          reportError('Verification failed');
          triggerHaptic('error');
        }
      }
    };

    poll();
  };

  return (
    <div className="space-y-4 p-4 rounded-2xl border border-purple-500/20 bg-purple-500/5">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
          theme === 'dark' ? 'bg-purple-500/20 text-purple-400' : 'bg-purple-100 text-purple-600'
        }`}>
          <Wallet className="w-5 h-5" />
        </div>
        <div>
          <h3 className="text-sm font-black uppercase tracking-tight">Solana Payment</h3>
          <p className={`text-[10px] font-bold uppercase tracking-widest ${
            theme === 'dark' ? 'text-white/50' : 'text-gray-500'
          }`}>Pay {solAmount} SOL (~{formatPrice(paymentAmount, 'USD', true)})</p>
        </div>
      </div>

      {/* Wallet Connection */}
      {paymentError && (
        <div role="alert" className={`p-3 rounded-xl border flex items-start gap-2 ${
          theme === 'dark' ? 'border-red-500/30 bg-red-500/10 text-red-400' : 'border-red-200 bg-red-50 text-red-600'
        }`}>
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span className="text-[11px] font-bold leading-snug break-words">{paymentError}</span>
        </div>
      )}

      <div className={`p-4 rounded-xl border transition-all ${
        isConnected 
          ? theme === 'dark' ? 'bg-green-500/10 border-green-500/30' : 'bg-green-50 border-green-200'
          : theme === 'dark' ? 'bg-white/5 border-white/10' : 'bg-gray-50 border-gray-200'
      }`}>
        {isConnected ? (
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-green-500/20 flex items-center justify-center">
                <ShieldCheck className="w-4 h-4 text-green-500" />
              </div>
              <div>
                <p className={`text-[10px] font-black uppercase tracking-widest ${
                  theme === 'dark' ? 'text-white/40' : 'text-gray-400'
                }`}>Connected Wallet</p>
                <p className="text-xs font-mono font-bold">
                  {address?.slice(0, 4)}...{address?.slice(-4)}
                </p>
              </div>
            </div>
            <button 
              type="button"
              aria-label="Disconnect wallet"
              onClick={() => {
                disconnect();
                triggerHaptic('selection');
              }}
              className={`p-2 rounded-lg hover:bg-black/10 transition-colors ${
                theme === 'dark' ? 'text-white/40 hover:text-white' : 'text-gray-400 hover:text-gray-600'
              }`}
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-3">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                theme === 'dark' ? 'bg-purple-500/20 text-purple-400' : 'bg-purple-100 text-purple-600'
              }`}>
                <Zap className="w-4 h-4" />
              </div>
              <div>
                <p className={`text-[10px] font-black uppercase tracking-widest ${
                  theme === 'dark' ? 'text-white/40' : 'text-gray-400'
                }`}>Direct Connection</p>
                <p className="text-[10px] font-medium opacity-70">Connect Phantom or OKX for faster payments</p>
              </div>
            </div>
            <button
              onClick={async () => {
                setPaymentError(null);
                triggerHaptic('selection');
                await connect();
              }}
              className="w-full py-2.5 bg-purple-600 hover:bg-purple-500 text-white font-black uppercase tracking-widest text-[10px] rounded-xl transition-all active:scale-95 flex items-center justify-center gap-2"
            >
              <Wallet className="w-3.5 h-3.5" />
              Connect Solana Wallet
            </button>
          </div>
        )}
      </div>

      {/* Manual Transfer Instructions */}
      <div className={`p-4 rounded-xl border ${
        theme === 'dark' ? 'bg-black/20 border-white/5' : 'bg-white border-gray-100'
      }`}>
        <p className={`text-[10px] font-black uppercase tracking-widest mb-3 ${
          theme === 'dark' ? 'text-white/40' : 'text-gray-400'
        }`}>1. Send SOL to this address</p>
        
        <div className="flex items-center gap-2 mb-4">
          <code className={`flex-1 p-2 rounded-lg text-[10px] font-mono break-all ${
            theme === 'dark' ? 'bg-white/5 text-purple-300' : 'bg-gray-50 text-purple-600'
          }`}>
            {recipientAddress}
          </code>
          <button 
            type="button"
            aria-label="Copy payment address"
            onClick={handleCopyAddress}
            className="p-2 rounded-lg bg-purple-600 text-white hover:bg-purple-500 transition-colors"
          >
            <Copy className="w-4 h-4" />
          </button>
        </div>

        <p className={`text-[10px] font-black uppercase tracking-widest mb-3 ${
          theme === 'dark' ? 'text-white/40' : 'text-gray-400'
        }`}>2. Enter Transaction Hash (Signature)</p>
        
        <div className="space-y-3">
          <input
            type="text"
            value={txHash}
            onChange={(e) => setTxHash(e.target.value)}
            placeholder="Paste Solana signature here..."
            className={`w-full p-3 rounded-xl text-base font-mono border transition-all ${
              theme === 'dark' 
                ? 'bg-white/5 border-white/10 text-white placeholder:text-white/20 focus:border-purple-500/50' 
                : 'bg-gray-50 border-gray-200 text-gray-900 placeholder:text-gray-400 focus:border-purple-300'
            }`}
            disabled={txStatus === 'verifying' || txStatus === 'success'}
          />
          
          {(!txStatus || txStatus === 'failed') && (
            <button
              onClick={handleVerifyManual}
              disabled={loading || !txHash || txHash.length < 32}
              className="w-full py-3 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-black uppercase tracking-widest rounded-xl transition-all disabled:opacity-50 disabled:grayscale active:scale-95"
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Verifying...
                </span>
              ) : (
                <span className="flex items-center justify-center gap-2">
                  <Zap className="w-4 h-4" />
                  Verify Payment
                </span>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Transaction Status */}
      {txStatus && (
        <div className={`p-3 rounded-xl border ${
          txStatus === 'success'
            ? theme === 'dark' ? 'border-green-500/30 bg-green-500/10' : 'border-green-300 bg-green-50'
            : txStatus === 'failed'
            ? theme === 'dark' ? 'border-red-500/30 bg-red-500/10' : 'border-red-300 bg-red-50'
            : theme === 'dark' ? 'border-purple-500/30 bg-purple-500/10' : 'border-purple-300 bg-purple-50'
        }`}>
          <div className="flex items-center gap-2 mb-2">
            {txStatus === 'success' ? (
              <>
                <Check className="w-4 h-4 text-green-600" />
                <span className="text-[10px] font-black uppercase text-green-600">Payment Verified!</span>
              </>
            ) : txStatus === 'failed' ? (
              <>
                <AlertCircle className="w-4 h-4 text-red-600" />
                <span className="text-[10px] font-black uppercase text-red-600">Payment Failed</span>
              </>
            ) : (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-purple-600" />
                <span className="text-[10px] font-black uppercase text-purple-600">
                  Verifying Transaction...
                </span>
              </>
            )}
          </div>
          {(txStatus === 'verifying') && (
            <div className="w-full h-1 bg-gray-300 rounded-full mt-2 overflow-hidden">
              <div
                className="h-full bg-purple-500 transition-all"
                style={{ width: `${verificationProgress}%` }}
              />
            </div>
          )}
        </div>
      )}

      {/* Info */}
      <div className="space-y-1">
        {solPrice && (
          <p className={`text-[9px] font-bold uppercase tracking-widest ${
            theme === 'dark' ? 'text-white/40' : 'text-gray-500'
          }`}>
            💡 Current SOL price: {formatPrice(solPrice, 'USD', true)} | 1 SOL = {formatPrice(solPrice, 'USD', true)}
          </p>
        )}
        <p className={`text-[8px] font-medium leading-tight ${
          theme === 'dark' ? 'text-white/30' : 'text-gray-400'
        }`}>
          Transactions usually take 30-60 seconds to finalize on Solana. 
          Please ensure you send the exact amount of SOL.
        </p>
      </div>
    </div>
  );
};
