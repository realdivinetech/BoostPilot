'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Eye, EyeOff, MailCheck, Moon, Sun, Zap } from 'lucide-react';

type Mode = 'login' | 'signup' | 'forgot' | 'check-email' | 'forgot-sent';

interface AuthScreenProps {
  theme: 'dark' | 'light';
  onAuthed: () => void | Promise<void>;
  onToggleTheme?: () => void;
}

const ERROR_COPY: Record<string, string> = {
  invalid_credentials: 'Incorrect email or password.',
  email_not_verified: 'Verify your email first — check your inbox for the link.',
  account_exists: 'An account with this email already exists. Try signing in instead.',
  account_blocked: 'This account has been suspended. Contact support.',
  account_conflict: 'This email is already linked to a different sign-in method. Contact support.',
  account_setup_failed: 'We could not finish setting up your account. This is a temporary problem — try again in a few minutes.',
  signup_failed: 'Could not create the account. Try again.',
  login_failed: 'Sign-in failed. Try again.',
  login_unavailable: 'Sign-in is temporarily unavailable. Try again in a minute.',
  rate_limited: 'Too many attempts. Wait a minute and try again.',
  invalid_body: 'Invalid request. Try again.',
  code_create_failed: 'Could not create the Telegram sign-in link. Try again.',
  telegram_unavailable: 'Telegram sign-in is unavailable right now. Use email instead.',
  resend_failed: 'Could not resend the email. Wait a minute and try again.',
  telegram_auth_failed: 'Telegram verification failed. Try again.',
  telegram_login_failed: 'Could not sign in with Telegram. Try again.',
  user_lookup_failed: 'Could not load your account. Try again.',
  missing_code: 'This email link is invalid. Request a new one.',
  expired_link: 'This link expired or was already used. Request a new one.',
  auth_error: 'We could not complete that sign-in. Try again.',
  network: 'Network error. Check your connection and try again.',
};

function mapError(code?: string): string {
  if (!code) return 'Something went wrong. Try again.';
  if (ERROR_COPY[code]) return ERROR_COPY[code];
  if (code.startsWith('Enter a valid') || code.startsWith('Password') || code.startsWith('Email too long')) {
    return code;
  }
  return 'Something went wrong. Try again.';
}

/** Read and clean ?auth_error=... left by the email-link callback. */
function readInitialError(): string | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const code = params.get('auth_error');
  if (!code) return null;
  params.delete('auth_error');
  const qs = params.toString();
  try {
    window.history.replaceState(null, '', `${window.location.pathname}${qs ? `?${qs}` : ''}`);
  } catch {}
  return mapError(code);
}

