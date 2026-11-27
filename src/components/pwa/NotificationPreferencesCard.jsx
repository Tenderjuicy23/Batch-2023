import { useEffect, useState } from 'react';
import { Bell, BellOff, CheckCircle2, AlertCircle, Loader2, Shield } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  DEFAULT_NOTIFICATION_PREFS,
  getNotificationSupportStatus,
  loadNotificationSettings,
  enablePushNotifications,
  updateNotificationPreferences,
  disablePushNotifications,
} from '../../services/notificationService';

export default function NotificationPreferencesCard() {
  const { firebaseUser, isAdmin } = useAuth();
  const [support, setSupport] = useState({ supported: false, reason: '' });
  const [enabled, setEnabled] = useState(false);
  const [tokenId, setTokenId] = useState(null);
  const [prefs, setPrefs] = useState(DEFAULT_NOTIFICATION_PREFS);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  useEffect(() => {
    let mounted = true;
    async function init() {
      const status = await getNotificationSupportStatus();
      const saved = await loadNotificationSettings(firebaseUser?.uid);
      if (!mounted) return;
      setSupport(status);
      setEnabled(saved.enabled);
      setTokenId(saved.tokenId);
      setPrefs({
        ...saved.preferences,
        adminModerationAlerts: isAdmin ? saved.preferences.adminModerationAlerts : false,
      });
      setLoading(false);
    }
    init();
    return () => {
      mounted = false;
    };
  }, [firebaseUser?.uid, isAdmin]);

  const handleEnable = async () => {
    setBusy(true);
    setMessage({ type: '', text: '' });
    try {
      const res = await enablePushNotifications(firebaseUser.uid, {
        ...prefs,
        adminModerationAlerts: isAdmin ? true : false,
      });
      setEnabled(true);
      setTokenId(res.tokenId);
      setPrefs(res.preferences);
      setMessage({ type: 'success', text: 'Notifications enabled on this device.' });
    } catch (err) {
      setMessage({ type: 'error', text: err.message || 'Could not enable notifications.' });
    } finally {
      setBusy(false);
    }
  };

  const handleDisable = async () => {
    setBusy(true);
    setMessage({ type: '', text: '' });
    try {
      await disablePushNotifications(firebaseUser.uid, tokenId);
      setEnabled(false);
      setTokenId(null);
      setMessage({ type: 'success', text: 'Notifications disabled on this device.' });
    } catch (err) {
      setMessage({ type: 'error', text: err.message || 'Could not disable notifications.' });
    } finally {
      setBusy(false);
    }
  };

  const handleTogglePref = async (key) => {
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    if (enabled && tokenId) {
      try {
        await updateNotificationPreferences(firebaseUser.uid, tokenId, next);
      } catch {
        setPrefs(prefs);
      }
    }
  };

  return (
    <section className="card-archive p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-royal-50 text-royal-800">
            {enabled ? <Bell className="h-5 w-5" /> : <BellOff className="h-5 w-5" />}
          </div>
          <div>
            <h2 className="font-serif text-xl font-bold text-navy-900">
              Notification Preferences
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Optional alerts for photo review updates, new albums, and Batch 2023 announcements.
              Never enabled without your explicit permission.
            </p>
          </div>
        </div>

        {!loading && support.supported && (
          <button
            type="button"
            disabled={busy}
            onClick={enabled ? handleDisable : handleEnable}
            className={enabled ? 'btn-secondary py-2 text-xs' : 'btn-primary py-2 text-xs'}
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : enabled ? (
              <>
                <BellOff className="h-3.5 w-3.5" />
                <span>Disable Notifications</span>
              </>
            ) : (
              <>
                <Bell className="h-3.5 w-3.5" />
                <span>Enable Notifications</span>
              </>
            )}
          </button>
        )}
      </div>

      {message.text && (
        <div
          className={`mt-4 flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-medium ${
            message.type === 'error'
              ? 'bg-rose-50 text-rose-700'
              : 'bg-emerald-50 text-emerald-700'
          }`}
        >
          {message.type === 'error' ? (
            <AlertCircle className="h-4 w-4 shrink-0" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          )}
          <span>{message.text}</span>
        </div>
      )}

      {!loading && !support.supported && (
        <p className="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs leading-relaxed text-slate-600">
          {support.reason}
        </p>
      )}

      {enabled && (
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 p-3 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={prefs.photoStatusUpdates}
              onChange={() => handleTogglePref('photoStatusUpdates')}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-royal-800"
            />
            <span>
              <strong className="block text-navy-900">Submission Status</strong>
              Photo approval &amp; rejection updates
            </span>
          </label>

          <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 p-3 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={prefs.newAlbumsAndMemories}
              onChange={() => handleTogglePref('newAlbumsAndMemories')}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-royal-800"
            />
            <span>
              <strong className="block text-navy-900">New Albums &amp; Memories</strong>
              When new Batch 2023 albums are published
            </span>
          </label>

          <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 p-3 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={prefs.batchAnnouncements}
              onChange={() => handleTogglePref('batchAnnouncements')}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-royal-800"
            />
            <span>
              <strong className="block text-navy-900">Batch 2023 Announcements</strong>
              Reunions &amp; important archive updates
            </span>
          </label>

          {isAdmin && (
            <label className="flex items-start gap-2.5 rounded-xl border border-royal-200 bg-royal-50/40 p-3 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={prefs.adminModerationAlerts}
                onChange={() => handleTogglePref('adminModerationAlerts')}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-royal-800"
              />
              <span>
                <strong className="inline-flex items-center gap-1 text-royal-900">
                  <Shield className="h-3.5 w-3.5" /> Admin Moderation Alerts
                </strong>
                New photo submissions &amp; account requests
              </span>
            </label>
          )}
        </div>
      )}
    </section>
  );
}
