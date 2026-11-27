const crypto = require('crypto');
const sharp = require('sharp');
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const {
  db,
  storage,
  FieldValue,
  REGION,
  requireAdmin,
  enforceRateLimit,
  writeActivityLog,
  buildDownloadUrl,
  sanitizeString,
  parseEventDateParts,
} = require('../utils/authz');

const ALLOWED_FORMATS = new Set(['jpeg', 'png', 'webp', 'gif']);
const MAX_SOURCE_BYTES = 16 * 1024 * 1024; // 16 MB safety guard

/**
 * Admin callable: Approve a pending photo submission safely & atomically.
 *
 * Flow:
 * 1. Verify admin role & rate limit.
 * 2. Transactionally lock photo from 'pending' -> 'processing' (idempotent & race-safe).
 * 3. Download & validate image magic bytes / dimensions via sharp.
 * 4. Generate optimized published image + thumbnail in published-photos/ and thumbnails/.
 * 5. Atomically update Firestore photo to 'approved' & update album stats.
 * 6. Delete original pending file only after publishing succeeds.
 * 7. Record activity log.
 * 8. Roll back lock and delete any partial artifacts on error.
 */
exports.approvePhotoSubmission = onCall(
  { region: REGION, memory: '1GiB', timeoutSeconds: 120 },
  async (request) => {
    const adminUser = await requireAdmin(request);
    await enforceRateLimit(adminUser.uid, 'approve_photo', 60, 60 * 1000);

    const { photoId, edits = {} } = request.data || {};
    if (!photoId || typeof photoId !== 'string') {
      throw new HttpsError('invalid-argument', 'A valid photoId is required.');
    }

    const photoRef = db.collection('photos').doc(photoId);
    let lockedPhoto = null;

    // Step 1: Transactionally verify pending status and acquire processing lock
    await db.runTransaction(async (tx) => {
      const snap = await tx.get(photoRef);
      if (!snap.exists) {
        throw new HttpsError('not-found', 'Photo submission not found.');
      }
      const data = snap.data();
      if (data.submissionStatus === 'approved') {
        throw new HttpsError('already-exists', 'This photograph has already been approved.');
      }
      if (data.submissionStatus === 'processing') {
        throw new HttpsError('aborted', 'This photograph is currently being processed.');
      }
      if (data.submissionStatus !== 'pending') {
        throw new HttpsError(
          'failed-precondition',
          `Cannot approve a submission with status "${data.submissionStatus}".`
        );
      }
      if (!data.pendingStoragePath || !data.pendingStoragePath.startsWith('pending-uploads/')) {
        throw new HttpsError('failed-precondition', 'Submission is missing a valid pending file.');
      }

      lockedPhoto = { ...data };
      tx.update(photoRef, {
        submissionStatus: 'processing',
        processingStartedAt: FieldValue.serverTimestamp(),
      });
    });

    const bucket = storage.bucket();
    const createdFiles = [];

    try {
      // Optional admin edits during approval
      const targetAlbumId = sanitizeString(edits.albumId, 100, lockedPhoto.albumId);
      const albumRef = db.collection('albums').doc(targetAlbumId);
      const albumSnap = await albumRef.get();
      if (!albumSnap.exists) {
        throw new HttpsError('invalid-argument', 'Selected album does not exist.');
      }
      const albumData = albumSnap.data();

      const nextTitle = sanitizeString(edits.title, 140, lockedPhoto.title) || 'Untitled Memory';
      const nextCaption = sanitizeString(edits.caption, 1000, lockedPhoto.caption || '');
      const allowDownload =
        typeof edits.allowDownload === 'boolean'
          ? edits.allowDownload
          : lockedPhoto.allowDownload !== false;
      const isFeatured = Boolean(edits.isFeatured);
      const dateParts =
        edits.eventDate !== undefined
          ? parseEventDateParts(edits.eventDate)
          : {
              eventDate: lockedPhoto.eventDate || null,
              eventYear: lockedPhoto.eventYear || null,
              eventMonthDay: lockedPhoto.eventMonthDay || null,
            };

      // Step 2: Fetch and validate original pending file
      const pendingFile = bucket.file(lockedPhoto.pendingStoragePath);
      const [exists] = await pendingFile.exists();
      if (!exists) {
        throw new HttpsError('not-found', 'The uploaded source image could not be found in storage.');
      }

      const [fileMeta] = await pendingFile.getMetadata();
      const fileSize = Number(fileMeta.size || 0);
      if (fileSize <= 0 || fileSize > MAX_SOURCE_BYTES) {
        throw new HttpsError('invalid-argument', 'Uploaded image exceeds allowed size limits.');
      }

      const [sourceBuffer] = await pendingFile.download();
      const metadata = await sharp(sourceBuffer).metadata();

      if (!metadata.format || !ALLOWED_FORMATS.has(metadata.format)) {
        throw new HttpsError('invalid-argument', 'Uploaded file is not a supported image format.');
      }

      // Step 3: Produce optimized display image + thumbnail
      const publishedImage = sharp(sourceBuffer)
        .rotate()
        .resize({ width: 2400, height: 2400, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 86 });

      const { data: publishedBuffer, info: publishedInfo } = await publishedImage.toBuffer({
        resolveWithObject: true,
      });

      const thumbnailBuffer = await sharp(sourceBuffer)
        .rotate()
        .resize({ width: 640, height: 960, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 78 })
        .toBuffer();

      const publishedStoragePath = `published-photos/${targetAlbumId}/${photoId}.webp`;
      const thumbnailPath = `thumbnails/${targetAlbumId}/${photoId}_thumb.webp`;
      const publishedToken = crypto.randomUUID();
      const thumbnailToken = crypto.randomUUID();

      // Upload published image
      const pubFile = bucket.file(publishedStoragePath);
      await pubFile.save(publishedBuffer, {
        resumable: false,
        metadata: {
          contentType: 'image/webp',
          cacheControl: 'public, max-age=31536000, immutable',
          metadata: {
            firebaseStorageDownloadTokens: publishedToken,
            photoId,
            albumId: targetAlbumId,
          },
        },
      });
      createdFiles.push(pubFile);

      // Upload thumbnail
      const thumbFile = bucket.file(thumbnailPath);
      await thumbFile.save(thumbnailBuffer, {
        resumable: false,
        metadata: {
          contentType: 'image/webp',
          cacheControl: 'public, max-age=31536000, immutable',
          metadata: {
            firebaseStorageDownloadTokens: thumbnailToken,
            photoId,
            albumId: targetAlbumId,
          },
        },
      });
      createdFiles.push(thumbFile);

      const publishedUrl = buildDownloadUrl(bucket.name, publishedStoragePath, publishedToken);
      const thumbnailUrl = buildDownloadUrl(bucket.name, thumbnailPath, thumbnailToken);

      // Step 4: Commit approved state to Firestore
      const batch = db.batch();
      batch.update(photoRef, {
        title: nextTitle,
        caption: nextCaption,
        albumId: targetAlbumId,
        albumTitle: albumData.title,
        submissionStatus: 'approved',
        pendingStoragePath: null,
        publishedStoragePath,
        thumbnailPath,
        publishedUrl,
        thumbnailUrl,
        width: publishedInfo.width || null,
        height: publishedInfo.height || null,
        eventDate: dateParts.eventDate,
        eventYear: dateParts.eventYear,
        eventMonthDay: dateParts.eventMonthDay,
        allowDownload,
        isFeatured,
        approvedAt: FieldValue.serverTimestamp(),
        approvedBy: adminUser.uid,
        rejectionReason: null,
        processingStartedAt: FieldValue.delete(),
      });

      const albumUpdate = {
        photoCount: FieldValue.increment(1),
        updatedAt: FieldValue.serverTimestamp(),
      };
      if (!albumData.coverImage) {
        albumUpdate.coverImage = thumbnailUrl;
      }
      batch.update(albumRef, albumUpdate);

      if (isFeatured) {
        batch.set(
          db.collection('siteSettings').doc('public'),
          {
            featuredPhotos: FieldValue.arrayUnion(photoId),
            updatedAt: FieldValue.serverTimestamp(),
          },
          { merge: true }
        );
      }

      await batch.commit();

      // Step 5: Remove pending original only AFTER Firestore commit succeeds
      await pendingFile.delete().catch((cleanupErr) => {
        console.warn('Non-fatal pending cleanup warning:', cleanupErr.message);
      });

      // Step 6: Record audit log
      await writeActivityLog({
        adminId: adminUser.uid,
        adminName: adminUser.fullName,
        action: 'APPROVE_PHOTO',
        targetId: photoId,
        targetType: 'photo',
        details: {
          title: nextTitle,
          albumId: targetAlbumId,
          albumTitle: albumData.title,
          submittedBy: lockedPhoto.submittedBy,
        },
      });

      return {
        success: true,
        photoId,
        publishedStoragePath,
        thumbnailPath,
        publishedUrl,
        thumbnailUrl,
      };
    } catch (error) {
      // Roll back partial published artifacts so broken images are never exposed
      await Promise.all(createdFiles.map((f) => f.delete().catch(() => {})));
      await photoRef
        .update({
          submissionStatus: 'pending',
          processingStartedAt: FieldValue.delete(),
        })
        .catch(() => {});

      if (error instanceof HttpsError) {
        throw error;
      }
      console.error('Approval failed for photoId:', photoId, error);
      throw new HttpsError(
        'internal',
        'Failed to process and publish photograph. The submission remains pending.'
      );
    }
  }
);

