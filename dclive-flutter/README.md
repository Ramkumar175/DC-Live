# DCLive – Online Radio & Live Audio/Video Broadcasting

> **We Care ... We Share .. & We are on Air..**

Cross-platform **Flutter** application (Web, Android, iOS) using **Material 3**, **Riverpod**, **GoRouter**, **Supabase**, **MediaMTX**, and **LiveKit**.

---

## 1. Environment Prerequisites

Because Flutter, Dart, and Docker are required to build and run the full stack:
1. Install **Flutter SDK (3.24+)** and add `flutter/bin` to your `PATH`.
2. Install **Docker & Docker Compose** on your streaming VPS.
3. Create a **Supabase** project.

---

## 2. Supabase Setup

1. Run the SQL migrations in order in your Supabase **SQL Editor**:
   - `supabase/migrations/20261130000001_initial_schema.sql` (15 tables)
   - `supabase/migrations/20261130000002_rls_policies.sql` (RLS policies)
   - `supabase/seed.sql` (stations & `/radio/main`, `/radio/secondary`, `/tv/main`, `/meeting/live` channels)
2. Deploy Supabase Edge Functions:
   ```bash
   supabase functions deploy stream-auth
   supabase functions deploy livekit-token
   supabase secrets set LIVEKIT_API_KEY=... LIVEKIT_API_SECRET=... LIVEKIT_URL=wss://meet.dclive.in
   ```

---

## 3. Streaming Infrastructure (MediaMTX + LiveKit VPS)

1. Configure `infrastructure/livekit/livekit.yaml` with generated LiveKit keys.
2. Export `SUPABASE_AUTH_VERIFY_URL=https://YOUR_PROJECT.supabase.co/functions/v1/stream-auth/verify`.
3. Start MediaMTX + LiveKit + Redis:
   ```bash
   cd infrastructure
   docker compose up -d
   ```

---

## 4. Running & Testing Flutter (Web, Android, iOS)

```bash
flutter pub get
flutter analyze
flutter test

# Run Web locally
flutter run -d chrome \
  --dart-define=SUPABASE_URL=https://YOUR_PROJECT.supabase.co \
  --dart-define=SUPABASE_ANON_KEY=YOUR_ANON_KEY \
  --dart-define=MEDIAMTX_WEBRTC_URL=http://localhost:8889 \
  --dart-define=MEDIAMTX_HLS_URL=http://localhost:8888 \
  --dart-define=LIVEKIT_URL=ws://localhost:7880
```

### Vercel Web Deployment
Use `vercel.json` and configure environment variables (`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `MEDIAMTX_WEBRTC_URL`, `MEDIAMTX_HLS_URL`, `LIVEKIT_URL`) in Vercel Project Settings.

### Android APK / AAB Build
```bash
flutter build apk --release --dart-define-from-file=.env.json
flutter build appbundle --release --dart-define-from-file=.env.json
```

### iOS IPA Build (macOS + Xcode)
```bash
flutter build ipa --release --dart-define-from-file=.env.json
```

---

## 5. Testing Report (Current Environment)

- **Environment Inspection**: `flutter`, `dart`, and `docker` were not installed on this Windows host, so `flutter pub get`, `flutter analyze`, `flutter test`, and `docker compose up` have **not** been executed yet.
- **Verification Pending**: Run `flutter pub get && flutter analyze && flutter test` once Flutter SDK is installed.

---

## 6. Production Deployment Checklist

- [ ] Supabase migrations (`000001` & `000002`) + `seed.sql` applied
- [ ] `stream-auth` and `livekit-token` Edge Functions deployed with secrets
- [ ] MediaMTX & LiveKit running behind TLS (`stream.dclive.in`, `meet.dclive.in`)
- [ ] Vercel Flutter Web build deployed with `--dart-define` env vars
- [ ] Android AAB & iOS IPA signed and uploaded to Play Console / App Store Connect
