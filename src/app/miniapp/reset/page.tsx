'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, KeyRound, Moon, Sun, Zap } from 'lucide-react';

function readInitialTheme(): 'dark' | 'light' {
  if (typeof window === 'undefined') return 'dark';
  try {
    return localStorage.getItem('bp_theme') === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

const AUTH_ERROR_COPY: Record<string, string> = {
  missing_code: 'This reset link is invalid. Request a new one.',
  expired_link: 'This reset link expired or was already used. Request a new one.',
  account_conflict: 'This email is linked to a different sign-in method. Contact support.',
  account_setup_failed: 'We could not finish setting up your account. This is a temporary problem — try again in a few minutes.',
  auth_error: 'We could not open that reset link. Request a new one.',
  invalid_body: 'Invalid request. Reload this page from the email link.',
  email_not_verified: 'Verify your email address before resetting the password.',
};

function readInitialError(): string | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const code = params.get('auth_error');
  if (!code) return null;
  params.delete('auth_error');
  params.delete('verified');
  const qs = params.toString();
  try {
    window.history.replaceState(null, '', `${window.location.pathname}${qs ? `?${qs}` : ''}`);
  } catch {}
  return AUTH_ERROR_COPY[code] || AUTH_ERROR_COPY.auth_error;
}

export default function ResetPasswordPage() {
  const router = useRouter();
  const [theme, setTheme] = useState<'dark' | 'light'>(readInitialTheme);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [nonce, setNonce] = useState('');
  const [nonceRequired, setNonceRequired] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(readInitialError);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const dark = theme === 'dark';

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    try {
      localStorage.setItem('bp_theme', next);
    } catch {}
    document.documentElement.classList.toggle('dark', next === 'dark');
  };

  const inputClass = `w-full h-12 px-4 rounded-2xl text-base font-black border transition-all focus:outline-none ${
    dark
      ? 'bg-white/5 border-white/10 text-white placeholder:text-white/30 focus:border-blue-500/60 focus:bg-white/[0.08]'
      : 'bg-white border-gray-200 text-gray-900 shadow-sm placeholder:text-gray-400 focus:border-blue-500/60'
  }`;
  const labelClass = `block text-[10px] font-black uppercase tracking-widest mb-2 ${dark ? 'text-white/40' : 'text-gray-500'}`;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setNotice(null);

    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    if (nonceRequired && !nonce.trim()) {
      setError('Enter the verification code we emailed you.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/app/auth/update-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password, ...(nonceRequired && nonce.trim() ? { nonce: nonce.trim() } : {}) }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        if (data.error === 'reauth_required') {
          setNonceRequired(true);
          return;
        }
        if (data.error === 'weak_password') {
          throw new Error('This password has appeared in a known data breach. Please choose a different one.');
        }
        if (data.error === 'reauth_invalid') {
          throw new Error('That code is invalid or expired. Request a new code and try again.');
        }
        if (res.status === 401 || data.error === 'unauthorized' || data.error === 'link_expired') {
          throw new Error('This reset link is invalid or expired. Request a new one.');
        }
        if (data.error === 'same_password') {
          throw new Error('Choose a password different from your current one.');
        }
        if (data.error === 'password_required') {
          throw new Error('This reset link is invalid or expired. Request a new one.');
        }
        if (data.error === 'update_failed') {
          throw new Error('Could not update the password. Try again.');
        }
        if (typeof data.error === 'string' && (data.error.startsWith('Password') || data.error.startsWith('Enter a valid'))) {
          throw new Error(data.error);
        }
        throw new Error('Something went wrong. Try again.');
      }

      setDone(true);
      setTimeout(() => router.push('/miniapp'), 1400);
    } catch (e: any) {
      setError(e?.message || 'Something went wrong. Try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const resendCode = async () => {
    if (resending || submitting) return;
    setError(null);
    setNotice(null);
    setResending(true);
    try {
      const res = await fetch('/api/app/auth/update-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resendNonce: true }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.error) {
        throw new Error('Could not send a new code. Try again in a moment.');
      }
      setNotice('A new code is on its way to your email.');
    } catch (e: any) {
      setError(e?.message || 'Could not send a new code. Try again in a moment.');
    } finally {
      setResending(false);
    }
  };

  return (
    <div className={`relative min-h-screen bg-background text-foreground flex items-center justify-center px-5 py-10 transition-colors duration-500 ${dark ? 'dark' : ''}`}>
      <button
        type="button"
        aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
        onClick={toggleTheme}
        className={`absolute top-5 right-5 w-9 h-9 rounded-2xl flex items-center justify-center transition-all border active:scale-90 shadow-sm ${
          dark ? 'bg-white/5 border-white/10 text-yellow-400 hover:bg-white/10' : 'bg-white border-gray-200 text-indigo-600 hover:bg-gray-50'
        }`}
      >
        {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
      </button>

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
          <p className="text-[10px] font-black uppercase tracking-[0.2em] text-blue-600 mb-2">New password</p>
          <h1 className="text-2xl font-black tracking-tight mb-1.5">Set a new password</h1>
          <p className={`text-sm leading-relaxed mb-6 ${dark ? 'text-white/50' : 'text-gray-500'}`}>
            Choose a strong password for your BoostPilot account.
          </p>

          {error && (
            <div
              role="alert"
              className={`mb-5 rounded-2xl border px-4 py-3 text-sm font-bold leading-snug ${
                dark ? 'bg-red-500/10 border-red-500/30 text-red-400' : 'bg-red-50 border-red-200 text-red-600'
              }`}
            >
              {error}
              <a
                href="/miniapp"
                className={`mt-3 block w-full h-10 rounded-xl border text-[10px] font-black uppercase tracking-[0.2em] transition-colors flex items-center justify-center ${
                  dark ? 'bg-white/5 border-white/10 text-white/70 hover:bg-white/10' : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'
                }`}
              >
                Back to sign in
              </a>
            </div>
          )}

          {notice && !error && (
            <div
              role="status"
              className={`mb-5 rounded-2xl border px-4 py-3 text-sm font-bold leading-snug ${
                dark ? 'bg-white/5 border-white/10 text-white/70' : 'bg-gray-50 border-gray-200 text-gray-600'
              }`}
            >
              {notice}
            </div>
          )}

          {done ? (
            <div className={`flex items-center gap-3 rounded-2xl border px-4 py-4 text-sm font-bold ${
              dark ? 'bg-blue-500/10 border-blue-500/30 text-blue-400' : 'bg-blue-50 border-blue-200 text-blue-600'
            }`}>
              <KeyRound className="h-5 w-5 shrink-0" />
              Password updated. Taking you back to the app…
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-4">
              <div>
                <label htmlFor="reset-password" className={labelClass}>Password</label>
                <div className="relative">
                  <input
                    id="reset-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="new-password"
                    placeholder="New password"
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
                <p className={`mt-2 text-[11px] font-bold leading-snug ${dark ? 'text-white/35' : 'text-gray-400'}`}>
                  8+ characters with an uppercase letter, a lowercase letter and a number.
                </p>
              </div>

              <div>
                <label htmlFor="reset-confirm" className={labelClass}>Confirm password</label>
                <input
                  id="reset-confirm"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  placeholder="Repeat new password"
                  value={confirm}
                  onChange={e => setConfirm(e.target.value)}
                  className={inputClass}
                />
              </div>

              {nonceRequired && (
                <div>
                  <label htmlFor="reset-nonce" className={labelClass}>Verification code</label>
                  <div
                    className={`mb-3 rounded-2xl border px-4 py-3 text-xs font-bold leading-snug ${
                      dark ? 'bg-amber-500/10 border-amber-500/30 text-amber-400' : 'bg-amber-50 border-amber-200 text-amber-700'
                    }`}
                  >
                    For your security, we emailed a code to confirm this change. Enter it below.
                  </div>
                  <input
                    id="reset-nonce"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    placeholder="6-digit code"
                    value={nonce}
                    onChange={e => setNonce(e.target.value.replace(/\s+/g, ''))}
                    maxLength={12}
                    className={`${inputClass} text-center tracking-[0.4em]`}
                  />
                  <button
                    type="button"
                    onClick={resendCode}
                    disabled={resending}
                    className={`mt-2 text-[11px] font-black uppercase tracking-[0.2em] transition-colors disabled:opacity-50 ${
                      dark ? 'text-blue-400 hover:text-blue-300' : 'text-blue-600 hover:text-blue-500'
                    }`}
                  >
                    {resending ? 'Sending…' : 'Resend code'}
                  </button>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-12 rounded-2xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-[10px] font-black uppercase tracking-[0.2em] transition-all flex items-center justify-center gap-2 shadow-lg shadow-blue-600/20"
              >
                {submitting ? 'Please wait…' : 'Update password'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
