import React from 'react';
import { useTranslation } from 'react-i18next';
import { Check } from 'lucide-react';

const STAGES = [
  { status: 'Pending', key: 'dashboard_status_pending' },
  { status: 'In Progress', key: 'dashboard_status_inprogress' },
  { status: 'Resolved', key: 'dashboard_status_resolved' },
];

/** Where a report is on its way from filed to fixed. */
const ProgressTrack = ({ status }) => {
  const { t } = useTranslation();
  const current = Math.max(0, STAGES.findIndex((s) => s.status === status));

  return (
    <ol className={`cs-track stage-${current}`}>
      {STAGES.map((stage, index) => {
        const done = index < current || current === STAGES.length - 1;
        return (
          <li
            key={stage.status}
            className={done ? 'is-done' : index === current ? 'is-current' : ''}
            aria-current={index === current ? 'step' : undefined}
          >
            <span className="cs-track-dot">{done && <Check size={11} strokeWidth={3.2} />}</span>
            <span>{t(stage.key)}</span>
          </li>
        );
      })}
    </ol>
  );
};

export default ProgressTrack;