/**
 * Admin callable: Reject a pending photo submission with an explanation.
 */
exports.rejectPhotoSubmission = onCall({ region: REGION }, async (request) => {
  const adminUser = await requireAdmin(request);
  await enforceRateLimit(adminUser.uid, 'reject_photo', 60, 60 * 1000);

  const { photoId, rejectionReason } = request.data || {};
  if (!photoId || typeof photoId !== 'string') {
    throw new HttpsError('invalid-argument', 'A valid photoId is required.');
  }

  const reason = sanitizeString(rejectionReason, 500);
  if (reason.length < 3) {
    throw new HttpsError(
      'invalid-argument',
      'Please provide a clear rejection reason (at least 3 characters).'
    );
  }

  const photoRef = db.collection('photos').doc(photoId);
  const snap = await photoRef.get();
  if (!snap.exists) {
    throw new HttpsError('not-found', 'Photo submission not found.');
  }

  const photo = snap.data();
  if (photo.submissionStatus !== 'pending') {
    throw new HttpsError(
      'failed-precondition',
      `Only pending submissions can be rejected (current status: ${photo.submissionStatus}).`
    );
  }

  await photoRef.update({
    submissionStatus: 'rejected',
    rejectionReason: reason,
    reviewedAt: FieldValue.serverTimestamp(),
    reviewedBy: adminUser.uid,
  });

  await writeActivityLog({
    adminId: adminUser.uid,
    adminName: adminUser.fullName,
    action: 'REJECT_PHOTO',
    targetId: photoId,
    targetType: 'photo',
    details: {
      title: photo.title,
      submittedBy: photo.submittedBy,
      reason,
    },
  });

  return { success: true, photoId, submissionStatus: 'rejected' };
});

