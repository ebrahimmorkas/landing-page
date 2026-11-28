import { createContext, useContext } from 'react';

/**
 * The public website's data, loaded once by SiteApp (GET /api/site/public):
 * { layout, companySettings, pageContent }
 *   layout.navigation - { navbar, sidebar, footer } link lists
 *   companySettings   - public company details, or null
 *   pageContent       - { [nodeId]: data } the vendor's section content
 */
export const SiteContext = createContext(null);

export const useSite = () => useContext(SiteContext);
