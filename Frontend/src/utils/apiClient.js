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

// A 401 means the 15-minute access token expired: the session is renewed once
// with the refresh-token cookie and the request retried. These paths never
// trigger a renewal (they are the login/session endpoints themselves).
const NO_RENEW_PATHS = new Set(['/auth/login', '/auth/register', '/auth/refresh-token', '/auth/logout']);

// Every request that gets a 401 at the same time waits for ONE renewal.
let renewPromise = null;
const renewSession = () => {
  if (!renewPromise) {
    renewPromise = fetch(`${API_BASE_URL}/auth/refresh-token`, {
      method: 'POST',
      headers: { Accept: 'application/json' },
      credentials: 'include',
    })
      .then((response) => response.ok)
      .catch(() => false)
      .finally(() => {
        renewPromise = null;
      });
  }
  return renewPromise;
};

// Called when the session can't be renewed (logged out / expired), so the
// app can show the login page.
let unauthorizedHandler = null;
export const onUnauthorized = (handler) => {
  unauthorizedHandler = handler;
};

export const apiRequest = async (path, options = {}) => {
  const send = options.formData ? sendFormData : sendRequest;
  try {
    return await send(path, options);
  } catch (err) {
    if (!(err instanceof ApiError) || err.statusCode !== 401 || NO_RENEW_PATHS.has(path) || options.skipSessionRenewal) {
      throw err;
    }
    if (await renewSession()) return send(path, options);
    unauthorizedHandler?.();
    throw err;
  }
};

// Same response handling as sendRequest, for the parsed body of any response.
const toResult = (status, payload) => {
  if (status < 200 || status >= 300 || payload?.success === false) {
    const message = payload?.message || `Request failed with status ${status}`;
    const reference = reportFullPageError(status, payload);
    throw new ApiError(message, status, payload?.errors || null, reference);
  }
  return payload?.data ?? null;
};

// Multipart upload (files). Uses XMLHttpRequest because fetch can't report
// upload progress: onProgress(percent 0-100) is called while the file is sent.
const sendFormData = (path, { method = 'POST', formData, signal, onProgress } = {}) =>
  new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('The upload was cancelled.', 'AbortError'));
      return;
    }
    const xhr = new XMLHttpRequest();
    xhr.open(method, `${API_BASE_URL}${path}`);
    xhr.withCredentials = true;
    xhr.setRequestHeader('Accept', 'application/json');
    xhr.responseType = 'json';

    const abort = () => xhr.abort();
    signal?.addEventListener('abort', abort, { once: true });
    const cleanUp = () => signal?.removeEventListener('abort', abort);

    if (onProgress) {
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
      };
    }
    xhr.onload = () => {
      cleanUp();
      try {
        resolve(toResult(xhr.status, xhr.response));
      } catch (err) {
        reject(err);
      }
    };
    xhr.onerror = () => {
      cleanUp();
      reject(new ApiError("Can't reach the server. Check your connection and try again.", 0));
    };
    xhr.onabort = () => {
      cleanUp();
      reject(new DOMException('The upload was cancelled.', 'AbortError'));
    };
    xhr.send(formData);
  });

const sendRequest = async (path, { method = 'GET', body, headers = {}, signal } = {}) => {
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
  /**
   * Uploads one file as multipart/form-data under `field`.
   * options: { method ('POST' | 'PUT'), onProgress(percent), signal }
   */
  upload: (path, field, file, options = {}) => {
    const formData = new FormData();
    formData.append(field, file);
    return apiRequest(path, { ...options, method: options.method || 'POST', formData });
  },
};