export function AuthScreen({ theme, onAuthed, onToggleTheme }: AuthScreenProps) {
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(readInitialError);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [resend, setResend] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [botUsername, setBotUsername] = useState('');
  const [tgLogin, setTgLogin] = useState<{ code: string; url: string } | null>(null);
  const [tgLoginBusy, setTgLoginBusy] = useState(false);
  const [tgLoginNotice, setTgLoginNotice] = useState<string | null>(null);
  const telegramRef = useRef<HTMLDivElement>(null);
  const autoContinuedRef = useRef(false);
  const modeRef = useRef<Mode>(mode);

  useEffect(() => {
    let alive = true;
    fetch('/api/app/auth/session', { cache: 'no-store' })
      .then(r => r.json())
      .then(d => {
        if (!alive) return;
        if (d?.botUsername) setBotUsername(d.botUsername);
        if (d?.authenticated && !autoContinuedRef.current) {
          autoContinuedRef.current = true;
          onAuthed();
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [onAuthed]);

  useEffect(() => {
    if (mode !== 'login' || !botUsername) return;
    const container = telegramRef.current;
    if (!container) return;

    (window as any).onTelegramAuth = (user: Record<string, unknown>) => {
      fetch('/api/app/auth/telegram-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(user),
      })
        .then(async res => {
          if (!res.ok) {
            const data = await res.json().catch(() => ({}));
            throw new Error(mapError(data.error));
          }
          setError(null);
          return onAuthed();
        })
        .catch(e => setError(e.message || mapError()));
    };

    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://telegram.org/js/telegram-widget.js?22';
    script.setAttribute('data-telegram-login', botUsername);
    script.setAttribute('data-size', 'large');
    script.setAttribute('data-radius', '14');
    script.setAttribute('data-userpic', 'false');
    script.setAttribute('data-onauth', 'onTelegramAuth(user)');
    container.appendChild(script);

    return () => {
      container.innerHTML = '';
      delete (window as any).onTelegramAuth;
    };
  }, [mode, botUsername, onAuthed]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setTimeout(() => setResendCooldown(c => c - 1), 1000);
    return () => clearTimeout(t);
  }, [resendCooldown]);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  // Poll for the bot claim of a deep-link sign-in code.
  useEffect(() => {
    const code = tgLogin?.code;
    if (!code) return;
    let alive = true;
    const iv = setInterval(async () => {
      try {
        const res = await fetch(`/api/app/auth/telegram-login-code?code=${encodeURIComponent(code)}`, { cache: 'no-store' });
        const data = await res.json().catch(() => ({}));
        if (!alive) return;
        if (data.status === 'ok') {
          clearInterval(iv);
          setTgLogin(null);
          await onAuthed();
          return;
        }
        if (data.status === 'pending') return;
        clearInterval(iv);
        setTgLogin(null);
        setTgLoginNotice(
          mapError(
            data.status === 'expired' ? 'expired_link' : data.status === 'blocked' ? 'account_blocked' : 'telegram_login_failed',
          ),
        );
      } catch {
        // transient network error - keep polling
      }
    }, 2500);
    return () => {
      alive = false;
      clearInterval(iv);
    };
  }, [tgLogin, onAuthed]);

  const startTelegramLogin = async () => {
    if (tgLoginBusy) return;
    setError(null);
    setTgLoginNotice(null);
    setTgLoginBusy(true);
    try {
      const res = await fetch('/api/app/auth/telegram-login-code', { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.code || !data.url) throw new Error(mapError('telegram_login_failed'));
      setTgLogin({ code: data.code, url: data.url });
    } catch (e: any) {
      setError(e?.message || mapError('telegram_login_failed'));
    } finally {
      setTgLoginBusy(false);
    }
  };

  const goTo = (next: Mode) => {
    setMode(next);
    setError(null);
    setErrorCode(null);
    setResend('idle');
    setTgLogin(null);
    setTgLoginNotice(null);
  };

  const resendEmail = async () => {
    if (resendCooldown > 0 || resend === 'sending') return;
    setError(null);
    setResend('sending');
    try {
      const res = await fetch('/api/app/auth/resend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, type: mode === 'forgot-sent' ? 'recovery' : 'signup' }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(mapError(data.error));
      setResend('sent');
      setResendCooldown(45);
    } catch (e: any) {
      setResend('error');
      setError(e?.message || mapError('resend_failed'));
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    const submitMode = mode;

    if (submitMode === 'signup' && password !== confirm) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      if (submitMode === 'forgot') {
        const res = await fetch('/api/app/auth/forgot', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(mapError(data.error));
        }
        if (modeRef.current === submitMode) goTo('forgot-sent');
        return;
      }

      const endpoint = submitMode === 'signup' ? '/api/app/auth/signup' : '/api/app/auth/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        if (data.error === 'account_exists') {
          if (modeRef.current === submitMode) {
            goTo('login');
            setError(mapError('account_exists'));
            setErrorCode('account_exists');
          }
          return;
        }
        const err: any = new Error(mapError(data.error));
        err.code = data.error;
        throw err;
      }

      if (submitMode === 'signup' && data.verified === false) {
        if (modeRef.current === submitMode) goTo('check-email');
        return;
      }

      await onAuthed();
    } catch (e: any) {
      if (modeRef.current === submitMode) {
        setError(e?.message || mapError());
        setErrorCode(e?.code || null);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const dark = theme === 'dark';
  const inputClass = `w-full h-12 px-4 rounded-2xl text-base font-black border transition-all focus:outline-none ${
    dark
      ? 'bg-white/5 border-white/10 text-white placeholder:text-white/30 focus:border-blue-500/60 focus:bg-white/[0.08]'
      : 'bg-white border-gray-200 text-gray-900 shadow-sm placeholder:text-gray-400 focus:border-blue-500/60'
  }`;
  const labelClass = `block text-[10px] font-black uppercase tracking-widest mb-2 transition-colors ${
    dark ? 'text-white/40' : 'text-gray-500'
  }`;
  const linkClass = `text-[11px] font-black uppercase tracking-widest transition-colors ${
    dark ? 'text-blue-400 hover:text-blue-300' : 'text-blue-600 hover:text-blue-700'
  }`;

  const titles: Record<Mode, { kicker: string; title: string; subtitle: string }> = {
    login: { kicker: 'Sign in', title: 'Welcome back', subtitle: 'Sign in to continue to BoostPilot.' },
    signup: {
      kicker: 'Create account',
      title: 'Get started',
      subtitle: 'One account for the app and the web.',
    },
    forgot: {
      kicker: 'Reset password',
      title: 'Forgot password?',
      subtitle: "We'll email you a secure link to set a new one.",
    },
    'check-email': {
      kicker: 'Verify email',
      title: 'Check your email',
      subtitle: `We sent a verification link to ${email || 'your inbox'}. Open it on this device to finish signing in.`,
    },
    'forgot-sent': {
      kicker: 'Check your email',
      title: 'Reset link sent',
      subtitle: 'If an account exists for this address, a password reset link is on its way.',
    },
  };
  const copy = titles[mode];

  return (
    <div className={`relative min-h-screen bg-background text-foreground flex items-center justify-center px-5 py-10 transition-colors duration-500 ${dark ? 'dark' : ''}`}>
      {onToggleTheme && (
        <button
          type="button"
          aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
          onClick={onToggleTheme}
          className={`absolute top-5 right-5 w-9 h-9 rounded-2xl flex items-center justify-center transition-all border active:scale-90 shadow-sm before:absolute before:-inset-1.5 before:content-[''] ${
            dark ? 'bg-white/5 border-white/10 text-yellow-400 hover:bg-white/10' : 'bg-white border-gray-200 text-indigo-600 hover:bg-gray-50'
          }`}
        >
          {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      )}

      <div className="w-full max-w-sm">
        <div className="flex items-center justify-center gap-2 mb-6">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-2xl bg-blue-600 shadow-lg shadow-blue-600/30">
            <Zap className="h-5 w-5 text-white" strokeWidth={2.5} />
          </span>
          <span className="text-lg font-black tracking-tight">BoostPilot</span>
        </div>

        <div className={`rounded-[2rem] border p-6 sm:p-7 transition-colors duration-500 ${
          dark ? 'bg-white/[0.04] border-white/10 shadow-2xl shadow-black/40' : 'bg-white border-gray-100 shadow-xl shadow-black/5'
        }`}>
          <p className="text-[10px] font-black uppercase tracking-[0.2em] text-blue-600 mb-2">{copy.kicker}</p>
          <h1 className="text-2xl font-black tracking-tight mb-1.5">{copy.title}</h1>
          <p className={`text-sm leading-relaxed mb-6 ${dark ? 'text-white/50' : 'text-gray-500'}`}>{copy.subtitle}</p>

          {error && (
            <div
              role="alert"
              className={`mb-5 rounded-2xl border px-4 py-3 text-sm font-bold leading-snug ${
                dark ? 'bg-red-500/10 border-red-500/30 text-red-400' : 'bg-red-50 border-red-200 text-red-600'
              }`}
            >
              {error}
              {mode === 'login' && errorCode === 'email_not_verified' && email && (
                <button
                  type="button"
                  onClick={resendEmail}
                  disabled={resendCooldown > 0 || resend === 'sending'}
                  className={`mt-3 w-full h-10 rounded-xl border text-[10px] font-black uppercase tracking-[0.2em] transition-all flex items-center justify-center gap-2 disabled:opacity-60 ${
                    dark ? 'bg-white/5 border-white/10 text-white/70 hover:bg-white/10' : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  {resend === 'sending'
                    ? 'Sending…'
                    : resend === 'sent'
                      ? 'Email sent — check inbox'
                      : resendCooldown > 0
                        ? `Resend in ${resendCooldown}s`
                        : 'Resend verification email'}
                </button>
              )}
            </div>
          )}

          {(mode === 'login' || mode === 'signup' || mode === 'forgot') && (
            <form onSubmit={submit} className="space-y-4">
              <div>
                <label htmlFor="auth-email" className={labelClass}>Email</label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  className={inputClass}
                />
              </div>

              {(mode === 'login' || mode === 'signup') && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label htmlFor="auth-password" className={`${labelClass} mb-0`}>Password</label>
                    {mode === 'login' && (
                      <button
                        type="button"
                        onClick={() => goTo('forgot')}
                        className={linkClass}
                      >
                        Forgot?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                      placeholder={mode === 'signup' ? 'Create a password' : 'Your password'}
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      className={`${inputClass} pr-12`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(v => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className={`absolute right-3 top-1/2 -translate-y-1/2 transition-colors ${
                        dark ? 'text-white/40 hover:text-white/70' : 'text-gray-400 hover:text-gray-600'
                      }`}
                    >
                      {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                    </button>
                  </div>
                  {mode === 'signup' && (
                    <p className={`mt-2 text-[11px] font-bold leading-snug ${dark ? 'text-white/35' : 'text-gray-400'}`}>
                      8+ characters with an uppercase letter, a lowercase letter and a number.
                    </p>
                  )}
                </div>
              )}

              {mode === 'signup' && (
                <div>
                  <label htmlFor="auth-confirm" className={labelClass}>Confirm password</label>
                  <input
                    id="auth-confirm"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="new-password"
                    placeholder="Repeat your password"
                    value={confirm}
                    onChange={e => setConfirm(e.target.value)}
                    className={inputClass}
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-12 rounded-2xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-[10px] font-black uppercase tracking-[0.2em] transition-all flex items-center justify-center gap-2 shadow-lg shadow-blue-600/20"
              >
                {submitting
                  ? 'Please wait…'
                  : mode === 'login'
                    ? 'Sign in'
                    : mode === 'signup'
                      ? 'Create account'
                      : 'Send reset link'}
              </button>
            </form>
          )}

          {(mode === 'check-email' || mode === 'forgot-sent') && (
            <div className="space-y-5">
              <div className={`flex items-center justify-center h-14 w-14 rounded-2xl mx-auto ${
                dark ? 'bg-blue-500/15 text-blue-400' : 'bg-blue-50 text-blue-600'
              }`}>
                <MailCheck className="h-7 w-7" />
              </div>

              {resend === 'sent' && (
                <div className={`rounded-2xl border px-4 py-3 text-center text-sm font-bold leading-snug ${
                  dark ? 'bg-blue-500/10 border-blue-500/30 text-blue-400' : 'bg-blue-50 border-blue-200 text-blue-600'
                }`}>
                  Email sent again. If it is still missing, check your spam folder.
                </div>
              )}

              <button
                type="button"
                onClick={resendEmail}
                disabled={resendCooldown > 0 || resend === 'sending'}
                className={`w-full h-12 rounded-2xl border text-[10px] font-black uppercase tracking-[0.2em] transition-all flex items-center justify-center gap-2 disabled:opacity-60 ${
                  dark ? 'bg-white/5 border-white/10 text-white/70 hover:bg-white/10' : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'
                }`}
              >
                {resend === 'sending'
                  ? 'Sending…'
                  : resendCooldown > 0
                    ? `Resend in ${resendCooldown}s`
                    : 'Resend email'}
              </button>

              <button
                type="button"
                onClick={() => goTo('login')}
                className="w-full h-12 rounded-2xl border text-[10px] font-black uppercase tracking-[0.2em] transition-all flex items-center justify-center gap-2 bg-blue-600 text-white hover:bg-blue-500 shadow-lg shadow-blue-600/20 border-transparent"
              >
                <ArrowLeft className="h-4 w-4" /> Back to sign in
              </button>
            </div>
          )}

          {mode === 'login' && (
            <>
              {botUsername && (
                <div className="mt-6">
                  <div className="flex items-center gap-3 mb-4">
                    <div className={`h-px flex-1 ${dark ? 'bg-white/10' : 'bg-gray-200'}`} />
                    <span className={`text-[10px] font-black uppercase tracking-widest ${dark ? 'text-white/40' : 'text-gray-400'}`}>
                      or
                    </span>
                    <div className={`h-px flex-1 ${dark ? 'bg-white/10' : 'bg-gray-200'}`} />
                  </div>
                  <div ref={telegramRef} className="flex justify-center min-h-[46px]" />
                  <p className={`mt-3 text-center text-[11px] font-bold leading-snug ${dark ? 'text-white/35' : 'text-gray-400'}`}>
                    After entering your number, approve the login request that appears inside your Telegram app.
                  </p>

                  {tgLoginNotice && (
                    <div
                      role="alert"
                      className={`mt-4 rounded-2xl border px-4 py-3 text-sm font-bold leading-snug ${
                        dark ? 'bg-red-500/10 border-red-500/30 text-red-400' : 'bg-red-50 border-red-200 text-red-600'
                      }`}
                    >
                      {tgLoginNotice}
                    </div>
                  )}

                  <div className="mt-4">
                    <button
                      type="button"
                      onClick={startTelegramLogin}
                      disabled={tgLoginBusy}
                      className={`w-full h-12 rounded-2xl border text-[10px] font-black uppercase tracking-[0.2em] transition-all flex items-center justify-center gap-2 disabled:opacity-60 ${
                        dark ? 'bg-white/5 border-white/10 text-white/70 hover:bg-white/10' : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'
                      }`}
                    >
                      {tgLoginBusy
                        ? 'Creating code…'
                        : tgLogin
                          ? 'Waiting for Telegram…'
                          : 'Open Telegram to sign in'}
                    </button>

                    {tgLogin && (
                      <div className={`mt-3 rounded-2xl border px-4 py-3 text-center text-sm font-bold leading-snug ${
                        dark ? 'bg-white/5 border-white/10 text-white/70' : 'bg-gray-50 border-gray-200 text-gray-600'
                      }`}>
                        Tap the bot&apos;s start link below, then return here.
                        <a
                          href={tgLogin.url}
                          target="_blank"
                          rel="noreferrer"
                          className={`mt-2 inline-flex w-full h-10 items-center justify-center rounded-xl text-[10px] font-black uppercase tracking-[0.2em] transition-colors ${
                            dark ? 'bg-blue-600/20 text-blue-300 hover:bg-blue-600/30' : 'bg-blue-50 text-blue-700 hover:bg-blue-100'
                          }`}
                        >
                          Open in Telegram
                        </a>
                      </div>
                    )}
                  </div>
                </div>
              )}
              <p className={`mt-6 text-center text-sm font-bold ${dark ? 'text-white/50' : 'text-gray-500'}`}>
                New here?{' '}
                <button type="button" onClick={() => goTo('signup')} className={linkClass}>
                  Create an account
                </button>
              </p>
            </>
          )}

          {mode === 'signup' && (
            <p className={`mt-6 text-center text-sm font-bold ${dark ? 'text-white/50' : 'text-gray-500'}`}>
              Already have an account?{' '}
              <button type="button" onClick={() => goTo('login')} className={linkClass}>
                Sign in
              </button>
            </p>
          )}

          {mode === 'forgot' && (
            <button
              type="button"
              onClick={() => goTo('login')}
              className={`mt-6 mx-auto flex items-center gap-1.5 ${linkClass}`}
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to sign in
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
