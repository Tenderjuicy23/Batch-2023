import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  startAfter,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from './firebase';
import { callBackendApi, uploadSignedToCloudinary } from './apiClient';
import {
  validateImageFile,
  computeFileHash,
  optimizeImageForUpload,
  parseEventDateMetadata,
  getTodayMonthDay,
} from '../utils/imageUtils';
import { SUBMISSION_STATUS } from '../config/constants';
import {
  cacheApprovedPhotos,
  readCachedApprovedPhotos,
} from '../utils/offlineCache';

const photosCol = () => collection(db, 'photos');

/**
 * Fetch paginated APPROVED photos for public visitors.
 * Falls back to locally cached approved photo metadata when offline.
 */
export async function fetchApprovedPhotos({
  albumId = null,
  eventYear = null,
  featuredOnly = false,
  pageSize = 24,
  lastDoc = null,
} = {}) {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    const cached = readCachedApprovedPhotos({ albumId, eventYear, featuredOnly });
    return { photos: cached, nextCursor: null, hasMore: false, fromCache: true };
  }

  const constraints = [where('submissionStatus', '==', SUBMISSION_STATUS.APPROVED)];

  if (albumId && albumId !== 'all') {
    constraints.push(where('albumId', '==', albumId));
  }
  if (eventYear && eventYear !== 'all') {
    constraints.push(where('eventYear', '==', Number(eventYear)));
  }
  if (featuredOnly) {
    constraints.push(where('isFeatured', '==', true));
  }

  constraints.push(orderBy('approvedAt', 'desc'));
  if (lastDoc) constraints.push(startAfter(lastDoc));
  constraints.push(limit(pageSize));

  try {
    const snapshot = await getDocs(query(photosCol(), ...constraints));
    const photos = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
    const nextCursor =
      snapshot.docs.length === pageSize ? snapshot.docs[snapshot.docs.length - 1] : null;

    if (!lastDoc && photos.length > 0) {
      cacheApprovedPhotos(photos);
    }

    return { photos, nextCursor, hasMore: snapshot.docs.length === pageSize, fromCache: false };
  } catch (err) {
    const cached = readCachedApprovedPhotos({ albumId, eventYear, featuredOnly });
    if (cached.length > 0) {
      return { photos: cached, nextCursor: null, hasMore: false, fromCache: true };
    }
    throw err;
  }
}

export async function fetchPhotoById(photoId) {
  if (!photoId) return null;
  const snap = await getDoc(doc(db, 'photos', photoId));
  if (!snap.exists()) return null;
  return { id: snap.id, ...snap.data() };
}

