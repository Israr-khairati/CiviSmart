import React from 'react';

const STATUS_MAP = {
  Pending: {
    color: 'var(--warning)',
    bg: 'var(--warning-bg)',
    border: 'var(--warning-border)',
  },
  'In Progress': {
    color: 'var(--info)',
    bg: 'var(--info-bg)',
    border: 'var(--info-border)',
  },
  Resolved: {
    color: 'var(--positive)',
    bg: 'var(--positive-bg)',
    border: 'var(--positive-border)',
  },
  High: {
    color: 'var(--danger)',
    bg: 'var(--danger-bg)',
    border: 'var(--danger-border)',
  },
  Medium: {
    color: 'var(--warning)',
    bg: 'var(--warning-bg)',
    border: 'var(--warning-border)',
  },
  Low: {
    color: 'var(--text-secondary)',
    bg: 'var(--bg-raised)',
    border: 'var(--border-strong)',
  },
};

export const StatusTag = ({ label, tone }) => {
  const style = STATUS_MAP[tone || label] || {
    color: 'var(--text-secondary)',
    bg: 'var(--bg-raised)',
    border: 'var(--border)',
  };

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
        padding: '3px 8px',
        borderRadius: 'var(--radius-sm)',
        fontSize: '12px',
        fontWeight: 500,
        lineHeight: '16px',
        color: style.color,
        backgroundColor: style.bg,
        border: `1px solid ${style.border}`,
        whiteSpace: 'nowrap',
      }}
    >
      <span
        aria-hidden="true"
        style={{
          width: '6px',
          height: '6px',
          borderRadius: '50%',
          backgroundColor: style.color,
          flexShrink: 0,
        }}
      />
      {label}
    </span>
  );
};

export const CategoryLabel = ({ category }) => (
  <span
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      padding: '3px 8px',
      borderRadius: 'var(--radius-sm)',
      fontSize: '12px',
      fontWeight: 500,
      lineHeight: '16px',
      color: 'var(--text-secondary)',
      backgroundColor: 'var(--bg-raised)',
      border: '1px solid var(--border)',
      whiteSpace: 'nowrap',
    }}
  >
    {category}
  </span>
);
