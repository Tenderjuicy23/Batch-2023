import fs from 'fs';
import path from 'path';
import admin from 'firebase-admin';

function resolveCredential() {
  // 1. Full JSON string in env (ideal for Vercel)
  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    const parsed = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
    if (parsed.private_key) {
      parsed.private_key = parsed.private_key.replace(/\\n/g, '\n');
    }
    return admin.credential.cert(parsed);
  }

  // 2. Individual env vars (ideal for Vercel / .env.local)
  if (
    process.env.FIREBASE_PROJECT_ID &&
    process.env.FIREBASE_CLIENT_EMAIL &&
    process.env.FIREBASE_PRIVATE_KEY
  ) {
    return admin.credential.cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
    });
  }

  // 3. Local serviceAccountKey.json file (ignored by Git)
  const localKeyPath = path.resolve(
    process.cwd(),
    process.env.GOOGLE_APPLICATION_CREDENTIALS || 'serviceAccountKey.json'
  );
  if (fs.existsSync(localKeyPath)) {
    const parsed = JSON.parse(fs.readFileSync(localKeyPath, 'utf8'));
    return admin.credential.cert(parsed);
  }

  return admin.credential.applicationDefault();
}

export function getFirebaseAdmin() {
  if (!admin.apps.length) {
    admin.initializeApp({
      credential: resolveCredential(),
      projectId:
        process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || undefined,
    });
  }
  return {
    admin,
    db: admin.firestore(),
    auth: admin.auth(),
    FieldValue: admin.firestore.FieldValue,
  };
}

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export async function verifyBearerToken(req) {
  const header = req.headers?.authorization || req.headers?.Authorization || '';
  if (!header.startsWith('Bearer ')) {
    throw new ApiError(401, 'Authentication token is required.');
  }
  const token = header.slice(7).trim();
  if (!token) {
    throw new ApiError(401, 'Authentication token is missing.');
  }
  const { auth } = getFirebaseAdmin();
  try {
    return await auth.verifyIdToken(token, true);
  } catch {
    throw new ApiError(401, 'Session expired or invalid. Please sign in again.');
  }
}

export async function getUserRecord(uid) {
  const { db } = getFirebaseAdmin();
  const snap = await db.collection('users').doc(uid).get();
  if (!snap.exists) return null;
  return { id: snap.id, ...snap.data() };
}

export async function requireApprovedUser(req) {
  const decoded = await verifyBearerToken(req);
  const user = await getUserRecord(decoded.uid);
  if (!user || user.accountStatus !== 'approved') {
    throw new ApiError(
      403,
      'Your batchmate account must be approved by an administrator before performing this action.'
    );
  }
  return user;
}

export async function requireAdmin(req) {
  const decoded = await verifyBearerToken(req);
  const user = await getUserRecord(decoded.uid);
  if (!user || user.role !== 'admin' || user.accountStatus !== 'approved') {
    throw new ApiError(403, 'Administrator privileges are required for this action.');
  }
  return user;
}

export async function enforceRateLimit(uid, action, maxRequests = 30, windowMs = 60 * 1000) {
  const { db, FieldValue } = getFirebaseAdmin();
  const ref = db.collection('rateLimits').doc(`${uid}_${action}`);
  const now = Date.now();

  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const data = snap.exists ? snap.data() : { timestamps: [] };
    const recent = (data.timestamps || []).filter((ts) => now - ts < windowMs);
    if (recent.length >= maxRequests) {
      throw new ApiError(429, 'Too many requests. Please wait a moment and try again.');
    }
    recent.push(now);
    tx.set(ref, {
      uid,
      action,
      timestamps: recent,
      updatedAt: FieldValue.serverTimestamp(),
    });
  });
}

export async function writeActivityLog({ adminId, adminName, action, targetId, targetType, details = {} }) {
  const { db, FieldValue } = getFirebaseAdmin();
  const ref = db.collection('activityLogs').doc();
  await ref.set({
    logId: ref.id,
    adminId,
    adminName: adminName || 'Administrator',
    action,
    targetId: String(targetId || ''),
    targetType: targetType || 'system',
    details,
    timestamp: FieldValue.serverTimestamp(),
  });
  return ref.id;
}

export async function syncPublicProfileDoc(uid) {
  const { db, FieldValue } = getFirebaseAdmin();
  const userSnap = await db.collection('users').doc(uid).get();
  const publicRef = db.collection('publicProfiles').doc(uid);

  if (!userSnap.exists) {
    await publicRef.delete().catch(() => {});
    return;
  }

  const user = userSnap.data();
  if (user.accountStatus !== 'approved' || user.showInDirectory !== true) {
    await publicRef.delete().catch(() => {});
    return;
  }

  await publicRef.set({
    uid,
    fullName: user.fullName || 'Batch 2023 Alumnus',
    profilePicture: user.profilePicture || null,
    bio: user.bio || '',
    batch: '2023',
    updatedAt: FieldValue.serverTimestamp(),
  });
}

export function sanitizeString(value, maxLen, fallback = '') {
  if (typeof value !== 'string') return fallback;
  return value.trim().slice(0, maxLen);
}

export function parseEventDateParts(eventDate) {
  if (!eventDate || typeof eventDate !== 'string') {
    return { eventDate: null, eventYear: null, eventMonthDay: null };
  }
  const trimmed = eventDate.trim().slice(0, 32);
  const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) {
    const year = parseInt(isoMatch[1], 10);
    const month = parseInt(isoMatch[2], 10);
    const day = parseInt(isoMatch[3], 10);
    if (year >= 2005 && year <= 2035 && month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return {
        eventDate: trimmed,
        eventYear: year,
        eventMonthDay: `${isoMatch[2]}-${isoMatch[3]}`,
      };
    }
  }
  const yearMatch = trimmed.match(/\b(20\d{2})\b/);
  const year = yearMatch ? parseInt(yearMatch[1], 10) : null;
  return {
    eventDate: trimmed,
    eventYear: year && year >= 2005 && year <= 2035 ? year : null,
    eventMonthDay: null,
  };
}

export function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}
