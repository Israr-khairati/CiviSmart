import React from 'react';

const EmptyState = ({ icon: Icon, title, hint, action }) => (
  <div className="cs-empty">
    <span className="cs-empty-icon" aria-hidden="true">
      <Icon size={24} strokeWidth={1.6} />
    </span>
    <div className="cs-empty-title">{title}</div>
    {hint && <p className="cs-empty-hint">{hint}</p>}
    {action}
  </div>
);

export default EmptyState;
