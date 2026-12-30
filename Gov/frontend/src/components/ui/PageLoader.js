import React from 'react';
import BrandMark from '../BrandMark';

const PageLoader = ({ label = 'Loading CiviSmart' }) => (
  <div className="cs-loader" role="status">
    <BrandMark size={52} />
    <span className="cs-loader-road" aria-hidden="true" />
    <span>{label}</span>
  </div>
);

export default PageLoader;
