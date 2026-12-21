import express, { Application, NextFunction, Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import passport from './config/passport';
import { env } from './config/env';
import { isMongoConnected } from './config/db';
import { apiRouter } from './routes';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler';

/** Extra HTTP security headers tailored for ClickOn API responses. */
function securityHeaders(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=(self)');
  if (env.nodeEnv === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
}

/**
 * Builds and configures the Express application. Kept separate from the server
 * bootstrap so it can be imported by integration tests.
 */
export function createApp(): Application {
  const app = express();

  // Required behind Render / reverse proxies so req.ip reflects the real client IP.
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(helmet());
  app.use(securityHeaders);
  app.use(
    cors({
      origin: (origin, callback) => {
        // Same-origin / server-to-server requests (e.g. Next.js rewrite proxy, curl) have no Origin header.
        if (!origin) {
          callback(null, true);
          return;
        }
        if (env.corsOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        // In production with empty or non-matching CORS_ORIGIN, deny cross-origin requests cleanly.
        callback(null, false);
      },
      credentials: true,
    }),
  );
  app.use(compression());
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));

  // Initialize stateless passport (no express-session / MemoryStore).
  app.use(passport.initialize());

  if (env.nodeEnv !== 'test') {
    app.use(morgan('dev'));
  }

  // Health/readiness probe.
  app.get('/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      mongo: isMongoConnected() ? 'connected' : 'in-memory-fallback',
      llm: env.llmEnabled ? 'http' : 'stub',
      gemini: env.geminiEnabled ? 'enabled' : 'fallback',
      uptimeSeconds: Math.round(process.uptime()),
    });
  });

  app.use('/api', apiRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
