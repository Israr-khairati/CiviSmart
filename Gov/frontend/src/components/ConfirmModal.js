import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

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
  const cancelBtnRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    const prevFocus = document.activeElement;
    if (cancelBtnRef.current) cancelBtnRef.current.focus();

    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !isBusy) {
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      if (prevFocus && typeof prevFocus.focus === 'function') {
        prevFocus.focus();
      }
    };
  }, [isOpen, isBusy, onCancel]);

  if (!isOpen) return null;

  return (
    <div className="cs-modal-overlay" onClick={() => !isBusy && onCancel()}>
      <div
        className="cs-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-modal-title"
        style={{ maxWidth: '420px', padding: 'var(--space-6)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-3)' }}>
          <h2 id="confirm-modal-title" style={{ fontSize: '18px', fontWeight: 500, color: 'var(--text-primary)' }}>
            {title}
          </h2>
          <button
            type="button"
            className="cs-btn cs-btn-ghost cs-btn-sm"
            style={{ width: '32px', padding: 0 }}
            onClick={() => !isBusy && onCancel()}
            aria-label="Close confirmation dialog"
          >
            <X size={16} strokeWidth={1.5} />
          </button>
        </div>

        <p style={{ fontSize: '14px', color: 'var(--text-secondary)', lineHeight: 1.55, marginBottom: 'var(--space-6)' }}>
          {message}
        </p>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-3)' }}>
          <button
            ref={cancelBtnRef}
            type="button"
            className="cs-btn cs-btn-secondary"
            onClick={onCancel}
            disabled={isBusy}
          >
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
      </div>
    </div>
  );
};

export default ConfirmModal;
