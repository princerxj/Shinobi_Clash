import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000',
  withCredentials: true,
});

// Attach token from memory if available
api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem('shinobi_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export default api;
