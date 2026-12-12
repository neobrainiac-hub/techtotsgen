import type { NavItem } from '../../types/domain';

export const APP_NAV_ITEMS: NavItem[] = [
  // Primary 6
  { id: 'home', label: 'Home', path: '/home', icon: 'home', group: 'primary' },
  { id: 'discover', label: 'Discover', path: '/discover', icon: 'explore', group: 'primary' },
  { id: 'watch', label: 'Watch', path: '/watch', icon: 'play_circle', group: 'primary' },
  { id: 'messages', label: 'Messages', path: '/messages', icon: 'chat', group: 'primary' },
  { id: 'communities', label: 'Communities', path: '/communities', icon: 'groups', group: 'primary' },
  { id: 'live', label: 'Live', path: '/live', icon: 'videocam', group: 'primary' },

  // Explore More 5
  { id: 'arcade', label: 'Arcade', path: '/arcade', icon: 'sports_esports', group: 'explore' },
  { id: 'bible', label: 'Bible', path: '/bible', icon: 'menu_book', group: 'explore' },
  { id: 'projects', label: 'Projects', path: '/projects', icon: 'folder_shared', group: 'explore' },
  { id: 'events', label: 'Events', path: '/events', icon: 'event', group: 'explore' },
  { id: 'resources', label: 'Resources', path: '/resources', icon: 'library_books', group: 'explore' },

  // Account 3
  { id: 'profile', label: 'Profile', path: '/profile', icon: 'person', group: 'account' },
  { id: 'settings', label: 'Settings', path: '/settings', icon: 'settings', group: 'account' },
  { id: 'support', label: 'Support', path: '/support', icon: 'help', group: 'account' },
];
