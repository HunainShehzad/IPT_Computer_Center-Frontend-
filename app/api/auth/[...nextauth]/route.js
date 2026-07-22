import NextAuth from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { encode } from "next-auth/jwt";

// Session lifetime: 8 hours (suitable for a school-day work session)
const SESSION_MAX_AGE = 8 * 60 * 60; // seconds

// Fail fast at startup if the secret is not configured.
if (!process.env.NEXTAUTH_SECRET) {
  throw new Error(
    "[NextAuth] NEXTAUTH_SECRET is not set. " +
      "Add it to .env.local: NEXTAUTH_SECRET=<random 32+ char string>"
  );
}

const handler = NextAuth({
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        username: { label: "Username", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        // Basic input sanity check before hitting the backend
        if (
          !credentials?.username ||
          !credentials?.password ||
          typeof credentials.username !== "string" ||
          typeof credentials.password !== "string" ||
          credentials.username.length > 64 ||
          credentials.password.length > 128
        ) {
          return null;
        }

        try {
          const res = await fetch(
            `${process.env.NEXT_PUBLIC_API_URL}/api/auth/validate`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                username: credentials.username.trim(),
                password: credentials.password,
              }),
            }
          );
          if (!res.ok) return null;
          const user = await res.json();
          if (user?.error) return null;
          // user now includes: { id, name, email, role, department,
          //                       assignedBatches, sessionToken }
          return user;
        } catch {
          return null;
        }
      },
    }),
  ],

  pages: { signIn: "/" },
  secret: process.env.NEXTAUTH_SECRET,

  session: {
    strategy: "jwt",
    maxAge:    SESSION_MAX_AGE,
    updateAge: 60 * 60, // refresh token every hour of activity
  },

  jwt: {
    maxAge: SESSION_MAX_AGE,
  },

  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        // First login — copy all application fields from the user object
        // returned by authorize() into the JWT token.
        token.role            = user.role;
        token.id              = user.id;
        token.department      = user.department;
        token.assignedBatches = user.assignedBatches;
        // ── NEW: embed the session token so every encoded accessToken
        //         carries it and the backend can validate it on each request.
        token.sessionToken    = user.sessionToken;
      }
      return token;
    },

    async session({ session, token }) {
      if (token) {
        session.user.role            = token.role;
        session.user.id              = token.id;
        session.user.department      = token.department;
        session.user.assignedBatches = token.assignedBatches;
        // ── NEW: expose sessionToken on the session object so the frontend
        //         can pass it to the polling hook if needed.
        session.user.sessionToken    = token.sessionToken;

        // Build a minimal, clean payload before calling encode().
        // This avoids duplicate JWT claims (iat/exp/jti) that jose rejects.
        const payload = {
          sub:           token.sub,
          id:            token.id,
          name:          token.name,
          email:         token.email,
          role:          token.role,
          department:    token.department,
          assignedBatches: token.assignedBatches,
          // ── NEW: sessionToken travels inside every signed accessToken
          sessionToken:  token.sessionToken,
        };

        session.accessToken = await encode({
          token:  payload,
          secret: process.env.NEXTAUTH_SECRET,
          maxAge: SESSION_MAX_AGE,
        });
      }
      return session;
    },
  },
});

export { handler as GET, handler as POST };
