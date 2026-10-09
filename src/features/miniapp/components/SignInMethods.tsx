'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Link2, Mail, RefreshCcw, Send, X } from 'lucide-react';

type HapticStyle = 'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'error' | 'selection';

interface SignInMethodsProps {
  theme: 'dark' | 'light';
  user: any;
  triggerHaptic: (style: HapticStyle) => void;
  refreshUser?: () => void | Promise<void>;
}

type Panel = 'telegram' | 'email' | 'merge' | 'unlink-telegram' | 'unlink-email' | null;

const ERROR_COPY: Record<string, string> = {
  already_linked: 'That method is already linked.',
  too_many_codes: 'Too many active link codes — wait a few minutes and try again.',
  link_failed: 'Could not create the link. Try again.',
  bot_not_configured: 'The Telegram bot is not configured yet.',
  account_exists: 'That email already belongs to a BoostPilot account.',
  invalid_credentials: 'Incorrect password.',
  email_not_verified: "That mailbox isn't verified yet — open the verification link first.",
  both_have_email: 'Both accounts already have an email login. Contact support to merge them.',
  account_not_found: 'No BoostPilot account uses that email.',
  merge_failed: 'Merge failed — nothing was changed.',
  link_email_first: 'Link a verified email first, then you can unlink Telegram.',
  link_telegram_first: 'Link Telegram first, then you can unlink the email.',
  admin_email: 'That email holds an admin role and cannot be removed.',
  password_required: 'Enter your password to confirm.',
  credential_in_use: 'Could not remove that credential — try again later.',
  unlink_failed: 'Could not unlink. Try again.',
  not_linked: 'Nothing to unlink.',
  unauthorized: 'Your session expired. Sign in again.',
  network: 'Network error — check your connection and try again.',
};

function mapError(code?: string): string {
  if (!code) return 'Something went wrong. Try again.';
  if (ERROR_COPY[code]) return ERROR_COPY[code];
  if (code.startsWith('Enter a valid') || code.startsWith('Password') || code.startsWith('Email too long')) {
    return code;
  }
  return 'Something went wrong. Try again.';
}

async function post(path: string, body: Record<string, unknown>) {
  try {
    const res = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      cache: 'no-store',
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: { error: 'network' } };
  }
}

