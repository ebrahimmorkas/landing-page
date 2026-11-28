import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, onUnauthorized } from '../../utils/apiClient';
import { AuthContext } from './AuthContext';

const ANONYMOUS = { status: 'anonymous', user: null, permissions: {}, error: null };

/**
 * Loads the logged-in account once (GET /api/auth/me) and shares it with the
 * admin panel. The session lives in HttpOnly cookies; apiClient renews an
 * expired access token by itself, and when the session can't be renewed any
 * more this provider switches to "anonymous" so the login page shows.
 */
const AuthProvider = ({ children }) => {
  const [state, setState] = useState({ ...ANONYMOUS, status: 'loading' });

  const reload = useCallback(async () => {
    try {
      const data = await api.get('/auth/me');
      setState({ status: 'authenticated', user: data.user, permissions: data.permissions || {}, error: null });
    } catch (err) {
      if (err?.statusCode === 401) setState(ANONYMOUS);
      else setState({ ...ANONYMOUS, status: 'error', error: err?.message || 'Could not load your account.' });
    }
  }, []);

  useEffect(() => {
    onUnauthorized(() => setState(ANONYMOUS));
    reload();
    return () => onUnauthorized(null);
  }, [reload]);

  const login = useCallback(
    async ({ identifier, password }) => {
      await api.post('/auth/login', { identifier, password });
      await reload();
    },
    [reload],
  );

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      setState(ANONYMOUS);
    }
  }, []);

  const value = useMemo(
    () => ({
      ...state,
      login,
      logout,
      reload,
      can: (moduleCode, action) => state.permissions?.[moduleCode]?.[action] === true,
    }),
    [state, login, logout, reload],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export default AuthProvider;
