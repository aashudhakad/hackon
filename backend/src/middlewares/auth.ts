import { NextFunction, Request, Response } from 'express';
import { authService, JWTPayload } from '../services/authService';
import { userRepository } from '../repositories/userRepository';
import { AppError } from '../errors';

export interface AuthenticatedUser {
  userId: string;
  email: string;
  name?: string;
  role?: string;
  isGuest?: boolean;
  isDemo?: boolean;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser & Record<string, unknown>;
  userId?: string;
  isGuest?: boolean;
  isDemo?: boolean;
}

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader) return null;
  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer' || !parts[1]) {
    throw new AppError('Invalid authorization header format. Use: Bearer <token>', 401, 'INVALID_AUTH_FORMAT');
  }
  return parts[1];
}

function attachGuestOrValidate(
  req: AuthenticatedRequest,
  payload: JWTPayload,
): { isGuest: boolean } {
  const isGuest = payload.userId.startsWith('guest:') && payload.isDemo === true;
  if (isGuest) {
    req.user = {
      userId: payload.userId,
      email: payload.email,
      name: payload.name ?? 'Guest Shopper',
      role: 'guest',
      isGuest: true,
      isDemo: true,
    };
    req.userId = payload.userId;
    req.isGuest = true;
    req.isDemo = true;
    return { isGuest: true };
  }

  req.user = {
    userId: payload.userId,
    email: payload.email,
    isGuest: false,
    isDemo: false,
  };
  req.userId = payload.userId;
  req.isGuest = false;
  req.isDemo = false;
  return { isGuest: false };
}

/**
 * Middleware to protect routes requiring authentication.
 * Validates JWT token and verifies non-guest users still exist in MongoDB.
 */
export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  const authReq = req as AuthenticatedRequest;
  try {
    const token = extractBearerToken(req);
    if (!token) {
      throw new AppError('No authorization token provided.', 401, 'NO_TOKEN');
    }

    const payload = authService.verifyToken(token);
    const { isGuest } = attachGuestOrValidate(authReq, payload);

    if (!isGuest) {
      const user = await userRepository.findById(payload.userId);
      if (!user) {
        throw new AppError('Account no longer exists.', 401, 'USER_NOT_FOUND');
      }
    }

    next();
  } catch (error) {
    if (error instanceof AppError) {
      next(error);
      return;
    }
    next(new AppError('Authentication failed.', 401, 'AUTH_FAILED'));
  }
}

/**
 * Optional auth middleware for public routes that benefit from knowing userId
 * (e.g. per-user rate limiting and personalized homepage signals).
 */
export function optionalAuthenticate(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  const authReq = req as AuthenticatedRequest;
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      next();
      return;
    }
    const parts = authHeader.split(' ');
    if (parts.length === 2 && parts[0] === 'Bearer' && parts[1]) {
      const payload = authService.verifyToken(parts[1]);
      attachGuestOrValidate(authReq, payload);
    }
  } catch {
    // Silently ignore invalid/expired tokens on optional routes.
  }
  next();
}

/**
 * Rejects account-mutating requests from ephemeral guest demo sessions.
 */
export function rejectGuestMutation(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  const authReq = req as AuthenticatedRequest;
  if (authReq.isGuest || authReq.isDemo || authReq.user?.isGuest || authReq.user?.isDemo) {
    next(new AppError('Demo guest accounts are read-only.', 403, 'DEMO_ACCOUNT_READ_ONLY'));
    return;
  }
  next();
}
