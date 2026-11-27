import { describe, it, expect, beforeEach } from 'vitest';
import {
  sanitizePublicPhotoForCache,
  cacheApprovedPhotos,
  readCachedApprovedPhotos,
  cachePublicAlbums,
  readCachedPublicAlbums,
} from '../../src/utils/offlineCache';

// Lightweight localStorage mock for Node test environment
const store = new Map();
globalThis.window = {
  localStorage: {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear(),
  },
};

describe('Offline Public Cache Security & Behavior', () => {
  beforeEach(() => {
    store.clear();
  });

  it('strictly refuses to cache pending, processing, or rejected photographs', () => {
    expect(sanitizePublicPhotoForCache({ id: 'p1', submissionStatus: 'pending' })).toBeNull();
    expect(sanitizePublicPhotoForCache({ id: 'p2', submissionStatus: 'rejected' })).toBeNull();
    expect(sanitizePublicPhotoForCache({ id: 'p3', submissionStatus: 'processing' })).toBeNull();

    cacheApprovedPhotos([
      {
        id: 'ok1',
        title: 'Graduation Toss',
        albumId: 'graduation-day',
        submissionStatus: 'approved',
        publishedUrl: 'https://res.cloudinary.com/demo/image/upload/published-photos/graduation-day/ok1',
        thumbnailUrl: 'https://res.cloudinary.com/demo/image/upload/w_640/published-photos/graduation-day/ok1',
        pendingStoragePath: 'should-never-be-cached',
        approvedBy: 'admin-uid-private',
        rejectionReason: 'private-note',
      },
      {
        id: 'secret-pending',
        title: 'Private Pending',
        albumId: 'graduation-day',
        submissionStatus: 'pending',
      },
    ]);

    const cached = readCachedApprovedPhotos();
    expect(cached).toHaveLength(1);
    expect(cached[0].id).toBe('ok1');
    // Strips internal moderation fields before storing
    expect(cached[0].pendingStoragePath).toBeUndefined();
    expect(cached[0].approvedBy).toBeUndefined();
    expect(cached[0].rejectionReason).toBeUndefined();
  });

  it('caches and filters public albums cleanly', () => {
    cachePublicAlbums([
      { albumId: 'graduation-day', title: 'Graduation Day', photoCount: 12, order: 7 },
    ]);
    const albums = readCachedPublicAlbums();
    expect(albums).toHaveLength(1);
    expect(albums[0].title).toBe('Graduation Day');
  });
});
