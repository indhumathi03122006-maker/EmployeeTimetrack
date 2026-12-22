import { handleResponse, handleFetchError } from './apiHelper';
import axios from 'axios';

const API_URL = '/api/manager';

const getAuthHeaders = () => {
  const token = localStorage.getItem('token');
  return {
    headers: {
      Authorization: `Bearer ${token}`
    }
  };
};

const getDashboardSummary = async () => {
  const response = await axios.get(`${API_URL}/dashboard`, getAuthHeaders());
  return response.data;
};

const getTeamMembers = async () => {
  const response = await axios.get(`${API_URL}/employees`, getAuthHeaders());
  return response.data;
};

const getTeamAttendance = async (startDate, endDate) => {
  let url = `${API_URL}/attendance`;
  const params = new URLSearchParams();
  if (startDate) params.append('startDate', startDate);
  if (endDate) params.append('endDate', endDate);
  if (params.toString()) url += `?${params.toString()}`;
  
  const response = await axios.get(url, getAuthHeaders());
  return response.data;
};

const getTeamWorkSessions = async (startDate, endDate) => {
  let url = `${API_URL}/work-time`;
  const params = new URLSearchParams();
  if (startDate) params.append('startDate', startDate);
  if (endDate) params.append('endDate', endDate);
  if (params.toString()) url += `?${params.toString()}`;
  
  const response = await axios.get(url, getAuthHeaders());
  return response.data;
};

const getTeamCurrentActivity = async () => {
  const response = await axios.get(`${API_URL}/current-activity`, getAuthHeaders());
  return response.data;
};

const getLiveTeamActivities = async () => {
  const response = await axios.get(`${API_URL}/live-activity`, getAuthHeaders());
  return response.data;
};

const getTeamReports = async (startDate, endDate, employeeId) => {
  let url = `${API_URL}/reports`;
  const params = new URLSearchParams();
  if (startDate) params.append('startDate', startDate);
  if (endDate) params.append('endDate', endDate);
  if (employeeId) params.append('employeeId', employeeId);
  if (params.toString()) url += `?${params.toString()}`;
  
  const response = await axios.get(url, getAuthHeaders());
  return response.data;
};

const getTeamAppActivity = async (date, employeeId) => {
  const params = new URLSearchParams();
  if (date) params.append('date', date);
  if (employeeId) params.append('employeeId', employeeId);
  const query = params.toString() ? `?${params.toString()}` : '';
  const response = await axios.get(`${API_URL}/app-activity${query}`, getAuthHeaders());
  return response.data;
};

const getTeamAnalytics = async (year, month, employeeId) => {
  const params = new URLSearchParams();
  if (year) params.append('year', year);
  if (month) params.append('month', month);
  if (employeeId) params.append('employeeId', employeeId);
  const query = params.toString() ? `?${params.toString()}` : '';
  const response = await axios.get(`${API_URL}/team-analytics${query}`, getAuthHeaders());
  return response.data;
};

const managerService = {
  getDashboardSummary,
  getTeamMembers,
  getTeamAttendance,
  getTeamWorkSessions,
  getTeamCurrentActivity,
  getLiveTeamActivities,
  getTeamReports,
  getTeamAppActivity,
  getTeamAnalytics
};

export default managerService;
