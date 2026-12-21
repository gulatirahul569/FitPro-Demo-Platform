import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import bcrypt from "bcryptjs";

import { authConfig } from "../auth.config";
import { getUserByEmail, createUser } from "@/lib/models/user";
import { consumeRateLimit, getClientIp } from "@/lib/models/rateLimit";

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,

  session: {
    strategy: "jwt",
  },

  providers: [
    Google({
      authorization: {
        params: {
          prompt: "select_account",
        },
      },
    }),

    Credentials({
      credentials: {
        email: {},
        password: {},
      },

      async authorize(credentials, request) {
        if (!credentials?.email || !credentials?.password) {
          return null;
        }

        const email = String(credentials.email).trim().toLowerCase();
        const password = String(credentials.password);

        const ip = getClientIp(request);
        const rl = await consumeRateLimit({
          scope: "login",
          ip,
          email,
          max: 15,
          windowMs: 15 * 60 * 1000,
        });
        if (!rl.allowed) {
          return null;
        }

        const user = await getUserByEmail(email);

        if (!user || !user.password) {
          return null;
        }

        const passwordsMatch = await bcrypt.compare(password, user.password);

        if (!passwordsMatch) {
          return null;
        }

        return {
          id: user._id.toString(),
          name: user.name,
          email: user.email,
          role: user.role,
        };
      },
    }),
  ],

  callbacks: {
    ...authConfig.callbacks,

    async signIn({ user, account }) {
      if (account?.provider !== "google" || !user?.email) {
        return true;
      }

      const email = user.email.trim().toLowerCase();
      const existingUser = await getUserByEmail(email);

      if (!existingUser) {
        await createUser({
          name: user.name || email.split("@")[0],
          email,
          hashedPassword: "",
          role: "user",
        });
      }

      return true;
    },

    async jwt({ token, user, account }) {
      // Remember how this session signed in: Google proves the email, a password does not.
      if (account?.provider) token.provider = account.provider;

      const email = user?.email || token.email;
      const now = Date.now();
      const needsSync =
        Boolean(user) ||
        !token.id ||
        !token.role ||
        now - (token.roleSyncedAt || 0) > 60_000;

      if (email && needsSync) {
        try {
          const dbUser = await getUserByEmail(String(email).trim().toLowerCase());

          if (dbUser) {
            token.id = dbUser._id.toString();
            token.role = dbUser.role;
            token.name = dbUser.name;
            token.email = dbUser.email;
            token.roleSyncedAt = now;
          }
        } catch (err) {
          // On sign-in, fail loudly so unauthenticated users cannot slip through.
          if (user) throw err;
          // On background session checks/prefetches, keep existing verified JWT claims
          // instead of throwing JWTSessionError and kicking the user back to /login.
          console.warn("auth.jwt DB refresh skipped:", err?.message || err);
        }
      }

      return token;
    },

    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id;
        session.user.role = token.role;
        session.user.name = token.name;
        session.user.email = token.email;
        session.user.provider = token.provider || null;
      }

      return session;
    },
  },
});
