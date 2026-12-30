import React, { useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '../../utils/motion';

/** Animates from the previous value to the new one. */
const CountUp = ({ value = 0, suffix = '', duration = 900 }) => {
  const [display, setDisplay] = useState(() => (prefersReducedMotion() ? value : 0));
  const shownRef = useRef(display);

  useEffect(() => {
    const from = shownRef.current;
    if (prefersReducedMotion() || from === value) {
      shownRef.current = value;
      setDisplay(value);
      return undefined;
    }
    let frame;
    let start;
    const tick = (now) => {
      if (start === undefined) start = now;
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - (1 - progress) ** 4;
      shownRef.current = Math.round(from + (value - from) * eased);
      setDisplay(shownRef.current);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    // Background tabs pause animation frames; make sure the real number still lands
    const settle = setTimeout(() => {
      shownRef.current = value;
      setDisplay(value);
    }, duration + 200);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(settle);
    };
  }, [value, duration]);

  return (
    <>
      <span aria-hidden="true">{display}{suffix}</span>
      <span className="sr-only">{value}{suffix}</span>
    </>
  );
};

export default CountUp;
