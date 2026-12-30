import React, { useRef } from 'react';
import { prefersReducedMotion } from '../../utils/motion';

/** Lets a primary button lean slightly towards a mouse pointer. Does nothing on touch. */
const Magnetic = ({ children, strength = 0.22 }) => {
  const ref = useRef(null);

  const handleMove = (e) => {
    if (e.pointerType !== 'mouse' || prefersReducedMotion()) return;
    const rect = ref.current.getBoundingClientRect();
    const x = (e.clientX - rect.left - rect.width / 2) * strength;
    const y = (e.clientY - rect.top - rect.height / 2) * strength;
    ref.current.style.transform = `translate(${x}px, ${y}px)`;
  };

  return (
    <span
      ref={ref}
      className="cs-magnetic"
      onPointerMove={handleMove}
      onPointerLeave={() => {
        ref.current.style.transform = '';
      }}
    >
      {children}
    </span>
  );
};

export default Magnetic;
