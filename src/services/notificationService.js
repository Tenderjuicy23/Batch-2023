import { getMessaging, getToken, deleteToken, isSupported } from 'firebase/messaging';
import { doc, getDoc, setDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import app, { db } from './firebase';

const TOKEN_STORAGE_KEY = 'sjski_b23_fcm_token_id_v1';

export const DEFAULT_NOTIFICATION_PREFS = {
  photoStatusUpdates: true,
  newAlbumsAndMemories: true,
  batchAnnouncements: true,
  adminModerationAlerts: false,
};

function getVapidKey() {
  return import.meta.env.VITE_FIREBASE_VAPID_KEY || '';
}

function detectPlatformLabel() {
  if (typeof navigator === 'undefined') return 'web';
  const ua = navigator.userAgent || '';
  if (/Android/i.test(ua)) return 'android-web';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'ios-pwa';
  if (/Mac/i.test(ua)) return 'macos-web';
  if (/Win/i.test(ua)) return 'windows-web';
  return 'web';
}

async function computeTokenId(token) {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const bytes = new TextEncoder().encode(token);
    const hash = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(hash))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
      .slice(0, 40);
  }
  return token.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40);
}

export async function getNotificationSupportStatus() {
  if (typeof window === 'undefined' || !('Notification' in window) || !('serviceWorker' in navigator)) {
    return { supported: false, reason: 'This browser does not support web push notifications.' };
  }
  const fcmSupported = await isSupported().catch(() => false);
  if (!fcmSupported) {
    return {
      supported: false,
      reason:
        'Push notifications are unavailable in this browser mode. On iPhone/iPad, install the app to your Home Screen first.',
    };
  }
  if (!getVapidKey()) {
    return {
      supported: false,
      reason:
        'Push notifications are ready to activate once VITE_FIREBASE_VAPID_KEY is configured in Firebase Cloud Messaging.',
    };
  }
  return { supported: true, permission: Notification.permission };
}

export async function loadNotificationSettings(uid) {
  if (!uid) return { enabled: false, preferences: DEFAULT_NOTIFICATION_PREFS, tokenId: null };
  let storedTokenId = null;
  try {
    storedTokenId = localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    storedTokenId = null;
  }
  if (!storedTokenId) {
    return { enabled: false, preferences: DEFAULT_NOTIFICATION_PREFS, tokenId: null };
  }
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'pushTokens', storedTokenId));
    if (!snap.exists()) {
      return { enabled: false, preferences: DEFAULT_NOTIFICATION_PREFS, tokenId: null };
    }
    const data = snap.data();
    return {
      enabled: Boolean(data.enabled) && Notification.permission === 'granted',
      preferences: { ...DEFAULT_NOTIFICATION_PREFS, ...(data.preferences || {}) },
      tokenId: storedTokenId,
    };
  } catch {
    return { enabled: false, preferences: DEFAULT_NOTIFICATION_PREFS, tokenId: null };
  }
}

/**
 * Strictly user-initiated opt-in to Web Push Notifications.
 * Reuses the single unified Service Worker registration (no duplicate SW).
 */
export async function enablePushNotifications(uid, preferences = DEFAULT_NOTIFICATION_PREFS) {
  const status = await getNotificationSupportStatus();
  if (!status.supported) {
    throw new Error(status.reason);
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    throw new Error('Notification permission was not granted.');
  }

  const registration = await navigator.serviceWorker.ready;
  const messaging = getMessaging(app);
  const token = await getToken(messaging, {
    vapidKey: getVapidKey(),
    serviceWorkerRegistration: registration,
  });

  if (!token) {
    throw new Error('Could not obtain a push notification token from this browser.');
  }

  const tokenId = await computeTokenId(token);
  const cleanPrefs = {
    photoStatusUpdates: Boolean(preferences.photoStatusUpdates),
    newAlbumsAndMemories: Boolean(preferences.newAlbumsAndMemories),
    batchAnnouncements: Boolean(preferences.batchAnnouncements),
    adminModerationAlerts: Boolean(preferences.adminModerationAlerts),
  };

  await setDoc(doc(db, 'users', uid, 'pushTokens', tokenId), {
    tokenId,
    token,
    enabled: true,
    preferences: cleanPrefs,
    platform: detectPlatformLabel(),
    updatedAt: serverTimestamp(),
  });

  try {
    localStorage.setItem(TOKEN_STORAGE_KEY, tokenId);
  } catch {
    // ignore
  }

  return { enabled: true, tokenId, preferences: cleanPrefs };
}

export async function updateNotificationPreferences(uid, tokenId, preferences) {
  if (!uid || !tokenId) return;
  const ref = doc(db, 'users', uid, 'pushTokens', tokenId);
  const snap = await getDoc(ref);
  if (!snap.exists()) return;

  const existing = snap.data();
  await setDoc(ref, {
    tokenId,
    token: existing.token,
    enabled: Boolean(existing.enabled),
    preferences: {
      photoStatusUpdates: Boolean(preferences.photoStatusUpdates),
      newAlbumsAndMemories: Boolean(preferences.newAlbumsAndMemories),
      batchAnnouncements: Boolean(preferences.batchAnnouncements),
      adminModerationAlerts: Boolean(preferences.adminModerationAlerts),
    },
    platform: existing.platform || detectPlatformLabel(),
    updatedAt: serverTimestamp(),
  });
}

export async function disablePushNotifications(uid, tokenId) {
  try {
    const fcmSupported = await isSupported().catch(() => false);
    if (fcmSupported) {
      await deleteToken(getMessaging(app)).catch(() => {});
    }
  } catch {
    // non-fatal
  }

  const resolvedId = tokenId || (() => {
    try {
      return localStorage.getItem(TOKEN_STORAGE_KEY);
    } catch {
      return null;
    }
  })();

  if (uid && resolvedId) {
    await deleteDoc(doc(db, 'users', uid, 'pushTokens', resolvedId)).catch(() => {});
  }

  try {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // ignore
  }

  return { enabled: false, tokenId: null };
}
