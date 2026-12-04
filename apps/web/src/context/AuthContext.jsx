import { createContext, useContext, useEffect, useMemo, useState } from 'react';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('fasalsync_user'));
    } catch {
      return null;
    }
  });
  const [sessionExpired, setSessionExpired] = useState(false);

  useEffect(() => {
    function handleExpiredSession() {
      localStorage.removeItem('fasalsync_token');
      localStorage.removeItem('fasalsync_user');
      setUser(null);
      setSessionExpired(true);
    }

    window.addEventListener('fasalsync:auth-expired', handleExpiredSession);
    return () => window.removeEventListener('fasalsync:auth-expired', handleExpiredSession);
  }, []);

  const login = (data) => {
    localStorage.setItem('fasalsync_token', data.token);
    localStorage.setItem('fasalsync_user', JSON.stringify(data.user));
    setUser(data.user);
    setSessionExpired(false);
  };

  const logout = () => {
    localStorage.removeItem('fasalsync_token');
    localStorage.removeItem('fasalsync_user');
    setUser(null);
    setSessionExpired(false);
  };

  const value = useMemo(() => ({ user, login, logout, sessionExpired }), [user, sessionExpired]);

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
