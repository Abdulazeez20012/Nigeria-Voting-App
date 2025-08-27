import axios from 'axios';

// Create axios instance with default config
const api = axios.create({
  baseURL: process.env.REACT_APP_API_URL || 'http://localhost:5000/api',
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add auth token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to handle errors
api.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => {
    if (error.response) {
      // Server responded with error status
      switch (error.response.status) {
        case 401:
          // Unauthorized - clear token and redirect to login
          localStorage.removeItem('token');
          window.location.href = '/login';
          break;
        case 403:
          // Forbidden - show access denied message
          console.error('Access denied:', error.response.data);
          break;
        case 404:
          // Not found
          console.error('Resource not found:', error.response.data);
          break;
        case 500:
          // Server error
          console.error('Server error:', error.response.data);
          break;
        default:
          console.error('API error:', error.response.data);
      }
    } else if (error.request) {
      // Request was made but no response received
      console.error('Network error:', error.message);
    } else {
      // Something happened in setting up the request
      console.error('Request error:', error.message);
    }
    
    return Promise.reject(error);
  }
);

// Offline support - queue requests when offline
let isOnline = navigator.onLine;
const requestQueue = [];

// Listen for online/offline events
window.addEventListener('online', () => {
  isOnline = true;
  processQueuedRequests();
});

window.addEventListener('offline', () => {
  isOnline = false;
});

const processQueuedRequests = async () => {
  while (requestQueue.length > 0 && isOnline) {
    const request = requestQueue.shift();
    try {
      await api(request.config);
      if (request.resolve) request.resolve();
    } catch (error) {
      if (request.reject) request.reject(error);
    }
  }
};

// Enhanced request function with offline support
export const enhancedRequest = async (config) => {
  if (!isOnline) {
    return new Promise((resolve, reject) => {
      requestQueue.push({ config, resolve, reject });
    });
  }
  
  return api(config);
};

// API methods with enhanced offline support
export const get = (url, config = {}) => enhancedRequest({ ...config, method: 'get', url });
export const post = (url, data = {}, config = {}) => enhancedRequest({ ...config, method: 'post', url, data });
export const put = (url, data = {}, config = {}) => enhancedRequest({ ...config, method: 'put', url, data });
export const patch = (url, data = {}, config = {}) => enhancedRequest({ ...config, method: 'patch', url, data });
export const del = (url, config = {}) => enhancedRequest({ ...config, method: 'delete', url });

// File upload method
export const uploadFile = (url, formData, config = {}) => {
  return enhancedRequest({
    ...config,
    method: 'post',
    url,
    data: formData,
    headers: {
      'Content-Type': 'multipart/form-data',
      ...config.headers,
    },
  });
};

// Health check
export const healthCheck = () => get('/health');

export default api;
