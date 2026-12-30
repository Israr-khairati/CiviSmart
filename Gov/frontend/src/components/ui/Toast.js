import React from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';

const Toast = ({ notification }) => {
  if (!notification) return null;
  const isError = notification.type !== 'success';
  const Icon = isError ? AlertCircle : CheckCircle2;

  return (
    <div key={notification.message} className={`cs-toast ${isError ? 'is-error' : ''}`} role={isError ? 'alert' : 'status'}>
      <span className="cs-toast-icon">
        <Icon size={17} strokeWidth={2} />
      </span>
      <span>{notification.message}</span>
    </div>
  );
};

export default Toast;
