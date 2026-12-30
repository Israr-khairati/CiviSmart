import React, { useEffect, useRef } from 'react';

const FOCUSABLE = 'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]';
const openDialogs = [];

/** Modal window: keeps keyboard focus inside, closes on Escape, and returns focus to where it was. */
const Dialog = ({ label, onClose, busy = false, className = 'cs-modal', style, layer, children }) => {
  const boxRef = useRef(null);
  const latest = useRef({ onClose, busy });
  latest.current = { onClose, busy };

  useEffect(() => {
    const box = boxRef.current;
    const previous = document.activeElement;
    openDialogs.push(box);
    (box.querySelector('[data-autofocus]') || box).focus();

    const onKeyDown = (event) => {
      if (openDialogs[openDialogs.length - 1] !== box) return;
      if (event.key === 'Escape') {
        if (!latest.current.busy) latest.current.onClose();
        return;
      }
      if (event.key !== 'Tab') return;
      const items = [...box.querySelectorAll(FOCUSABLE)].filter((item) => item.getClientRects().length > 0);
      const first = items[0] || box;
      const last = items[items.length - 1] || box;
      const active = document.activeElement;
      if (!box.contains(active) || (event.shiftKey ? active === first || active === box : active === last)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      openDialogs.splice(openDialogs.indexOf(box), 1);
      previous?.focus?.();
    };
  }, []);

  return (
    // Escape and the close button do the same for keyboard users
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
    <div
      className="cs-modal-overlay"
      style={layer ? { zIndex: layer } : undefined}
      onClick={(event) => event.target === event.currentTarget && !busy && onClose()}
    >
      <div ref={boxRef} className={className} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} style={style}>
        {children}
      </div>
    </div>
  );
};

export default Dialog;
