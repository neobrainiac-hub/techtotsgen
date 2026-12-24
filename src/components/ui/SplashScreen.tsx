import { useEffect, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { LoadingScreen } from './LoadingScreen';

const VISIBLE_MS = 2200;
const FADE_MS = 650;

/**
 * Immersive app launch screen. Shows once per document load, for at least a
 * moment, and stays up while a saved session is restored so the member never
 * sees the sign-in screen flash before their Home screen.
 */
export function SplashScreen() {
  const { isLoading } = useAuth();
  const [minimumElapsed, setMinimumElapsed] = useState(false);
  const [phase, setPhase] = useState<'visible' | 'leaving' | 'done'>('visible');

  useEffect(() => {
    const timer = window.setTimeout(() => setMinimumElapsed(true), VISIBLE_MS);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (phase === 'done') {
      document.body.style.overflow = '';
      return;
    }
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [phase]);

  useEffect(() => {
    if (!minimumElapsed || isLoading || phase !== 'visible') return;
    setPhase('leaving');
  }, [isLoading, minimumElapsed, phase]);

  useEffect(() => {
    if (phase !== 'leaving') return;
    const timer = window.setTimeout(() => setPhase('done'), FADE_MS);
    return () => window.clearTimeout(timer);
  }, [phase]);

  if (phase === 'done') return null;

  return (
    <div
      className={`fixed inset-0 z-[100] transition-opacity duration-700 ease-out ${
        phase === 'leaving' ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      <LoadingScreen />
    </div>
  );
}
