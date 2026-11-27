# Batch 2023 — Our Memories, Our Story

**Saint Joseph School of Kiangan Inc. | Public Alumni Memories & Digital Yearbook Website**

A production-ready shared digital yearbook and alumni photography archive designed to run **100% FREE** (no credit card required!) using:
- **Firebase Spark Plan (Free):** Firebase Authentication + Cloud Firestore + strict Firestore Security Rules & Indexes
- **Cloudinary Free Tier:** Private `authenticated` pending uploads, server-promoted public images, automatic WebP/AVIF & thumbnail generation (25 GB free credits/month)
- **Vercel Hobby Plan (Free):** React/Vite frontend + secure `/api/backend` serverless moderation & signing API

---

## Security & Two-Zone Image Architecture

1. **Private Pending Uploads (`type: "authenticated"` on Cloudinary):**
   - Approved batchmates request a short-lived signed upload payload from `/api/backend` (verified via Firebase ID token + `accountStatus == "approved"`).
   - Images upload to `pending-uploads/{uid}/{photoId}/original` as **authenticated (private)** Cloudinary assets — invisible to public visitors.
   - Previews in the Contributor Dashboard and Admin Moderation Queue use server-signed authenticated URLs accessible only to the uploader and admins.
2. **Atomic Approval & Promotion (`approvePhotoSubmission`):**
   - When an Administrator clicks **Approve**, `/api/backend` verifies admin status, transactionally locks the photo (`pending -> processing`), validates the asset on Cloudinary, atomically promotes it from `authenticated` (`pending-uploads/...`) to public `upload` (`published-photos/{albumId}/{photoId}`), stores optimized display & thumbnail URLs in Firestore, increments album counters, and writes an audit entry to `activityLogs`.
3. **Strict Firestore Security Rules ([firebase/firestore.rules](firebase/firestore.rules)):**
   - Public visitors can only read `photos` where `submissionStatus == "approved"`, `albums`, `siteSettings/public`, and (when enabled) the sanitized non-PII `publicProfiles` directory.
   - `users/{uid}` (emails, roles, account status) and `activityLogs` are never publicly readable.

---

## Quick Setup (100% Free Tier)

### 1. Firebase Spark Setup (Auth + Firestore)
1. Enable **Email/Password** in Firebase Console → **Authentication → Sign-in method**.
2. Deploy Firestore Rules & Indexes:
   ```powershell
   npx -y firebase-tools@latest deploy --only firestore
   ```
3. Download a Firebase Admin Service Account key from **Project Settings → Service Accounts → Generate new private key** and save it as `serviceAccountKey.json` in the project root *(already excluded by `.gitignore`!)*.

### 2. Cloudinary Free Account Setup
1. Sign up free at https://cloudinary.com (no credit card required).
2. From the **Cloudinary Dashboard**, copy:
   - `Cloud Name`
   - `API Key`
   - `API Secret`
3. Paste them into `.env.local` under `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`.

### 3. Seed Albums & Create First Administrator
```powershell
# 1. Seed the 9 initial Batch 2023 albums & default homepage settings
npm run seed:albums

# 2. Start local dev server (includes /api/backend automatically!)
npm run dev

# 3. Register your account at http://localhost:5173/register, then promote it to Admin:
node scripts/promoteAdmin.mjs your-admin-email@example.com
```
Sign out and sign back in to open `/admin`.

### 4. Deploy to Vercel (Free)
1. Push the project to **GitHub** (`.env.local`, `.firebaserc`, and `serviceAccountKey.json` are excluded by `.gitignore`).
2. Import the repository in **Vercel** (Preset: Vite).
3. Add all variables from `.env.example` under **Vercel → Project Settings → Environment Variables** (`VITE_FIREBASE_*`, `CLOUDINARY_*`, and `FIREBASE_PROJECT_ID` / `FIREBASE_CLIENT_EMAIL` / `FIREBASE_PRIVATE_KEY` from your service account JSON).
4. Add your live Vercel domain to **Firebase Console → Authentication → Settings → Authorized domains**.

---

## Scripts

```powershell
npm run dev          # Local Vite dev server + /api/backend middleware
npm run build        # Production bundle + PWA manifest & service worker (dist/sw.js)
npm run preview      # Test the production PWA build locally (SW + install + offline)
npm test             # Run Vitest unit & security helper tests
npm run lint         # Run ESLint
npm run seed:albums  # Seed the 9 initial Batch 2023 albums into Firestore
```

---

## Progressive Web App (PWA) Features & Installation

This website is a full **Progressive Web App** powered by `vite-plugin-pwa` (Workbox `injectManifest` single unified service worker `src/sw.js`):

- **App Identity:** `Batch 2023 - Our Memories` (`short_name: "Batch 2023"`, Royal Blue `#1E3A8A` theme, `standalone` display mode, official SJSKI seal icons in `192x192`, `512x512`, maskable variants, and `apple-touch-icon.png`).
- **Installing on Android / Windows / macOS Chrome & Edge:** Click the **Install App** button in the navigation bar or the floating install banner.
- **Installing on iPhone / iPad (iOS Safari):** Tap **Install** to open the 4-step Safari guide (**Share → Add to Home Screen → Add**).
- **Offline Support & Cache Security:**
  - Previously viewed public albums and approved photo thumbnails remain accessible offline, with a clear offline indicator and standalone `/offline.html` fallback.
  - Uploading while offline is safely disabled with an explanation (queued photos are never silently lost).
  - **Strict Privacy Isolation:** The service worker explicitly bypasses (`/api/*`, Firebase Auth, Firestore, Cloudinary `/authenticated/` private pending paths) with `NetworkOnly` so private pending photos, rejected uploads, user records, and admin endpoints are **never** cached.
- **Safe Updates:** New versions display a non-intrusive **Update Now / Later** prompt that refuses to reload while a photo upload is in progress.
- **Optional Web Push Notifications (FCM):**
  1. In Firebase Console → **Project Settings → Cloud Messaging → Web Push certificates**, click **Generate key pair** and copy the public VAPID key into `VITE_FIREBASE_VAPID_KEY` (in `.env.local` and Vercel).
  2. Users can opt in or disable notifications anytime in **Batchmate Dashboard → Notification Preferences** (never prompted automatically on first visit).