export async function fetchOnThisDayMemories(monthDay = getTodayMonthDay(), maxItems = 8) {
  const q = query(
    photosCol(),
    where('submissionStatus', '==', SUBMISSION_STATUS.APPROVED),
    where('eventMonthDay', '==', monthDay),
    orderBy('approvedAt', 'desc'),
    limit(maxItems)
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function fetchUserSubmissions(uid, statusFilter = 'all') {
  if (!uid) return [];
  const constraints = [where('submittedBy', '==', uid)];
  if (statusFilter && statusFilter !== 'all') {
    constraints.push(where('submissionStatus', '==', statusFilter));
  }
  constraints.push(orderBy('createdAt', 'desc'));
  constraints.push(limit(100));

  const snapshot = await getDocs(query(photosCol(), ...constraints));
  return snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function fetchAdminPhotos(status = SUBMISSION_STATUS.PENDING, maxItems = 100) {
  const constraints = [];
  if (status && status !== 'all') {
    constraints.push(where('submissionStatus', '==', status));
  }
  constraints.push(orderBy('createdAt', 'desc'));
  constraints.push(limit(maxItems));

  const snapshot = await getDocs(query(photosCol(), ...constraints));
  return snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
}

/**
 * Requests a signed authenticated Cloudinary preview URL (uploader & admins only).
 */
export async function getPendingPreviewUrl(pendingStoragePath) {
  if (!pendingStoragePath) return null;
  try {
    const res = await callBackendApi('getPendingPreviewUrl', { pendingStoragePath });
    return res.url || null;
  } catch {
    return null;
  }
}

export async function checkDuplicateHash(fileHash) {
  if (!fileHash) return { isDuplicate: false, matchCount: 0 };
  try {
    return await callBackendApi('checkDuplicatePhoto', { fileHash });
  } catch {
    return { isDuplicate: false, matchCount: 0 };
  }
}

/**
 * Approved batchmate: Optimize, upload to PRIVATE authenticated Cloudinary path
 * (`pending-uploads/{uid}/{photoId}/original`) using a server-signed signature,
 * and create a `pending` Firestore submission document.
 */
export async function submitPhotoForReview({
  file,
  title,
  caption = '',
  albumId,
  albumTitle,
  eventDate = '',
  allowDownload = true,
  userProfile,
  onProgress,
}) {
  if (!userProfile || userProfile.accountStatus !== 'approved') {
    throw new Error('Your account must be approved before uploading photographs.');
  }

  const validation = validateImageFile(file);
  if (!validation.valid) throw new Error(validation.error);

  const cleanTitle = title.trim().slice(0, 140);
  if (!cleanTitle) throw new Error('Please provide a title for your photograph.');
  if (!albumId || !albumTitle) throw new Error('Please select an album for this photograph.');

  const fileHash = await computeFileHash(file);
  const { blob, width, height } = await optimizeImageForUpload(file);

  const photoRef = doc(photosCol());
  const photoId = photoRef.id;

  // 1. Obtain server-signed private Cloudinary upload params (enforces approved account)
  const signedParams = await callBackendApi('signPendingUpload', { photoId });

  // 2. Upload to Cloudinary authenticated (private) storage with progress tracking
  const uploaded = await uploadSignedToCloudinary({
    file: blob,
    signedParams,
    onProgress,
  });

  const pendingStoragePath = uploaded.public_id || signedParams.publicId;
  const dateParts = parseEventDateMetadata(eventDate);

  // Matches exact 25-field allowlist in firebase/firestore.rules
  const submissionDoc = {
    photoId,
    title: cleanTitle,
    caption: caption.trim().slice(0, 1000),
    albumId,
    albumTitle: albumTitle.slice(0, 120),
    submittedBy: userProfile.uid,
    submittedByName: (userProfile.fullName || 'Batch 2023 Alumnus').slice(0, 100),
    submissionStatus: SUBMISSION_STATUS.PENDING,
    pendingStoragePath,
    publishedStoragePath: null,
    thumbnailPath: null,
    publishedUrl: null,
    thumbnailUrl: null,
    fileHash: fileHash || null,
    width: Number.isInteger(uploaded.width || width) && (uploaded.width || width) > 0 ? uploaded.width || width : null,
    height: Number.isInteger(uploaded.height || height) && (uploaded.height || height) > 0 ? uploaded.height || height : null,
    eventDate: dateParts.eventDate,
    eventYear: dateParts.eventYear,
    eventMonthDay: dateParts.eventMonthDay,
    createdAt: serverTimestamp(),
    approvedAt: null,
    approvedBy: null,
    rejectionReason: null,
    allowDownload: Boolean(allowDownload),
    isFeatured: false,
  };

  try {
    await setDoc(photoRef, submissionDoc);
  } catch (err) {
    // Clean up orphaned Cloudinary pending asset if Firestore write fails
    await callBackendApi('cleanupOrphanPendingUpload', { pendingStoragePath }).catch(() => {});
    throw err;
  }

  // Notify opted-in administrators non-blockingly (no private data exposed)
  callBackendApi('notifyAdminsNewSubmission', { photoId, albumTitle }).catch(() => {});

  return { id: photoId, ...submissionDoc };
}

export async function resubmitRejectedPhoto({ photoId, title, caption, albumId, eventDate }) {
  return callBackendApi('resubmitRejectedPhoto', { photoId, title, caption, albumId, eventDate });
}

export async function createCorrectionRequest({
  photoId,
  userProfile,
  suggestedTitle = null,
  suggestedCaption = null,
  suggestedAlbumId = null,
  note,
}) {
  const reqRef = doc(collection(db, 'correctionRequests'));
  const cleanNote = note.trim().slice(0, 1000);
  if (cleanNote.length < 5) {
    throw new Error('Please explain the requested correction (at least 5 characters).');
  }

  const payload = {
    requestId: reqRef.id,
    photoId,
    requestedBy: userProfile.uid,
    requestedByName: userProfile.fullName.slice(0, 100),
    suggestedTitle: suggestedTitle ? suggestedTitle.trim().slice(0, 140) : null,
    suggestedCaption:
      suggestedCaption !== null && suggestedCaption !== undefined
        ? suggestedCaption.trim().slice(0, 1000)
        : null,
    suggestedAlbumId: suggestedAlbumId || null,
    note: cleanNote,
    status: 'open',
    createdAt: serverTimestamp(),
    resolvedAt: null,
    resolvedBy: null,
    adminResponse: null,
  };

  await setDoc(reqRef, payload);
  return payload;
}

export async function fetchUserCorrectionRequests(uid) {
  if (!uid) return [];
  const q = query(
    collection(db, 'correctionRequests'),
    where('requestedBy', '==', uid),
    orderBy('createdAt', 'desc'),
    limit(50)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function fetchAllCorrectionRequests(status = 'open') {
  const constraints = [];
  if (status && status !== 'all') {
    constraints.push(where('status', '==', status));
  }
  constraints.push(orderBy('createdAt', 'desc'));
  constraints.push(limit(100));
  const snap = await getDocs(query(collection(db, 'correctionRequests'), ...constraints));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function resolveCorrectionRequest({ requestId, decision, adminResponse }) {
  return callBackendApi('resolveCorrectionRequest', { requestId, decision, adminResponse });
}

export async function approvePhotoSubmission(photoId, edits = {}) {
  return callBackendApi('approvePhotoSubmission', { photoId, edits });
}

export async function rejectPhotoSubmission(photoId, rejectionReason) {
  return callBackendApi('rejectPhotoSubmission', { photoId, rejectionReason });
}

export async function deletePhotoSubmission(photoId, reason = '') {
  return callBackendApi('deletePhoto', { photoId, reason });
}

export async function updatePublishedPhoto(payload) {
  return callBackendApi('updatePublishedPhoto', payload);
}

export async function fetchUserFavoriteIds(uid) {
  if (!uid) return [];
  const snap = await getDocs(collection(db, 'users', uid, 'favorites'));
  return snap.docs.map((d) => d.id);
}

export async function toggleFavoritePhoto(uid, photoId, currentlyFavorited) {
  const favRef = doc(db, 'users', uid, 'favorites', photoId);
  if (currentlyFavorited) {
    await deleteDoc(favRef);
    return false;
  }
  await setDoc(favRef, { photoId, savedAt: serverTimestamp() });
  return true;
}
