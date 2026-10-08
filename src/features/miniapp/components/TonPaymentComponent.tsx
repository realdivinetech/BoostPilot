import React, { useState, useEffect } from 'react';
import { useTonWallet } from '@/lib/ton/useTonWallet';
import { buildJettonTransferPayload, tokenAmountToQuanta } from '@/lib/ton/jetton';
import { Wallet, Zap, Check, AlertCircle, Loader2, LogOut } from 'lucide-react';
import { formatPrice } from '../utils';

interface TonPaymentProps {
  theme: 'dark' | 'light';
  paymentAmount: number;
  onPaymentSuccess: (amountUsd: number) => void;
  onPaymentError: (error: string) => void;
  triggerHaptic: (style: 'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'error' | 'selection') => void;
}

type PayToken = 'gram' | 'usdt';

/** Unix timestamp (seconds) for a TonConnect request's validUntil field. */
const validUntilInSeconds = (secondsFromNow: number) => Math.floor(Date.now() / 1000) + secondsFromNow;

export const TonPaymentComponent: React.FC<TonPaymentProps> = ({
  theme,
  paymentAmount,
  onPaymentSuccess,
  onPaymentError,
  triggerHaptic
}) => {
  const wallet = useTonWallet();
  const [loading, setLoading] = useState(false);
  const [txHash, setTxHash] = useState<string | null>(null);
  const [txStatus, setTxStatus] = useState<'pending' | 'verifying' | 'success' | 'failed' | null>(null);
  const [verificationProgress, setVerificationProgress] = useState(0);
  const [tonPrice, setTonPrice] = useState<number | null>(null);
  const [usdtPrice, setUsdtPrice] = useState<number | null>(null);
  const [payToken, setPayToken] = useState<PayToken>('gram');
  const [paymentError, setPaymentError] = useState<string | null>(null);

  const reportError = (message: string) => {
    setPaymentError(message);
    onPaymentError(message);
  };

  const tokenSymbol = payToken === 'gram' ? 'GRAM' : 'USDT';
  const activePrice = payToken === 'gram' ? tonPrice : usdtPrice;

  // Token amount the wallet will send (quoted from the live price)
  const sendAmount = activePrice
    ? (paymentAmount / activePrice).toFixed(payToken === 'gram' ? 3 : 2)
    : '...';

  useEffect(() => {
    // Fetch current token prices from multiple sources for reliability
    const fetchPrices = async () => {
      let gramLoaded = false;
      try {
        // GRAM (native coin): Primary Coingecko
        const res = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=the-open-network&vs_currencies=usd');
        if (res.ok) {
          const data = await res.json();
          const price = data['the-open-network']?.usd;
          if (price) {
            setTonPrice(price);
            gramLoaded = true;
          }
        }
      } catch (error) {
        console.error('Price fetch error (GRAM):', error);
      }
      if (!gramLoaded) {
        try {
          // Secondary: Tonapi.io
          const res2 = await fetch('https://tonapi.io/v2/rates?tokens=ton&currencies=usd');
          if (res2.ok) {
            const data2 = await res2.json();
            const price2 = data2.rates?.TON?.prices?.USD;
            if (price2) setTonPrice(price2);
          }
        } catch (error) {
          console.error('Price fetch error (GRAM fallback):', error);
        }
      }
      setTonPrice((prev) => prev ?? 5.5); // reasonable fallback from recent history

      try {
        // USDT: Coingecko tether (stablecoin — fallback 1.0)
        const res = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=tether&vs_currencies=usd');
        if (res.ok) {
          const data = await res.json();
          const price = data['tether']?.usd;
          if (price) setUsdtPrice(price);
        }
      } catch (error) {
        console.error('USDT price fetch error:', error);
      }
      setUsdtPrice((prev) => prev ?? 1);
    };
    fetchPrices();
    const interval = setInterval(fetchPrices, 30000); // Update every 30s
    return () => clearInterval(interval);
  }, []);

  const handleConnectWallet = async () => {
    try {
      setLoading(true);
      setPaymentError(null);
      triggerHaptic('selection');
      console.log('Starting wallet connection...');
      await wallet.connect();
      console.log('Wallet connection completed');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to connect wallet';
      console.error('Connection failed:', message);
      reportError(message);
      triggerHaptic('error');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectToken = (token: PayToken) => {
    if (loading) return;
    setPayToken(token);
    setPaymentError(null);
    triggerHaptic('selection');
  };

  const handleSendPayment = async () => {
    if (!wallet.address) {
      reportError('Wallet not connected');
      return;
    }

    try {
      setLoading(true);
      setPaymentError(null);
      triggerHaptic('selection');

      // Recipient wallet address (from env)
      const recipientAddress = process.env.NEXT_PUBLIC_TON_WALLET_ADDRESS;
      if (!recipientAddress) {
        throw new Error('Recipient wallet not configured');
      }

      if (sendAmount === '...' || !activePrice) {
        throw new Error(`${tokenSymbol} price not loaded yet, try again in a moment`);
      }

      let messages: { address: string; amount: string; payload?: string }[];

      if (payToken === 'gram') {
        // Native coin transfer (in nanotons)
        const nanotons = Math.floor(parseFloat(sendAmount) * 1e9);
        messages = [{ address: recipientAddress, amount: nanotons.toString() }];
      } else {
        // USDT jetton transfer: target the payer's own jetton wallet with a
        // standard JettonTransfer body; gas (GRAM) is attached to the message.
        const prepRes = await fetch('/api/miniapp/payments/ton-prepare', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sender: wallet.address, token: 'usdt' }),
        });
        const prep = await prepRes.json().catch(() => null);
        if (!prepRes.ok || !prep?.jettonWallet) {
          throw new Error(prep?.error || 'Could not prepare USDT transfer');
        }
        const amountQuanta = tokenAmountToQuanta(parseFloat(sendAmount), prep.decimals);
        const payload = buildJettonTransferPayload({
          amountQuanta,
          destination: recipientAddress,
          responseDestination: wallet.address,
        });
        messages = [{ address: prep.jettonWallet, amount: prep.gasNano, payload }];
      }

      // TonConnect's SendTransactionRequest allows ONLY validUntil/network/from/messages —
      // any other top-level key fails client-side validation with
      // "Request contains extra properties".
      const transaction = {
        validUntil: validUntilInSeconds(300),
        messages,
      };

      // Send transaction. The wallet returns a message BOC (not a tx hash);
      // the server resolves the real on-chain tx during verification.
      const result = await wallet.sendTransaction(transaction);
      const boc = typeof result === 'string' ? result : (result as any)?.boc || '';
      setTxHash(boc);
      setTxStatus('pending');
      triggerHaptic('success');

      // Poll for transaction verification
      verifyTransaction(boc);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Payment failed';
      reportError(message);
      setTxStatus('failed');
      triggerHaptic('error');
    } finally {
      setLoading(false);
    }
  };

