import { handleResponse, handleFetchError } from './apiHelper';

const API_BASE = import.meta.env.VITE_API_URL || '';

const getAuthHeaders = () => {
  const token = localStorage.getItem('token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

const appActivityService = {
  getAppActivities: async (dateStr) => {
    try {
      const query = dateStr ? `?date=${encodeURIComponent(dateStr)}` : '';
      const response = await fetch(`${API_BASE}/api/app-activity/my${query}`, {
        method: 'GET',
        headers: getAuthHeaders(),
      });
      return await handleResponse(response);
    } catch (error) {
      return handleFetchError(error);
    }
  },

  getMonthlySummary: async (year, month) => {
    try {
      const response = await fetch(
        `${API_BASE}/api/app-activity/my-monthly?year=${encodeURIComponent(year)}&month=${encodeURIComponent(month)}`,
        {
          method: 'GET',
          headers: getAuthHeaders(),
        }
      );
      return await handleResponse(response);
    } catch (error) {
      return handleFetchError(error);
    }
  },

  // Admin Application Classification APIs
  getClassifications: async () => {
    try {
      const response = await fetch(`${API_BASE}/api/admin/app-classifications`, {
        method: 'GET',
        headers: getAuthHeaders(),
      });
      return await handleResponse(response);
    } catch (error) {
      return handleFetchError(error);
    }
  },

  createClassification: async ({ appName, classification }) => {
    try {
      const response = await fetch(`${API_BASE}/api/admin/app-classifications`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ appName, classification }),
      });
      return await handleResponse(response);
    } catch (error) {
      return handleFetchError(error);
    }
  },

  updateClassification: async (id, { appName, classification }) => {
    try {
      const response = await fetch(`${API_BASE}/api/admin/app-classifications/${id}`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify({ appName, classification }),
      });
      return await handleResponse(response);
    } catch (error) {
      return handleFetchError(error);
    }
  },
};

export default appActivityService;