export function SignInMethods({ theme, user, triggerHaptic, refreshUser }: SignInMethodsProps) {
  const [panel, setPanel] = useState<Panel>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [link, setLink] = useState<{ code: string; url: string; expiresAt: number } | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mergePassword, setMergePassword] = useState('');
  const [unlinkPassword, setUnlinkPassword] = useState('');

  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const refreshRef = useRef(refreshUser);

  useEffect(() => {
    refreshRef.current = refreshUser;
  });

  const dark = theme === 'dark';
  const hasTelegram = !!user?.telegram_id;
  const hasEmail = !!user?.auth_user_id && !!user?.email;
  const emailVerified = !!user?.email_verified;

  const inputClass = `w-full h-11 px-4 rounded-xl text-sm font-black border transition-all focus:outline-none ${
    dark
      ? 'bg-white/5 border-white/10 text-white placeholder:text-white/30 focus:border-blue-500/60'
      : 'bg-white border-gray-200 text-gray-900 shadow-sm placeholder:text-gray-400 focus:border-blue-500/60'
  }`;
  const labelClass = `block text-[10px] font-black uppercase tracking-widest mb-1.5 ${dark ? 'text-white/40' : 'text-gray-500'}`;

  const stopPolling = () => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  };

  useEffect(() => stopPolling, []);

  useEffect(() => {
    if (!link) return;
    const tick = () => setSecondsLeft(Math.max(0, Math.round((link.expiresAt - Date.now()) / 1000)));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [link]);

  useEffect(() => {
    if (!link || pollRef.current) return;
    pollRef.current = setInterval(async () => {
      try {
        const res = await fetch('/api/app/auth/session', { cache: 'no-store' });
        const data = await res.json();
        if (data?.user?.telegram_id) {
          stopPolling();
          setLink(null);
          setPanel(null);
          setNotice('Telegram linked to your account.');
          triggerHaptic('success');
          await refreshRef.current?.();
        }
      } catch {}
    }, 4000);
    return stopPolling;
  }, [link, triggerHaptic]);

  const reset = () => {
    setPanel(null);
    setError(null);
    setNotice(null);
    setLink(null);
    setCopied(false);
    setEmail('');
    setPassword('');
    setMergePassword('');
    setUnlinkPassword('');
    stopPolling();
  };

  const openPanel = (next: Panel) => {
    setError(null);
    setNotice(null);
    setCopied(false);
    if (next === 'telegram') setLink(null);
    setPanel(next);
    triggerHaptic('light');
  };

  const createLinkCode = async () => {
    setBusy(true);
    setError(null);
    const { ok, data } = await post('/api/app/auth/link/telegram', {});
    setBusy(false);
    if (!ok) {
      setError(mapError(data.error));
      return;
    }
    setLink({
      code: data.code,
      url: data.url,
      expiresAt: Date.now() + (Number(data.expires_in) || 600) * 1000,
    });
    triggerHaptic('light');
  };

  const linkEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    const { ok, data } = await post('/api/app/auth/link/email', { email, password });
    setBusy(false);

    if (!ok) {
      if (data.error === 'account_exists') {
        setPanel('merge');
        setError(mapError('account_exists'));
        return;
      }
      setError(mapError(data.error));
      return;
    }

    triggerHaptic('success');
    if (data.needsVerification) {
      setNotice(`Verification sent to ${data.email}. Open the link to finish.`);
      setPanel(null);
      setPassword('');
    } else {
      setNotice('Email login linked to your account.');
      setPanel(null);
      setEmail('');
      setPassword('');
      await refreshRef.current?.();
    }
  };

  const mergeAccounts = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    const { ok, data } = await post('/api/app/auth/link/email/merge', { email, password: mergePassword });
    setBusy(false);

    if (!ok) {
      setError(mapError(data.error));
      return;
    }

    triggerHaptic('success');
    setNotice('Accounts merged. This account is now linked to that email.');
    setPanel(null);
    setMergePassword('');
    setPassword('');
    await refreshRef.current?.();
  };

  const unlink = async (target: 'telegram' | 'email') => {
    if (busy) return;
    setBusy(true);
    setError(null);
    const body: Record<string, unknown> = { target };
    if (target === 'email') body.password = unlinkPassword;
    const { ok, data } = await post('/api/app/auth/unlink', body);
    setBusy(false);

    if (!ok) {
      setError(mapError(data.error));
      return;
    }

    triggerHaptic('warning');
    setNotice(target === 'telegram' ? 'Telegram unlinked.' : 'Email login removed.');
    setPanel(null);
    setUnlinkPassword('');
    await refreshRef.current?.();
  };

  const copyLink = () => {
    if (!link) return;
    navigator.clipboard.writeText(link.url).then(() => {
      setCopied(true);
      triggerHaptic('success');
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const cardClass = `p-4 rounded-2xl border space-y-3 transition-colors ${
    dark ? 'bg-white/[0.03] border-white/10' : 'bg-gray-50 border-gray-100'
  }`;
  const primaryBtn = 'px-4 h-9 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-[10px] font-black uppercase tracking-widest transition-all active:scale-95 shadow-lg shadow-blue-600/20 disabled:opacity-60';
  const ghostBtn = `px-4 h-9 rounded-xl border text-[10px] font-black uppercase tracking-widest transition-all active:scale-95 ${
    dark ? 'border-white/15 text-white/70 hover:bg-white/5' : 'border-gray-200 text-gray-600 hover:bg-gray-100'
  }`;
  const dangerBtn = 'px-4 h-9 rounded-xl bg-red-600 hover:bg-red-500 text-white text-[10px] font-black uppercase tracking-widest transition-all active:scale-95 disabled:opacity-60';
  const statusText = `text-[9px] font-bold uppercase tracking-widest ${dark ? 'text-white/50' : 'text-gray-400'}`;

  return (
    <div className="p-6 rounded-xl border bg-card border-border shadow-sm space-y-4">
      <div className="flex items-center justify-between">
        <h3 className={`text-[10px] font-black uppercase tracking-[0.3em] ${dark ? 'text-white/60' : 'text-gray-400'}`}>
          Sign-in Methods
        </h3>
        <span className={`text-[9px] font-black uppercase tracking-widest ${
          hasTelegram && emailVerified ? 'text-green-500' : 'text-blue-500'
        }`}>
          {hasTelegram && emailVerified ? 'Fully linked' : `${[hasTelegram, hasEmail].filter(Boolean).length} of 2`}
        </span>
      </div>

      {error && (
        <div role="alert" className={`rounded-2xl border px-4 py-3 text-xs font-bold leading-snug ${
          dark ? 'bg-red-500/10 border-red-500/30 text-red-400' : 'bg-red-50 border-red-200 text-red-600'
        }`}>
          {error}
        </div>
      )}
      {notice && (
        <div className={`rounded-2xl border px-4 py-3 text-xs font-bold leading-snug flex items-start justify-between gap-3 ${
          dark ? 'bg-blue-500/10 border-blue-500/30 text-blue-400' : 'bg-blue-50 border-blue-200 text-blue-600'
        }`}>
          <span>{notice}</span>
          <button type="button" aria-label="Dismiss" onClick={() => setNotice(null)} className="shrink-0 opacity-70 hover:opacity-100">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
            hasTelegram ? 'bg-blue-500/15 text-blue-500' : dark ? 'bg-white/5 text-white/40' : 'bg-gray-100 text-gray-400'
          }`}>
            <Send className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-black text-foreground">Telegram</p>
            <p className={statusText}>
              {hasTelegram ? (user?.username ? `@${user.username}` : 'Linked') : 'Not linked'}
            </p>
          </div>
        </div>
        {hasTelegram ? (
          <button type="button" onClick={() => openPanel(panel === 'unlink-telegram' ? null : 'unlink-telegram')} className={ghostBtn}>
            Unlink
          </button>
        ) : (
          <button type="button" onClick={() => openPanel(panel === 'telegram' ? null : 'telegram')} className={primaryBtn}>
            <span className="inline-flex items-center gap-1.5"><Link2 className="h-3.5 w-3.5" /> Link</span>
          </button>
        )}
      </div>

      {panel === 'telegram' && !hasTelegram && (
        <div className={cardClass}>
          {!link ? (
            <>
              <p className={`text-xs leading-relaxed font-bold ${dark ? 'text-white/60' : 'text-gray-500'}`}>
                We&apos;ll generate a one-time link. Open it in Telegram and confirm on your phone to connect this account.
              </p>
              <div className="flex gap-2">
                <button type="button" onClick={createLinkCode} disabled={busy} className={primaryBtn}>
                  {busy ? 'Generating…' : 'Generate link'}
                </button>
                <button type="button" onClick={reset} className={ghostBtn}>Cancel</button>
              </div>
            </>
          ) : secondsLeft <= 0 ? (
            <>
              <p className="text-xs font-bold text-red-500">This link expired.</p>
              <button type="button" onClick={createLinkCode} disabled={busy} className={primaryBtn}>
                Generate a new link
              </button>
            </>
          ) : (
            <>
              <p className={`text-xs leading-relaxed font-bold ${dark ? 'text-white/60' : 'text-gray-500'}`}>
                Open this link in Telegram, then confirm there. This page will detect it automatically.
              </p>
              <div className={`flex items-center gap-2 p-3 rounded-xl border ${dark ? 'bg-black/40 border-white/5' : 'bg-white border-gray-100'}`}>
                <span className={`text-[10px] font-bold flex-1 truncate ${dark ? 'text-blue-400' : 'text-blue-600'}`}>
                  {link.url}
                </span>
                <button type="button" aria-label="Copy link" onClick={copyLink} className={`p-2 rounded-lg transition-all ${
                  dark ? 'bg-white/5 hover:bg-white/10 text-white/60' : 'bg-gray-100 hover:bg-gray-200 text-gray-500'
                }`}>
                  {copied ? <Check className="h-3.5 w-3.5 text-green-500" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className={`text-[9px] font-black uppercase tracking-widest ${dark ? 'text-white/40' : 'text-gray-400'}`}>
                  <RefreshCcw className="h-3 w-3 inline mr-1 animate-spin" />
                  Waiting for confirmation · {secondsLeft}s left
                </span>
                <a href={link.url} target="_blank" rel="noopener noreferrer" className={primaryBtn} onClick={() => triggerHaptic('light')}>
                  Open Telegram
                </a>
              </div>
            </>
          )}
        </div>
      )}

      <div className="h-px bg-border/60" />

      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
            hasEmail ? 'bg-emerald-500/15 text-emerald-500' : dark ? 'bg-white/5 text-white/40' : 'bg-gray-100 text-gray-400'
          }`}>
            <Mail className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-black text-foreground">Email & password</p>
            <p className={`${statusText} truncate`}>
              {hasEmail ? `${user.email}${emailVerified ? ' · Verified' : ' · Pending verification'}` : 'Not linked'}
            </p>
          </div>
        </div>
        {hasEmail ? (
          <button type="button" onClick={() => openPanel(panel === 'unlink-email' ? null : 'unlink-email')} className={ghostBtn}>
            Unlink
          </button>
        ) : (
          <button type="button" onClick={() => openPanel(panel === 'email' || panel === 'merge' ? null : 'email')} className={primaryBtn}>
            <span className="inline-flex items-center gap-1.5"><Link2 className="h-3.5 w-3.5" /> Link</span>
          </button>
        )}
      </div>

      {panel === 'email' && !hasEmail && (
        <form onSubmit={linkEmail} className={cardClass}>
          <div>
            <label htmlFor="link-email" className={labelClass}>Email</label>
            <input id="link-email" type="email" required autoComplete="email" placeholder="you@example.com"
              value={email} onChange={e => setEmail(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label htmlFor="link-password" className={labelClass}>New password</label>
            <input id="link-password" type="password" required autoComplete="new-password" minLength={8} placeholder="8+ characters"
              value={password} onChange={e => setPassword(e.target.value)} className={inputClass} />
            <p className={`mt-1.5 text-[10px] font-bold ${dark ? 'text-white/35' : 'text-gray-400'}`}>
              8+ characters with uppercase, lowercase and a number.
            </p>
          </div>
          <div className="flex gap-2">
            <button type="submit" disabled={busy} className={primaryBtn}>{busy ? 'Linking…' : 'Link email'}</button>
            <button type="button" onClick={reset} className={ghostBtn}>Cancel</button>
          </div>
          <button
            type="button"
            onClick={() => { setPanel('merge'); setError(null); }}
            className={`text-[10px] font-black uppercase tracking-widest text-left ${dark ? 'text-blue-400' : 'text-blue-600'}`}
          >
            This email already has an account? Merge instead →
          </button>
        </form>
      )}

      {panel === 'merge' && !hasEmail && (
        <form onSubmit={mergeAccounts} className={cardClass}>
          <div>
            <label htmlFor="merge-email" className={labelClass}>Email</label>
            <input id="merge-email" type="email" required autoComplete="email" placeholder="you@example.com"
              value={email} onChange={e => setEmail(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label htmlFor="merge-password" className={labelClass}>Password of that account</label>
            <input id="merge-password" type="password" required autoComplete="current-password"
              value={mergePassword} onChange={e => setMergePassword(e.target.value)} className={inputClass} />
            <p className={`mt-1.5 text-[10px] font-bold leading-snug ${dark ? 'text-white/35' : 'text-gray-400'}`}>
              Proves you own both sides. The other account&apos;s balance, orders and history are absorbed into this one.
            </p>
          </div>
          <div className="flex gap-2">
            <button type="submit" disabled={busy} className={primaryBtn}>{busy ? 'Merging…' : 'Merge & link'}</button>
            <button type="button" onClick={() => setPanel('email')} className={ghostBtn}>Back</button>
          </div>
        </form>
      )}

      {panel === 'unlink-email' && hasEmail && (
        <div className={cardClass}>
          <p className={`text-xs leading-relaxed font-bold ${dark ? 'text-white/60' : 'text-gray-500'}`}>
            {hasTelegram
              ? 'You’ll keep Telegram sign-in. Enter your password to confirm removal.'
              : 'Telegram isn’t linked — removing email would lock you out of this account.'}
          </p>
          <div>
            <label htmlFor="unlink-password" className={labelClass}>Password</label>
            <input id="unlink-password" type="password" autoComplete="current-password" placeholder="Your password"
              value={unlinkPassword} onChange={e => setUnlinkPassword(e.target.value)} className={inputClass} />
          </div>
          <div className="flex gap-2">
            <button type="button" disabled={busy || !unlinkPassword} onClick={() => unlink('email')} className={dangerBtn}>
              {busy ? 'Removing…' : 'Confirm unlink'}
            </button>
            <button type="button" onClick={reset} className={ghostBtn}>Cancel</button>
          </div>
        </div>
      )}

      {panel === 'unlink-telegram' && hasTelegram && (
        <div className={cardClass}>
          <p className={`text-xs leading-relaxed font-bold ${dark ? 'text-white/60' : 'text-gray-500'}`}>
            {emailVerified
              ? 'You’ll sign in with email instead. Your balance, orders and history stay exactly as they are. Opening the bot again later starts a fresh, separate account.'
              : 'A verified email is required before Telegram can be unlinked, so you always keep one way in.'}
          </p>
          <div className="flex gap-2">
            <button type="button" disabled={busy} onClick={() => unlink('telegram')} className={dangerBtn}>
              {busy ? 'Unlinking…' : 'Confirm unlink'}
            </button>
            <button type="button" onClick={reset} className={ghostBtn}>Cancel</button>
          </div>
        </div>
      )}
    </div>
  );
}