  const verifyTransaction = async (hash: string) => {
    setTxStatus('verifying');
    setVerificationProgress(0);

    // Poll with exponential backoff (max 2 minutes)
    const maxAttempts = 24;
    let attempts = 0;

    const poll = async () => {
      try {
        setVerificationProgress((prev) => Math.min(prev + 4, 95));

        const response = await fetch('/api/miniapp/payments/verify-ton', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            txHash: hash,
            sender: wallet.address,
            amount: sendAmount !== '...' ? parseFloat(sendAmount) : undefined,
            amountTon: sendAmount !== '...' ? parseFloat(sendAmount) : undefined,
            token: payToken,
          })
        });

        const data = await response.json();

        if (data.verified) {
          setVerificationProgress(100);
          // Server discovered the real on-chain hash (we only sent a BOC)
          const realHash = typeof data.txHash === 'string' && data.txHash ? data.txHash : hash;
          setTxHash(realHash);
          setTxStatus('success');
          triggerHaptic('success');
          onPaymentSuccess(data.amountUsd);

          // Call backend to process payment
          try {
            await fetch('/api/miniapp/payments/process-ton', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                txHash: realHash,
                amountUsd: data.amountUsd,
                amountTon: data.amount,
                tonPrice: data.tonPrice,
                token: payToken,
              })
            });
          } catch (err) {
            console.error('Payment processing error:', err);
          }
          return;
        }

        attempts++;
        if (attempts < maxAttempts) {
          // Exponential backoff: 2s, 4s, 8s, etc.
          const delay = Math.min(2000 * Math.pow(1.5, attempts), 30000);
          setTimeout(poll, delay);
        } else {
          setTxStatus('failed');
          reportError('Transaction verification timeout');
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

  const handleDisconnect = async () => {
    await wallet.disconnect();
    setTxHash(null);
    setTxStatus(null);
    triggerHaptic('light');
  };

  const tokenSelectable = wallet.isConnected && (!txStatus || txStatus === 'failed');

  return (
    <div className="space-y-4 p-4 rounded-2xl border border-blue-500/20 bg-blue-500/5">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
          theme === 'dark' ? 'bg-blue-500/20 text-blue-400' : 'bg-blue-100 text-blue-600'
        }`}>
          <Wallet className="w-5 h-5" />
        </div>
        <div>
          <h3 className="text-sm font-black uppercase tracking-tight">{tokenSymbol} Wallet Payment</h3>
          <p className={`text-[10px] font-bold uppercase tracking-widest ${
            theme === 'dark' ? 'text-white/50' : 'text-gray-500'
          }`}>Pay {sendAmount} {tokenSymbol} (~{formatPrice(paymentAmount, 'USD', true)}) on TON</p>
        </div>
      </div>

      {/* Token selector */}
      {tokenSelectable && (
        <div className="flex gap-2">
          {(['gram', 'usdt'] as const).map((t) => (
            <button
              key={t}
              onClick={() => handleSelectToken(t)}
              disabled={loading}
              className={`flex-1 py-2 rounded-xl text-[11px] font-black uppercase tracking-widest transition-all border disabled:opacity-50 ${
                payToken === t
                  ? 'border-blue-500/60 bg-blue-500/15 text-blue-500'
                  : theme === 'dark'
                    ? 'border-white/10 bg-white/5 text-white/50 hover:bg-white/10'
                    : 'border-gray-200 bg-gray-50 text-gray-500 hover:bg-gray-100'
              }`}
            >
              {t === 'gram' ? 'GRAM' : 'USDT'}
            </button>
          ))}
        </div>
      )}

      {paymentError && (
        <div role="alert" className={`p-3 rounded-xl border flex items-start gap-2 ${
          theme === 'dark' ? 'border-red-500/30 bg-red-500/10 text-red-400' : 'border-red-200 bg-red-50 text-red-600'
        }`}>
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span className="text-[11px] font-bold leading-snug break-words">{paymentError}</span>
        </div>
      )}

      {/* Wallet Connection Status */}
      {!wallet.isConnected ? (
        <button
          onClick={handleConnectWallet}
          disabled={loading || wallet.isLoading}
          className="w-full py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-black uppercase tracking-widest rounded-xl transition-all disabled:opacity-50 disabled:grayscale active:scale-95"
        >
          {loading ? (
            <span className="flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              Connecting...
            </span>
          ) : (
            <span className="flex items-center justify-center gap-2">
              <Wallet className="w-4 h-4" />
              Connect TON Wallet
            </span>
          )}
        </button>
      ) : (
        <>
          {/* Connected Wallet Info */}
          <div className={`p-3 rounded-xl border ${
            theme === 'dark' ? 'border-green-500/30 bg-green-500/10' : 'border-green-300 bg-green-50'
          }`}>
            <p className="text-[11px] font-black uppercase tracking-widest text-green-600">
              ✓ Wallet Connected
            </p>
            <p className="text-[10px] font-mono text-green-600 opacity-75 break-all">
              {wallet.address?.slice(0, 10)}...{wallet.address?.slice(-8)}
            </p>
          </div>

          {/* Transaction Status */}
          {txStatus && (
            <div className={`p-3 rounded-xl border ${
              txStatus === 'success'
                ? theme === 'dark' ? 'border-green-500/30 bg-green-500/10' : 'border-green-300 bg-green-50'
                : txStatus === 'failed'
                ? theme === 'dark' ? 'border-red-500/30 bg-red-500/10' : 'border-red-300 bg-red-50'
                : theme === 'dark' ? 'border-blue-500/30 bg-blue-500/10' : 'border-blue-300 bg-blue-50'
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
                    <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                    <span className="text-[10px] font-black uppercase text-blue-600">
                      {txStatus === 'pending' ? 'Waiting for confirmation...' : 'Verifying...'}
                    </span>
                  </>
                )}
              </div>
              {txHash && (
                <p className="text-[9px] font-mono text-opacity-75 break-all">{txHash}</p>
              )}
              {(txStatus === 'pending' || txStatus === 'verifying') && (
                <div className="w-full h-1 bg-gray-300 rounded-full mt-2 overflow-hidden">
                  <div
                    className="h-full bg-blue-500 transition-all"
                    style={{ width: `${verificationProgress}%` }}
                  />
                </div>
              )}
            </div>
          )}

          {/* Payment Button or Disconnect */}
          {!txStatus || txStatus === 'failed' ? (
            <button
              onClick={handleSendPayment}
              disabled={loading || paymentAmount < 1}
              className="w-full py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-black uppercase tracking-widest rounded-xl transition-all disabled:opacity-50 disabled:grayscale active:scale-95"
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Processing...
                </span>
              ) : (
                <span className="flex items-center justify-center gap-2">
                  <Zap className="w-4 h-4" />
                  Send {sendAmount} {tokenSymbol}
                </span>
              )}
            </button>
          ) : null}

          {/* Disconnect Button */}
          <button
            onClick={handleDisconnect}
            className={`w-full py-2 rounded-xl text-[11px] font-black uppercase tracking-widest transition-all ${
              theme === 'dark'
                ? 'bg-white/5 hover:bg-white/10 text-white/60'
                : 'bg-gray-100 hover:bg-gray-200 text-gray-600'
            }`}
          >
            <span className="flex items-center justify-center gap-2">
              <LogOut className="w-3 h-3" />
              Disconnect Wallet
            </span>
          </button>
        </>
      )}

      {/* Info */}
      {activePrice && (
        <p className={`text-[9px] font-bold uppercase tracking-widest ${
          theme === 'dark' ? 'text-white/40' : 'text-gray-500'
        }`}>
          {payToken === 'gram'
            ? `💡 1 GRAM = ${formatPrice(tonPrice ?? 0, 'USD', true)} | Native coin of the TON network (formerly TON)`
            : `💡 1 USDT = ${formatPrice(usdtPrice ?? 0, 'USD', true)} | USD stablecoin (Tether) on TON`}
        </p>
      )}
    </div>
  );
};
