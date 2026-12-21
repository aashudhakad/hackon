import { randomUUID } from 'crypto';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';
import { userRepository } from '../repositories/userRepository';
import { AppError } from '../errors';
import { env } from '../config/env';
import { IUser } from '../models/User';
import { logger } from '../config/logger';

// Valid 60-character bcrypt hash used to equalize login latency for unknown/OAuth-only emails.
const DUMMY_BCRYPT_HASH = '$2b$10$CwTycUXWue0Thq9StjUM0uJ8uV9xR8hC/7mN2K9fX5n2h8N0h0Q5S';
const GUEST_TOKEN_EXPIRY = '2h';

export interface JWTPayload {
  userId: string;
  email: string;
  name?: string;
  role?: string;
  isDemo?: boolean;
  iat: number;
  exp: number;
}

export interface AuthResponse {
  token: string;
  user: {
    id: string;
    email: string;
    username?: string;
    displayName?: string;
    profilePicture?: string;
    authProvider: string;
    isGuest?: boolean;
    isDemo?: boolean;
    createdAt: Date;
  };
}

class AuthService {
  /**
   * Register a new user and return JWT token.
   */
  async signup(email: string, password: string, username: string): Promise<AuthResponse> {
    const exists = await userRepository.emailExists(email);
    if (exists) {
      logger.warn('signup_email_exists', { event: 'auth_signup' });
      throw new AppError('Email is already registered.', 409, 'EMAIL_EXISTS');
    }

    let user: IUser;
    try {
      user = await userRepository.createUser(email, password, username);
    } catch (err) {
      const code = (err as { code?: number })?.code;
      if (code === 11000) {
        throw new AppError('Email or username is already registered.', 409, 'EMAIL_EXISTS');
      }
      throw err;
    }

    const token = this.generateToken(user);
    logger.info('signup_ok', { event: 'auth_signup', userId: user._id.toString() });

    return {
      token,
      user: {
        id: user._id.toString(),
        email: user.email,
        username: user.username,
        displayName: user.displayName,
        profilePicture: user.profilePicture,
        authProvider: user.authProvider,
        createdAt: user.createdAt,
      },
    };
  }

  /**
   * Authenticate user and return JWT token.
   */
  async login(email: string, password: string): Promise<AuthResponse> {
    const user = await userRepository.findByEmailWithPassword(email);

    if (!user || !user.password) {
      await bcrypt.compare(password, DUMMY_BCRYPT_HASH);
      logger.warn('login_invalid_credentials', { event: 'auth_login' });
      throw new AppError('Invalid credentials.', 401, 'INVALID_CREDENTIALS');
    }

    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) {
      logger.warn('login_invalid_password', { event: 'auth_login' });
      throw new AppError('Invalid credentials.', 401, 'INVALID_CREDENTIALS');
    }

    const token = this.generateToken(user);
    logger.info('login_ok', { event: 'auth_login', userId: user._id.toString() });

    return {
      token,
      user: {
        id: user._id.toString(),
        email: user.email,
        username: user.username,
        displayName: user.displayName,
        profilePicture: user.profilePicture,
        authProvider: user.authProvider,
        createdAt: user.createdAt,
      },
    };
  }

  /**
   * Issue a stateless ephemeral guest demo session (no DB user record).
   */
  createGuestSession(): AuthResponse {
    const userId = `guest:${randomUUID()}`;
    const email = 'guest@demo.clickon.local';
    const displayName = 'Guest Shopper';

    const token = jwt.sign(
      { userId, email, name: displayName, role: 'guest', isDemo: true },
      env.jwt.secret,
      { expiresIn: GUEST_TOKEN_EXPIRY, algorithm: 'HS256' },
    );

    logger.info('guest_session_created', { event: 'auth_guest', userId });

    return {
      token,
      user: {
        id: userId,
        email,
        username: 'guest_shopper',
        displayName,
        authProvider: 'guest',
        isGuest: true,
        isDemo: true,
        createdAt: new Date(),
      },
    };
  }

  /**
   * Authenticate Google OAuth user and return JWT token.
   */
  async googleAuth(user: IUser): Promise<AuthResponse> {
    const token = this.generateToken(user);
    logger.info('google_login_ok', { event: 'auth_google', userId: user._id.toString() });

    return {
      token,
      user: {
        id: user._id.toString(),
        email: user.email,
        username: user.username,
        displayName: user.displayName,
        profilePicture: user.profilePicture,
        authProvider: user.authProvider,
        createdAt: user.createdAt,
      },
    };
  }

  /**
   * Generate a JWT token for a user using env.jwt.expiresIn.
   */
  generateToken(user: IUser): string {
    const payload = {
      userId: user._id.toString(),
      email: user.email,
    };

    return jwt.sign(payload, env.jwt.secret, {
      expiresIn: env.jwt.expiresIn as jwt.SignOptions['expiresIn'],
      algorithm: 'HS256',
    });
  }

  /**
   * Verify and decode a JWT token.
   */
  verifyToken(token: string): JWTPayload {
    try {
      return jwt.verify(token, env.jwt.secret, {
        algorithms: ['HS256'],
      }) as JWTPayload;
    } catch (error) {
      if (error instanceof jwt.TokenExpiredError) {
        throw new AppError('Token has expired.', 401, 'TOKEN_EXPIRED');
      }
      if (error instanceof jwt.JsonWebTokenError) {
        throw new AppError('Invalid token.', 401, 'INVALID_TOKEN');
      }
      throw new AppError('Token verification failed.', 401, 'TOKEN_VERIFICATION_FAILED');
    }
  }

  /**
   * Get user profile by ID.
   */
  async getUserProfile(userId: string) {
    const user = await userRepository.findById(userId);
    if (!user) {
      throw new AppError('User not found.', 404, 'USER_NOT_FOUND');
    }

    return {
      id: user._id.toString(),
      email: user.email,
      username: user.username,
      displayName: user.displayName,
      profilePicture: user.profilePicture,
      authProvider: user.authProvider,
      createdAt: user.createdAt,
    };
  }
}

export const authService = new AuthService();
