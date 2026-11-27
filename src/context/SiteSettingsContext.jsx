import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { fetchPublicSiteSettings } from '../services/settingsService';
import { DEFAULT_SITE_SETTINGS } from '../config/constants';

const SiteSettingsContext = createContext(null);

export function SiteSettingsProvider({ children }) {
  const [settings, setSettings] = useState(DEFAULT_SITE_SETTINGS);
  const [loading, setLoading] = useState(true);

  const refreshSettings = useCallback(async () => {
    const loaded = await fetchPublicSiteSettings();
    setSettings(loaded);
    setLoading(false);
    return loaded;
  }, []);

  useEffect(() => {
    refreshSettings();
  }, [refreshSettings]);

  return (
    <SiteSettingsContext.Provider value={{ settings, loading, refreshSettings }}>
      {children}
    </SiteSettingsContext.Provider>
  );
}

export function useSiteSettings() {
  const ctx = useContext(SiteSettingsContext);
  if (!ctx) {
    throw new Error('useSiteSettings must be used inside a SiteSettingsProvider.');
  }
  return ctx;
}
