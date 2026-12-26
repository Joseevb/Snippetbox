import { drizzleAdapter } from '@better-auth/drizzle-adapter/relations-v2';
import { betterAuth } from 'better-auth';
import { tanstackStartCookies } from 'better-auth/tanstack-start';
import { Resend } from 'resend';

import { db } from '#/db/index';
import * as schema from '#/db/schema';
import { env } from '#/env';

import { sendVerificationEmail } from './verification-email';

const resend = env.RESEND_API_KEY ? new Resend(env.RESEND_API_KEY) : null;
const sender = env.MAIL_FROM ?? (import.meta.env.DEV ? 'onboarding@resend.dev' : undefined);
export const canChangeEmail = Boolean(resend && sender);
export const enabledProviders = {
  google: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
  github: Boolean(env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET),
};
export const auth = betterAuth({
  socialProviders: {
    google: {
      enabled: enabledProviders.google,
      clientId: env.GOOGLE_CLIENT_ID ?? '',
      clientSecret: env.GOOGLE_CLIENT_SECRET ?? '',
    },
    github: {
      enabled: enabledProviders.github,
      clientId: env.GITHUB_CLIENT_ID ?? '',
      clientSecret: env.GITHUB_CLIENT_SECRET ?? '',
    },
  },
  user: { changeEmail: { enabled: canChangeEmail } },
  emailVerification: {
    sendOnSignUp: false,
    sendVerificationEmail: ({ user, url }) => {
      if (resend && sender) {
        sendVerificationEmail(resend, sender, user.email, url).then((result) => {
          if (result.isErr()) console.error('Resend verification failed', result.error);
        });
      }
      return Promise.resolve();
    },
  },
  database: drizzleAdapter(db, { provider: 'sqlite', usePlural: true, schema }),

  emailAndPassword: {
    enabled: true,
  },
  plugins: [tanstackStartCookies()],
});
