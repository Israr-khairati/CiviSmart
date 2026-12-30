import { useEffect, useState } from 'react';

export function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    Boolean(window.matchMedia('(prefers-reduced-motion: reduce)')?.matches)
  );
}

export const canObserve = () => typeof window !== 'undefined' && 'IntersectionObserver' in window;

/** True while the element is on screen. Always true where IntersectionObserver is missing. */
export function useInView(ref, options = {}) {
  const { once = false, rootMargin = '0px', threshold = 0 } = options;
  const [inView, setInView] = useState(() => !canObserve());

  useEffect(() => {
    if (!canObserve() || !ref.current) return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setInView(entry.isIntersecting);
        if (entry.isIntersecting && once) observer.disconnect();
      },
      { rootMargin, threshold }
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [ref, once, rootMargin, threshold]);

  return inView;
}
