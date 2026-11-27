import {
  getFirebaseAdmin,
  ApiError,
  verifyBearerToken,
  requireApprovedUser,
  requireAdmin,
  enforceRateLimit,
  writeActivityLog,
  syncPublicProfileDoc,
  sanitizeString,
  parseEventDateParts,
  slugify,
} from './_lib/firebaseAdmin.js';
import {
  createPendingUploadSignature,
  createProfileUploadSignature,
  createAlbumCoverUploadSignature,
  buildSignedPendingPreviewUrl,
  promotePendingAssetToPublished,
  destroyCloudinaryAsset,
  checkPendingAssetExists,
} from './_lib/cloudinary.js';
import {
  notifyUserByPreference,
  notifyOptedInBatchmates,
  notifyOptedInAdmins,
} from './_lib/notifications.js';

async function handleAction(req, action, payload = {}) {
  const { db, auth, FieldValue } = getFirebaseAdmin();

  switch (action) {
    // =========================================================================
    // CLOUDINARY SIGNED UPLOAD & PREVIEW ENDPOINTS
    // =========================================================================
    case 'signPendingUpload': {
      const user = await requireApprovedUser(req);
      await enforceRateLimit(user.uid, 'sign_pending_upload', 30, 60 * 1000);
      const photoId = sanitizeString(payload.photoId, 128);
      if (!/^[a-zA-Z0-9_-]{6,128}$/.test(photoId)) {
        throw new ApiError(400, 'Invalid photoId.');
      }
      return createPendingUploadSignature({ uid: user.uid, photoId });
    }

    case 'signProfileUpload': {
      const decoded = await verifyBearerToken(req);
      await enforceRateLimit(decoded.uid, 'sign_profile_upload', 15, 60 * 1000);
      return createProfileUploadSignature({ uid: decoded.uid });
    }

    case 'signAlbumCoverUpload': {
      const adminUser = await requireAdmin(req);
      await enforceRateLimit(adminUser.uid, 'sign_album_cover', 30, 60 * 1000);
      const albumId = sanitizeString(payload.albumId, 100);
      if (!/^[a-zA-Z0-9_-]{1,100}$/.test(albumId)) {
        throw new ApiError(400, 'Invalid albumId.');
      }
      return createAlbumCoverUploadSignature({ albumId });
    }

    case 'getPendingPreviewUrl': {
      const decoded = await verifyBearerToken(req);
      const pendingStoragePath = sanitizeString(payload.pendingStoragePath, 300);
      if (!pendingStoragePath.startsWith('pending-uploads/') || pendingStoragePath.includes('..')) {
        throw new ApiError(400, 'Invalid pendingStoragePath.');
      }
      const userSnap = await db.collection('users').doc(decoded.uid).get();
      const userData = userSnap.exists ? userSnap.data() : null;
      const isAdmin = userData?.role === 'admin' && userData?.accountStatus === 'approved';
      const isOwnPath = pendingStoragePath.startsWith(`pending-uploads/${decoded.uid}/`);
      if (!isAdmin && !isOwnPath) {
        throw new ApiError(403, 'Not authorized to preview this private pending image.');
      }
      return { url: buildSignedPendingPreviewUrl(pendingStoragePath) };
    }

    case 'cleanupOrphanPendingUpload': {
      const user = await requireApprovedUser(req);
      const pendingStoragePath = sanitizeString(payload.pendingStoragePath, 300);
      if (!pendingStoragePath.startsWith(`pending-uploads/${user.uid}/`)) {
        throw new ApiError(403, 'Cannot delete another user upload.');
      }
      await destroyCloudinaryAsset(pendingStoragePath, 'authenticated');
      return { success: true };
    }

    // =========================================================================
    // PROFILE & CONTRIBUTOR OPERATIONS
    // =========================================================================
    case 'syncMyPublicProfile': {
      const decoded = await verifyBearerToken(req);
      await syncPublicProfileDoc(decoded.uid);
      return { success: true };
    }

    case 'notifyAdminsNewSubmission': {
      const user = await requireApprovedUser(req);
      await enforceRateLimit(user.uid, 'notify_new_submission', 10, 60 * 1000);
      await notifyOptedInAdmins({
        title: 'New Photo Awaiting Review',
        body: `A new Batch 2023 memory was submitted to ${sanitizeString(payload.albumTitle, 80, 'an album')}.`,
        url: '/admin/moderation',
        tag: 'admin-new-photo',
      });
      return { success: true };
    }

    case 'notifyAdminsNewRegistration': {
      const decoded = await verifyBearerToken(req);
      await enforceRateLimit(decoded.uid, 'notify_new_registration', 3, 60 * 60 * 1000);
      await notifyOptedInAdmins({
        title: 'New Batchmate Registration',
        body: 'A new Batch 2023 contributor registration is awaiting administrator approval.',
        url: '/admin/users',
        tag: 'admin-new-user',
      });
      return { success: true };
    }

    case 'checkDuplicatePhoto': {
      const user = await requireApprovedUser(req);
      await enforceRateLimit(user.uid, 'check_duplicate', 60, 60 * 1000);
      const fileHash = sanitizeString(payload.fileHash, 64).toLowerCase();
      if (!/^[a-f0-9]{64}$/.test(fileHash)) {
        throw new ApiError(400, 'A valid 64-character SHA-256 fileHash is required.');
      }
      const snap = await db.collection('photos').where('fileHash', '==', fileHash).limit(5).get();
      const activeMatches = snap.docs.filter((d) => {
        const st = d.data().submissionStatus;
        return st === 'approved' || st === 'pending' || st === 'processing';
      });
      return { isDuplicate: activeMatches.length > 0, matchCount: activeMatches.length };
    }

    case 'resubmitRejectedPhoto': {
      const user = await requireApprovedUser(req);
      await enforceRateLimit(user.uid, 'resubmit_photo', 20, 60 * 1000);
      const photoId = sanitizeString(payload.photoId, 128);
      if (!photoId) throw new ApiError(400, 'photoId is required.');

      const photoRef = db.collection('photos').doc(photoId);
      const snap = await photoRef.get();
      if (!snap.exists) throw new ApiError(404, 'Submission not found.');

      const photo = snap.data();
      if (photo.submittedBy !== user.uid) {
        throw new ApiError(403, 'You can only resubmit your own photographs.');
      }
      if (photo.submissionStatus !== 'rejected') {
        throw new ApiError(400, 'Only rejected submissions can be resubmitted.');
      }

      const exists = await checkPendingAssetExists(photo.pendingStoragePath);
      if (!exists) {
        throw new ApiError(
          400,
          'Original pending image is unavailable. Please upload a fresh submission.'
        );
      }

      const targetAlbumId = sanitizeString(payload.albumId, 100, photo.albumId);
      const albumSnap = await db.collection('albums').doc(targetAlbumId).get();
      if (!albumSnap.exists) throw new ApiError(400, 'Selected album does not exist.');

      const nextTitle = sanitizeString(payload.title, 140);
      if (!nextTitle) throw new ApiError(400, 'Photo title is required.');

      const dateParts = parseEventDateParts(payload.eventDate);
      await photoRef.update({
        title: nextTitle,
        caption: sanitizeString(payload.caption, 1000),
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
    }

    // =========================================================================
    // ADMIN: USER MANAGEMENT
    // =========================================================================
    case 'approveUserAccount': {
      const adminUser = await requireAdmin(req);
      await enforceRateLimit(adminUser.uid, 'approve_user', 60, 60 * 1000);
      const targetUid = sanitizeString(payload.targetUid, 128);
      if (!targetUid) throw new ApiError(400, 'targetUid is required.');

      const userRef = db.collection('users').doc(targetUid);
      const snap = await userRef.get();
      if (!snap.exists) throw new ApiError(404, 'User account not found.');

      const targetUser = snap.data();
      const role = targetUser.role === 'admin' ? 'admin' : 'contributor';

      await userRef.update({
        accountStatus: 'approved',
        role,
        approvedAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });

      await auth.setCustomUserClaims(targetUid, { role, accountStatus: 'approved' }).catch(() => {});
      await syncPublicProfileDoc(targetUid);

      await writeActivityLog({
        adminId: adminUser.uid,
        adminName: adminUser.fullName,
        action: 'APPROVE_USER',
        targetId: targetUid,
        targetType: 'user',
        details: { fullName: targetUser.fullName, role },
      });

      return { success: true, uid: targetUid, accountStatus: 'approved', role };
    }

    case 'updateUserAccount': {
      const adminUser = await requireAdmin(req);
      await enforceRateLimit(adminUser.uid, 'update_user', 60, 60 * 1000);
      const targetUid = sanitizeString(payload.targetUid, 128);
      const { accountStatus, role } = payload;

      if (!targetUid) throw new ApiError(400, 'targetUid is required.');
      if (accountStatus && !['pending', 'approved', 'suspended'].includes(accountStatus)) {
        throw new ApiError(400, 'Invalid account status.');
      }
      if (role && !['contributor', 'admin'].includes(role)) {
        throw new ApiError(400, 'Invalid role.');
      }
      if (targetUid === adminUser.uid && (accountStatus === 'suspended' || role === 'contributor')) {
        throw new ApiError(400, 'You cannot suspend or demote your own administrator account.');
      }

      const userRef = db.collection('users').doc(targetUid);
      const snap = await userRef.get();
      if (!snap.exists) throw new ApiError(404, 'User account not found.');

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
      await auth
        .setCustomUserClaims(targetUid, { role: nextRole, accountStatus: nextStatus })
        .catch(() => {});
      if (nextStatus === 'suspended') {
        await auth.revokeRefreshTokens(targetUid).catch(() => {});
      }
      await syncPublicProfileDoc(targetUid);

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
    }

    // =========================================================================
    // ADMIN: PHOTO MODERATION & PUBLISHING (PRIVATE -> PUBLIC ON CLOUDINARY)
    // =========================================================================
    case 'approvePhotoSubmission': {
      const adminUser = await requireAdmin(req);
      await enforceRateLimit(adminUser.uid, 'approve_photo', 60, 60 * 1000);
      const photoId = sanitizeString(payload.photoId, 128);
      const edits = payload.edits || {};
      if (!photoId) throw new ApiError(400, 'photoId is required.');

      const photoRef = db.collection('photos').doc(photoId);
      let lockedPhoto = null;

      await db.runTransaction(async (tx) => {
        const snap = await tx.get(photoRef);
        if (!snap.exists) throw new ApiError(404, 'Photo submission not found.');
        const data = snap.data();
        if (data.submissionStatus === 'approved') {
          throw new ApiError(409, 'This photograph has already been approved.');
        }
        if (data.submissionStatus === 'processing') {
          throw new ApiError(409, 'This photograph is currently being processed.');
        }
        if (data.submissionStatus !== 'pending') {
          throw new ApiError(400, `Cannot approve submission with status "${data.submissionStatus}".`);
        }
        if (!data.pendingStoragePath || !data.pendingStoragePath.startsWith('pending-uploads/')) {
          throw new ApiError(400, 'Submission is missing a valid pending asset path.');
        }
        lockedPhoto = { ...data };
        tx.update(photoRef, {
          submissionStatus: 'processing',
          processingStartedAt: FieldValue.serverTimestamp(),
        });
      });

      let promoted = null;
      try {
        const targetAlbumId = sanitizeString(edits.albumId, 100, lockedPhoto.albumId);
        const albumRef = db.collection('albums').doc(targetAlbumId);
        const albumSnap = await albumRef.get();
        if (!albumSnap.exists) throw new ApiError(400, 'Selected album does not exist.');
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

        // Atomically promote asset from private authenticated -> public upload on Cloudinary
        promoted = await promotePendingAssetToPublished({
          pendingPublicId: lockedPhoto.pendingStoragePath,
          albumId: targetAlbumId,
          photoId,
        });

        const batch = db.batch();
        batch.update(photoRef, {
          title: nextTitle,
          caption: nextCaption,
          albumId: targetAlbumId,
          albumTitle: albumData.title,
          submissionStatus: 'approved',
          pendingStoragePath: null,
          publishedStoragePath: promoted.publishedStoragePath,
          thumbnailPath: promoted.thumbnailPath,
          publishedUrl: promoted.publishedUrl,
          thumbnailUrl: promoted.thumbnailUrl,
          width: promoted.width,
          height: promoted.height,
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
          albumUpdate.coverImage = promoted.thumbnailUrl;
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

        await notifyUserByPreference(lockedPhoto.submittedBy, 'photoStatusUpdates', {
          title: 'Memory Approved & Published!',
          body: `"${nextTitle}" is now live in ${albumData.title}.`,
          url: `/memories?photo=${encodeURIComponent(photoId)}`,
          tag: `photo-approved-${photoId}`,
        });

        return { success: true, photoId, ...promoted };
      } catch (err) {
        await photoRef
          .update({
            submissionStatus: 'pending',
            processingStartedAt: FieldValue.delete(),
          })
          .catch(() => {});
        if (err instanceof ApiError) throw err;
        console.error('Approval error:', err);
        throw new ApiError(500, 'Failed to approve and publish photograph. Submission remains pending.');
      }
    }

    case 'rejectPhotoSubmission': {
      const adminUser = await requireAdmin(req);
      await enforceRateLimit(adminUser.uid, 'reject_photo', 60, 60 * 1000);
      const photoId = sanitizeString(payload.photoId, 128);
      const reason = sanitizeString(payload.rejectionReason, 500);

      if (!photoId) throw new ApiError(400, 'photoId is required.');
      if (reason.length < 3) {
        throw new ApiError(400, 'Please provide a clear rejection reason (at least 3 characters).');
      }

      const photoRef = db.collection('photos').doc(photoId);
      const snap = await photoRef.get();
      if (!snap.exists) throw new ApiError(404, 'Photo submission not found.');

      const photo = snap.data();
      if (photo.submissionStatus !== 'pending') {
        throw new ApiError(400, `Only pending submissions can be rejected (current: ${photo.submissionStatus}).`);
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
        details: { title: photo.title, submittedBy: photo.submittedBy, reason },
      });

      await notifyUserByPreference(photo.submittedBy, 'photoStatusUpdates', {
        title: 'Photo Submission Needs Revision',
        body: `Your submission "${photo.title}" was reviewed. Open My Contributions to see details.`,
        url: '/dashboard/contributions',
        tag: `photo-rejected-${photoId}`,
      });

      return { success: true, photoId, submissionStatus: 'rejected' };
    }

    case 'deletePhoto': {
      const adminUser = await requireAdmin(req);
      await enforceRateLimit(adminUser.uid, 'delete_photo', 60, 60 * 1000);
      const photoId = sanitizeString(payload.photoId, 128);
      if (!photoId) throw new ApiError(400, 'photoId is required.');

      const photoRef = db.collection('photos').doc(photoId);
      const snap = await photoRef.get();
      if (!snap.exists) throw new ApiError(404, 'Photograph not found.');

      const photo = snap.data();
      if (photo.pendingStoragePath) {
        await destroyCloudinaryAsset(photo.pendingStoragePath, 'authenticated');
      }
      if (photo.publishedStoragePath) {
        await destroyCloudinaryAsset(photo.publishedStoragePath, 'upload');
      }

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
              albumData.coverImage === photo.publishedUrl ||
              (photo.publishedStoragePath &&
                albumData.coverImage.includes(photo.publishedStoragePath)));

          if (usedAsCover || nextCount === 0) {
            // Fall back to another approved photo in the album, or clear cover if empty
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
          reason: sanitizeString(payload.reason, 300),
        },
      });

      return { success: true, photoId };
    }

    // =========================================================================
    // ADMIN: PUBLISHED PHOTOS, ALBUMS, SETTINGS & CORRECTIONS
    // =========================================================================
    case 'updatePublishedPhoto': {
      const adminUser = await requireAdmin(req);
      await enforceRateLimit(adminUser.uid, 'update_photo', 80, 60 * 1000);
      const { photoId, title, caption, albumId, eventDate, allowDownload, isFeatured } = payload;
      if (!photoId || typeof photoId !== 'string') throw new ApiError(400, 'photoId is required.');

      const photoRef = db.collection('photos').doc(photoId);
      const snap = await photoRef.get();
      if (!snap.exists) throw new ApiError(404, 'Photograph not found.');

      const existing = snap.data();
      const updates = { updatedAt: FieldValue.serverTimestamp() };

      if (typeof title === 'string') {
        const cleanTitle = sanitizeString(title, 140);
        if (!cleanTitle) throw new ApiError(400, 'Title cannot be empty.');
        updates.title = cleanTitle;
      }
      if (typeof caption === 'string') updates.caption = sanitizeString(caption, 1000);
      if (eventDate !== undefined) {
        const parts = parseEventDateParts(eventDate);
        updates.eventDate = parts.eventDate;
        updates.eventYear = parts.eventYear;
        updates.eventMonthDay = parts.eventMonthDay;
      }
      if (typeof allowDownload === 'boolean') updates.allowDownload = allowDownload;

      const batch = db.batch();

      if (typeof albumId === 'string' && albumId !== existing.albumId) {
        const nextAlbumRef = db.collection('albums').doc(albumId);
        const nextAlbumSnap = await nextAlbumRef.get();
        if (!nextAlbumSnap.exists) throw new ApiError(400, 'Target album does not exist.');

        updates.albumId = albumId;
        updates.albumTitle = nextAlbumSnap.data().title;

        if (existing.submissionStatus === 'approved') {
          batch.update(nextAlbumRef, {
            photoCount: FieldValue.increment(1),
            updatedAt: FieldValue.serverTimestamp(),
          });
          if (existing.albumId) {
            const oldAlbumRef = db.collection('albums').doc(existing.albumId);
            const oldAlbumSnap = await oldAlbumRef.get();
            if (oldAlbumSnap.exists) {
              const prevCount = Number(oldAlbumSnap.data().photoCount || 0);
              batch.update(oldAlbumRef, {
                photoCount: Math.max(0, prevCount - 1),
                updatedAt: FieldValue.serverTimestamp(),
              });
            }
          }
        }
      }

      if (typeof isFeatured === 'boolean' && existing.submissionStatus === 'approved') {
        updates.isFeatured = isFeatured;
        batch.set(
          db.collection('siteSettings').doc('public'),
          {
            featuredPhotos: isFeatured
              ? FieldValue.arrayUnion(photoId)
              : FieldValue.arrayRemove(photoId),
            updatedAt: FieldValue.serverTimestamp(),
          },
          { merge: true }
        );
      }

      batch.update(photoRef, updates);
      await batch.commit();

      await writeActivityLog({
        adminId: adminUser.uid,
        adminName: adminUser.fullName,
        action: 'UPDATE_PHOTO',
        targetId: photoId,
        targetType: 'photo',
        details: { title: updates.title || existing.title, albumChanged: Boolean(updates.albumId) },
      });

      return { success: true, photoId };
    }

    case 'manageAlbum': {
      const adminUser = await requireAdmin(req);
      await enforceRateLimit(adminUser.uid, 'manage_album', 60, 60 * 1000);
      const { operation, album = {}, orderedIds = [], reassignToAlbumId = null } = payload;

      if (operation === 'create') {
        const title = sanitizeString(album.title, 100);
        if (!title) throw new ApiError(400, 'Album title is required.');

        const baseSlug = slugify(album.slug || title) || `album-${Date.now()}`;
        const existingSnap = await db.collection('albums').doc(baseSlug).get();
        const albumId = existingSnap.exists ? `${baseSlug}-${Date.now().toString(36)}` : baseSlug;
        const allAlbums = await db.collection('albums').get();

        await db.collection('albums').doc(albumId).set({
          albumId,
          slug: albumId,
          title,
          description: sanitizeString(album.description, 500),
          coverImage: sanitizeString(album.coverImage, 600) || null,
          category: sanitizeString(album.category, 60, 'General'),
          yearRange: sanitizeString(album.yearRange, 40, '2023'),
          order: typeof album.order === 'number' ? album.order : allAlbums.size + 1,
          photoCount: 0,
          createdAt: FieldValue.serverTimestamp(),
          createdBy: adminUser.uid,
          updatedAt: FieldValue.serverTimestamp(),
        });

        await writeActivityLog({
          adminId: adminUser.uid,
          adminName: adminUser.fullName,
          action: 'CREATE_ALBUM',
          targetId: albumId,
          targetType: 'album',
          details: { title },
        });
        await notifyOptedInBatchmates('newAlbumsAndMemories', {
          title: 'New Batch 2023 Album Published',
          body: `Explore "${title}" in our digital yearbook.`,
          url: `/albums/${albumId}`,
          tag: `album-created-${albumId}`,
        });
        return { success: true, albumId };
      }

      if (operation === 'update') {
        const albumId = sanitizeString(album.albumId, 100);
        if (!albumId) throw new ApiError(400, 'albumId is required.');
        const albumRef = db.collection('albums').doc(albumId);
        const snap = await albumRef.get();
        if (!snap.exists) throw new ApiError(404, 'Album not found.');

        const updates = { updatedAt: FieldValue.serverTimestamp() };
        if (typeof album.title === 'string') {
          const cleanTitle = sanitizeString(album.title, 100);
          if (!cleanTitle) throw new ApiError(400, 'Title cannot be empty.');
          updates.title = cleanTitle;
        }
        if (typeof album.description === 'string') updates.description = sanitizeString(album.description, 500);
        if (album.coverImage !== undefined) {
          updates.coverImage = album.coverImage ? sanitizeString(album.coverImage, 600) : null;
        }
        if (typeof album.category === 'string') updates.category = sanitizeString(album.category, 60);
        if (typeof album.yearRange === 'string') updates.yearRange = sanitizeString(album.yearRange, 40);
        if (typeof album.order === 'number') updates.order = album.order;

        await albumRef.update(updates);
        await writeActivityLog({
          adminId: adminUser.uid,
          adminName: adminUser.fullName,
          action: 'UPDATE_ALBUM',
          targetId: albumId,
          targetType: 'album',
          details: { title: updates.title || snap.data().title },
        });
        return { success: true, albumId };
      }

      if (operation === 'reorder') {
        if (!Array.isArray(orderedIds) || orderedIds.length === 0 || orderedIds.length > 100) {
          throw new ApiError(400, 'orderedIds must be a non-empty array.');
        }
        const batch = db.batch();
        orderedIds.forEach((id, idx) => {
          if (typeof id === 'string' && id.trim()) {
            batch.update(db.collection('albums').doc(id.trim()), {
              order: idx + 1,
              updatedAt: FieldValue.serverTimestamp(),
            });
          }
        });
        await batch.commit();
        await writeActivityLog({
          adminId: adminUser.uid,
          adminName: adminUser.fullName,
          action: 'REORDER_ALBUMS',
          targetId: 'albums',
          targetType: 'album',
          details: { count: orderedIds.length },
        });
        return { success: true };
      }

      if (operation === 'delete') {
        const albumId = sanitizeString(album.albumId, 100);
        if (!albumId) throw new ApiError(400, 'albumId is required.');
        const albumRef = db.collection('albums').doc(albumId);
        const snap = await albumRef.get();
        if (!snap.exists) throw new ApiError(404, 'Album not found.');

        const photosSnap = await db.collection('photos').where('albumId', '==', albumId).get();
        if (!photosSnap.empty) {
          if (!reassignToAlbumId || reassignToAlbumId === albumId) {
            throw new ApiError(
              400,
              'This album contains photographs. Choose another album to reassign them before deleting.'
            );
          }
          const targetAlbumSnap = await db.collection('albums').doc(reassignToAlbumId).get();
          if (!targetAlbumSnap.exists) throw new ApiError(400, 'Reassignment album does not exist.');

          const batch = db.batch();
          let approvedMoved = 0;
          photosSnap.docs.forEach((d) => {
            if (d.data().submissionStatus === 'approved') approvedMoved += 1;
            batch.update(d.ref, {
              albumId: reassignToAlbumId,
              albumTitle: targetAlbumSnap.data().title,
              updatedAt: FieldValue.serverTimestamp(),
            });
          });
          if (approvedMoved > 0) {
            batch.update(targetAlbumSnap.ref, {
              photoCount: FieldValue.increment(approvedMoved),
              updatedAt: FieldValue.serverTimestamp(),
            });
          }
          batch.delete(albumRef);
          await batch.commit();
        } else {
          await albumRef.delete();
        }

        await writeActivityLog({
          adminId: adminUser.uid,
          adminName: adminUser.fullName,
          action: 'DELETE_ALBUM',
          targetId: albumId,
          targetType: 'album',
          details: { title: snap.data().title, reassignedTo: reassignToAlbumId || null },
        });
        return { success: true, albumId };
      }

      throw new ApiError(400, 'Unsupported album operation.');
    }

    case 'updateSiteSettings': {
      const adminUser = await requireAdmin(req);
      await enforceRateLimit(adminUser.uid, 'update_settings', 40, 60 * 1000);
      const { featuredPhotos, homepageContent, gallerySettings, downloadSettings } = payload;

      const settingsRef = db.collection('siteSettings').doc('public');
      const existingSnap = await settingsRef.get();
      const existing = existingSnap.exists ? existingSnap.data() : {};

      const nextSettings = {
        updatedAt: FieldValue.serverTimestamp(),
        updatedBy: adminUser.uid,
      };

      const batch = db.batch();

      if (Array.isArray(featuredPhotos)) {
        const cleanIds = [...new Set(featuredPhotos.filter((id) => typeof id === 'string'))].slice(0, 24);
        nextSettings.featuredPhotos = cleanIds;

        const prevIds = new Set(existing.featuredPhotos || []);
        const nextSet = new Set(cleanIds);
        for (const id of prevIds) {
          if (!nextSet.has(id)) batch.update(db.collection('photos').doc(id), { isFeatured: false });
        }
        for (const id of nextSet) {
          if (!prevIds.has(id)) batch.update(db.collection('photos').doc(id), { isFeatured: true });
        }
      }

      if (homepageContent && typeof homepageContent === 'object') {
        nextSettings.homepageContent = {
          heroTitle: sanitizeString(homepageContent.heroTitle, 120, 'Our Memories, Our Story.'),
          heroSubtitle: sanitizeString(
            homepageContent.heroSubtitle,
            360,
            'Every picture holds a memory. Every memory tells our story. Welcome to the digital home of Batch 2023.'
          ),
          featuredSectionTitle: sanitizeString(
            homepageContent.featuredSectionTitle,
            100,
            'Featured Memories'
          ),
          featuredQuote: sanitizeString(homepageContent.featuredQuote, 280, ''),
          announcement: sanitizeString(homepageContent.announcement, 240, ''),
        };
      }

      if (gallerySettings && typeof gallerySettings === 'object') {
        nextSettings.gallerySettings = {
          enablePublicDirectory: Boolean(gallerySettings.enablePublicDirectory),
          enableSlideshow: gallerySettings.enableSlideshow !== false,
          enableOnThisDay: gallerySettings.enableOnThisDay !== false,
          slideshowIntervalMs: Math.min(
            15000,
            Math.max(2500, Number(gallerySettings.slideshowIntervalMs) || 5000)
          ),
        };
      }

      if (downloadSettings && typeof downloadSettings === 'object') {
        nextSettings.downloadSettings = {
          allowPublicDownloads: Boolean(downloadSettings.allowPublicDownloads),
          defaultPhotoAllowDownload: Boolean(downloadSettings.defaultPhotoAllowDownload),
        };
      }

      batch.set(settingsRef, nextSettings, { merge: true });
      await batch.commit();

      await writeActivityLog({
        adminId: adminUser.uid,
        adminName: adminUser.fullName,
        action: 'UPDATE_SITE_SETTINGS',
        targetId: 'public',
        targetType: 'settings',
        details: { updatedSections: Object.keys(payload || {}) },
      });

      return { success: true };
    }

    case 'resolveCorrectionRequest': {
      const adminUser = await requireAdmin(req);
      await enforceRateLimit(adminUser.uid, 'resolve_correction', 60, 60 * 1000);
      const { requestId, decision, adminResponse = '' } = payload;

      if (!requestId || !['applied', 'dismissed'].includes(decision)) {
        throw new ApiError(400, 'Valid requestId and decision (applied/dismissed) are required.');
      }

      const reqRef = db.collection('correctionRequests').doc(requestId);
      const reqSnap = await reqRef.get();
      if (!reqSnap.exists) throw new ApiError(404, 'Correction request not found.');

      const corr = reqSnap.data();
      if (corr.status !== 'open') {
        throw new ApiError(400, 'This correction request has already been resolved.');
      }

      const batch = db.batch();

      if (decision === 'applied') {
        const photoRef = db.collection('photos').doc(corr.photoId);
        const photoSnap = await photoRef.get();
        if (photoSnap.exists) {
          const photoUpdates = { updatedAt: FieldValue.serverTimestamp() };
          if (corr.suggestedTitle) photoUpdates.title = sanitizeString(corr.suggestedTitle, 140);
          if (corr.suggestedCaption !== null && corr.suggestedCaption !== undefined) {
            photoUpdates.caption = sanitizeString(corr.suggestedCaption, 1000);
          }
          if (corr.suggestedAlbumId && corr.suggestedAlbumId !== photoSnap.data().albumId) {
            const nextAlbumSnap = await db.collection('albums').doc(corr.suggestedAlbumId).get();
            if (nextAlbumSnap.exists) {
              photoUpdates.albumId = corr.suggestedAlbumId;
              photoUpdates.albumTitle = nextAlbumSnap.data().title;
            }
          }
          batch.update(photoRef, photoUpdates);
        }
      }

      batch.update(reqRef, {
        status: decision,
        adminResponse: sanitizeString(adminResponse, 400),
        resolvedAt: FieldValue.serverTimestamp(),
        resolvedBy: adminUser.uid,
      });

      await batch.commit();

      await writeActivityLog({
        adminId: adminUser.uid,
        adminName: adminUser.fullName,
        action: 'RESOLVE_CORRECTION',
        targetId: requestId,
        targetType: 'correctionRequest',
        details: { photoId: corr.photoId, decision },
      });

      return { success: true, requestId, status: decision };
    }

    default:
      throw new ApiError(400, `Unknown backend action: "${action}".`);
  }
}

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.end(JSON.stringify({ error: 'Method not allowed. Use POST.' }));
    return;
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const { action, ...payload } = body;
    if (!action || typeof action !== 'string') {
      throw new ApiError(400, 'An action string is required.');
    }
    const result = await handleAction(req, action, payload);
    res.statusCode = 200;
    res.end(JSON.stringify(result));
  } catch (err) {
    const status = err instanceof ApiError ? err.status : 500;
    const message =
      err instanceof ApiError ? err.message : err?.message || 'Internal server error.';
    if (status >= 500) {
      console.error('API Backend Error:', err);
    }
    res.statusCode = status;
    res.end(JSON.stringify({ error: message }));
  }
}
