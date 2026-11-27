const admin = require('firebase-admin');
const { HttpsError } = require('firebase-functions/v2/https');

if (!admin.apps.length) {
  admin.initializeApp();
}

const db = admin.firestore();
const storage = admin.storage();
const auth = admin.auth();
const FieldValue = admin.firestore.FieldValue;

const REGION = process.env.FUNCTIONS_REGION || 'asia-southeast1';

function requireAuth(request) {
  if (!request.auth || !request.auth.uid) {
    throw new HttpsError('unauthenticated', 'Authentication is required.');
  }
  return request.auth;
}

async function getUserRecord(uid) {
  const snap = await db.collection('users').doc(uid).get();
  if (!snap.exists) {
    return null;
  }
  return { id: snap.id, ...snap.data() };
}

async function requireApprovedUser(request) {
  const authCtx = requireAuth(request);
  const user = await getUserRecord(authCtx.uid);
  if (!user || user.accountStatus !== 'approved') {
    throw new HttpsError(
      'permission-denied',
      'Your batchmate account must be approved by an administrator before performing this action.'
    );
  }
  return user;
}

async function requireAdmin(request) {
  const authCtx = requireAuth(request);
  const user = await getUserRecord(authCtx.uid);
  if (!user || user.role !== 'admin' || user.accountStatus !== 'approved') {
    throw new HttpsError(
      'permission-denied',
      'Administrator privileges are required for this operation.'
    );
  }
  return user;
}

/**
 * Simple Firestore-backed sliding window rate limiter for sensitive operations.
 */
async function enforceRateLimit(uid, action, maxRequests = 20, windowMs = 60 * 1000) {
  const ref = db.collection('rateLimits').doc(`${uid}_${action}`);
  const now = Date.now();

  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const data = snap.exists ? snap.data() : { timestamps: [] };
    const recent = (data.timestamps || []).filter((ts) => now - ts < windowMs);

    if (recent.length >= maxRequests) {
      throw new HttpsError(
        'resource-exhausted',
        'Too many requests. Please wait a moment and try again.'
      );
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

async function writeActivityLog({ adminId, adminName, action, targetId, targetType, details = {} }) {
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

function buildDownloadUrl(bucketName, storagePath, token) {
  const encodedPath = encodeURIComponent(storagePath);
  if (process.env.FIREBASE_STORAGE_EMULATOR_HOST) {
    return `http://${process.env.FIREBASE_STORAGE_EMULATOR_HOST}/v0/b/${bucketName}/o/${encodedPath}?alt=media&token=${token}`;
  }
  return `https://firebasestorage.googleapis.com/v0/b/${bucketName}/o/${encodedPath}?alt=media&token=${token}`;
}

function sanitizeString(value, maxLen, fallback = '') {
  if (typeof value !== 'string') return fallback;
  return value.trim().slice(0, maxLen);
}

function parseEventDateParts(eventDate) {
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

module.exports = {
  admin,
  db,
  storage,
  auth,
  FieldValue,
  REGION,
  requireAuth,
  getUserRecord,
  requireApprovedUser,
  requireAdmin,
  enforceRateLimit,
  writeActivityLog,
  buildDownloadUrl,
  sanitizeString,
  parseEventDateParts,
};
