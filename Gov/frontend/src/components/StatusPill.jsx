import React from 'react';
import { useTranslation } from 'react-i18next';
import { LABEL_KEYS } from '../utils/categories';

const TONES = {
  Pending: 'warning',
  'In Progress': 'info',
  Resolved: 'positive',
  High: 'danger',
  Medium: 'warning',
};

/** Coloured tag for a status or priority. `tone` sets the colour when the label is translated. */
export const StatusTag = ({ label, tone }) => {
  const { t } = useTranslation();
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
      {LABEL_KEYS[label] ? t(LABEL_KEYS[label]) : label}
    </span>
  );
};

export const CategoryLabel = ({ category }) => {
  const { t } = useTranslation();
  return <span className="cs-tag">{LABEL_KEYS[category] ? t(LABEL_KEYS[category]) : category}</span>;
};
