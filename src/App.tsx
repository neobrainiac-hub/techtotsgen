/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { useEffect, useState } from 'react';
import { AppLoadingScreen } from './components/layout/AppLoadingScreen';
import { AuthProvider } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { AppRouter } from './routes/AppRouter';

const SPLASH_HOLD_MS = 1200;
const SPLASH_EXIT_MS = 380;

function useBootSplash() {
  const [phase, setPhase] = useState<'visible' | 'leaving' | 'done'>('visible');

  useEffect(() => {
    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const hold = reduceMotion ? 300 : SPLASH_HOLD_MS;
    const exit = reduceMotion ? 0 : SPLASH_EXIT_MS;

    const leaveTimer = window.setTimeout(() => setPhase('leaving'), hold);
    const doneTimer = window.setTimeout(() => setPhase('done'), hold + exit);

    return () => {
      window.clearTimeout(leaveTimer);
      window.clearTimeout(doneTimer);
    };
  }, []);

  return phase;
}

export default function App() {
  const splashPhase = useBootSplash();

  return (
    <ThemeProvider>
      <AuthProvider>
        <AppRouter />
        {splashPhase !== 'done' && <AppLoadingScreen leaving={splashPhase === 'leaving'} />}
      </AuthProvider>
    </ThemeProvider>
  );
}
