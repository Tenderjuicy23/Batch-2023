const { onCall, HttpsError } = require('firebase-functions/v2/https');
const {
  db,
  storage,
  FieldValue,
  REGION,
  requireApprovedUser,
  enforceRateLimit,
  sanitizeString,
  parseEventDateParts,
} = require('../utils/authz');

/**
 * Approved batchmate callable: Check whether a SHA-256 hash matches an existing
 * approved or pending photograph (returns only a boolean flag — never exposes
 * other users' pending photo metadata).
 */
exports.checkDuplicatePhoto = onCall({ region: REGION }, async (request) => {
  const user = await requireApprovedUser(request);
  await enforceRateLimit(user.uid, 'check_duplicate', 60, 60 * 1000);

  const { fileHash } = request.data || {};
  if (!fileHash || typeof fileHash !== 'string' || !/^[a-f0-9]{64}$/i.test(fileHash)) {
    throw new HttpsError('invalid-argument', 'A valid 64-character SHA-256 fileHash is required.');
  }

  const normalizedHash = fileHash.toLowerCase();
  const snap = await db
    .collection('photos')
    .where('fileHash', '==', normalizedHash)
    .limit(5)
    .get();

  const activeMatches = snap.docs.filter((doc) => {
    const status = doc.data().submissionStatus;
    return status === 'approved' || status === 'pending' || status === 'processing';
  });

  return {
    isDuplicate: activeMatches.length > 0,
    matchCount: activeMatches.length,
  };
});

/**
 * Approved batchmate callable: Correct and resubmit one of their own rejected photos.
 */
exports.resubmitRejectedPhoto = onCall({ region: REGION }, async (request) => {
  const user = await requireApprovedUser(request);
  await enforceRateLimit(user.uid, 'resubmit_photo', 20, 60 * 1000);

  const { photoId, title, caption, albumId, eventDate } = request.data || {};
  if (!photoId || typeof photoId !== 'string') {
    throw new HttpsError('invalid-argument', 'A valid photoId is required.');
  }

  const photoRef = db.collection('photos').doc(photoId);
  const snap = await photoRef.get();
  if (!snap.exists) {
    throw new HttpsError('not-found', 'Submission not found.');
  }

  const photo = snap.data();
  if (photo.submittedBy !== user.uid) {
    throw new HttpsError('permission-denied', 'You can only resubmit your own photographs.');
  }
  if (photo.submissionStatus !== 'rejected') {
    throw new HttpsError('failed-precondition', 'Only rejected submissions can be resubmitted.');
  }

  if (!photo.pendingStoragePath) {
    throw new HttpsError(
      'failed-precondition',
      'Original pending file is unavailable. Please upload a fresh submission.'
    );
  }

  const [fileExists] = await storage.bucket().file(photo.pendingStoragePath).exists();
  if (!fileExists) {
    throw new HttpsError(
      'failed-precondition',
      'Original pending file no longer exists in storage. Please submit a new upload.'
    );
  }

  const targetAlbumId = sanitizeString(albumId, 100, photo.albumId);
  const albumSnap = await db.collection('albums').doc(targetAlbumId).get();
  if (!albumSnap.exists) {
    throw new HttpsError('invalid-argument', 'Selected album does not exist.');
  }

  const nextTitle = sanitizeString(title, 140);
  if (!nextTitle) {
    throw new HttpsError('invalid-argument', 'Photo title is required.');
  }

  const nextCaption = sanitizeString(caption, 1000, '');
  const dateParts = parseEventDateParts(eventDate);

  await photoRef.update({
    title: nextTitle,
    caption: nextCaption,
    albumId: targetAlbumId,
    albumTitle: albumSnap.data().title,
    eventDate: dateParts.eventDate,
    eventYear: dateParts.eventYear,
    eventMonthDay: dateParts.eventMonthDay,
    submissionStatus: 'pending',
    rejectionReason: null,
    resubmittedAt: FieldValue.serverTimestamp(),
  });

  return { success: true, photoId, submissionStatus: 'pending' };
});
