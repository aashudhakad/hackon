'use client';

import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { authApi, AuthResponse, UserProfile } from './api';

interface AuthContextType {
  user: UserProfile | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  isGuest: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (email: string, password: string, username: string) => Promise<void>;
  loginAsGuest: () => Promise<void>;
  /** Establishes a session from a JWT (Google OAuth callback) and loads the full profile. */
  loginWithToken: (token: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const PROTECTED_PREFIXES = ['/checkout', '/orders', '/profile'];

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Check for stored token on mount and passively verify it with /api/auth/me.
  useEffect(() => {
    const token = localStorage.getItem('auth_token');
    const storedUser = localStorage.getItem('user');

    if (token && storedUser) {
      try {
        setUser(JSON.parse(storedUser));
      } catch {
        localStorage.removeItem('auth_token');
        localStorage.removeItem('user');
        setIsLoading(false);
        return;
      }

      let cancelled = false;
      authApi
        .getProfile()
        .then((profile) => {
          if (cancelled) return;
          localStorage.setItem('user', JSON.stringify(profile));
          setUser(profile);
        })
        .catch(() => {
          // 401 is handled silently by the clickon:unauthorized event listener;
          // transient network errors keep the cached session alive.
        });
      setIsLoading(false);
      return () => {
        cancelled = true;
      };
    }
    setIsLoading(false);
  }, []);

  // Listen for 401 events dispatched by the API client (avoids full-page reloads)
  useEffect(() => {
    const handleUnauthorized = () => {
      localStorage.removeItem('auth_token');
      localStorage.removeItem('user');
      setUser(null);

      const isProtected = PROTECTED_PREFIXES.some(
        (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
      );
      if (isProtected) {
        router.replace(`/login?callbackUrl=${encodeURIComponent(pathname)}`);
      }
    };

    window.addEventListener('clickon:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('clickon:unauthorized', handleUnauthorized);
  }, [pathname, router]);

  const handleAuthResponse = (response: AuthResponse) => {
    localStorage.setItem('auth_token', response.token);
    localStorage.setItem('user', JSON.stringify(response.user));
    setUser(response.user);
  };

  const login = async (email: string, password: string) => {
    const response = await authApi.login(email, password);
    handleAuthResponse(response);
  };

  const signup = async (email: string, password: string, username: string) => {
    const response = await authApi.signup(email, password, username);
    handleAuthResponse(response);
  };

  const loginAsGuest = async () => {
    const response = await authApi.guestLogin();
    handleAuthResponse(response);
  };

  const loginWithToken = async (token: string) => {
    localStorage.setItem('auth_token', token);
    const profile = await authApi.getProfile();
    localStorage.setItem('user', JSON.stringify(profile));
    setUser(profile);
  };

  const logout = () => {
    localStorage.removeItem('auth_token');
    localStorage.removeItem('user');
    setUser(null);
  };

  const isGuest = Boolean(
    user && (user.isGuest || user.isDemo || user.id.startsWith('guest:')),
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: !!user,
        isGuest,
        login,
        signup,
        loginAsGuest,
        loginWithToken,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
