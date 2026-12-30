import React, { useEffect, useRef } from 'react';

const SITE_KEY = import.meta.env.REACT_APP_TURNSTILE_SITE_KEY;
let script;

function loadTurnstile() {
  script ||= new Promise((resolve, reject) => {
    const tag = document.createElement('script');
    tag.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    tag.onload = () => resolve(window.turnstile);
    tag.onerror = reject;
    document.head.appendChild(tag);
  });
  return script;
}

/**
 * Cloudflare Turnstile check. Shows nothing until REACT_APP_TURNSTILE_SITE_KEY is set.
 * Tokens work once: change `resetKey` after each use to get a new one.
 */
const Captcha = ({ onToken, resetKey = 0 }) => {
  const boxRef = useRef(null);
  const onTokenRef = useRef(onToken);
  onTokenRef.current = onToken;

  useEffect(() => {
    if (!SITE_KEY) return undefined;
    let id;
    let active = true;
    onTokenRef.current('');
    loadTurnstile()
      .then((turnstile) => {
        if (active) {
          id = turnstile.render(boxRef.current, {
            sitekey: SITE_KEY,
            callback: (token) => onTokenRef.current(token),
            'expired-callback': () => onTokenRef.current(''),
          });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
      if (id) window.turnstile.remove(id);
    };
  }, [resetKey]);

  return SITE_KEY ? <div ref={boxRef} /> : null;
};

export default Captcha;
