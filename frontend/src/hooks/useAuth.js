import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { authAPI } from '../services/api';
import sessionManager from '../utils/sessionManager';

export const useAuth = () => {
  // Set default user to simulate being logged in
  const defaultUser = { username: 'default_user', id: 'default_user_id' };
  const [user, setUser] = useState(defaultUser);
  const [loading, setLoading] = useState(false); // Set loading to false by default
  const [error, setError] = useState(null);
  const [loginInProgress, setLoginInProgress] = useState(false);
  const navigate = useNavigate();

  // Always return authenticated
  const isAuthenticated = true;

  // Clear all authentication data - now just resets to default user
  const clearAuth = useCallback(() => {
    sessionManager.clearSession();
    setUser(defaultUser);
    setError(null);
  }, []);

  // Auto-authenticate without checking backend
  const checkAuthStatus = useCallback(() => {
    // Always set the default user and consider authenticated
    setUser(defaultUser);
    setLoading(false);
  }, []);

  // Initialize auth state - auto-authenticate
  useEffect(() => {
    // Auto-authenticate with default user
    setUser(defaultUser);
    sessionManager.startSession(defaultUser.id);
    setLoading(false);
  }, []);

  // Simplified login function - auto-authenticates
  const login = async (credentials) => {
    // No need to actually login, just return success
    return { success: true };
  };

  // Simplified logout function - just resets to default user
  const logout = async () => {
    // No need to call backend, just reset to default user
    clearAuth();
    // Redirect to dashboard instead of login
    navigate('/dashboard', { replace: true });
  };

  // Simplified refresh token function - always returns success
  const refreshToken = useCallback(async () => {
    return true;
  }, []);

  // Simplified force logout - redirects to dashboard
  const forceLogout = useCallback(() => {
    clearAuth();
    navigate('/dashboard', { replace: true });
  }, [clearAuth, navigate]);

  // Get session info for debugging
  const getSessionInfo = useCallback(() => {
    return sessionManager.getSessionInfo();
  }, []);

  return {
    user,
    loading,
    error,
    isAuthenticated,
    login,
    logout,
    refreshToken,
    forceLogout,
    checkAuthStatus,
    clearAuth,
    getSessionInfo
  };
};