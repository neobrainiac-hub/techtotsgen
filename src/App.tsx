/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { DailyVerseReminder } from './components/DailyVerseReminder';
import { SplashScreen } from './components/ui/SplashScreen';
import { AuthProvider } from './contexts/AuthContext';
import { NotificationCenterProvider } from './contexts/NotificationCenterContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { AppRouter } from './routes/AppRouter';

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <NotificationCenterProvider>
          <DailyVerseReminder />
          <SplashScreen />
          <AppRouter />
        </NotificationCenterProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
