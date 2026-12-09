import { useCallback, useEffect, useMemo, useState } from 'react';
import { controlCenterApi } from '../services/controlCenterApi';
import { setCsrfToken } from '../services/api';
import { AdminAuthContext } from './adminAuthHook';

export function AdminAuthProvider({ children }) {
  const [admin, setAdmin] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshAdmin = useCallback(async () => {
    try {
      const res = await controlCenterApi.me();
      setCsrfToken(res.data?.csrf_token || null);
      setAdmin(res.data?.admin || null);
      return res.data?.admin || null;
    } catch {
      try {
        const csrfRes = await controlCenterApi.csrf();
        setCsrfToken(csrfRes.data?.csrf_token || null);
      } catch {
        setCsrfToken(null);
      }
      setAdmin(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    controlCenterApi
      .me()
      .then((res) => {
        if (!active) return;
        setCsrfToken(res.data?.csrf_token || null);
        setAdmin(res.data?.admin || null);
      })
      .catch(async () => {
        if (!active) return;
        try {
          const csrfRes = await controlCenterApi.csrf();
          if (active) setCsrfToken(csrfRes.data?.csrf_token || null);
        } catch {
          if (active) setCsrfToken(null);
        }
        if (active) setAdmin(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (credentials) => {
    const res = await controlCenterApi.login(credentials);
    if (res.data?.csrf_token) {
      setCsrfToken(res.data.csrf_token);
    }
    const nextAdmin = res.data?.admin || null;
    setAdmin(nextAdmin);
    return nextAdmin;
  }, []);

  const logout = useCallback(async () => {
    try {
      await controlCenterApi.logout();
    } finally {
      setAdmin(null);
    }
  }, []);

  const hasPermission = useCallback(
    (perm) => {
      if (!admin) return false;
      if (admin.is_super_admin) return true;
      return Array.isArray(admin.permissions) && admin.permissions.includes(perm);
    },
    [admin]
  );

  const value = useMemo(
    () => ({
      admin,
      isAuthenticated: Boolean(admin),
      loading,
      login,
      logout,
      refreshAdmin,
      hasPermission,
    }),
    [admin, loading, login, logout, refreshAdmin, hasPermission]
  );

  return <AdminAuthContext.Provider value={value}>{children}</AdminAuthContext.Provider>;
}
