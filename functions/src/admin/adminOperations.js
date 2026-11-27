const { onCall, HttpsError } = require('firebase-functions/v2/https');
const {
  db,
  FieldValue,
  REGION,
  requireAdmin,
  enforceRateLimit,
  writeActivityLog,
  sanitizeString,
  parseEventDateParts,
} = require('../utils/authz');

function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

/**
 * Admin callable: Edit metadata of a published (or pending) photo.
 */
exports.updatePublishedPhoto = onCall({ region: REGION }, async (request) => {
  const adminUser = await requireAdmin(request);
  await enforceRateLimit(adminUser.uid, 'update_photo', 80, 60 * 1000);

  const { photoId, title, caption, albumId, eventDate, allowDownload, isFeatured } =
    request.data || {};
  if (!photoId || typeof photoId !== 'string') {
    throw new HttpsError('invalid-argument', 'A valid photoId is required.');
  }

  const photoRef = db.collection('photos').doc(photoId);
  const snap = await photoRef.get();
  if (!snap.exists) {
    throw new HttpsError('not-found', 'Photograph not found.');
  }

  const existing = snap.data();
  const updates = {
    updatedAt: FieldValue.serverTimestamp(),
  };

  if (typeof title === 'string') {
    const cleanTitle = sanitizeString(title, 140);
    if (!cleanTitle) {
      throw new HttpsError('invalid-argument', 'Title cannot be empty.');
    }
    updates.title = cleanTitle;
  }

  if (typeof caption === 'string') {
    updates.caption = sanitizeString(caption, 1000);
  }

  if (eventDate !== undefined) {
    const dateParts = parseEventDateParts(eventDate);
    updates.eventDate = dateParts.eventDate;
    updates.eventYear = dateParts.eventYear;
    updates.eventMonthDay = dateParts.eventMonthDay;
  }

  if (typeof allowDownload === 'boolean') {
    updates.allowDownload = allowDownload;
  }

  const batch = db.batch();

  if (typeof albumId === 'string' && albumId !== existing.albumId) {
    const nextAlbumRef = db.collection('albums').doc(albumId);
    const nextAlbumSnap = await nextAlbumRef.get();
    if (!nextAlbumSnap.exists) {
      throw new HttpsError('invalid-argument', 'Target album does not exist.');
    }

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
    details: {
      title: updates.title || existing.title,
      albumChanged: Boolean(updates.albumId),
      isFeatured: updates.isFeatured,
    },
  });

  return { success: true, photoId };
});

/**
 * Admin callable: Create, update, reorder, or delete albums.
 */
