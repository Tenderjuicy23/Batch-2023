/**
 * Secure Admin Bootstrap Script
 * Promotes an existing registered user account to approved Administrator.
 * Automatically reads ./serviceAccountKey.json or FIREBASE_* env vars.
 *
 * Usage:
 *   node scripts/promoteAdmin.mjs user@example.com
 */
import fs from 'fs';
import path from 'path';
import admin from 'firebase-admin';

const email = process.argv[2];
if (!email) {
  console.error('Usage: node scripts/promoteAdmin.mjs <user-email>');
  process.exit(1);
}

if (!admin.apps.length) {
  const keyPath = path.resolve(
    process.cwd(),
    process.env.GOOGLE_APPLICATION_CREDENTIALS || 'serviceAccountKey.json'
  );
  if (fs.existsSync(keyPath)) {
    const cert = JSON.parse(fs.readFileSync(keyPath, 'utf8'));
    admin.initializeApp({ credential: admin.credential.cert(cert) });
  } else {
    admin.initializeApp();
  }
}

const db = admin.firestore();
const auth = admin.auth();
const FieldValue = admin.firestore.FieldValue;

async function promote() {
  const userRecord = await auth.getUserByEmail(email);
  const uid = userRecord.uid;

  await auth.setCustomUserClaims(uid, {
    role: 'admin',
    accountStatus: 'approved',
  });

  const userRef = db.collection('users').doc(uid);
  const snap = await userRef.get();

  if (snap.exists) {
    await userRef.update({
      role: 'admin',
      accountStatus: 'approved',
      approvedAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
  } else {
    await userRef.set({
      uid,
      fullName: userRecord.displayName || 'Batch 2023 Administrator',
      email: userRecord.email,
      profilePicture: userRecord.photoURL || null,
      bio: 'Batch 2023 Digital Yearbook Administrator',
      role: 'admin',
      accountStatus: 'approved',
      showInDirectory: true,
      createdAt: FieldValue.serverTimestamp(),
      approvedAt: FieldValue.serverTimestamp(),
    });
  }

  console.log(`Successfully promoted ${email} (uid: ${uid}) to approved Administrator.`);
  console.log('Sign out and sign back in on the website to refresh your session.');
}

promote().catch((err) => {
  console.error('Promotion failed:', err.message);
  process.exit(1);
});
