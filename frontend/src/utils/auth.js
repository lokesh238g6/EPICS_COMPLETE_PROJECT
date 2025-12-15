import api, { authAPI } from '../services/api';

// Event name exported for UI components to listen for auth status changes
export const AUTH_EVENT_NAME = 'authChanged';

// Keys to clear for per-user state. Add more keys here as the app grows.
const PER_USER_LOCAL_KEYS = [
  'lastMachineSpecs',
  'whatif_lastState',
  'user_settings_cache',
  'notifications_cache',
  'auth_token',
  'access_token',
  'refresh_token',
  'app_settings',
  'machinePresets',
  'settings_autoClearOnClose',
  'settings_autoApply',
  'settings_pushEnabled',
];

const PER_USER_SESSION_KEYS = [
  'whatif_tempSpecs',
  'whatif_tempSpecs_ts',
  'pdf_carbon_data',
];

let pendingLogoutRetry = null;

export function clearPerUserState() {
  try {
    // Remove sessionStorage keys
    if (typeof sessionStorage !== 'undefined') {
      PER_USER_SESSION_KEYS.forEach(k => sessionStorage.removeItem(k));
    }

    // Remove localStorage keys
    if (typeof localStorage !== 'undefined') {
      PER_USER_LOCAL_KEYS.forEach(k => localStorage.removeItem(k));
      // Optionally write an auth_event to notify other tabs
      try { localStorage.setItem('auth_event', 'logout:' + Date.now()); } catch (e) {}
    }

    // Clear in-memory caches if any (react-query client may be attached to window)
    try {
      const qc = window.__REACT_QUERY_CLIENT__;
      if (qc && typeof qc.clear === 'function') qc.clear();
    } catch (e) {}

    // Dispatch event for application components to clear internal state
    try { window.dispatchEvent(new Event('auth:loggedOut')); } catch (e) {}
    // Also dispatch the canonical auth change event so components receive auth state
    try { window.dispatchEvent(new CustomEvent(AUTH_EVENT_NAME, { detail: { authenticated: false, user: null } })); } catch (e) {}
  } catch (e) {
    console.error('[auth] clearPerUserState failed', e);
  }
}

async function tryUnsubscribePush() {
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && reg.pushManager) {
        const sub = await reg.pushManager.getSubscription();
        if (sub) {
          // Notify backend if necessary
          try { await api.post('/notifications/unsubscribe/', { subscription: sub }, { withCredentials: true }); } catch (e) {}
          await sub.unsubscribe();
        }
      }
    }
  } catch (e) {
    console.warn('[auth] unsubscribe push failed', e);
  }
}

export async function logout({ forceLocalClear = true, serverPayload = {} } = {}) {
  try {
    const resp = await authAPI.logout(serverPayload);
    // Server asked to clear client data
    if (resp && resp.clearClientData) {
      clearPerUserState();
    }

    // Fire push unsubscribe if present
    tryUnsubscribePush();

    // Dispatch and optionally redirect
    try { window.dispatchEvent(new CustomEvent('auth:loggedOut', { detail: {serverResp: resp} })); } catch (e) {}
    try { window.dispatchEvent(new CustomEvent(AUTH_EVENT_NAME, { detail: { authenticated: false, user: null } })); } catch (e) {}

    // If logout successful, ensure session cookies are expired - the server attempts this.
    // Hard redirect to login to ensure fresh state (use replace so back doesn't return)
    try { window.location.replace('/login'); } catch (e) {}

    return resp;
  } catch (e) {
    console.warn('[auth] logout failed, clearing local state anyway', e);
    if (forceLocalClear) clearPerUserState();

    // Queue a retry to notify server when online
    if (pendingLogoutRetry) clearTimeout(pendingLogoutRetry);
    pendingLogoutRetry = setTimeout(async () => {
      try { await authAPI.logout(serverPayload); } catch (err) { console.warn('[auth] queued logout retry failed', err); }
    }, 5000);

    try { window.dispatchEvent(new Event('auth:loggedOut')); } catch (e) {}
    try { window.dispatchEvent(new CustomEvent(AUTH_EVENT_NAME, { detail: { authenticated: false, user: null } })); } catch (e) {}
    try { window.location.replace('/login'); } catch (e) {}
    return { error: 'logout_failed_local_cleared' };
  }
}

export async function onLoginSuccess(user) {
  // Always clear previous per-user state before loading new user's data
  clearPerUserState();

  // Fires event that components can listen to for resetting their UI
  try { window.dispatchEvent(new CustomEvent('auth:loggedIn', { detail: user })); } catch (e) {}
  try { window.dispatchEvent(new CustomEvent(AUTH_EVENT_NAME, { detail: { authenticated: true, user } })); } catch (e) {}

  // Fetch server-side persisted resources for the new user
  try {
    // Load settings
    try {
      const settingsResp = await api.get('/auth/settings/');
      if (settingsResp && settingsResp.data && settingsResp.data.settings) {
        localStorage.setItem('app_settings', JSON.stringify(settingsResp.data.settings));
        window.dispatchEvent(new CustomEvent('settingsLoaded', { detail: settingsResp.data.settings }));
      }
    } catch (e) {
      // ignore - fallback to local
    }

    // Load notifications/history
    try {
      const notes = await api.get('/notifications/history/');
      if (notes && notes.data) {
        localStorage.setItem('notifications_cache', JSON.stringify(notes.data));
        window.dispatchEvent(new CustomEvent('notificationsLoaded', { detail: notes.data }));
      }
    } catch (e) {}
  } catch (e) {
    console.warn('[auth] onLoginSuccess prefetch failed', e);
  }

  return true;
}

// Check auth status endpoint - used on app startup
export async function checkAuthStatus() {
  try {
    const resp = await api.get('/auth/status/');
    return resp.data;
  } catch (e) {
    return { authenticated: false };
  }
}

// Hook used by index bootstrap to update UI after status check
export async function updateAuthUI() {
  try {
    const status = await checkAuthStatus();
    if (status && status.authenticated) {
      // broadcast login - components may fetch profile/settings as needed
      try { window.dispatchEvent(new CustomEvent('auth:loggedIn', { detail: status.user })); } catch (e) {}
      try { window.dispatchEvent(new CustomEvent(AUTH_EVENT_NAME, { detail: { authenticated: true, user: status.user } })); } catch (e) {}
    } else {
      // ensure UI cleared when not authenticated
      clearPerUserState();
      try { window.dispatchEvent(new Event('auth:loggedOut')); } catch (e) {}
      try { window.dispatchEvent(new CustomEvent(AUTH_EVENT_NAME, { detail: { authenticated: false, user: null } })); } catch (e) {}
    }
  } catch (e) {
    console.warn('[auth] updateAuthUI failed', e);
  }
}

// Multi-tab sync: listen for storage events - other tabs signal auth changes
window.addEventListener('storage', (ev) => {
  try {
    if (!ev.key) return;
    if (ev.key === 'auth_event' && ev.newValue) {
      if (ev.newValue.startsWith('logout:')) {
        clearPerUserState();
        try { window.dispatchEvent(new Event('auth:loggedOut')); } catch (e) {}
      }
      if (ev.newValue.startsWith('login:')) {
        // Optionally fetch new user's data - other tabs may include payload
        try { window.dispatchEvent(new Event('auth:loggedIn')); } catch (e) {}
      }
    }
  } catch (e) { /* ignore */ }
});

const auth = {
  clearPerUserState,
  logout,
  onLoginSuccess,
  checkAuthStatus,
  updateAuthUI,
};

export default auth;
// (Duplicate helper block removed — keep single canonical implementation above.)
