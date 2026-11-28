import { lazy } from 'react';
import { COMPONENT_KEYS } from './siteConstants';
import Navbar from './components/Navbar';
import Sidebar from './components/Sidebar';
import Hero from './components/Hero';
import Card from './components/Card';
import Footer from './components/Footer';

/**
 * Layout component name (node.component) -> React component. Each gets
 * { node, content } where content = the vendor's Page Content for the node
 * (or undefined). To add a component: build it in ./components, add it here,
 * and to Backend/constants/layoutConstants.js (LAYOUT_COMPONENTS).
 *
 * The ones only some layouts use are loaded when a page first needs them.
 */
export const COMPONENT_REGISTRY = Object.freeze({
  [COMPONENT_KEYS.NAVBAR]: Navbar,
  [COMPONENT_KEYS.SIDEBAR]: Sidebar,
  [COMPONENT_KEYS.HERO]: Hero,
  [COMPONENT_KEYS.CARD]: Card,
  [COMPONENT_KEYS.FOOTER]: Footer,
  [COMPONENT_KEYS.CONTACT_DETAILS]: lazy(() => import('./components/ContactDetails')),
  [COMPONENT_KEYS.BANNER_SLIDER]: lazy(() => import('./components/BannerSlider')),
  [COMPONENT_KEYS.ANNOUNCEMENT_BAR]: lazy(() => import('./components/AnnouncementBar')),
});
