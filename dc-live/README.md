# DC LIVE – DesiCrew Online Radio (`https://dclive.in`)

> **"We Care... We Share... & We Are on Air!"**

DC LIVE is an independent online radio hosting and broadcasting platform. Hosts capture authorised live audio directly from a **Google Meet browser tab** via `getDisplayMedia()`, mix it in real time with the **Web Audio API**, and stream it over **native WebRTC (`RTCPeerConnection`)** using DC Live's own WebSocket signaling server — with **no 3rd-party media server**. All authentication, user roles, programmes, broadcasts, and analytics are backed by **Supabase**.

---

## Architecture

- **Frontend (`frontend/`)**: React 18, TypeScript, Vite, Tailwind CSS, Lucide icons, Web Audio API, native `RTCPeerConnection`, `@supabase/supabase-js`.
- **Backend (`backend/`)**: Node.js, Express.js, TypeScript, WebSocket signaling (`ws`) for native WebRTC SDP/ICE & live chat, `@supabase/supabase-js` admin client.
- **Database & Auth (`supabase/schema.sql`)**: Supabase Auth + PostgreSQL tables (`users`, `broadcasters`, `broadcasts`, `programmes`, `listeners`, `station_settings`, `announcements`, `broadcast_analytics`) with Row Level Security (RLS).

---

## 1. Supabase Setup

1. Create a project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** in Supabase and run `supabase/schema.sql`.
3. In **Authentication -> Providers**, enable **Email** and optionally **Google**.

---

## 2. Local Development Setup

### Install Dependencies
```bash
npm run install:all
```

### Configure Environment Variables
1. Copy `backend/.env.example` to `backend/.env`:
   - `SUPABASE_URL=https://YOUR_PROJECT.supabase.co`
   - `SUPABASE_SERVICE_ROLE_KEY=your-service-role-key`
   - `BOOTSTRAP_ADMIN_EMAIL=admin@dclive.in`
2. Copy `frontend/.env.example` to `frontend/.env`:
   - `VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co`
   - `VITE_SUPABASE_ANON_KEY=your-anon-key`

### Run Locally
```bash
# Terminal 1: Backend API + WebSocket Signaling (http://localhost:8080)
npm run dev:backend

# Terminal 2: Frontend Vite Dev Server (http://localhost:5173)
npm run dev:frontend
```

---

## 3. Cloud Run Deployment (`dclive.in`)

1. Store `SUPABASE_SERVICE_ROLE_KEY` in Google Secret Manager (`supabase-service-role-key`).
2. Build & push container using `deploy/Dockerfile`:
   ```bash
   gcloud builds submit --tag gcr.io/YOUR_GCP_PROJECT/dc-live .
   ```
3. Deploy `deploy/cloudrun.yaml` to Cloud Run and map `dclive.in` in Cloud Run Domain Mappings.
