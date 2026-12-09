import { useCallback, useEffect, useMemo, useState } from 'react';
import { platformApi } from '../services/platformApi';
import { useAuth, useToast } from './hooks';
import { CookieConsentContext } from './cookieConsentHook';

const DEFAULT_CONSENT = {
  essential_enabled: true,
  analytics_enabled: false,
  functional_enabled: false,
  marketing_enabled: false,
  policy_version: '2026-12-01',
  consent_action: null,
  updated_at: null,
};

export function CookieConsentProvider({ children }) {
  const { user, loading: authLoading } = useAuth();
  const toast = useToast();

  const [consent, setConsent] = useState(DEFAULT_CONSENT);
  const [hasConsent, setHasConsent] = useState(false);
  const [showBanner, setShowBanner] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (authLoading) return undefined;
    let active = true;
    platformApi
      .getCookieConsent()
      .then((res) => {
        if (!active) return;
        const data = res.data || {};
        setConsent(data.consent || DEFAULT_CONSENT);
        const decided = Boolean(data.has_consent) && !data.needs_renewal;
        setHasConsent(decided);
        setShowBanner(!decided);
      })
      .catch(() => {
        if (!active) return;
        setConsent(DEFAULT_CONSENT);
        setHasConsent(false);
        setShowBanner(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authLoading, user?.id]);

  const applySavedState = useCallback((data) => {
    setConsent(data?.consent || DEFAULT_CONSENT);
    setHasConsent(true);
    setShowBanner(false);
    setShowModal(false);
  }, []);

  const acceptAll = useCallback(async () => {
    setSaving(true);
    try {
      const res = await platformApi.saveCookieConsent({ consent_action: 'accept_all' });
      applySavedState(res.data);
      toast.success('All cookie preferences saved.');
    } catch (err) {
      toast.error(err.message || 'Unable to save cookie preferences.');
    } finally {
      setSaving(false);
    }
  }, [applySavedState, toast]);

  const rejectOptional = useCallback(async () => {
    setSaving(true);
    try {
      const res = await platformApi.saveCookieConsent({ consent_action: 'reject_optional' });
      applySavedState(res.data);
      toast.info('Optional cookies rejected. Only essential cookies remain active.');
    } catch (err) {
      toast.error(err.message || 'Unable to save cookie preferences.');
    } finally {
      setSaving(false);
    }
  }, [applySavedState, toast]);

  const savePreferences = useCallback(
    async ({ analytics_enabled, functional_enabled }) => {
      setSaving(true);
      try {
        const res = await platformApi.saveCookieConsent({
          consent_action: 'custom',
          analytics_enabled: Boolean(analytics_enabled),
          functional_enabled: Boolean(functional_enabled),
        });
        applySavedState(res.data);
        toast.success('Your custom cookie preferences have been saved.');
      } catch (err) {
        toast.error(err.message || 'Unable to save cookie preferences.');
      } finally {
        setSaving(false);
      }
    },
    [applySavedState, toast]
  );

  const revokeConsent = useCallback(async () => {
    setSaving(true);
    try {
      const res = await platformApi.revokeCookieConsent();
      applySavedState(res.data);
      toast.info('Optional cookie consent withdrawn.');
    } catch (err) {
      toast.error(err.message || 'Unable to withdraw cookie consent.');
    } finally {
      setSaving(false);
    }
  }, [applySavedState, toast]);

  const openSettings = useCallback(() => setShowModal(true), []);
  const closeSettings = useCallback(() => setShowModal(false), []);

  const value = useMemo(
    () => ({
      consent,
      hasConsent,
      showBanner,
      showModal,
      loading,
      saving,
      acceptAll,
      rejectOptional,
      savePreferences,
      revokeConsent,
      openSettings,
      closeSettings,
    }),
    [
      consent,
      hasConsent,
      showBanner,
      showModal,
      loading,
      saving,
      acceptAll,
      rejectOptional,
      savePreferences,
      revokeConsent,
      openSettings,
      closeSettings,
    ]
  );

  return <CookieConsentContext.Provider value={value}>{children}</CookieConsentContext.Provider>;
}
