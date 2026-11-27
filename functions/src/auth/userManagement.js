const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { onDocumentWritten } = require('firebase-functions/v2/firestore');
const {
  db,
  auth,
  FieldValue,
  REGION,
  requireAdmin,
  enforceRateLimit,
  writeActivityLog,
} = require('../utils/authz');

/**
 * Admin callable: Approve a pending batchmate registration request.
 */
exports.approveUserAccount = onCall({ region: REGION }, async (request) => {
  const adminUser = await requireAdmin(request);
  await enforceRateLimit(adminUser.uid, 'approve_user', 60, 60 * 1000);

  const { targetUid } = request.data || {};
  if (!targetUid || typeof targetUid !== 'string') {
    throw new HttpsError('invalid-argument', 'A valid targetUid is required.');
  }

  const userRef = db.collection('users').doc(targetUid);
  const snap = await userRef.get();
  if (!snap.exists) {
    throw new HttpsError('not-found', 'User account not found.');
  }

  const targetUser = snap.data();
  const role = targetUser.role === 'admin' ? 'admin' : 'contributor';

  await userRef.update({
    accountStatus: 'approved',
    role,
    approvedAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });

  // Sync Firebase Auth custom claims
  try {
    await auth.setCustomUserClaims(targetUid, {
      role,
      accountStatus: 'approved',
    });
  } catch (err) {
    // Allow Firestore source-of-truth to continue even if Auth record was removed
    console.warn('Could not set custom claims for user:', targetUid, err.message);
  }

  await writeActivityLog({
    adminId: adminUser.uid,
    adminName: adminUser.fullName,
    action: 'APPROVE_USER',
    targetId: targetUid,
    targetType: 'user',
    details: {
      fullName: targetUser.fullName,
      role,
    },
  });

  return { success: true, uid: targetUid, accountStatus: 'approved', role };
});

/**
 * Admin callable: Update a batchmate's status (approved/suspended/pending) or role.
 */
exports.updateUserAccount = onCall({ region: REGION }, async (request) => {
  const adminUser = await requireAdmin(request);
  await enforceRateLimit(adminUser.uid, 'update_user', 60, 60 * 1000);

  const { targetUid, accountStatus, role } = request.data || {};
  if (!targetUid || typeof targetUid !== 'string') {
    throw new HttpsError('invalid-argument', 'A valid targetUid is required.');
  }

  const allowedStatuses = ['pending', 'approved', 'suspended'];
  const allowedRoles = ['contributor', 'admin'];

  if (accountStatus && !allowedStatuses.includes(accountStatus)) {
    throw new HttpsError('invalid-argument', 'Invalid account status.');
  }
  if (role && !allowedRoles.includes(role)) {
    throw new HttpsError('invalid-argument', 'Invalid role.');
  }

  if (targetUid === adminUser.uid && (accountStatus === 'suspended' || role === 'contributor')) {
    throw new HttpsError(
      'failed-precondition',
      'You cannot suspend or demote your own administrator account.'
    );
  }

  const userRef = db.collection('users').doc(targetUid);
  const snap = await userRef.get();
  if (!snap.exists) {
    throw new HttpsError('not-found', 'User account not found.');
  }

  const existing = snap.data();
  const nextStatus = accountStatus || existing.accountStatus;
  const nextRole = role || existing.role;

  const updates = {
    accountStatus: nextStatus,
    role: nextRole,
    updatedAt: FieldValue.serverTimestamp(),
  };

  if (nextStatus === 'approved' && !existing.approvedAt) {
    updates.approvedAt = FieldValue.serverTimestamp();
  }

  await userRef.update(updates);

  try {
    await auth.setCustomUserClaims(targetUid, {
      role: nextRole,
      accountStatus: nextStatus,
    });
    if (nextStatus === 'suspended') {
      await auth.revokeRefreshTokens(targetUid);
    }
  } catch (err) {
    console.warn('Auth claim/token sync warning:', targetUid, err.message);
  }

  await writeActivityLog({
    adminId: adminUser.uid,
    adminName: adminUser.fullName,
    action: nextStatus === 'suspended' ? 'SUSPEND_USER' : 'UPDATE_USER',
    targetId: targetUid,
    targetType: 'user',
    details: {
      fullName: existing.fullName,
      previousStatus: existing.accountStatus,
      accountStatus: nextStatus,
      previousRole: existing.role,
      role: nextRole,
    },
  });

  return { success: true, uid: targetUid, accountStatus: nextStatus, role: nextRole };
});

/**
 * Firestore trigger: Maintain a strictly sanitized public directory projection.
 * NEVER exposes email, role, accountStatus, or private user fields.
 */
exports.syncPublicProfile = onDocumentWritten(
  { document: 'users/{uid}', region: REGION },
  async (event) => {
    const uid = event.params.uid;
    const publicRef = db.collection('publicProfiles').doc(uid);

    if (!event.data || !event.data.after.exists) {
      await publicRef.delete().catch(() => {});
      return;
    }

    const user = event.data.after.data();
    const shouldBePublic = user.accountStatus === 'approved' && user.showInDirectory === true;

    if (!shouldBePublic) {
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
);
