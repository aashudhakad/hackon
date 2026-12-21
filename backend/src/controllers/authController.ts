import { Response, Request } from 'express';
import { env } from '../config/env';
import { authService } from '../services/authService';
import { SignupInput, LoginInput } from './authSchemas';

export interface AuthRequest<T = unknown> extends Request {
  body: T;
  user?: {
    userId?: string;
    email?: string;
    name?: string;
    role?: string;
    isGuest?: boolean;
    isDemo?: boolean;
  };
}

/**
 * POST /api/auth/signup - Register a new user
 */
export async function signup(req: AuthRequest<SignupInput>, res: Response): Promise<void> {
  const { email, password, username } = req.body;
  const result = await authService.signup(email, password, username);
  res.status(201).json(result);
}

/**
 * POST /api/auth/login - Authenticate user
 */
export async function login(req: AuthRequest<LoginInput>, res: Response): Promise<void> {
  const { email, password } = req.body;
  const result = await authService.login(email, password);
  res.json(result);
}

/**
 * POST /api/auth/guest - Issue a stateless ephemeral guest demo session
 */
export async function guestLogin(_req: Request, res: Response): Promise<void> {
  const result = authService.createGuestSession();
  res.status(201).json(result);
}

/**
 * GET /api/auth/me - Get current user profile
 */
export async function getProfile(req: AuthRequest, res: Response): Promise<void> {
  if (!req.user || !req.user.userId) {
    res.status(401).json({ error: { code: 'NO_TOKEN', message: 'Not authenticated' } });
    return;
  }

  if (req.user.isGuest || req.user.isDemo || req.user.userId.startsWith('guest:')) {
    res.json({
      id: req.user.userId,
      email: req.user.email ?? 'guest@demo.clickon.local',
      username: 'guest_shopper',
      displayName: req.user.name ?? 'Guest Shopper',
      authProvider: 'guest',
      isGuest: true,
      isDemo: true,
      createdAt: new Date(),
    });
    return;
  }

  const profile = await authService.getUserProfile(req.user.userId);
  res.json(profile);
}

/**
 * GET /api/auth/google/callback - Google OAuth callback
 */
export async function googleCallback(req: AuthRequest, res: Response): Promise<void> {
  const frontendUrl = env.frontendUrl.replace(/\/+$/, '');
  try {
    const user = req.user as any;
    if (!user) {
      res.redirect(`${frontendUrl}/login?error=oauth_failed`);
      return;
    }

    const result = await authService.googleAuth(user);
    // Use URL hash fragment so tokens never leak into proxy logs or Referer headers.
    res.redirect(`${frontendUrl}/auth/callback#token=${encodeURIComponent(result.token)}`);
  } catch {
    res.redirect(`${frontendUrl}/login?error=oauth_failed`);
  }
}
