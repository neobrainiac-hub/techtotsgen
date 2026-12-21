/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { SplashScreen } from './components/ui/SplashScreen';
import { AuthProvider } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { AppRouter } from './routes/AppRouter';

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <SplashScreen />
        <AppRouter />
      </AuthProvider>
    </ThemeProvider>
  );
}
