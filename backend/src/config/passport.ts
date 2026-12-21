import passport from 'passport';
import { Strategy as GoogleStrategy, Profile, VerifyCallback } from 'passport-google-oauth20';
import { env } from './env';
import { User } from '../models/User';
import { logger } from './logger';

// Google OAuth Strategy (stateless JWT auth; no session serialization needed)
if (env.google.clientId && env.google.clientSecret) {
  passport.use(
    new GoogleStrategy(
      {
        clientID: env.google.clientId,
        clientSecret: env.google.clientSecret,
        callbackURL: env.google.callbackUrl,
        scope: ['profile', 'email'],
      },
      async (
        _accessToken: string,
        _refreshToken: string,
        profile: Profile,
        done: VerifyCallback,
      ) => {
        try {
          const emailEntry = profile.emails?.[0] as { value?: string; verified?: boolean } | undefined;
          const email = emailEntry?.value?.trim().toLowerCase();
          const emailVerified =
            (profile._json as { email_verified?: boolean } | undefined)?.email_verified === true ||
            emailEntry?.verified === true;

          if (!email) {
            return done(new Error('No email found in Google profile'), undefined);
          }

          if (!emailVerified) {
            logger.warn('google_oauth_unverified_email', { event: 'auth_google' });
            return done(new Error('Google email is not verified'), undefined);
          }

          let user = await User.findOne({ email });

          if (user) {
            // Link Google ID only for verified email without destroying local authProvider.
            if (!user.googleId) {
              user.googleId = profile.id;
              if (!user.displayName && profile.displayName) {
                user.displayName = profile.displayName;
              }
              if (!user.profilePicture && profile.photos?.[0]?.value) {
                user.profilePicture = profile.photos[0].value;
              }
              await user.save();
            }
            logger.info('google_oauth_existing_user', { event: 'auth_google', userId: user._id.toString() });
            return done(null, user);
          }

          // Generate username from email or display name
          const baseUsername = profile.displayName?.replace(/\s+/g, '_').toLowerCase() || 
                               email.split('@')[0];
          let username = baseUsername;
          let counter = 1;
          
          // Ensure unique username
          while (await User.findOne({ username })) {
            username = `${baseUsername}${counter}`;
            counter++;
          }

          // Create new user
          user = await User.create({
            email,
            username,
            googleId: profile.id,
            displayName: profile.displayName,
            profilePicture: profile.photos?.[0]?.value,
            authProvider: 'google',
          });

          logger.info(`Google OAuth: New user created: ${email}`);
          return done(null, user);
        } catch (error) {
          logger.error('Google OAuth error:', error);
          return done(error as Error, undefined);
        }
      },
    ),
  );
} else {
  logger.warn('Google OAuth not configured - GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET required');
}

export default passport;
