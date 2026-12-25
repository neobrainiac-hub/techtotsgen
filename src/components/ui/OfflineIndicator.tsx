import React from 'react';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { MaterialIcon } from './MaterialIcon';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-24 lg:bottom-5 left-4 z-50 flex items-center gap-2 rounded-xl border border-light-warning/35 dark:border-dark-warning/35 bg-light-warning-container/85 dark:bg-dark-warning-container/80 backdrop-blur-xl px-3.5 py-2 text-label-md font-label text-light-on-warning-container dark:text-dark-on-warning-container shadow-lg"
    >
      <MaterialIcon name="wifi_off" size="sm" />
      <span>Offline mode — showing cached content.</span>
    </div>
  );
};
