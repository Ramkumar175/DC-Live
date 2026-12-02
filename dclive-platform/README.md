# DCLive – Multi-Platform Live Broadcasting System

> **"We Care... We Share... & We Are on Air!"**

Production monorepo with **three independent deployments** sharing one Supabase & Node.js backend:
1. **Web Application** (`apps/web` — Next.js 15 → Vercel → `https://dclive.in`)
2. **Android Application** (`apps/mobile` — React Native + Expo → EAS Build → `in.dclive.app` on Google Play Store)
3. **iOS Application** (`apps/mobile` — React Native + Expo → EAS Build → `in.dclive.app` on Apple App Store)

---

## 1. Repository Structure

```text
dclive-platform/
├── packages/shared/       # Shared TypeScript types, roles & constants
├── apps/api/              # Node.js + Express + WebSocket WebRTC signaling + tests
├── apps/web/              # Next.js Web App + PWA + Studio + Admin Dashboard
├── apps/mobile/           # Expo React Native App (Android & iOS: in.dclive.app)
├── supabase/migrations/   # 13 PostgreSQL tables + RLS policies
└── .github/workflows/     # CI, Vercel Web Deploy, Manual-Approval EAS Mobile Build
```

---

## 2. Supabase Setup

1. Run `supabase/migrations/20261130000001_initial_schema.sql` and `20261130000002_rls_policies.sql` in your Supabase SQL Editor.
2. Enable **Email** and **Google OAuth** in Supabase Authentication.

---

## 3. Web Deployment (Vercel → `dclive.in`)

1. Import the repo in Vercel with **Root Directory** = `apps/web`.
2. Add Environment Variables: `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
3. Map custom domain `dclive.in` in Vercel Domains.

---

## 4. Android Deployment (Expo EAS → Google Play Store)

```bash
cd apps/mobile
npm install
npx eas login
# Testing APK:
npx eas build --platform android --profile preview
# Production AAB for Google Play Console:
npx eas build --platform android --profile production
```
Upload the `.aab` in **Google Play Console** (`in.dclive.app`).

---

## 5. iOS Deployment (Expo EAS → Apple App Store)

```bash
cd apps/mobile
npx eas build --platform ios --profile production
npx eas submit --platform ios
```
Distribute via **TestFlight** and submit in **App Store Connect** (`in.dclive.app`).

---

## 6. External Credentials Required

- **Supabase**: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- **Vercel**: `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`
- **Expo EAS**: `EXPO_TOKEN`, Google Play Service Account JSON (Android), Apple Developer Team & App Store Connect API Key (iOS)
- **Push Notifications**: FCM Server Key (Android) & APNs Key `.p8` (iOS)
