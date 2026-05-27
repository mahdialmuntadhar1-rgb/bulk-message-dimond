import axios from 'axios';

const api = axios.create({ baseURL: '/api' });

export const uploadCSV = (file) => {
  const fd = new FormData();
  fd.append('file', file);
  return api.post('/upload/csv', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
};

export const getCampaigns = () => api.get('/campaigns');
export const getCampaign = (id) => api.get(`/campaigns/${id}`);
export const getCampaignStats = (id) => api.get(`/campaigns/${id}/stats`);
export const getCampaignLogs = (id) => api.get(`/campaigns/${id}/logs`);
export const createCampaign = (data) => api.post('/campaigns', data);
export const pauseCampaign = (id) => api.patch(`/campaigns/${id}/pause`);
export const resumeCampaign = (id) => api.patch(`/campaigns/${id}/resume`);
export const stopCampaign = (id) => api.patch(`/campaigns/${id}/stop`);
export const retryFailed = (id) => api.post(`/campaigns/${id}/retry-failed`);

export const getContacts = (params) => api.get('/contacts', { params });
export const getGovernorates = () => api.get('/contacts/governorates');
export const getCategories = () => api.get('/contacts/categories');

export default api;
