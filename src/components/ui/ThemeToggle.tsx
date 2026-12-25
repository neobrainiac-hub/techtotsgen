import { useTheme } from '../../contexts/ThemeContext';
import { Button } from './Button';
import { MaterialIcon } from './MaterialIcon';

interface ThemeToggleProps {
  showLabel?: boolean;
  prominent?: boolean;
  className?: string;
}

export function ThemeToggle({
  showLabel = false,
  prominent = false,
  className = '',
}: ThemeToggleProps) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <Button
      variant={showLabel || prominent ? 'secondary' : 'icon'}
      size="sm"
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className={className}
    >
      <MaterialIcon name={isDark ? 'light_mode' : 'dark_mode'} size="md" />
      {showLabel && <span>{isDark ? 'Light mode' : 'Dark mode'}</span>}
    </Button>
  );
}
