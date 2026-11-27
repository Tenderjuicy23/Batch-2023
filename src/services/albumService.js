import { collection, doc, getDoc, getDocs, orderBy, query } from 'firebase/firestore';
import { db } from './firebase';
import { callBackendApi, uploadSignedToCloudinary } from './apiClient';
import { validateImageFile, optimizeImageForUpload } from '../utils/imageUtils';
import { cachePublicAlbums, readCachedPublicAlbums } from '../utils/offlineCache';

export async function fetchAlbums() {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return readCachedPublicAlbums();
  }
  try {
    const q = query(collection(db, 'albums'), orderBy('order', 'asc'));
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    if (list.length > 0) cachePublicAlbums(list);
    return list;
  } catch (err) {
    const cached = readCachedPublicAlbums();
    if (cached.length > 0) return cached;
    throw err;
  }
}

export async function fetchAlbumById(albumId) {
  if (!albumId) return null;
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return readCachedPublicAlbums().find((a) => (a.albumId || a.id) === albumId) || null;
  }
  try {
    const snap = await getDoc(doc(db, 'albums', albumId));
    if (!snap.exists()) return null;
    return { id: snap.id, ...snap.data() };
  } catch {
    return readCachedPublicAlbums().find((a) => (a.albumId || a.id) === albumId) || null;
  }
}

export async function uploadAlbumCover(albumId, file) {
  const check = validateImageFile(file, 5 * 1024 * 1024);
  if (!check.valid) throw new Error(check.error);

  const optimized = await optimizeImageForUpload(file, { maxDimension: 1400, quality: 0.84 });
  const signedParams = await callBackendApi('signAlbumCoverUpload', { albumId });
  const uploaded = await uploadSignedToCloudinary({ file: optimized.blob, signedParams });
  return uploaded.secure_url;
}

export async function createAlbum(album) {
  return callBackendApi('manageAlbum', { operation: 'create', album });
}

export async function updateAlbum(album) {
  return callBackendApi('manageAlbum', { operation: 'update', album });
}

export async function reorderAlbums(orderedIds) {
  return callBackendApi('manageAlbum', { operation: 'reorder', orderedIds });
}

export async function deleteAlbum(albumId, reassignToAlbumId = null) {
  return callBackendApi('manageAlbum', {
    operation: 'delete',
    album: { albumId },
    reassignToAlbumId,
  });
}
