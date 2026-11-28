import { lazy } from 'react';
import { MODULE_CODES } from './constants';

// Admin-panel modules that have a page. A module shows in the menu only when
// GET /api/auth/me gives the user `view` on it - and /me only lists modules
// whose feature is ON in both WebsiteMaster and CompanyMaster.
// Each page is lazy-loaded (its code downloads the first time it opens).
// To add a module: build its page, then add an entry here.
export const ADMIN_MODULES = [
  {
    code: MODULE_CODES.COMPANY_SETTINGS,
    path: 'company-settings',
    label: 'Company Settings',
    icon: '🏢',
    Page: lazy(() => import('./pages/companySettings/CompanySettingsPage')),
  },
  {
    code: MODULE_CODES.PAGE_CONTENT,
    path: 'page-content',
    label: 'Page Content',
    icon: '📝',
    Page: lazy(() => import('./pages/pageContent/PageContentPage')),
  },
  {
    code: MODULE_CODES.ANNOUNCEMENTS,
    path: 'announcements',
    label: 'Announcements',
    icon: '📢',
    Page: lazy(() => import('./pages/announcements/AnnouncementsPage')),
  },
  {
    code: MODULE_CODES.BANNERS,
    path: 'banners',
    label: 'Banners',
    icon: '🖼️',
    Page: lazy(() => import('./pages/banners/BannersPage')),
  },
];
