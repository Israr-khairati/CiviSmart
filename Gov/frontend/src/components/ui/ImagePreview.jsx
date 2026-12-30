import React from 'react';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import Dialog from './Dialog';

/** Full-size view of a report photo. */
const ImagePreview = ({ src, onClose }) => {
  const { t } = useTranslation();
  return (
    <Dialog label={t('photo_full')} onClose={onClose} className="cs-image-preview" layer={3100}>
      <button type="button" onClick={onClose} aria-label={t('close')} className="cs-btn cs-btn-secondary cs-btn-sm" data-autofocus>
        <X size={16} strokeWidth={1.8} />
      </button>
      <img src={src} alt={t('photo_full')} />
    </Dialog>
  );
};

export default ImagePreview;
