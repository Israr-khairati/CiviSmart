import React from 'react';
import CountUp from './CountUp';

/** Dashboard figure. `share` (0-100) draws a meter under the number. */
const StatCard = ({ label, value, suffix = '', note, icon: Icon, tone = 'accent', share }) => (
  <div className={`cs-card cs-card-hover cs-stat tone-${tone}`}>
    <div className="cs-stat-head">
      <span className="cs-stat-label">{label}</span>
      {Icon && (
        <span className="cs-stat-icon" aria-hidden="true">
          <Icon size={18} strokeWidth={1.8} />
        </span>
      )}
    </div>
    <div className="cs-stat-value tabular-nums">
      <CountUp value={value} suffix={suffix} />
    </div>
    {typeof share === 'number' && (
      <div className="cs-meter" aria-hidden="true">
        <span style={{ width: `${Math.min(100, Math.max(0, share))}%` }} />
      </div>
    )}
    {note && <div className="cs-stat-note tabular-nums">{note}</div>}
  </div>
);

export default StatCard;
