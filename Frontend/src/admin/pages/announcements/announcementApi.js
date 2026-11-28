import { api } from '../../../utils/apiClient';

const BASE = '/announcements';

const toQuery = (params) => {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') search.set(key, value);
  });
  const text = search.toString();
  return text ? `?${text}` : '';
};

/** Every call of the Announcements admin module (Backend/routes/announcementRoutes.js). */
export const announcementApi = {
  /** { usedCount, activeCount, allowedCount, titleCharsAllowed, contentCharsAllowed, defaultAnnouncement, showAnnouncements } */
  getSummary: (options) => api.get(`${BASE}/summary`, options),
  /** { announcements, pagination } - one page, precedence order */
  list: ({ page, limit, status, search }, options) => api.get(`${BASE}${toQuery({ page, limit, status, search })}`, options),
  get: (id) => api.get(`${BASE}/${id}`),
  /** Up to 20 { _id, title, startDate, status, precedence } - for "choose the new default" */
  lookup: ({ search, excludeId }, options) => api.get(`${BASE}/lookup${toQuery({ search, excludeId })}`, options),
  /** { precedence (clamped), currentPrecedence, isTaken, shiftCount } */
  previewPrecedence: ({ precedence, announcementId }) =>
    api.get(`${BASE}/precedence-preview${toQuery({ precedence, announcementId })}`),
  create: (data) => api.post(BASE, data),
  update: (id, data) => api.put(`${BASE}/${id}`, data),
  makeDefault: (id) => api.patch(`${BASE}/${id}/default`),
  changeStatus: (id, status) => api.patch(`${BASE}/${id}/status`, { status }),
  changePrecedence: (id, precedence) => api.patch(`${BASE}/${id}/precedence`, { precedence }),
  remove: (id, newDefaultId) => api.delete(`${BASE}/${id}${toQuery({ newDefaultId })}`),
};
