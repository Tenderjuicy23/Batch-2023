import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  updateProfile,
  onAuthStateChanged,
} from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from './firebase';
import { callBackendApi, uploadSignedToCloudinary } from './apiClient';
import { UPLOAD_CONFIG } from '../config/constants';
import { validateImageFile, optimizeImageForUpload } from '../utils/imageUtils';

async function uploadAvatarToCloudinary(file) {
  const check = validateImageFile(file, UPLOAD_CONFIG.maxProfileSizeBytes);
  if (!check.valid) throw new Error(check.error);

  const optimized = await optimizeImageForUpload(file, { maxDimension: 600, quality: 0.84 });
  const signedParams = await callBackendApi('signProfileUpload');
  const uploaded = await uploadSignedToCloudinary({ file: optimized.blob, signedParams });
  return uploaded.secure_url;
}

/**
 * Registers a new Batch 2023 contributor account.
 * New accounts ALWAYS start with role: 'contributor' and accountStatus: 'pending'.
 */
export async function registerBatchmate({
  fullName,
  email,
  password,
  bio = '',
  profileFile = null,
  showInDirectory = true,
}) {
  const cleanName = fullName.trim().slice(0, 100);
  const cleanEmail = email.trim().toLowerCase();
  const cleanBio = bio.trim().slice(0, 500);

  if (cleanName.length < 2) {
    throw new Error('Please enter your full name (at least 2 characters).');
  }

  const credential = await createUserWithEmailAndPassword(auth, cleanEmail, password);
  const user = credential.user;

  let profilePictureUrl = null;
  if (profileFile) {
    profilePictureUrl = await uploadAvatarToCloudinary(profileFile);
  }

  await updateProfile(user, {
    displayName: cleanName,
    photoURL: profilePictureUrl || undefined,
  });

  // Matches the exact 10-field allowlist enforced in firebase/firestore.rules
  const userDocPayload = {
    uid: user.uid,
    fullName: cleanName,
    email: user.email || cleanEmail,
    profilePicture: profilePictureUrl,
    bio: cleanBio,
    role: 'contributor',
    accountStatus: 'pending',
    showInDirectory: Boolean(showInDirectory),
    createdAt: serverTimestamp(),
    approvedAt: null,
  };

  await setDoc(doc(db, 'users', user.uid), userDocPayload);
  callBackendApi('notifyAdminsNewRegistration').catch(() => {});
  return { user, profile: userDocPayload };
}

export async function loginBatchmate(email, password) {
  const credential = await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
  return credential.user;
}

export async function logoutBatchmate() {
  await signOut(auth);
}

export async function requestPasswordReset(email) {
  await sendPasswordResetEmail(auth, email.trim().toLowerCase());
}

export async function getUserProfile(uid) {
  if (!uid) return null;
  const snap = await getDoc(doc(db, 'users', uid));
  if (!snap.exists()) return null;
  return { id: snap.id, ...snap.data() };
}

export async function updateOwnProfile(uid, { fullName, bio, showInDirectory, profileFile }) {
  const updates = { updatedAt: serverTimestamp() };

  if (typeof fullName === 'string') {
    const cleanName = fullName.trim().slice(0, 100);
    if (cleanName.length < 2) throw new Error('Full name must be at least 2 characters.');
    updates.fullName = cleanName;
  }
  if (typeof bio === 'string') {
    updates.bio = bio.trim().slice(0, 500);
  }
  if (typeof showInDirectory === 'boolean') {
    updates.showInDirectory = showInDirectory;
  }
  if (profileFile) {
    updates.profilePicture = await uploadAvatarToCloudinary(profileFile);
  }

  await updateDoc(doc(db, 'users', uid), updates);

  if (auth.currentUser && (updates.fullName || updates.profilePicture)) {
    await updateProfile(auth.currentUser, {
      displayName: updates.fullName || auth.currentUser.displayName,
      photoURL: updates.profilePicture || auth.currentUser.photoURL,
    }).catch(() => {});
  }

  // Keep sanitized publicProfiles directory projection in sync
  await callBackendApi('syncMyPublicProfile').catch(() => {});

  return getUserProfile(uid);
}

export function subscribeToAuthState(callback) {
  return onAuthStateChanged(auth, callback);
}
