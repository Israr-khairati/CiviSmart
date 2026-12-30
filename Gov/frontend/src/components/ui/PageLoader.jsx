import React from 'react';
import { useTranslation } from 'react-i18next';
import BrandMark from '../BrandMark';

const PageLoader = ({ label }) => {
  const { t } = useTranslation();
  return (
  <div className="cs-loader" role="status">
    <BrandMark size={52} />
    <span className="cs-loader-road" aria-hidden="true" />
    <span>{label || t('loading')}</span>
  </div>
  );
};

export default PageLoader;
