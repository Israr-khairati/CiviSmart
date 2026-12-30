import React, { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

const AUTH_PATHS = ['/login', '/register'];
const PAGE_TITLES = {
  '/login': 'nav_login',
  '/register': 'nav_join',
  '/privacy': 'footer_privacy_policy',
  '/terms': 'footer_terms',
  '/dashboard': 'citizen_dashboard',
  '/security': 'sec_title',
  '/officer-dashboard': 'title_officer',
  '/admin-dashboard': 'title_admin',
  '/admin-portal': 'title_admin',
};
const PUBLIC_PATHS = ['/', '/login', '/register', '/privacy', '/terms'];

function setHeadTag(selector, create, update) {
  const tag = document.head.querySelector(selector) || document.head.appendChild(create());
  update(tag);
}

/** Give each page its own title and address, and keep private pages out of search results. */
function updateHead(pathname, title) {
  document.title = title;
  setHeadTag(
    'link[rel="canonical"]',
    () => Object.assign(document.createElement('link'), { rel: 'canonical' }),
    (tag) => (tag.href = window.location.origin + pathname)
  );
  setHeadTag(
    'meta[name="robots"]',
    () => Object.assign(document.createElement('meta'), { name: 'robots' }),
    (tag) => (tag.content = PUBLIC_PATHS.includes(pathname) ? 'index, follow' : 'noindex')
  );
}

/** Wipes a band across the screen on navigation and starts the new page at the top. */
const RouteTransition = () => {
  const { t, i18n } = useTranslation();
  const { pathname } = useLocation();

  useEffect(() => {
    const key = PAGE_TITLES[pathname];
    updateHead(pathname, key ? `${t(key)} | CiviSmart` : t('title_home'));
  }, [pathname, t, i18n.language]);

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
