import { api } from '../../../utils/apiClient';

const BASE = '/banners';

// Where each kind of banner media is uploaded (Backend constants/mediaConstants.js).
// The multipart field name is the media type itself ('image' / 'video').
export const BANNER_MEDIA_TYPES = Object.freeze({ IMAGE: 'image', VIDEO: 'video' });
const MEDIA_MODULES = Object.freeze({
  [BANNER_MEDIA_TYPES.IMAGE]: 'bannerImage',
  [BANNER_MEDIA_TYPES.VIDEO]: 'bannerVideo',
});

const toQuery = (params) => {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') search.set(key, value);
  });
  const text = search.toString();
  return text ? `?${text}` : '';
};

/** Every call of the Banners admin module (Backend/routes/bannerRoutes.js + its media uploads). */
export const bannerApi = {
  /** { usedCount, activeCount, allowedCount, titleCharsAllowed, isVideoAllowed, videoCount, videosAllowed,
   *    image: { maxSizeMB, allowedFormats }, video: {...} | null, defaultBanner, showBanners } */
  getSummary: (options) => api.get(`${BASE}/summary`, options),
  /** { banners, pagination } - one page, precedence order; each banner has media { url, ... } and isVideoBlocked */
  list: ({ page, limit, status, search }, options) => api.get(`${BASE}${toQuery({ page, limit, status, search })}`, options),
  get: (id) => api.get(`${BASE}/${id}`),
  lookup: ({ search, excludeId }, options) => api.get(`${BASE}/lookup${toQuery({ search, excludeId })}`, options),
  previewPrecedence: ({ precedence, bannerId }) => api.get(`${BASE}/precedence-preview${toQuery({ precedence, bannerId })}`),
  create: (data) => api.post(BASE, data),
  update: (id, data) => api.put(`${BASE}/${id}`, data),
  makeDefault: (id) => api.patch(`${BASE}/${id}/default`),
  changeStatus: (id, status) => api.patch(`${BASE}/${id}/status`, { status }),
  changePrecedence: (id, precedence) => api.patch(`${BASE}/${id}/precedence`, { precedence }),
  remove: (id, newDefaultId) => api.delete(`${BASE}/${id}${toQuery({ newDefaultId })}`),

  /** New upload -> { _id, url, ... }. options: { onProgress, signal } */
  uploadMedia: (mediaType, file, options) => api.upload(`/media/${mediaType}/${MEDIA_MODULES[mediaType]}`, mediaType, file, options),
  /** Swaps the file of an existing upload (same id, same type). */
  replaceMedia: (mediaType, mediaId, file, options) =>
    api.upload(`/media/${mediaType}/${MEDIA_MODULES[mediaType]}/${mediaId}`, mediaType, file, { ...options, method: 'PUT' }),
};
