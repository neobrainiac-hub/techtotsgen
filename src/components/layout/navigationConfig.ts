export type DestinationId = 'home' | 'explore' | 'chats' | 'learning' | 'profile';

export interface DestinationSection {
  label: string;
  path: string;
}

export interface NavDestination {
  id: DestinationId;
  label: string;
  path: string;
  icon: string;
  /** Route prefixes that mark this destination as the active one. */
  prefixes: string[];
  /** Section links revealed in the expanded desktop rail. */
  sections: DestinationSection[];
  /** Renders the unread-message indicator on this destination. */
  tracksUnreadMessages?: boolean;
}

/**
 * The five permanent destinations of the authenticated application.
 * They are the only entries in the desktop rail, the mobile bottom bar and the
 * global account menu. Everything else is reached through a destination's own
 * sections, so no hamburger drawer is needed anywhere.
 */
export const NAV_DESTINATIONS: NavDestination[] = [
  {
    id: 'home',
    label: 'Home',
    path: '/home',
    icon: 'home',
    prefixes: ['/home', '/posts', '/stories'],
    sections: [],
  },
  {
    id: 'explore',
    label: 'Explore',
    path: '/explore',
    icon: 'explore',
    prefixes: ['/explore'],
    sections: [
      { label: 'People', path: '/explore/people' },
      { label: 'Communities', path: '/explore/communities' },
      { label: 'Projects', path: '/explore/projects' },
      { label: 'Resources', path: '/explore/resources' },
      { label: 'Trending', path: '/explore/trending' },
    ],
  },
  {
    id: 'chats',
    label: 'Chats',
    path: '/chats',
    icon: 'chat',
    prefixes: ['/chats'],
    tracksUnreadMessages: true,
    sections: [
      { label: 'Direct messages', path: '/chats?tab=direct' },
      { label: 'Group conversations', path: '/chats?tab=groups' },
      { label: 'Message requests', path: '/chats?tab=requests' },
    ],
  },
  {
    id: 'learning',
    label: 'Learning',
    path: '/learning',
    icon: 'school',
    prefixes: ['/learning'],
    sections: [
      { label: 'Courses & classes', path: '/learning/courses' },
      { label: 'Live & recordings', path: '/learning/live' },
      { label: 'Games', path: '/learning/games' },
      { label: 'Reading & plans', path: '/learning/reading' },
      { label: 'Events', path: '/learning/events' },
      { label: 'Progress', path: '/learning/progress' },
      { label: 'Achievements', path: '/learning/achievements' },
    ],
  },
  {
    id: 'profile',
    label: 'Profile',
    path: '/profile',
    icon: 'person',
    prefixes: ['/profile'],
    sections: [
      { label: 'Activity', path: '/profile' },
      { label: 'Saved', path: '/profile/saved' },
      { label: 'Achievements', path: '/profile/achievements' },
      { label: 'Settings', path: '/profile/settings' },
      { label: 'Help & support', path: '/profile/help' },
    ],
  },
];

/** Destinations that appear in the compact mobile bottom bar, in order. */
export const MOBILE_NAV_DESTINATIONS = NAV_DESTINATIONS;

/** Utility links anchored to the lower section of the desktop rail. */
export const UTILITY_NAV_LINKS: DestinationSection[] = [
  { label: 'Settings', path: '/profile/settings' },
  { label: 'Help & support', path: '/profile/help' },
];

/** Resolves which destination owns the current pathname. */
export function resolveActiveDestination(pathname: string): DestinationId | null {
  const match = NAV_DESTINATIONS.find((destination) =>
    destination.prefixes.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
    ),
  );
  return match?.id ?? null;
}
