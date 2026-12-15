import type { NavItem } from '../../types/domain';

export const APP_NAV_ITEMS: NavItem[] = [
  // Primary 6
  { id: 'home', label: 'Home', path: '/home', icon: 'home', group: 'primary', mobilePrimary: true },
  { id: 'discover', label: 'Discover', path: '/discover', icon: 'explore', group: 'primary', mobilePrimary: true },
  { id: 'watch', label: 'Watch', path: '/watch', icon: 'play_circle', group: 'primary', mobilePrimary: true },
  { id: 'messages', label: 'Messages', path: '/messages', icon: 'chat', group: 'primary', mobilePrimary: true },
  { id: 'communities', label: 'Communities', path: '/communities', icon: 'groups', group: 'primary' },
  { id: 'live', label: 'Live', path: '/live', icon: 'videocam', group: 'primary' },

  // Explore More 5
  { id: 'arcade', label: 'Arcade', path: '/arcade', icon: 'sports_esports', group: 'explore' },
  { id: 'bible', label: 'Bible', path: '/bible', icon: 'menu_book', group: 'explore' },
  { id: 'projects', label: 'Projects', path: '/projects', icon: 'folder_shared', group: 'explore' },
  { id: 'events', label: 'Events', path: '/events', icon: 'event', group: 'explore' },
  { id: 'resources', label: 'Resources', path: '/resources', icon: 'library_books', group: 'explore' },

  // Account 3
  { id: 'profile', label: 'Profile', path: '/profile', icon: 'person', group: 'account', mobilePrimary: true },
  { id: 'settings', label: 'Settings', path: '/settings', icon: 'settings', group: 'account' },
  { id: 'support', label: 'Support', path: '/support', icon: 'help', group: 'account' },
];

/**
 * The five destinations in the compact authenticated mobile navigation bar,
 * in on-screen order: Home, Discover, Watch, Messages, Profile.
 * Every other module stays reachable from the secondary navigation drawer.
 */
export const MOBILE_PRIMARY_NAV_ITEMS: NavItem[] = APP_NAV_ITEMS.filter(
  (item) => item.mobilePrimary,
);