exports.manageAlbum = onCall({ region: REGION }, async (request) => {
  const adminUser = await requireAdmin(request);
  await enforceRateLimit(adminUser.uid, 'manage_album', 60, 60 * 1000);

  const { operation, album = {}, orderedIds = [], reassignToAlbumId = null } = request.data || {};

  if (operation === 'create') {
    const title = sanitizeString(album.title, 100);
    if (!title) {
      throw new HttpsError('invalid-argument', 'Album title is required.');
    }

    const baseSlug = slugify(album.slug || title) || `album-${Date.now()}`;
    const existingSnap = await db.collection('albums').doc(baseSlug).get();
    const albumId = existingSnap.exists ? `${baseSlug}-${Date.now().toString(36)}` : baseSlug;

    const allAlbums = await db.collection('albums').get();
    const nextOrder =
      typeof album.order === 'number' ? album.order : allAlbums.size + 1;

    await db.collection('albums').doc(albumId).set({
      albumId,
      slug: albumId,
      title,
      description: sanitizeString(album.description, 500),
      coverImage: sanitizeString(album.coverImage, 600) || null,
      category: sanitizeString(album.category, 60, 'General'),
      yearRange: sanitizeString(album.yearRange, 40, '2023'),
      order: nextOrder,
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

    return { success: true, albumId };
  }

  if (operation === 'update') {
    const albumId = sanitizeString(album.albumId, 100);
    if (!albumId) {
      throw new HttpsError('invalid-argument', 'albumId is required.');
    }
    const albumRef = db.collection('albums').doc(albumId);
    const snap = await albumRef.get();
    if (!snap.exists) {
      throw new HttpsError('not-found', 'Album not found.');
    }

    const updates = { updatedAt: FieldValue.serverTimestamp() };
    if (typeof album.title === 'string') {
      const cleanTitle = sanitizeString(album.title, 100);
      if (!cleanTitle) throw new HttpsError('invalid-argument', 'Title cannot be empty.');
      updates.title = cleanTitle;
    }
    if (typeof album.description === 'string') {
      updates.description = sanitizeString(album.description, 500);
    }
    if (album.coverImage !== undefined) {
      updates.coverImage = album.coverImage ? sanitizeString(album.coverImage, 600) : null;
    }
    if (typeof album.category === 'string') {
      updates.category = sanitizeString(album.category, 60);
    }
    if (typeof album.yearRange === 'string') {
      updates.yearRange = sanitizeString(album.yearRange, 40);
    }
    if (typeof album.order === 'number') {
      updates.order = album.order;
    }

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
      throw new HttpsError('invalid-argument', 'orderedIds must be a non-empty list.');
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
    if (!albumId) {
      throw new HttpsError('invalid-argument', 'albumId is required.');
    }
    const albumRef = db.collection('albums').doc(albumId);
    const snap = await albumRef.get();
    if (!snap.exists) {
      throw new HttpsError('not-found', 'Album not found.');
    }

    const photosSnap = await db.collection('photos').where('albumId', '==', albumId).get();
    if (!photosSnap.empty) {
      if (!reassignToAlbumId || reassignToAlbumId === albumId) {
        throw new HttpsError(
          'failed-precondition',
          'This album contains photographs. Please select another album to reassign them before deleting.'
        );
      }

      const targetAlbumSnap = await db.collection('albums').doc(reassignToAlbumId).get();
      if (!targetAlbumSnap.exists) {
        throw new HttpsError('invalid-argument', 'Reassignment album does not exist.');
      }

      const targetAlbumTitle = targetAlbumSnap.data().title;
      let approvedMoved = 0;
      const batch = db.batch();

      photosSnap.docs.forEach((doc) => {
        if (doc.data().submissionStatus === 'approved') approvedMoved += 1;
        batch.update(doc.ref, {
          albumId: reassignToAlbumId,
          albumTitle: targetAlbumTitle,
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
      details: {
        title: snap.data().title,
        reassignedTo: reassignToAlbumId || null,
      },
    });

    return { success: true, albumId };
  }

  throw new HttpsError('invalid-argument', 'Unsupported album operation.');
});

/**
 * Admin callable: Update siteSettings/public (featured memories, homepage copy, gallery/download settings).
 */
exports.updateSiteSettings = onCall({ region: REGION }, async (request) => {
  const adminUser = await requireAdmin(request);
  await enforceRateLimit(adminUser.uid, 'update_settings', 40, 60 * 1000);

  const { featuredPhotos, homepageContent, gallerySettings, downloadSettings } =
    request.data || {};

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
      if (!nextSet.has(id)) {
        batch.update(db.collection('photos').doc(id), { isFeatured: false });
      }
    }
    for (const id of nextSet) {
      if (!prevIds.has(id)) {
        batch.update(db.collection('photos').doc(id), { isFeatured: true });
      }
    }
  }

  if (homepageContent && typeof homepageContent === 'object') {
    nextSettings.homepageContent = {
      heroTitle: sanitizeString(
        homepageContent.heroTitle,
        120,
        'Our Memories, Our Story.'
      ),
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
      featuredQuote: sanitizeString(
        homepageContent.featuredQuote,
        280,
        'Years may pass and paths may branch, yet the laughter we shared along the halls of Saint Joseph School of Kiangan remains forever ours.'
      ),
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
    details: {
      updatedSections: Object.keys(request.data || {}),
    },
  });

  return { success: true };
});

/**
 * Admin callable: Resolve a contributor's correction request for their published photo.
 */
exports.resolveCorrectionRequest = onCall({ region: REGION }, async (request) => {
  const adminUser = await requireAdmin(request);
  await enforceRateLimit(adminUser.uid, 'resolve_correction', 60, 60 * 1000);

  const { requestId, decision, adminResponse = '' } = request.data || {};
  if (!requestId || !['applied', 'dismissed'].includes(decision)) {
    throw new HttpsError('invalid-argument', 'Valid requestId and decision (applied/dismissed) are required.');
  }

  const reqRef = db.collection('correctionRequests').doc(requestId);
  const reqSnap = await reqRef.get();
  if (!reqSnap.exists) {
    throw new HttpsError('not-found', 'Correction request not found.');
  }

  const corr = reqSnap.data();
  if (corr.status !== 'open') {
    throw new HttpsError('failed-precondition', 'This correction request has already been resolved.');
  }

  const batch = db.batch();

  if (decision === 'applied') {
    const photoRef = db.collection('photos').doc(corr.photoId);
    const photoSnap = await photoRef.get();
    if (photoSnap.exists) {
      const photoUpdates = { updatedAt: FieldValue.serverTimestamp() };
      if (corr.suggestedTitle) {
        photoUpdates.title = sanitizeString(corr.suggestedTitle, 140);
      }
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
    details: {
      photoId: corr.photoId,
      decision,
    },
  });

  return { success: true, requestId, status: decision };
});
