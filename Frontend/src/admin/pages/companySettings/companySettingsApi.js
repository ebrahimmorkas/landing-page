import { api } from '../../../utils/apiClient';

const BASE = '/company-settings';
const LOGO_MODULE = 'companyLogo';

// Same values as Backend/constants/companySettingsConstants.js. Keep in sync.
export const SOCIAL_NETWORKS = Object.freeze([
  { key: 'facebook', label: 'Facebook', placeholder: 'https://facebook.com/yourpage' },
  { key: 'instagram', label: 'Instagram', placeholder: 'https://instagram.com/yourpage' },
  { key: 'x', label: 'X (Twitter)', placeholder: 'https://x.com/yourpage' },
  { key: 'linkedin', label: 'LinkedIn', placeholder: 'https://linkedin.com/company/yourpage' },
  { key: 'youtube', label: 'YouTube', placeholder: 'https://youtube.com/@yourchannel' },
]);

export const COMPANY_SETTINGS_LIMITS = Object.freeze({
  COMPANY_NAME_MAX: 150,
  ADDRESS_MAX: 300,
  OPENING_HOURS_MAX: 200,
  COPYRIGHT_MAX: 150,
  SOCIAL_LINK_MAX: 300,
});

/** Every call of the Company Settings admin module (Backend/routes/companySettingsRoutes.js + the logo upload). */
export const companySettingsApi = {
  /** { logo: { maxSizeMB, allowedFormats } } */
  getSummary: () => api.get(`${BASE}/summary`),
  /** The settings, or ApiError 404 when the vendor hasn't created them yet. */
  get: () => api.get(BASE),
  create: (data) => api.post(BASE, data),
  update: (data) => api.put(BASE, data),
  /** New logo upload -> { _id, url, ... }. options: { onProgress, signal } */
  uploadLogo: (file, options) => api.upload(`/media/image/${LOGO_MODULE}`, 'image', file, options),
};
