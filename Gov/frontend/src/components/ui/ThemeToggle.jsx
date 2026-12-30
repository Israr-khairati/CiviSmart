import React, { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../utils/theme';

const ThemeToggle = () => {
  const { t } = useTranslation();
  const { theme, toggleTheme } = useTheme();
  const ref = useRef(null);
  const isDark = theme === 'dark';

  return (
    <button
      ref={ref}
      type="button"
      className="cs-theme-toggle"
      onClick={() => toggleTheme(ref.current)}
      aria-label={isDark ? t('theme_to_light') : t('theme_to_dark')}
      title={isDark ? t('theme_to_light') : t('theme_to_dark')}
    >
      <span key={theme} className="cs-theme-toggle-icon">
        {isDark ? <Sun size={17} strokeWidth={1.8} /> : <Moon size={17} strokeWidth={1.8} />}
      </span>
    </button>
  );
};

export default ThemeToggle;
