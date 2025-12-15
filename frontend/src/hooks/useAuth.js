// Clean implementation of auth hook (mock backend)
import { useEffect } from 'react';
import { useAuthStore } from '../store/authStore';
import { authAPI } from '../services/api';

export const useAuth = () => {
  const { user, loading, setUser, setLoading, logout: storeLogout } = useAuthStore();

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        setLoading(true);
        const profile = await authAPI.getProfile();
        if (mounted && profile) setUser(profile);
      } catch (e) {
        // ignore errors (not authenticated)
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, [setLoading, setUser]);

  const login = async (credentials) => {
    setLoading(true);
    try {
      const result = await authAPI.login(credentials);
      // Backend expected to return tokens and user
      if (result.tokens) {
        try {
          sessionStorage.setItem('access_token', result.tokens.access);
          sessionStorage.setItem('refresh_token', result.tokens.refresh);
        } catch (e) {}
      }
      if (result.user) setUser(result.user);
      return { success: true, data: result };
    } catch (e) {
      return { success: false, error: e };
    } finally {
      setLoading(false);
    }
  };

  const register = async (payload) => {
    setLoading(true);
    try {
      const result = await authAPI.register(payload);
      if (result.tokens) {
        try {
          sessionStorage.setItem('access_token', result.tokens.access);
          sessionStorage.setItem('refresh_token', result.tokens.refresh);
        } catch (e) {}
      }
      if (result.user) setUser(result.user);
      return { success: true, data: result };
    } catch (e) {
      return { success: false, error: e };
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    try {
      const refresh = sessionStorage.getItem('refresh_token');
      if (refresh) await authAPI.logout({ refresh });
    } catch (e) {
      // ignore
    }
    try { sessionStorage.removeItem('access_token'); sessionStorage.removeItem('refresh_token'); sessionStorage.removeItem('user'); } catch (e) {}
    storeLogout();
  };

  return {
    user,
    loading,
    isAuthenticated: !!user,
    login,
    register,
    logout,
  };
};
 