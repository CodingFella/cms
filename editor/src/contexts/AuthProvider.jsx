// editor/src/contexts/AuthProvider.jsx

import { useState, useEffect, useCallback, useMemo } from 'react';
import { AuthContext } from '@/contexts/AuthContext';

/**
 * Holds the signed-in user and the login/logout actions.
 *
 * `login`, `logout`, and the context value are all memoized on purpose:
 * `useApi` closes over `logout`, so an unstable `logout` would give every
 * component a new `api` function each render and make `api` unusable as an
 * effect dependency.
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // On mount, check if we have a valid session
  useEffect(() => {
    fetch('/auth/me')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) setUser(data.user);
      })
      .finally(() => setLoading(false));
  }, []);

  const login = useCallback(async (email, password) => {
    const res = await fetch('/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });

    if (!res.ok) {
      const data = await res.json();
      throw new Error(data.error || 'Login failed');
    }

    const data = await res.json();
    setUser(data.user);
  }, []);

  const logout = useCallback(async () => {
    await fetch('/auth/logout', { method: 'POST' });
    setUser(null);
  }, []);

  const value = useMemo(() => ({ user, login, logout }), [user, login, logout]);

  if (loading) return null; // or a loading spinner

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
