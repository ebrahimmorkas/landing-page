// Same values as the backend (Backend/constants/*). Keep them in sync.

// constants/moduleConstants.js -> MODULES[*].code
export const MODULE_CODES = Object.freeze({
  COMPANY_SETTINGS: 'COMPANY_SETTINGS',
  ROLE_MASTER: 'ROLE_MASTER',
  USERS: 'USERS',
  ANNOUNCEMENTS: 'ANNOUNCEMENTS',
  BANNERS: 'BANNERS',
  PAGE_CONTENT: 'PAGE_CONTENT',
});

// constants/moduleConstants.js -> ACTIONS
export const ACTIONS = Object.freeze({
  VIEW: 'view',
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
});

// constants/statusConstants.js -> STATUS (deleted records never reach the frontend)
export const STATUS = Object.freeze({
  ACTIVE: 'A',
  INACTIVE: 'I',
});

// constants/authConstants.js -> USER_ROLES
export const USER_ROLES = Object.freeze({
  VENDOR: 'vendor',
  USER: 'user',
});

export const ADMIN_BASE_PATH = '/admin';
export const ADMIN_LOGIN_PATH = '/admin/login';
