import axios from 'axios';

const API_URL = '/api/activities';

const getAuthHeaders = () => {
  const token = localStorage.getItem('token');
  return {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  };
};

const getAvailable = async () => {
  const response = await axios.get(`${API_URL}/available`, getAuthHeaders());
  return response.data;
};

const getCurrent = async () => {
  const response = await axios.get(`${API_URL}/current`, getAuthHeaders());
  return response.data;
};

const startActivity = async (activityConfigId, reason = null) => {
  const payload = reason ? { activityConfigId, reason } : { activityConfigId };
  const response = await axios.post(`${API_URL}/start`, payload, getAuthHeaders());
  return response.data;
};

const endActivity = async () => {
  const response = await axios.post(`${API_URL}/end`, {}, getAuthHeaders());
  return response.data;
};

const activityService = {
  getAvailable,
  getCurrent,
  startActivity,
  endActivity,
};

export default activityService;
