import { doc, getDoc } from 'firebase/firestore';
import { db } from './firebase';
import { callBackendApi } from './apiClient';
import { DEFAULT_SITE_SETTINGS } from '../config/constants';
import { cachePublicSiteSettings, readCachedPublicSiteSettings } from '../utils/offlineCache';

export async function fetchPublicSiteSettings() {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return readCachedPublicSiteSettings() || DEFAULT_SITE_SETTINGS;
  }
  try {
    const snap = await getDoc(doc(db, 'siteSettings', 'public'));
    if (!snap.exists()) {
      return DEFAULT_SITE_SETTINGS;
    }
    const data = snap.data();
    const normalized = {
      featuredPhotos: Array.isArray(data.featuredPhotos) ? data.featuredPhotos : [],
      homepageContent: {
        ...DEFAULT_SITE_SETTINGS.homepageContent,
        ...(data.homepageContent || {}),
      },
      gallerySettings: {
        ...DEFAULT_SITE_SETTINGS.gallerySettings,
        ...(data.gallerySettings || {}),
      },
      downloadSettings: {
        ...DEFAULT_SITE_SETTINGS.downloadSettings,
        ...(data.downloadSettings || {}),
      },
    };
    cachePublicSiteSettings(normalized);
    return normalized;
  } catch {
    return readCachedPublicSiteSettings() || DEFAULT_SITE_SETTINGS;
  }
}

export async function updateSiteSettings(payload) {
  return callBackendApi('updateSiteSettings', payload);
}
