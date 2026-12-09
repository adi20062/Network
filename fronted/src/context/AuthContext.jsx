import { useCallback, useEffect, useMemo, useState } from 'react';
import { authApi } from '../services/authApi';
import { setCsrfToken } from '../services/api';
import { AuthContext } from './hooks';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [twoFactorPending, setTwoFactorPending] = useState(false);

  const applyAuthState = useCallback((nextUser, csrf = undefined) => {
    if (csrf !== undefined) {
      setCsrfToken(csrf || null);
    }
    setUser(nextUser || null);
    if (nextUser) {
      setTwoFactorPending(false);
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await authApi.me();
      const nextUser = res.data?.user || null;
      applyAuthState(nextUser, res.data?.csrf_token || null);
      setTwoFactorPending(Boolean(!nextUser && res.data?.requires_2fa));
      return nextUser;
    } catch {
      try {
        const csrfRes = await authApi.csrf();
        applyAuthState(null, csrfRes.data?.csrf_token || null);
      } catch {
        applyAuthState(null, null);
      }
      return null;
    } finally {
      setLoading(false);
    }
  }, [applyAuthState]);

  useEffect(() => {
    let active = true;
    authApi
      .me()
      .then((res) => {
        if (!active) return;
        const nextUser = res.data?.user || null;
        applyAuthState(nextUser, res.data?.csrf_token || null);
        setTwoFactorPending(Boolean(!nextUser && res.data?.requires_2fa));
      })
      .catch(async () => {
        if (!active) return;
        try {
          const csrfRes = await authApi.csrf();
          if (active) applyAuthState(null, csrfRes.data?.csrf_token || null);
        } catch {
          if (active) applyAuthState(null, null);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [applyAuthState]);

  const login = async (credentials) => {
    const res = await authApi.login(credentials);
    if (res.data?.csrf_token) {
      setCsrfToken(res.data.csrf_token);
    }
    if (res.data?.requires_2fa) {
      setTwoFactorPending(true);
      return { requires_2fa: true, user: null };
    }
    const loggedInUser = res.data?.user || null;
    applyAuthState(loggedInUser, res.data?.csrf_token);
    return { requires_2fa: false, user: loggedInUser };
  };

  const verifyTwoFactorLogin = async (payload) => {
    const res = await authApi.verifyTwoFactorLogin(payload);
    const loggedInUser = res.data?.user || null;
    applyAuthState(loggedInUser, res.data?.csrf_token);
    return loggedInUser;
  };

  const register = async (payload) => {
    const res = await authApi.register(payload);
    if (res.data?.csrf_token) {
      setCsrfToken(res.data.csrf_token);
    }
    if (res.data?.user) {
      setUser(res.data.user);
    }
    return res.data;
  };

  const logout = async () => {
    try {
      await authApi.logout();
    } finally {
      applyAuthState(null, null);
      setTwoFactorPending(false);
    }
  };

  const userRoles = useMemo(() => {
    const list = Array.isArray(user?.roles) ? user.roles : [];
    if (user?.role && !list.includes(user.role)) {
      return [user.role, ...list];
    }
    return list;
  }, [user]);

  const userPermissions = useMemo(
    () => (Array.isArray(user?.permissions) ? user.permissions : []),
    [user]
  );

  const hasRole = useCallback(
    (roleOrList) => {
      if (!user) return false;
      const targets = Array.isArray(roleOrList) ? roleOrList : [roleOrList];
      if (userRoles.includes('super_admin') && targets.includes('admin')) {
        return true;
      }
      return targets.some((role) => userRoles.includes(role));
    },
    [user, userRoles]
  );

  const hasPermission = useCallback(
    (permOrList) => {
      if (!user) return false;
      if (userRoles.includes('super_admin')) return true;
      const targets = Array.isArray(permOrList) ? permOrList : [permOrList];
      return targets.some((perm) => userPermissions.includes(perm));
    },
    [user, userRoles, userPermissions]
  );

  const isSuperAdmin = Boolean(userRoles.includes('super_admin'));
  const isAdmin = Boolean(isSuperAdmin || userRoles.includes('admin') || user?.is_admin);
  const isInstructor = Boolean(isAdmin || userRoles.includes('content_editor') || userRoles.includes('moderator'));
  const accountStatus = user?.account_status || user?.status || 'guest';

  const value = {
    user,
    currentUser: user,
    loading,
    isLoading: loading,
    isAuthenticated: Boolean(user),
    isAdmin,
    isSuperAdmin,
    isInstructor,
    userRoles,
    userPermissions,
    accountStatus,
    twoFactorPending,
    hasRole,
    hasPermission,
    login,
    verifyTwoFactorLogin,
    register,
    logout,
    refreshUser,
    setUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
