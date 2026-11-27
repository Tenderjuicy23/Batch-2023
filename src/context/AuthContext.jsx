import { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import { subscribeToAuthState, getUserProfile, logoutBatchmate } from '../services/authService';
import { fetchUserFavoriteIds, toggleFavoritePhoto } from '../services/photoService';
import { ACCOUNT_STATUS } from '../config/constants';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [firebaseUser, setFirebaseUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [favoriteIds, setFavoriteIds] = useState(new Set());
  const [loading, setLoading] = useState(true);

  const refreshProfile = useCallback(async (uid) => {
    const targetUid = uid || firebaseUser?.uid;
    if (!targetUid) {
      setProfile(null);
      setFavoriteIds(new Set());
      return null;
    }
    const userDoc = await getUserProfile(targetUid);
    setProfile(userDoc);

    if (userDoc && userDoc.accountStatus === ACCOUNT_STATUS.APPROVED) {
      try {
        const favs = await fetchUserFavoriteIds(targetUid);
        setFavoriteIds(new Set(favs));
      } catch {
        setFavoriteIds(new Set());
      }
    } else {
      setFavoriteIds(new Set());
    }
    return userDoc;
  }, [firebaseUser?.uid]);

  useEffect(() => {
    const unsubscribe = subscribeToAuthState(async (user) => {
      setFirebaseUser(user);
      if (user) {
        try {
          await refreshProfile(user.uid);
        } catch (err) {
          console.error('Failed loading user profile:', err);
          setProfile(null);
        }
      } else {
        setProfile(null);
        setFavoriteIds(new Set());
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, [refreshProfile]);

  const toggleFavorite = useCallback(
    async (photoId) => {
      if (!firebaseUser || profile?.accountStatus !== ACCOUNT_STATUS.APPROVED) {
        return false;
      }
      const isFav = favoriteIds.has(photoId);
      const next = new Set(favoriteIds);
      if (isFav) {
        next.delete(photoId);
      } else {
        next.add(photoId);
      }
      setFavoriteIds(next);

      try {
        await toggleFavoritePhoto(firebaseUser.uid, photoId, isFav);
        return !isFav;
      } catch (err) {
        // Revert optimistic update on failure
        setFavoriteIds(favoriteIds);
        throw err;
      }
    },
    [firebaseUser, profile?.accountStatus, favoriteIds]
  );

  const logout = useCallback(async () => {
    await logoutBatchmate();
    setProfile(null);
    setFavoriteIds(new Set());
  }, []);

  const value = useMemo(() => {
    const isAuthenticated = Boolean(firebaseUser);
    const isApproved = profile?.accountStatus === ACCOUNT_STATUS.APPROVED;
    const isPending = profile?.accountStatus === ACCOUNT_STATUS.PENDING;
    const isSuspended = profile?.accountStatus === ACCOUNT_STATUS.SUSPENDED;
    const isAdmin = isApproved && profile?.role === 'admin';

    return {
      firebaseUser,
      profile,
      loading,
      isAuthenticated,
      isApproved,
      isPending,
      isSuspended,
      isAdmin,
      favoriteIds,
      toggleFavorite,
      refreshProfile,
      logout,
    };
  }, [firebaseUser, profile, loading, favoriteIds, toggleFavorite, refreshProfile, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider.');
  }
  return ctx;
}
