import React from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, ChevronRight } from 'lucide-react';

/** Previous and next buttons for a list the server delivers in pages. */
const Pager = ({ page, totalPages, total, onChange }) => {
  const { t } = useTranslation();
  if (totalPages <= 1) return null;
  return (
    <nav className="cs-pager" aria-label={t('pager_label')}>
      <button type="button" className="cs-btn cs-btn-secondary cs-btn-sm" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        <ChevronLeft size={16} strokeWidth={1.8} />
        <span>{t('pager_previous')}</span>
      </button>
      <span className="tabular-nums" aria-live="polite">{t('pager_status', { page, totalPages, total })}</span>
      <button type="button" className="cs-btn cs-btn-secondary cs-btn-sm" disabled={page >= totalPages} onClick={() => onChange(page + 1)}>
        <span>{t('pager_next')}</span>
        <ChevronRight size={16} strokeWidth={1.8} />
      </button>
    </nav>
  );
};

export default Pager;
