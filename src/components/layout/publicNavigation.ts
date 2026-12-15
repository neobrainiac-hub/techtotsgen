/**
 * Public landing page navigation. Kept beside the workspace navigation so the
 * public sticky bar and the desktop header read the same labels and targets.
 */
export interface PublicNavItem {
  id: string;
  label: string;
  /** In-page section anchor on the landing page, or an app route for account actions. */
  href: string;
  icon: string;
  kind: 'section' | 'account';
}

export const PUBLIC_MOBILE_NAV_ITEMS: PublicNavItem[] = [
  { id: 'home', label: 'Home', href: '#top', icon: 'home', kind: 'section' },
  { id: 'platform', label: 'Platform', href: '#overview', icon: 'hub', kind: 'section' },
  { id: 'modules', label: 'Modules', href: '#modules', icon: 'apps', kind: 'section' },
  { id: 'events', label: 'Events', href: '#events', icon: 'event', kind: 'section' },
  { id: 'signin', label: 'Sign in', href: '/auth/signin', icon: 'login', kind: 'account' },
];
