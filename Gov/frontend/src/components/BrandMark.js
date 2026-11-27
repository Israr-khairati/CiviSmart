import React from 'react';

const BrandMark = ({ size = 24 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    style={{ flexShrink: 0 }}
  >
    <rect
      x="2"
      y="2"
      width="20"
      height="20"
      rx="5"
      fill="var(--accent)"
    />
    <path
      d="M7 15.5L11.5 11L14.5 14L17.5 9.5"
      stroke="#ffffff"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <circle cx="17.5" cy="9.5" r="1.5" fill="#ffffff" />
    <path
      d="M7 8.5H12"
      stroke="#ffffff"
      strokeWidth="1.75"
      strokeLinecap="round"
      opacity="0.7"
    />
  </svg>
);

export default BrandMark;
