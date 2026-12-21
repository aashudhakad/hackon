'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import { ApiError } from '@/lib/api';
import { sanitizeCallbackUrl } from '@/lib/navigation';
import { GoogleLoginButton } from './GoogleLoginButton';

interface LoginFormProps {
  onSuccess?: () => void;
  onSwitchToSignup?: () => void;
  callbackUrl?: string;
}

export function LoginForm({ onSuccess, onSwitchToSignup, callbackUrl }: LoginFormProps) {
  const router = useRouter();
  const { login, loginAsGuest } = useAuth();
  const safeCallbackUrl = sanitizeCallbackUrl(callbackUrl);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isGuestLoading, setIsGuestLoading] = useState(false);

  const handleGuestLogin = async () => {
    setError('');
    setIsGuestLoading(true);
    try {
      await loginAsGuest();
      if (onSuccess) {
        onSuccess();
      } else {
        router.replace(safeCallbackUrl);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not start guest session.');
    } finally {
      setIsGuestLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      await login(email, password);
      if (onSuccess) {
        onSuccess();
      } else {
        router.replace(safeCallbackUrl);
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Something went wrong. Please try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7">
      <h2 className="mb-6 text-center text-2xl font-bold text-slate-900">Sign in</h2>

      {error && (
        <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-slate-700">
            Email
          </label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            disabled={isLoading}
            className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20 disabled:cursor-not-allowed disabled:bg-slate-100"
            placeholder="you@example.com"
          />
        </div>

        <div>
          <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-slate-700">
            Password
          </label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            disabled={isLoading}
            className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20 disabled:cursor-not-allowed disabled:bg-slate-100"
            placeholder="Enter your password"
          />
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="h-11 w-full rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[var(--accent-hover)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/30 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isLoading ? 'Signing in...' : 'Sign in'}
        </button>
      </form>

      <div className="my-5 flex items-center gap-3">
        <span className="h-px flex-1 bg-slate-200" />
        <span className="text-xs font-medium uppercase tracking-wide text-slate-500">or</span>
        <span className="h-px flex-1 bg-slate-200" />
      </div>

      <GoogleLoginButton callbackUrl={safeCallbackUrl} />

      <div className="mt-3">
        <button
          type="button"
          onClick={handleGuestLogin}
          disabled={isLoading || isGuestLoading}
          className="h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-4 text-sm font-semibold text-slate-800 transition hover:border-[var(--accent)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isGuestLoading ? 'Starting demo...' : 'Continue as Guest (Instant Demo)'}
        </button>
        <p className="mt-1.5 text-center text-[11px] text-slate-500">
          Try checkout and order tracking right away. No account needed; demo orders clear after 24 hours.
        </p>
      </div>

      {onSwitchToSignup && (
        <p className="mt-5 text-center text-sm text-slate-600">
          Don&apos;t have an account?{' '}
          <button
            type="button"
            onClick={onSwitchToSignup}
            className="font-semibold text-[var(--accent)] hover:text-[var(--accent-hover)] hover:underline"
          >
            Sign up
          </button>
        </p>
      )}
    </div>
  );
}
