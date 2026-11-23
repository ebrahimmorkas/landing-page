// Single place every backend call goes through. Besides returning `data`, it
// spots the two responses that take over the whole screen:
//   - 500 with data.errorReference        -> Error page (ServerErrorScreen)
//   - 403 with data.accessDeniedReference -> Access Denied page (AccessDeniedScreen)
// Both references are the backend's requestId, saved on its ErrorLog /
// AccessDenied record (see Backend/utils/logger.js).

// The backend detects the vendor from the domain the page was opened on, so
// in production /api must be served from (or proxied through) that same
// domain, forwarding the Host / X-Forwarded-Host header.
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

export class ApiError extends Error {
  constructor(message, statusCode, errors = null, reference = null) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode; // 0 = the request never reached the server
    this.errors = errors; // field errors from a 400 "Validation failed"
    this.reference = reference; // error / access-denied reference, when there is one
  }
}

let serverErrorHandler = null;
export const onServerError = (handler) => {
  serverErrorHandler = handler;
};

let accessDeniedHandler = null;
export const onAccessDenied = (handler) => {
  accessDeniedHandler = handler;
};

// Tells the right screen about a 500 / 403 and returns its reference.
const reportFullPageError = (status, payload) => {
  if (status >= 500 && payload?.data?.errorReference) {
    serverErrorHandler?.({
      reference: payload.data.errorReference,
      details: payload.data.errorDetails || null,
    });
    return payload.data.errorReference;
  }
  if (status === 403 && payload?.data?.accessDeniedReference) {
    accessDeniedHandler?.({
      reference: payload.data.accessDeniedReference,
      message: payload.message || null,
    });
    return payload.data.accessDeniedReference;
  }
  return null;
};

export const apiRequest = async (path, { method = 'GET', body, headers = {}, signal } = {}) => {
  const requestHeaders = { Accept: 'application/json', ...headers };
  if (body !== undefined) requestHeaders['Content-Type'] = 'application/json';

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: requestHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      credentials: 'include',
      signal,
    });
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    throw new ApiError("Can't reach the server. Check your connection and try again.", 0);
  }

  const payload = await response.json().catch(() => null);

  if (!response.ok || payload?.success === false) {
    const message = payload?.message || `Request failed with status ${response.status}`;
    const reference = reportFullPageError(response.status, payload);
    throw new ApiError(message, response.status, payload?.errors || null, reference);
  }

  return payload?.data ?? null;
};

export const api = {
  get: (path, options) => apiRequest(path, { ...options, method: 'GET' }),
  post: (path, body, options) => apiRequest(path, { ...options, method: 'POST', body }),
  put: (path, body, options) => apiRequest(path, { ...options, method: 'PUT', body }),
  patch: (path, body, options) => apiRequest(path, { ...options, method: 'PATCH', body }),
  delete: (path, options) => apiRequest(path, { ...options, method: 'DELETE' }),
};
