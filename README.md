# ipt-frontend

UI-only Next.js app for IPT Computer Center. Runs on port **3000**.

## Required Environment Variables

Create a `.env.local` file in this directory:

```
NEXTAUTH_SECRET=<same-shared-secret-as-backend>
NEXTAUTH_URL=http://localhost:3000
NEXT_PUBLIC_API_URL=http://localhost:4000
```

> In production, set `NEXT_PUBLIC_API_URL` to your deployed backend URL.

## Setup & Run

```bash
# Install dependencies
npm install

# Development (port 3000)
npm run dev

# Production
npm run build
npm run start
```

## Architecture

- All API calls go through `lib/api.js` which prepends `NEXT_PUBLIC_API_URL`
- Authentication uses NextAuth with JWT strategy
- Session contains `accessToken` (the full JWT object) passed as `Bearer` token to the backend
- Route protection is handled by `middleware.js` (admin → /dashboard, teacher → /teacher)

## Notes

- This project has **no database access** — all data comes from the backend API
- No `mongoose`, `bcryptjs`, or `nodemailer` dependencies
- `MONGODB_URI`, `GMAIL_USER`, `GMAIL_APP_PASSWORD` must NOT be set here
