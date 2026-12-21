'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import { useCart } from '@/lib/cart';
import { sanitizeCallbackUrl } from '@/lib/navigation';

function AuthCallbackInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { loginWithToken } = useAuth();
  const { mergeGuestCart } = useCart();
  const [error, setError] = useState('');
  const ran = useRef(false);
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current);
        redirectTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;

    const hash = typeof window !== 'undefined' ? window.location.hash : '';
    let token: string | null = null;
    if (hash && hash.length > 1) {
      const hashParams = new URLSearchParams(hash.slice(1));
      token = hashParams.get('token');
      // Clear token from the URL bar immediately so it never lingers in history.
      window.history.replaceState(null, '', '/auth/callback');
    }
    if (!token) {
      token = searchParams.get('token');
    }
    const errorParam = searchParams.get('error');

    const fail = (msg: string) => {
      setError(msg);
      redirectTimerRef.current = setTimeout(() => router.push('/login'), 2500);
    };

    if (errorParam) {
      fail('Authentication failed. Please try again.');
      return;
    }
    if (!token) {
      fail('No authentication token received.');
      return;
    }

    (async () => {
      try {
        await loginWithToken(token);
        mergeGuestCart();
        const rawDest = localStorage.getItem('postLoginRedirect');
        localStorage.removeItem('postLoginRedirect');
        router.replace(sanitizeCallbackUrl(rawDest));
      } catch {
        fail('Could not complete sign-in. Please try again.');
      }
    })();
  }, [searchParams, router, loginWithToken, mergeGuestCart]);

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8F9FA]">
        <div className="text-center">
          <div className="mb-2 text-red-600">{error}</div>
          <div className="text-sm text-slate-600">Redirecting to sign in...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F8F9FA]">
      <div className="text-center">
        <div className="mx-auto mb-4 h-12 w-12 animate-spin rounded-full border-4 border-slate-200 border-t-[var(--accent)]" />
        <div className="text-sm text-slate-600">Completing sign-in...</div>
      </div>
    </div>
  );
}

export default function AuthCallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#F8F9FA]">
          <div className="text-sm text-slate-600">Loading...</div>
        </div>
      }
    >
      <AuthCallbackInner />
    </Suspense>
  );
}