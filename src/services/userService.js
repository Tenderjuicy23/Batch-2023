import { collection, getDocs, orderBy, query, where, limit } from 'firebase/firestore';
import { db } from './firebase';
import { callBackendApi } from './apiClient';

/**
 * Public Batchmate Directory (strictly reads sanitized `publicProfiles` projection — never `users`).
 */
export async function fetchPublicBatchmates() {
  const q = query(collection(db, 'publicProfiles'), orderBy('fullName', 'asc'), limit(300));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function fetchAdminUsers(statusFilter = 'all') {
  const constraints = [];
  if (statusFilter && statusFilter !== 'all') {
    constraints.push(where('accountStatus', '==', statusFilter));
  }
  constraints.push(orderBy('createdAt', 'desc'));
  constraints.push(limit(300));

  const snap = await getDocs(query(collection(db, 'users'), ...constraints));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function approveUserAccount(targetUid) {
  return callBackendApi('approveUserAccount', { targetUid });
}

export async function updateUserAccount({ targetUid, accountStatus, role }) {
  return callBackendApi('updateUserAccount', { targetUid, accountStatus, role });
}

export async function fetchActivityLogs(maxItems = 100) {
  const q = query(collection(db, 'activityLogs'), orderBy('timestamp', 'desc'), limit(maxItems));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}
