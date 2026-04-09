import axios from 'axios';

const API = axios.create({
  baseURL: '/api',
  withCredentials: true,
});

// Attach JWT token to every request
API.interceptors.request.use((config) => {
  const token = localStorage.getItem('safestream_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Handle 401 globally (token expiry)
API.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('safestream_token');
      localStorage.removeItem('safestream_user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// ── Auth ────────────────────────────────────────────────────────────────────
export const authAPI = {
  register: (data) => API.post('/auth/register', data),
  login: (data) => API.post('/auth/login', data),
  me: () => API.get('/auth/me'),
  updateProfile: (data) => API.put('/auth/profile', data),
};

// ── Videos ──────────────────────────────────────────────────────────────────
export const videosAPI = {
  upload: (formData, onProgress) =>
    API.post('/videos/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (progressEvent) => {
        const pct = Math.round((progressEvent.loaded * 100) / progressEvent.total);
        if (onProgress) onProgress(pct);
      },
    }),
  list: (params) => API.get('/videos', { params }),
  get: (id) => API.get(`/videos/${id}`),
  update: (id, data) => API.put(`/videos/${id}`, data),
  delete: (id) => API.delete(`/videos/${id}`),
  reprocess: (id) => API.post(`/videos/${id}/reprocess`),
  streamUrl: (id) => {
    const token = localStorage.getItem('safestream_token');
    return `/api/videos/${id}/stream${token ? `?token=${token}` : ''}`;
  },
};

// ── Users ────────────────────────────────────────────────────────────────────
export const usersAPI = {
  list: (params) => API.get('/users', { params }),
  get: (id) => API.get(`/users/${id}`),
  update: (id, data) => API.put(`/users/${id}`, data),
  delete: (id) => API.delete(`/users/${id}`),
  stats: () => API.get('/users/stats/overview'),
};

export default API;
