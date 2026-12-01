import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, tokenStore } from '../api/index.js';

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(!tokenStore.get());

  // Khôi phục phiên khi tải lại trang.
  useEffect(() => {
    if (!tokenStore.get()) return undefined;
    let live = true;
    api.auth
      .me()
      .then((u) => live && setUser(u))
      .catch(() => tokenStore.clear())
      .finally(() => live && setReady(true));
    return () => {
      live = false;
    };
  }, []);

  const logout = useCallback(() => {
    if (tokenStore.get() && api.auth?.logout) {
      api.auth.logout().catch(() => null);
    }
    tokenStore.clear();
    setUser(null);
  }, []);

  // http.js phát sự kiện này khi máy chủ trả 401 cho request có token (token hết hạn/bị thu hồi).
  useEffect(() => {
    const onUnauthorized = () => {
      tokenStore.clear();
      setUser(null);
    };
    window.addEventListener('qubix:unauthorized', onUnauthorized);
    return () => window.removeEventListener('qubix:unauthorized', onUnauthorized);
  }, []);

  const finish = useCallback((res) => {
    tokenStore.set?.(res.token);
    if (res.refreshToken) tokenStore.setRefresh?.(res.refreshToken);
    setUser(res.user);
    return res.user;
  }, []);

  const login = useCallback(async (credentials) => finish(await api.auth.login(credentials)), [finish]);
  const register = useCallback(async (body) => finish(await api.auth.register(body)), [finish]);
  const oauthLogin = useCallback(async (body) => finish(await api.auth.oauthLogin(body)), [finish]);

  const value = useMemo(
    () => ({ user, ready, isAuthenticated: !!user, login, register, oauthLogin, logout, setUser, applySession: finish }),
    [user, ready, login, register, oauthLogin, logout, finish]
  );
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}
