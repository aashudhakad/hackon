import { Router } from 'express';
import { env } from '../config/env';
import { asyncHandler } from '../middlewares/asyncHandler';
import { validateBody } from '../middlewares/validate';
import { imageUpload, audioUpload, imageIntentUpload } from '../middlewares/upload';
import {
  bundleSchema,
  checkoutSchema,
  crossSellSchema,
  intentSchema,
  modeSchema,
} from '../controllers/schemas';
import { generateBundle, parseIntent } from '../controllers/intentController';
import { quickMode, flashMode, smartShop } from '../controllers/shoppingController';
import { processVision } from '../controllers/visionController';
import { processImageIntent } from '../controllers/imageIntentController';
import { processAudioIntent } from '../controllers/audioIntentController';
import { getSmartBundle, listSmartBundles } from '../controllers/smartBundleController';
import { getCrossSell } from '../controllers/crossSellController';
import { checkout } from '../controllers/checkoutController';
import {
  getHomepageFull,
  getHomepageSmartBundles,
  getPersonalized,
  getTrending,
} from '../controllers/homepageController';
import {
  signup,
  login,
  guestLogin,
  getProfile,
  googleCallback,
} from '../controllers/authController';
import { signupSchema, loginSchema } from '../controllers/authSchemas';
import { authenticate, optionalAuthenticate } from '../middlewares/auth';
import {
  aiDailyIpRateLimit,
  aiMinuteRateLimit,
  checkoutRateLimit,
  crossSellRateLimit,
  guestAuthRateLimit,
  homepageRateLimit,
  loginRateLimit,
  oauthRateLimit,
  ordersRateLimit,
  signupRateLimit,
} from '../middlewares/rateLimit';
import passport from '../config/passport';
import { getUserOrders, getOrderById } from '../controllers/ordersController';

/** Mounts all API routes under /api. */
export const apiRouter = Router();

const oauthFailureRedirect = `${env.frontendUrl.replace(/\/+$/, '')}/login?error=oauth_failed`;
const aiGuards = [optionalAuthenticate, aiMinuteRateLimit, aiDailyIpRateLimit];

// Authentication routes
apiRouter.post(
  '/auth/signup',
  signupRateLimit,
  validateBody(signupSchema),
  asyncHandler(signup),
);
apiRouter.post(
  '/auth/login',
  loginRateLimit,
  validateBody(loginSchema),
  asyncHandler(login),
);
apiRouter.post('/auth/guest', guestAuthRateLimit, asyncHandler(guestLogin));
apiRouter.get('/auth/me', authenticate, asyncHandler(getProfile));

// Google OAuth routes
apiRouter.get(
  '/auth/google',
  oauthRateLimit,
  passport.authenticate('google', { scope: ['profile', 'email'], session: false }),
);
apiRouter.get(
  '/auth/google/callback',
  oauthRateLimit,
  passport.authenticate('google', { session: false, failureRedirect: oauthFailureRedirect }),
  googleCallback,
);

// Intent understanding + bundle generation
apiRouter.post('/intent', ...aiGuards, validateBody(intentSchema), asyncHandler(parseIntent));
apiRouter.post('/bundle', ...aiGuards, validateBody(bundleSchema), asyncHandler(generateBundle));

// Gemini-powered shopping modes (text intent, any language)
apiRouter.post('/quick', ...aiGuards, validateBody(modeSchema), asyncHandler(quickMode));
apiRouter.post('/flash', ...aiGuards, validateBody(modeSchema), asyncHandler(flashMode));
// Smart relevance-ranked shopping (categories + relevance/ranking in one flow)
apiRouter.post('/shop', ...aiGuards, validateBody(modeSchema), asyncHandler(smartShop));

// Multi-modal inputs
apiRouter.post('/vision', ...aiGuards, imageUpload.single('image'), asyncHandler(processVision));
apiRouter.post('/image-intent', ...aiGuards, imageIntentUpload.single('image'), asyncHandler(processImageIntent));
apiRouter.post('/audio-intent', ...aiGuards, audioUpload.single('audio'), asyncHandler(processAudioIntent));

// Smart bundles
apiRouter.get('/smart-bundles', asyncHandler(listSmartBundles));
apiRouter.get('/smart-bundles/:id', asyncHandler(getSmartBundle));

// Homepage module (Personalized / Trending / Smart Bundles)
apiRouter.get('/homepage/personalized', optionalAuthenticate, homepageRateLimit, asyncHandler(getPersonalized));
apiRouter.get('/homepage/trending', asyncHandler(getTrending));
apiRouter.get('/homepage/smart-bundles', asyncHandler(getHomepageSmartBundles));
apiRouter.get('/homepage/full', optionalAuthenticate, homepageRateLimit, asyncHandler(getHomepageFull));

// Cross-sell + checkout (/cross-sell is deterministic catalog lookup, not an LLM call)
apiRouter.post('/cross-sell', optionalAuthenticate, crossSellRateLimit, validateBody(crossSellSchema), asyncHandler(getCrossSell));
apiRouter.post('/checkout', authenticate, checkoutRateLimit, validateBody(checkoutSchema), asyncHandler(checkout));

// Orders (protected routes)
apiRouter.get('/orders', authenticate, ordersRateLimit, asyncHandler(getUserOrders));
apiRouter.get('/orders/:id', authenticate, ordersRateLimit, asyncHandler(getOrderById));
