import React from 'react';

const TONES = {
  Pending: 'warning',
  'In Progress': 'info',
  Resolved: 'positive',
  High: 'danger',
  Medium: 'warning',
};

/** Coloured tag for a status or priority. `tone` sets the colour when the label is translated. */
export const StatusTag = ({ label, tone }) => {
  const key = tone || label;
  const colour = TONES[key];
  const style = colour && {
    '--tag-ink': `var(--${colour})`,
    '--tag-bg': `var(--${colour}-bg)`,
    '--tag-border': `var(--${colour}-border)`,
  };

  return (
    <span className={`cs-tag ${key === 'In Progress' ? 'is-live' : ''}`} style={style || undefined}>
      <i aria-hidden="true" />
      {label}
    </span>
  );
};

export const CategoryLabel = ({ category }) => <span className="cs-tag">{category}</span>;
