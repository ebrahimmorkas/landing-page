import { api } from '../../../utils/apiClient';

const BASE = '/page-content';
const IMAGE_MODULE = 'pageContentImage';

/** Every call of the Page Content admin module (Backend/routes/pageContentRoutes.js + its image uploads). */
export const pageContentApi = {
  /** { hasLayout, nodes: [{ nodeId, component, pageKey, pageTitle, hasContent, updatedAt }],
   *    image: { maxSizeMB, allowedFormats }, pages: [{ path, title }] } */
  list: () => api.get(BASE),
  /** { nodeId, component, pageKey, pageTitle, data (null = nothing saved), updatedAt } */
  get: (nodeId) => api.get(`${BASE}/${encodeURIComponent(nodeId)}`),
  save: (nodeId, component, data) => api.put(`${BASE}/${encodeURIComponent(nodeId)}`, { component, data }),
  remove: (nodeId) => api.delete(`${BASE}/${encodeURIComponent(nodeId)}`),
  /** New image upload -> { _id, url, ... }. options: { onProgress, signal } */
  uploadImage: (file, options) => api.upload(`/media/image/${IMAGE_MODULE}`, 'image', file, options),
};
