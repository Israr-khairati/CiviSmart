import React, { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';

const AUTH_PATHS = ['/login', '/register'];

/** Wipes a band across the screen on navigation and starts the new page at the top. */
const RouteTransition = () => {
  const { pathname } = useLocation();
  const previous = useRef(pathname);
  const [wipe, setWipe] = useState(0);

  useEffect(() => {
    const from = previous.current;
    if (from === pathname) return;
    previous.current = pathname;
    window.scrollTo(0, 0);
    // Signing in and registering share one screen, so switching between them needs no wipe
    if (!(AUTH_PATHS.includes(from) && AUTH_PATHS.includes(pathname))) setWipe((n) => n + 1);
  }, [pathname]);

  return wipe > 0 ? <div key={wipe} className="cs-wipe" aria-hidden="true" /> : null;
};

export default RouteTransition;
