/**
 * Firestore Security Rules Test Suite (Firebase Emulator Suite)
 * Run via: npm run test:rules
 */
import fs from 'fs';
import path from 'path';
import { describe, it, beforeAll, afterAll, beforeEach } from 'vitest';
import {
  initializeTestEnvironment,
  assertSucceeds,
  assertFails,
} from '@firebase/rules-unit-testing';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
} from 'firebase/firestore';

const PROJECT_ID = 'demo-sjski-batch23-rules';
const RULES_PATH = path.resolve(process.cwd(), 'firebase/firestore.rules');

let testEnv;

async function seedFixtureData() {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();

    await setDoc(doc(db, 'siteSettings', 'public'), {
      featuredPhotos: ['approved-1'],
      homepageContent: { heroTitle: 'Our Memories, Our Story.' },
      gallerySettings: { enablePublicDirectory: true },
      downloadSettings: { allowPublicDownloads: true },
    });

    await setDoc(doc(db, 'albums', 'graduation-day'), {
      albumId: 'graduation-day',
      title: 'Graduation Day',
      description: 'Class of 2023 graduation',
      order: 8,
      photoCount: 1,
    });

    await setDoc(doc(db, 'users', 'admin-uid'), {
      uid: 'admin-uid',
      fullName: 'Admin User',
      email: 'admin@sjski2023.org',
      profilePicture: null,
      bio: 'Admin',
      role: 'admin',
      accountStatus: 'approved',
      showInDirectory: true,
      createdAt: serverTimestamp(),
      approvedAt: serverTimestamp(),
    });

    await setDoc(doc(db, 'users', 'approved-uid'), {
      uid: 'approved-uid',
      fullName: 'Approved Batchmate',
      email: 'approved@sjski2023.org',
      profilePicture: null,
      bio: 'Batch 2023',
      role: 'contributor',
      accountStatus: 'approved',
      showInDirectory: true,
      createdAt: serverTimestamp(),
      approvedAt: serverTimestamp(),
    });

    await setDoc(doc(db, 'users', 'pending-uid'), {
      uid: 'pending-uid',
      fullName: 'Pending User',
      email: 'pending@sjski2023.org',
      profilePicture: null,
      bio: '',
      role: 'contributor',
      accountStatus: 'pending',
      showInDirectory: false,
      createdAt: serverTimestamp(),
      approvedAt: null,
    });

    await setDoc(doc(db, 'photos', 'approved-1'), {
      photoId: 'approved-1',
      title: 'Tossing Our Caps',
      caption: 'Graduation 2023',
      albumId: 'graduation-day',
      albumTitle: 'Graduation Day',
      submittedBy: 'approved-uid',
      submittedByName: 'Approved Batchmate',
      submissionStatus: 'approved',
      pendingStoragePath: null,
      publishedStoragePath: 'published-photos/graduation-day/approved-1.webp',
      thumbnailPath: 'thumbnails/graduation-day/approved-1_thumb.webp',
      publishedUrl: 'https://example.com/approved-1.webp',
      thumbnailUrl: 'https://example.com/approved-1_thumb.webp',
      fileHash: null,
      width: 1200,
      height: 800,
      eventDate: '2023-06-10',
      eventYear: 2023,
      eventMonthDay: '06-10',
      createdAt: serverTimestamp(),
      approvedAt: serverTimestamp(),
      approvedBy: 'admin-uid',
      rejectionReason: null,
      allowDownload: true,
      isFeatured: true,
    });

    await setDoc(doc(db, 'photos', 'pending-1'), {
      photoId: 'pending-1',
      title: 'Unreviewed Photo',
      caption: 'Waiting for moderation',
      albumId: 'graduation-day',
      albumTitle: 'Graduation Day',
      submittedBy: 'approved-uid',
      submittedByName: 'Approved Batchmate',
      submissionStatus: 'pending',
      pendingStoragePath: 'pending-uploads/approved-uid/pending-1/pic.jpg',
      publishedStoragePath: null,
      thumbnailPath: null,
      publishedUrl: null,
      thumbnailUrl: null,
      fileHash: null,
      width: 800,
      height: 600,
      eventDate: null,
      eventYear: null,
      eventMonthDay: null,
      createdAt: serverTimestamp(),
      approvedAt: null,
      approvedBy: null,
      rejectionReason: null,
      allowDownload: true,
      isFeatured: false,
    });

    await setDoc(doc(db, 'activityLogs', 'log-1'), {
      logId: 'log-1',
      adminId: 'admin-uid',
      action: 'APPROVE_PHOTO',
      targetId: 'approved-1',
      timestamp: serverTimestamp(),
    });
  });
}

