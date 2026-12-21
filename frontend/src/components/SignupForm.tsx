'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Circle } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { ApiError } from '@/lib/api';
import { sanitizeCallbackUrl } from '@/lib/navigation';
import { GoogleLoginButton } from './GoogleLoginButton';

interface SignupFormProps {
  onSuccess?: () => void;
  onSwitchToLogin?: () => void;
  callbackUrl?: string;
}

export function SignupForm({ onSuccess, onSwitchToLogin, callbackUrl }: SignupFormProps) {
  const router = useRouter();
  const { signup, loginAsGuest } = useAuth();
  const safeCallbackUrl = sanitizeCallbackUrl(callbackUrl);
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isGuestLoading, setIsGuestLoading] = useState(false);
  const [showPasswordRequirements, setShowPasswordRequirements] = useState(false);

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

  const passwordRequirements = [
    { label: 'At least 8 characters', test: (p: string) => p.length >= 8 },
    { label: 'One uppercase letter', test: (p: string) => /[A-Z]/.test(p) },
    { label: 'One lowercase letter', test: (p: string) => /[a-z]/.test(p) },
    { label: 'One number', test: (p: string) => /\d/.test(p) },
    { label: 'One special character (@$!%*?&)', test: (p: string) => /[@$!%*?&]/.test(p) },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (username.length < 3 || username.length > 30) {
      setError('Username must be between 3 and 30 characters');
      return;
    }

    if (!/^[a-zA-Z0-9_]+$/.test(username)) {
      setError('Username can only contain letters, numbers, and underscores');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    if (!passwordRequirements.every((req) => req.test(password))) {
      setError('Password does not meet all requirements');
      return;
    }

    setIsLoading(true);

    try {
      await signup(email, password, username);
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
      <h2 className="mb-6 text-center text-2xl font-bold text-slate-900">Create account</h2>

      {error && (
        <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="username" className="mb-1.5 block text-sm font-medium text-slate-700">
            Username
          </label>
          <input
            id="username"
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
            disabled={isLoading}
            className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20 disabled:cursor-not-allowed disabled:bg-slate-100"
            placeholder="your_name"
            minLength={3}
            maxLength={30}
            pattern="[a-zA-Z0-9_]+"
            title="Username can only contain letters, numbers, and underscores"
          />
          <p className="mt-1 text-xs text-slate-500">3 to 30 characters: letters, numbers, and underscores.</p>
        </div>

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
            onFocus={() => setShowPasswordRequirements(true)}
            required
            disabled={isLoading}
            className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20 disabled:cursor-not-allowed disabled:bg-slate-100"
            placeholder="Create a strong password"
          />

          {showPasswordRequirements && (
            <div className="mt-2 space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
              <p className="mb-1 font-semibold text-slate-700">Password requirements:</p>
              {passwordRequirements.map((req) => {
                const met = req.test(password);
                return (
                  <div key={req.label} className="flex items-center gap-2">
                    {met ? (
                      <Check className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" strokeWidth={2.25} />
                    ) : (
                      <Circle className="h-3.5 w-3.5 shrink-0 text-slate-400" strokeWidth={1.75} />
                    )}
                    <span className={met ? 'font-medium text-slate-900' : 'text-slate-600'}>
                      {req.label}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div>
          <label htmlFor="confirmPassword" className="mb-1.5 block text-sm font-medium text-slate-700">
            Confirm Password
          </label>
          <input
            id="confirmPassword"
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
            disabled={isLoading}
            className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20 disabled:cursor-not-allowed disabled:bg-slate-100"
            placeholder="Re-enter password"
          />
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="h-11 w-full rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[var(--accent-hover)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/30 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isLoading ? 'Creating account...' : 'Sign up'}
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

      {onSwitchToLogin && (
        <p className="mt-5 text-center text-sm text-slate-600">
          Already have an account?{' '}
          <button
            type="button"
            onClick={onSwitchToLogin}
            className="font-semibold text-[var(--accent)] hover:text-[var(--accent-hover)] hover:underline"
          >
            Sign in
          </button>
        </p>
      )}
    </div>
  );
}
