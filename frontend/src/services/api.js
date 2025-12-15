import axios from 'axios';

// Extract csrftoken cookie value
function getCsrfToken() {
  try {
    const m = document.cookie.match(/(?:^|; )csrftoken=([^;]+)/);
    return m ? decodeURIComponent(m[1]) : null;
  } catch (e) { return null; }
}

// Create axios instance
const api = axios.create({
  // Use explicit REACT_APP_API_URL to override in production; default to relative '/api' so
  // the dev server proxy (package.json "proxy") can forward requests and avoid CORS issues.
  baseURL: process.env.REACT_APP_API_URL || '/api',
  headers: {
    'Content-Type': 'application/json',
  },
  // Send cookies (sessionid) and other credentials to the API so cookie-based auth works.
  // This is required when backend uses session cookies or SameSite settings.
  withCredentials: true,
});

// Simplified request interceptor (no auth token)
api.interceptors.request.use((config) => {
  // Authorization bearer token (if present)
  try {
    const token = sessionStorage.getItem('access_token');
    if (token) {
      config.headers = config.headers || {};
      config.headers['Authorization'] = `Bearer ${token}`;
      if (process.env.NODE_ENV !== 'production') {
        console.debug('[api] Authorization', token.slice(0,8) + '...');
      }
    }
  } catch {}

  // Attach CSRF token for mutating requests when cookie available
  try {
    if (config.method && /^(post|put|patch|delete)$/i.test(config.method)) {
      const csrf = getCsrfToken();
      if (csrf) {
        config.headers = config.headers || {};
        config.headers['X-CSRFToken'] = csrf;
      }
    }
  } catch {}
  return config;
}, (error) => Promise.reject(error));

// Simplified response interceptor (no token refresh)
api.interceptors.response.use(
  (response) => response,
  (error) => {
    // Log detailed errors for debugging auth issues
    try {
      const status = error?.response?.status;
      const url = error?.config?.url;
      console.error('[api] Error', status, url, error?.response?.data || error.message);
    } catch (e) {
      console.error('[api] Response error', error.message);
    }

    const originalRequest = error.config;
    // If we get a 401 and haven't retried yet, attempt refresh
    if (error.response && error.response.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      try {
        const refresh = sessionStorage.getItem('refresh_token');
        if (refresh) {
          // attempt token refresh
          return api.post('/auth/token/refresh/', { refresh }).then(res => {
            const newAccess = res.data.access || res.data.tokens?.access || null;
            if (newAccess) {
              sessionStorage.setItem('access_token', newAccess);
              // update header for future requests
              api.defaults.headers.common['Authorization'] = `Bearer ${newAccess}`;
              originalRequest.headers['Authorization'] = `Bearer ${newAccess}`;
            }
            return api(originalRequest);
          }).catch(refreshErr => {
            // Refresh failed - clear stored tokens
            try { sessionStorage.removeItem('access_token'); sessionStorage.removeItem('refresh_token'); sessionStorage.removeItem('user'); } catch (e) {}
            return Promise.reject(refreshErr);
          });
        }
      } catch (e) {
        // ignore and fall through to reject
      }
    }

    return Promise.reject(error);
  }
);

// Mock Auth API
export const authAPI = {
  // Login - posts username/password to backend
  login: async (payload) => {
    return api.post('/auth/login/', payload).then(res => res.data);
  },

  // Register - create a new user
  register: async (payload) => {
    return api.post('/auth/register/', payload).then(res => res.data);
  },

  // Logout - optional pass refresh token for blacklist
  logout: async (payload) => {
    return api.post('/auth/logout/', payload).then(res => res.data);
  },

  // Refresh token
  refreshToken: async (payload) => {
    return api.post('/auth/token/refresh/', payload).then(res => res.data);
  },

  // Profile functions
  getProfile: async () => api.get('/auth/profile/').then(res => res.data),
  updateProfile: async (payload) => api.put('/auth/profile/', payload).then(res => res.data),
  changePassword: async (payload) => api.post('/auth/change-password/', payload).then(res => res.data),
  getDashboardData: async () => api.get('/auth/dashboard/').then(res => res.data),
};

// Invoice API
export const invoiceAPI = {
  upload: (formData) => api.post('/invoices/upload/', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    withCredentials: true,
  }).then(res => res.data),
  getAll: (params) => api.get('/invoices/', { params }).then(res => res.data),
  getById: (id) => api.get(`/invoices/${id}/`).then(res => res.data),
  getStatus: (id) => api.get(`/invoices/${id}/status/`).then(res => res.data),
  reprocess: (id) => api.post(`/invoices/${id}/reprocess/`).then(res => res.data),
  delete: (id) => api.delete(`/invoices/${id}/delete/`).then(res => res.data),
  getStatistics: () => api.get('/invoices/statistics/').then(res => res.data),
  getMaterials: () => api.get('/invoices/materials/').then(res => res.data),
  getSuppliers: () => api.get('/invoices/suppliers/').then(res => res.data),
};

// Analytics API
export const analyticsAPI = {
  getCarbonScore: (params) => api.get('/analytics/carbon-score/', { params }).then(res => res.data),
  getBreakdown: (params) => api.get('/analytics/breakdown/', { params }).then(res => res.data),
  getTimeline: (params) => api.get('/analytics/timeline/', { params }).then(res => res.data),
  getMaterialBreakdown: (params) => api.get('/analytics/material-breakdown/', { params }).then(res => res.data),
  getSupplierBreakdown: (params) => api.get('/analytics/supplier-breakdown/', { params }).then(res => res.data),
};

// Recommendations API
export const recommendationsAPI = {
  getAll: (params) => api.get('/recommendations/', { params }).then(res => res.data),
  getByCategory: (category) => api.get(`/recommendations/${category}/`).then(res => res.data),
  markAsImplemented: (id) => api.post(`/recommendations/${id}/implement/`).then(res => res.data),
  getPriority: () => api.get('/recommendations/priority/').then(res => res.data),
  analyzePDF: (formData) => {
    // Use real backend API for PDF analysis
    console.log('Using real backend API for PDF analysis');
    return api.post('/recommendations/analyze-pdf/', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      withCredentials: true,
    }).then(res => res.data);
  },
};

// Simulations API (aligned with backend endpoints)
export const simulationsAPI = {
  list: () => api.get('/simulations/').then(res => res.data),
  get: (id) => api.get(`/simulations/${id}/`).then(res => res.data),
  create: (payload) => api.post('/simulations/create/', payload).then(res => res.data),
  update: (id, payload) => api.put(`/simulations/${id}/`, payload).then(res => res.data),
  remove: (id) => api.delete(`/simulations/${id}/`).then(res => res.data),
  run: (id) => api.post(`/simulations/${id}/run/`).then(res => res.data),
  getResults: (id) => api.get(`/simulations/${id}/results/`).then(res => res.data),
  getTemplates: () => api.get('/simulations/templates/').then(res => res.data),
};

export default api;