describe('Firestore Security Rules', () => {
  beforeAll(async () => {
    testEnv = await initializeTestEnvironment({
      projectId: PROJECT_ID,
      firestore: {
        rules: fs.readFileSync(RULES_PATH, 'utf8'),
      },
    });
  });

  afterAll(async () => {
    await testEnv?.cleanup();
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
    await seedFixtureData();
  });

  it('allows public visitors to read approved photos, albums, and public site settings', async () => {
    const anonDb = testEnv.unauthenticatedContext().firestore();
    await assertSucceeds(getDoc(doc(anonDb, 'photos', 'approved-1')));
    await assertSucceeds(getDoc(doc(anonDb, 'albums', 'graduation-day')));
    await assertSucceeds(getDoc(doc(anonDb, 'siteSettings', 'public')));
  });

  it('blocks public visitors from reading pending photos, user PII, or admin activity logs', async () => {
    const anonDb = testEnv.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(anonDb, 'photos', 'pending-1')));
    await assertFails(getDoc(doc(anonDb, 'users', 'approved-uid')));
    await assertFails(getDoc(doc(anonDb, 'activityLogs', 'log-1')));
  });

  it('prevents self-approval or self-admin assignment on registration', async () => {
    const newDb = testEnv
      .authenticatedContext('new-uid', { email: 'new@sjski2023.org' })
      .firestore();

    // Privilege escalation attempt must fail
    await assertFails(
      setDoc(doc(newDb, 'users', 'new-uid'), {
        uid: 'new-uid',
        fullName: 'Sneaky User',
        email: 'new@sjski2023.org',
        profilePicture: null,
        bio: '',
        role: 'admin',
        accountStatus: 'approved',
        showInDirectory: false,
        createdAt: serverTimestamp(),
        approvedAt: null,
      })
    );

    // Valid pending contributor registration succeeds
    await assertSucceeds(
      setDoc(doc(newDb, 'users', 'new-uid'), {
        uid: 'new-uid',
        fullName: 'Legit Batchmate',
        email: 'new@sjski2023.org',
        profilePicture: null,
        bio: 'Batch 2023',
        role: 'contributor',
        accountStatus: 'pending',
        showInDirectory: true,
        createdAt: serverTimestamp(),
        approvedAt: null,
      })
    );
  });

  it('prevents pending users from uploading photos or self-approving via update', async () => {
    const pendingDb = testEnv.authenticatedContext('pending-uid').firestore();

    await assertFails(
      updateDoc(doc(pendingDb, 'users', 'pending-uid'), {
        accountStatus: 'approved',
        updatedAt: serverTimestamp(),
      })
    );

    await assertFails(
      setDoc(doc(pendingDb, 'photos', 'new-photo-1'), {
        photoId: 'new-photo-1',
        title: 'Blocked Upload',
        caption: '',
        albumId: 'graduation-day',
        albumTitle: 'Graduation Day',
        submittedBy: 'pending-uid',
        submittedByName: 'Pending User',
        submissionStatus: 'pending',
        pendingStoragePath: 'pending-uploads/pending-uid/new-photo-1/a.jpg',
        publishedStoragePath: null,
        thumbnailPath: null,
        publishedUrl: null,
        thumbnailUrl: null,
        fileHash: null,
        width: 800,
        height: 600,
        eventDate: null,
        eventYear: null,
        eventMonthDay: null,
        createdAt: serverTimestamp(),
        approvedAt: null,
        approvedBy: null,
        rejectionReason: null,
        allowDownload: true,
        isFeatured: false,
      })
    );
  });

  it('allows approved batchmate to submit pending photo, but blocks direct approval or client mutation', async () => {
    const userDb = testEnv.authenticatedContext('approved-uid').firestore();

    // Valid pending submission succeeds
    await assertSucceeds(
      setDoc(doc(userDb, 'photos', 'valid-sub-1'), {
        photoId: 'valid-sub-1',
        title: 'Class Photo',
        caption: 'Best day',
        albumId: 'graduation-day',
        albumTitle: 'Graduation Day',
        submittedBy: 'approved-uid',
        submittedByName: 'Approved Batchmate',
        submissionStatus: 'pending',
        pendingStoragePath: 'pending-uploads/approved-uid/valid-sub-1/class.jpg',
        publishedStoragePath: null,
        thumbnailPath: null,
        publishedUrl: null,
        thumbnailUrl: null,
        fileHash: null,
        width: 1200,
        height: 900,
        eventDate: '2023-06-10',
        eventYear: 2023,
        eventMonthDay: '06-10',
        createdAt: serverTimestamp(),
        approvedAt: null,
        approvedBy: null,
        rejectionReason: null,
        allowDownload: true,
        isFeatured: false,
      })
    );

    // Direct self-approval on create fails
    await assertFails(
      setDoc(doc(userDb, 'photos', 'bypass-sub-1'), {
        photoId: 'bypass-sub-1',
        title: 'Bypass',
        caption: '',
        albumId: 'graduation-day',
        albumTitle: 'Graduation Day',
        submittedBy: 'approved-uid',
        submittedByName: 'Approved Batchmate',
        submissionStatus: 'approved',
        pendingStoragePath: 'pending-uploads/approved-uid/bypass-sub-1/class.jpg',
        publishedStoragePath: null,
        thumbnailPath: null,
        publishedUrl: null,
        thumbnailUrl: null,
        fileHash: null,
        width: 1200,
        height: 900,
        eventDate: null,
        eventYear: null,
        eventMonthDay: null,
        createdAt: serverTimestamp(),
        approvedAt: null,
        approvedBy: null,
        rejectionReason: null,
        allowDownload: true,
        isFeatured: false,
      })
    );

    // Client-side status update or deletion fails (must go through Cloud Functions)
    await assertFails(updateDoc(doc(userDb, 'photos', 'pending-1'), { submissionStatus: 'approved' }));
    await assertFails(deleteDoc(doc(userDb, 'photos', 'pending-1')));

    // Owner CAN read their own pending submission
    await assertSucceeds(getDoc(doc(userDb, 'photos', 'pending-1')));
  });

  it('allows admins to read pending photos, users, and activity logs', async () => {
    const adminDb = testEnv.authenticatedContext('admin-uid').firestore();
    await assertSucceeds(getDoc(doc(adminDb, 'photos', 'pending-1')));
    await assertSucceeds(getDoc(doc(adminDb, 'users', 'pending-uid')));
    await assertSucceeds(getDoc(doc(adminDb, 'activityLogs', 'log-1')));
  });
});
