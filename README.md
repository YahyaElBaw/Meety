# Meety

A calm, fast communication app for PC and iPhone (installable PWA) using React, TypeScript, Tailwind CSS, LiveKit, Supabase (Auth, Realtime, Storage, Edge Functions), MongoDB Atlas, and Cloudflare Pages.

## Architecture

- **Frontend**: React + Vite + TypeScript (strict), Tailwind CSS, Radix UI, Motion, TanStack Query, Zustand, `vite-plugin-pwa` (`injectManifest`).
- **Media**: LiveKit (`livekit-client`, `@livekit/components-react`, `@livekit/track-processors` for background blur).
- **Auth, Realtime & Private Files**: Supabase Auth (Google OAuth), Supabase Realtime (chat, typing, presence, call signaling), Supabase Storage (`avatars`, `chat-attachments` private buckets with signed URLs).
- **App Data**: MongoDB Atlas (M0 free tier), accessed exclusively through Supabase Edge Functions (`profile-api`, `contacts-api`, `chat-api`, `start-call`, `join-call`, `end-call`, `livekit-webhook`, `calls-history`, `push-subscribe`, `meetings-api`, `guest-token`).
- **Security**: Calls and chats are encrypted in transit (TLS/DTLS/SRTP). Edge Functions validate all input with Zod, verify Supabase JWTs, enforce membership and block rules, and rate-limit call starts, invites, and guest tokens.

---

## 1. Prerequisites & Accounts (Free Tier)

1. **Node.js** (>= 20) and **Git**
2. **Supabase** project (European region)
3. **MongoDB Atlas** cluster (M0 free tier) with Network Access allowing `0.0.0.0/0` (required for Supabase Edge Functions)
4. **LiveKit Cloud** project (free tier)
5. **Google Cloud** OAuth 2.0 Client (for "Continue with Google")
6. **Cloudflare Pages** account connected to your GitHub repository

---

## 2. Environment Variables

Copy `.env.example` to `.env` for local development (and set the same `VITE_*` variables in Cloudflare Pages):

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY
VITE_LIVEKIT_URL=wss://YOUR_PROJECT.livekit.cloud
VITE_VAPID_PUBLIC_KEY=YOUR_VAPID_PUBLIC_KEY
```

Generate VAPID keys once:

```powershell
npx web-push generate-vapid-keys
```

Set all server secrets in Supabase Edge Functions (never in `.env` or frontend code):

```powershell
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase secrets set `
  MONGODB_URI="mongodb+srv://..." `
  LIVEKIT_API_KEY="..." `
  LIVEKIT_API_SECRET="..." `
  LIVEKIT_URL="wss://YOUR_PROJECT.livekit.cloud" `
  VAPID_PUBLIC_KEY="..." `
  VAPID_PRIVATE_KEY="..." `
  VAPID_SUBJECT="mailto:you@example.com" `
  CLOUDINARY_CLOUD_NAME="..." `
  CLOUDINARY_API_KEY="..." `
  CLOUDINARY_API_SECRET="..." `
  ALLOWED_ORIGINS="https://your-app.pages.dev,http://localhost:5173"
```

---

## 3. Supabase & LiveKit Setup

1. **Storage & Auth Triggers**:
   ```powershell
   npx supabase db push
   ```
2. **Google OAuth**:
   - Supabase Dashboard → **Authentication → Providers → Google** → enter your Google Client ID & Secret.
   - **Authentication → URL Configuration** → add `http://localhost:5173` and `https://your-app.pages.dev` to Redirect URLs.
3. **Deploy Edge Functions**:
   ```powershell
   npx supabase functions deploy profile-api --no-verify-jwt
   npx supabase functions deploy contacts-api --no-verify-jwt
   npx supabase functions deploy chat-api --no-verify-jwt
   npx supabase functions deploy start-call --no-verify-jwt
   npx supabase functions deploy join-call --no-verify-jwt
   npx supabase functions deploy end-call --no-verify-jwt
   npx supabase functions deploy livekit-webhook --no-verify-jwt
   npx supabase functions deploy calls-history --no-verify-jwt
   npx supabase functions deploy push-subscribe --no-verify-jwt
   npx supabase functions deploy meetings-api --no-verify-jwt
   npx supabase functions deploy guest-token --no-verify-jwt
   ```
4. **LiveKit Webhook**:
   - In LiveKit Cloud → **Settings → Webhooks**, add:
     `https://YOUR_PROJECT_REF.supabase.co/functions/v1/livekit-webhook`

---

## 4. Local Development & iPhone HTTPS Testing

```powershell
npm install
npm run dev
```

To test camera, microphone, screen sharing, and Web Push on a real iPhone over HTTPS:

```powershell
cloudflared tunnel --url http://localhost:5173
```

---

## 5. Verification

```powershell
npm run typecheck
npm run lint
npm test
npm run build
```

---

## 6. Deploying to Cloudflare Pages

- Connect your GitHub repository to **Cloudflare Pages**.
- Build command: `npm run build`
- Build output directory: `dist`
- Add the four `VITE_*` environment variables in Cloudflare Pages → **Settings → Environment variables**.
- `public/_headers` (CSP, `Permissions-Policy`) and `public/_redirects` (SPA fallback) are included automatically in `dist/`.

---

## 7. Weekly Database Backups

Free MongoDB Atlas M0 clusters do not include automatic snapshots. Run the weekly backup script with `MONGODB_URI` set:

```powershell
.\scripts\backup-mongodb.ps1
```

---

## 8. Self-Hosting LiveKit on Your VPS

When you outgrow LiveKit Cloud's free allowance, you can move media to your own VPS without changing app code:

1. Point a domain (e.g. `livekit.yourdomain.com`) to your VPS with ports `80`, `443`, `7881/tcp`, and `50000-60000/udp` open.
2. Follow LiveKit's official Docker/Caddy server setup using the same `LIVEKIT_API_KEY` and `LIVEKIT_API_SECRET`.
3. Update `LIVEKIT_URL` in Supabase Edge Function secrets and `VITE_LIVEKIT_URL` in Cloudflare Pages, then redeploy the frontend.
4. Update the LiveKit webhook URL on your self-hosted server to `https://YOUR_PROJECT_REF.supabase.co/functions/v1/livekit-webhook`.
