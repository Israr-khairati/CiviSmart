import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MoveHorizontal } from 'lucide-react';
import sampleBefore from '../../assets/sample-before.jpg';
import sampleAfter from '../../assets/sample-after.jpg';

const CompareSlider = () => {
  const { t } = useTranslation();
  const [split, setSplit] = useState(52);

  return (
    <div className="lp-compare" style={{ '--split': `${split}%` }}>
      <img src={sampleAfter} alt="Resurfaced asphalt road after municipal repair" loading="lazy" />
      <img
        className="lp-compare-before"
        src={sampleBefore}
        alt="Reported road surface potholes filled with rainwater"
        loading="lazy"
      />
      <span className="lp-compare-tag is-before" style={{ opacity: split > 24 ? 1 : 0 }}>{t('preview_reported')}</span>
      <span className="lp-compare-tag is-after" style={{ opacity: split < 76 ? 1 : 0 }}>{t('dashboard_status_resolved')}</span>
      <span className="lp-compare-handle" aria-hidden="true">
        <span><MoveHorizontal size={20} strokeWidth={2} /></span>
      </span>
      <input
        type="range"
        min="0"
        max="100"
        value={split}
        onChange={(e) => setSplit(Number(e.target.value))}
        aria-label={t('compare_label')}
      />
    </div>
  );
};

export default CompareSlider;
