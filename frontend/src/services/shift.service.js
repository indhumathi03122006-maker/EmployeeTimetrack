import axios from 'axios';

const API_URL = '/api/shifts';

const getAuthHeaders = () => {
  const token = localStorage.getItem('token');
  return {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  };
};

const getShifts = async () => {
  const response = await axios.get(API_URL, getAuthHeaders());
  return response.data;
};

const createShift = async (data) => {
  const response = await axios.post(API_URL, data, getAuthHeaders());
  return response.data;
};

const updateShift = async (id, data) => {
  const response = await axios.put(`${API_URL}/${id}`, data, getAuthHeaders());
  return response.data;
};

const deleteShift = async (id) => {
  const response = await axios.delete(`${API_URL}/${id}`, getAuthHeaders());
  return response.data;
};

const getAssignedEmployees = async (shiftId) => {
  const response = await axios.get(`${API_URL}/${shiftId}/employees`, getAuthHeaders());
  return response.data;
};

const assignEmployees = async (shiftId, employeeIds) => {
  const response = await axios.put(
    `${API_URL}/${shiftId}/assign`,
    { employeeIds },
    getAuthHeaders()
  );
  return response.data;
};

const shiftService = {
  getShifts,
  createShift,
  updateShift,
  deleteShift,
  getAssignedEmployees,
  assignEmployees,
};

export default shiftService;
