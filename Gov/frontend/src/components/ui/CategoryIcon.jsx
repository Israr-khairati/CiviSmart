import React from 'react';
import { CircleAlert, Construction, Droplets, Trash2, Waves, Zap } from 'lucide-react';

const ICONS = {
  Road: Construction,
  Electricity: Zap,
  Garbage: Trash2,
  Sewage: Waves,
  'Water Supply': Droplets,
};

const CategoryIcon = ({ category }) => {
  const Icon = ICONS[category] || CircleAlert;
  return (
    <span className="cs-cat-icon" aria-hidden="true">
      <Icon size={20} strokeWidth={1.8} />
    </span>
  );
};

export default CategoryIcon;
