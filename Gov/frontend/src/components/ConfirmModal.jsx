import React from 'react';
import { X } from 'lucide-react';
import Dialog from './ui/Dialog';

const ConfirmModal = ({
  isOpen,
  title = 'Confirm action',
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  isBusy = false,
  onConfirm,
  onCancel,
}) => {
  if (!isOpen) return null;

  return (
    <Dialog label={title} onClose={onCancel} busy={isBusy} style={{ maxWidth: '420px', padding: 'var(--space-6)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-3)' }}>
        <h2 style={{ fontSize: '24px', fontWeight: 700, color: 'var(--text-primary)' }}>{title}</h2>
        <button
          type="button"
          className="cs-btn cs-btn-ghost cs-btn-sm cs-btn-icon"
          onClick={onCancel}
          disabled={isBusy}
          aria-label="Close confirmation dialog"
        >
          <X size={16} strokeWidth={1.8} />
        </button>
      </div>

      <p style={{ fontSize: '16px', color: 'var(--text-secondary)', marginBottom: 'var(--space-6)' }}>{message}</p>

      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-3)' }}>
        <button type="button" className="cs-btn cs-btn-secondary" onClick={onCancel} disabled={isBusy} data-autofocus>
          {cancelLabel}
        </button>
        <button
          type="button"
          className={`cs-btn ${variant === 'danger' ? 'cs-btn-danger' : 'cs-btn-accent'}`}
          onClick={onConfirm}
          disabled={isBusy}
        >
          {isBusy ? 'Processing' : confirmLabel}
        </button>
      </div>
    </Dialog>
  );
};

export default ConfirmModal;
