import React from 'react';

/** Map pin with a tick: a reported place that has been fixed. */
const BrandMark = ({ size = 28 }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true" style={{ flexShrink: 0 }}>
    <rect width="32" height="32" rx="9" fill="var(--peacock-900)" stroke="rgba(255,255,255,0.14)" />
    <circle cx="16" cy="12.6" r="6.6" fill="var(--marigold)" />
    <path d="M16 27 10.4 16h11.2z" fill="var(--marigold)" />
    <path
      d="m12.9 12.7 2.3 2.3 4-4.3"
      stroke="var(--peacock-900)"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export default BrandMark;
