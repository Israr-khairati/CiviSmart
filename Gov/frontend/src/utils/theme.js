import { flushSync } from 'react-dom';
import { useCallback, useEffect, useState } from 'react';
import { prefersReducedMotion } from './motion';

const THEME_KEY = 'civismart-theme';
const THEME_EVENT = 'civismart-theme-change';

const currentTheme = () =>
  document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  try {
    window.localStorage.setItem(THEME_KEY, theme);
  } catch (_err) {
    // The theme still applies for this visit
  }
  window.dispatchEvent(new Event(THEME_EVENT));
}

export function useTheme() {
  const [theme, setTheme] = useState(currentTheme);

  useEffect(() => {
    const sync = () => setTheme(currentTheme());
    window.addEventListener(THEME_EVENT, sync);
    return () => window.removeEventListener(THEME_EVENT, sync);
  }, []);

  const toggleTheme = useCallback((originElement) => {
    const next = currentTheme() === 'dark' ? 'light' : 'dark';
    if (!document.startViewTransition || prefersReducedMotion() || !originElement) {
      applyTheme(next);
      return;
    }

    const rect = originElement.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const radius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );

    document
      .startViewTransition(() => flushSync(() => applyTheme(next)))
      .ready.then(() => {
        document.documentElement.animate(
          { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
          {
            duration: 620,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            pseudoElement: '::view-transition-new(root)',
          }
        );
      })
      .catch(() => {});
  }, []);

  return { theme, toggleTheme };
}
