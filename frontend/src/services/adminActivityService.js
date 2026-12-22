import axios from 'axios';

const API_URL = '/api/admin/activities';

const getAuthHeaders = () => {
  const token = localStorage.getItem('token');
  return {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  };
};

const listActivities = async () => {
  const response = await axios.get(API_URL, getAuthHeaders());
  return response.data;
};

const createActivity = async (payload) => {
  const response = await axios.post(API_URL, payload, getAuthHeaders());
  return response.data;
};

const updateActivity = async (id, payload) => {
  const response = await axios.put(`${API_URL}/${id}`, payload, getAuthHeaders());
  return response.data;
};

const deactivateActivity = async (id) => {
  const response = await axios.delete(`${API_URL}/${id}`, getAuthHeaders());
  return response.data;
};

const adminActivityService = {
  listActivities,
  createActivity,
  updateActivity,
  deactivateActivity,
};

export default adminActivityService;
