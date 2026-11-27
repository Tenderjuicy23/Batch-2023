import { getFirebaseAdmin } from './firebaseAdmin.js';

/**
 * Server-side Firebase Cloud Messaging delivery helper.
 * Sends privacy-safe notifications ONLY to users who explicitly opted in,
 * and cleans up expired/unregistered tokens automatically.
 */
async function deliverToTokenDocs(tokenDocs, { title, body, url = '/', tag = 'sjski-batch23' }) {
  if (!tokenDocs.length) return { sent: 0 };

  const { admin } = getFirebaseAdmin();
  const messaging = admin.messaging();
  const tokens = tokenDocs.map((d) => d.data().token).filter(Boolean);
  if (!tokens.length) return { sent: 0 };

  try {
    const response = await messaging.sendEachForMulticast({
      tokens,
      notification: { title, body },
      data: { title, body, url, tag },
      webpush: {
        fcmOptions: { link: url },
        notification: {
          icon: '/icons/icon-192.png',
          badge: '/icons/icon-192.png',
        },
      },
    });

    // Clean up stale tokens automatically
    const cleanups = [];
    response.responses.forEach((res, idx) => {
      if (!res.success) {
        const code = res.error?.code || '';
        if (
          code === 'messaging/registration-token-not-registered' ||
          code === 'messaging/invalid-registration-token'
        ) {
          cleanups.push(tokenDocs[idx].ref.delete().catch(() => {}));
        }
      }
    });
    if (cleanups.length) await Promise.all(cleanups);

    return { sent: response.successCount };
  } catch (err) {
    console.warn('Non-fatal FCM delivery warning:', err.message);
    return { sent: 0 };
  }
}

export async function notifyUserByPreference(uid, preferenceKey, notification) {
  if (!uid) return { sent: 0 };
  const { db } = getFirebaseAdmin();
  const snap = await db
    .collection('users')
    .doc(uid)
    .collection('pushTokens')
    .where('enabled', '==', true)
    .get();

  const matching = snap.docs.filter((d) => d.data()?.preferences?.[preferenceKey] === true);
  return deliverToTokenDocs(matching, notification);
}

export async function notifyOptedInBatchmates(preferenceKey, notification) {
  const { db } = getFirebaseAdmin();
  const snap = await db.collectionGroup('pushTokens').where('enabled', '==', true).limit(200).get();
  const matching = snap.docs.filter((d) => d.data()?.preferences?.[preferenceKey] === true);
  return deliverToTokenDocs(matching, notification);
}

export async function notifyOptedInAdmins(notification) {
  const { db } = getFirebaseAdmin();
  const adminsSnap = await db
    .collection('users')
    .where('role', '==', 'admin')
    .where('accountStatus', '==', 'approved')
    .get();

  const tokenDocs = [];
  for (const adminDoc of adminsSnap.docs) {
    const tokensSnap = await adminDoc.ref
      .collection('pushTokens')
      .where('enabled', '==', true)
      .get();
    tokensSnap.docs.forEach((t) => {
      if (t.data()?.preferences?.adminModerationAlerts === true) {
        tokenDocs.push(t);
      }
    });
  }

  return deliverToTokenDocs(tokenDocs, notification);
}