/**
 * Admin callable: Permanently delete a photo (pending, rejected, or approved)
 * and clean up all associated Storage files & album counters.
 */
exports.deletePhoto = onCall({ region: REGION }, async (request) => {
  const adminUser = await requireAdmin(request);
  await enforceRateLimit(adminUser.uid, 'delete_photo', 60, 60 * 1000);

  const { photoId, reason = '' } = request.data || {};
  if (!photoId || typeof photoId !== 'string') {
    throw new HttpsError('invalid-argument', 'A valid photoId is required.');
  }

  const photoRef = db.collection('photos').doc(photoId);
  const snap = await photoRef.get();
  if (!snap.exists) {
    throw new HttpsError('not-found', 'Photograph not found.');
  }

  const photo = snap.data();
  const bucket = storage.bucket();

  const pathsToDelete = [
    photo.pendingStoragePath,
    photo.publishedStoragePath,
    photo.thumbnailPath,
  ].filter(Boolean);

  await Promise.all(
    pathsToDelete.map((filePath) =>
      bucket
        .file(filePath)
        .delete()
        .catch(() => {})
    )
  );

  const batch = db.batch();
  batch.delete(photoRef);

  if (photo.submissionStatus === 'approved' && photo.albumId) {
    const albumRef = db.collection('albums').doc(photo.albumId);
    const albumSnap = await albumRef.get();
    if (albumSnap.exists) {
      const albumData = albumSnap.data();
      const currentCount = Number(albumData.photoCount || 0);
      const nextCount = Math.max(0, currentCount - 1);
      const albumUpdates = {
        photoCount: nextCount,
        updatedAt: FieldValue.serverTimestamp(),
      };

      const usedAsCover =
        albumData.coverImage &&
        (albumData.coverImage === photo.thumbnailUrl ||
          albumData.coverImage === photo.publishedUrl);

      if (usedAsCover || nextCount === 0) {
        const remainingSnap = await db
          .collection('photos')
          .where('submissionStatus', '==', 'approved')
          .where('albumId', '==', photo.albumId)
          .limit(5)
          .get();
        const replacement = remainingSnap.docs.find((d) => d.id !== photoId);
        albumUpdates.coverImage = replacement
          ? replacement.data().thumbnailUrl || replacement.data().publishedUrl || null
          : null;
      }

      batch.update(albumRef, albumUpdates);
    }

    batch.set(
      db.collection('siteSettings').doc('public'),
      {
        featuredPhotos: FieldValue.arrayRemove(photoId),
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );
  }

  await batch.commit();

  await writeActivityLog({
    adminId: adminUser.uid,
    adminName: adminUser.fullName,
    action: 'DELETE_PHOTO',
    targetId: photoId,
    targetType: 'photo',
    details: {
      title: photo.title,
      previousStatus: photo.submissionStatus,
      albumId: photo.albumId,
      reason: sanitizeString(reason, 300),
    },
  });

  return { success: true, photoId };
});
