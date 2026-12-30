import React, { useEffect, useRef, useState } from 'react';
import { canObserve, prefersReducedMotion } from '../../utils/motion';

/** Fades content up the first time it scrolls into view. */
const Reveal = ({ as: Tag = 'div', delay = 0, className = '', style, children, ...rest }) => {
  const ref = useRef(null);
  const [pending, setPending] = useState(() => canObserve() && !prefersReducedMotion());

  useEffect(() => {
    if (!pending || !ref.current) return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        // Also reveal anything already scrolled past, e.g. after a jump to the footer
        if (entry.isIntersecting || entry.boundingClientRect.top < 0) {
          setPending(false);
          observer.disconnect();
        }
      },
      { rootMargin: '0px 0px -8% 0px' }
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [pending]);

  return (
    <Tag
      ref={ref}
      className={`cs-reveal ${pending ? 'cs-reveal-pending' : ''} ${className}`}
      style={{ '--reveal-delay': `${delay}ms`, ...style }}
      {...rest}
    >
      {children}
    </Tag>
  );
};

export default Reveal;
