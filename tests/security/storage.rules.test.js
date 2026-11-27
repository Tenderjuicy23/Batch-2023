/**
 * Firebase Storage Security Rules Test Suite (Firebase Emulator Suite)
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
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { ref, uploadBytes, getBytes } from 'firebase/storage';

const PROJECT_ID = 'demo-sjski-batch23-storage';
const FIRESTORE_RULES_PATH = path.resolve(process.cwd(), 'firebase/firestore.rules');
const STORAGE_RULES_PATH = path.resolve(process.cwd(), 'firebase/storage.rules');

let testEnv;
const TINY_JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);

describe('Firebase Storage Security Rules', () => {
  beforeAll(async () => {
    testEnv = await initializeTestEnvironment({
      projectId: PROJECT_ID,
      firestore: {
        rules: fs.readFileSync(FIRESTORE_RULES_PATH, 'utf8'),
      },
      storage: {
        rules: fs.readFileSync(STORAGE_RULES_PATH, 'utf8'),
      },
    });
  });

  afterAll(async () => {
    await testEnv?.cleanup();
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
    await testEnv.clearStorage();

    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      const storage = ctx.storage();

      await setDoc(doc(db, 'users', 'approved-uid'), {
        uid: 'approved-uid',
        fullName: 'Approved Batchmate',
        email: 'approved@sjski2023.org',
        profilePicture: null,
        bio: '',
        role: 'contributor',
        accountStatus: 'approved',
        showInDirectory: true,
        createdAt: serverTimestamp(),
        approvedAt: serverTimestamp(),
      });

      await setDoc(doc(db, 'users', 'pending-uid'), {
        uid: 'pending-uid',
        fullName: 'Pending Batchmate',
        email: 'pending@sjski2023.org',
        profilePicture: null,
        bio: '',
        role: 'contributor',
        accountStatus: 'pending',
        showInDirectory: false,
        createdAt: serverTimestamp(),
        approvedAt: null,
      });

      await uploadBytes(
        ref(storage, 'published-photos/graduation-day/live1.webp'),
        TINY_JPEG,
        { contentType: 'image/webp' }
      );
      await uploadBytes(
        ref(storage, 'pending-uploads/approved-uid/photo123/secret.jpg'),
        TINY_JPEG,
        { contentType: 'image/jpeg' }
      );
    });
  });

  it('allows public visitors to read published-photos but blocks reading pending-uploads', async () => {
    const anonStorage = testEnv.unauthenticatedContext().storage();
    await assertSucceeds(getBytes(ref(anonStorage, 'published-photos/graduation-day/live1.webp')));
    await assertFails(getBytes(ref(anonStorage, 'pending-uploads/approved-uid/photo123/secret.jpg')));
  });

  it('blocks everyone from writing directly to published-photos or thumbnails', async () => {
    const approvedStorage = testEnv.authenticatedContext('approved-uid').storage();
    await assertFails(
      uploadBytes(ref(approvedStorage, 'published-photos/graduation-day/hack.jpg'), TINY_JPEG, {
        contentType: 'image/jpeg',
      })
    );
    await assertFails(
      uploadBytes(ref(approvedStorage, 'thumbnails/graduation-day/hack.webp'), TINY_JPEG, {
        contentType: 'image/webp',
      })
    );
  });

  it('allows approved batchmate to upload images ONLY to their own pending folder and blocks pending users', async () => {
    const approvedStorage = testEnv.authenticatedContext('approved-uid').storage();
    const pendingStorage = testEnv.authenticatedContext('pending-uid').storage();

    // Approved user uploading to own folder succeeds
    await assertSucceeds(
      uploadBytes(ref(approvedStorage, 'pending-uploads/approved-uid/photo999/pic.jpg'), TINY_JPEG, {
        contentType: 'image/jpeg',
      })
    );

    // Approved user uploading non-image fails
    await assertFails(
      uploadBytes(ref(approvedStorage, 'pending-uploads/approved-uid/photo998/bad.txt'), TINY_JPEG, {
        contentType: 'text/plain',
      })
    );

    // Approved user uploading into another user's folder fails
    await assertFails(
      uploadBytes(ref(approvedStorage, 'pending-uploads/pending-uid/photo999/pic.jpg'), TINY_JPEG, {
        contentType: 'image/jpeg',
      })
    );

    // Pending user uploading into own folder fails
    await assertFails(
      uploadBytes(ref(pendingStorage, 'pending-uploads/pending-uid/photo999/pic.jpg'), TINY_JPEG, {
        contentType: 'image/jpeg',
      })
    );
  });
});
