import React, { useEffect } from 'react';

export function Modal({ isOpen, title, onClose, children, footer, isWide = false }) {
  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="modal-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className={`modal-card ${isWide ? 'modal-lg' : ''}`} onClick={(e) => e.stopPropagation()}>
        <div className="card-header" style={{ marginBottom: 14 }}>
          <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>{title}</h3>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onClose}
            style={{ border: 'none', padding: '4px 8px', fontSize: 16, lineHeight: 1 }}
            aria-label="Close modal"
          >
            &times;
          </button>
        </div>
        <div className="table-container" style={{ border: 'none' }}>
          {children}
        </div>
        {footer && (
          <div style={{ marginTop: 16, display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
