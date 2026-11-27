import React, { useState, useRef, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Globe, ChevronDown, Check } from 'lucide-react';

const LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिंदी' },
  { code: 'kn', label: 'ಕನ್ನಡ' },
];

const LanguageSelector = ({ style }) => {
  const { i18n } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    const handleEscape = (event) => {
      if (event.key === 'Escape') setIsOpen(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const currentLang =
    LANGUAGES.find((l) => i18n.language && i18n.language.startsWith(l.code)) ||
    LANGUAGES[0];

  const changeLanguage = (lng) => {
    i18n.changeLanguage(lng);
    setIsOpen(false);
  };

  return (
    <div
      ref={dropdownRef}
      style={{ position: 'relative', display: 'inline-block', ...style }}
    >
      <style>{`
        .cs-lang-trigger {
          display: inline-flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          height: 36px;
          padding: 0 12px;
          background-color: var(--bg-surface);
          border: 1px solid var(--border-strong);
          border-radius: var(--radius-md);
          color: var(--text-primary);
          font-size: 13px;
          font-weight: 500;
          min-width: 112px;
          transition:
            background-color var(--duration-fast) var(--ease-out),
            border-color var(--duration-fast) var(--ease-out),
            transform var(--duration-fast) var(--ease-out);
        }
        .cs-lang-trigger:hover {
          background-color: var(--bg-raised);
        }
        .cs-lang-trigger:active {
          transform: scale(0.98);
        }
        .cs-lang-menu {
          position: absolute;
          top: calc(100% + 4px);
          right: 0;
          min-width: 136px;
          padding: 4px;
          background-color: var(--bg-surface);
          border: 1px solid var(--border-strong);
          border-radius: var(--radius-md);
          box-shadow: var(--shadow-md);
          display: flex;
          flex-direction: column;
          gap: 2px;
          z-index: 1200;
          animation: cs-lang-pop var(--duration-menu) var(--ease-out);
        }
        .cs-lang-item {
          display: flex;
          align-items: center;
          justify-content: space-between;
          width: 100%;
          height: 32px;
          padding: 0 8px;
          border: none;
          border-radius: var(--radius-sm);
          background-color: transparent;
          color: var(--text-secondary);
          font-size: 13px;
          font-weight: 400;
          text-align: left;
          transition:
            background-color var(--duration-fast) var(--ease-out),
            color var(--duration-fast) var(--ease-out);
        }
        .cs-lang-item:hover {
          background-color: var(--bg-raised);
          color: var(--text-primary);
        }
        .cs-lang-item.is-active {
          background-color: var(--accent-subtle);
          color: var(--accent);
          font-weight: 500;
        }
        @keyframes cs-lang-pop {
          from {
            opacity: 0;
            transform: translateY(-4px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>

      <button
        type="button"
        className="cs-lang-trigger"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        aria-label="Select language"
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
          <Globe size={16} strokeWidth={1.5} style={{ color: 'var(--text-muted)' }} />
          <span>{currentLang.label}</span>
        </span>
        <ChevronDown
          size={14}
          strokeWidth={1.5}
          style={{
            color: 'var(--text-muted)',
            transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
            transition: 'transform var(--duration-fast) var(--ease-out)',
          }}
        />
      </button>

      {isOpen && (
        <div className="cs-lang-menu" role="listbox" aria-label="Languages">
          {LANGUAGES.map((lang) => {
            const isActive = currentLang.code === lang.code;
            return (
              <button
                key={lang.code}
                type="button"
                role="option"
                aria-selected={isActive}
                className={`cs-lang-item ${isActive ? 'is-active' : ''}`}
                onClick={() => changeLanguage(lang.code)}
              >
                <span>{lang.label}</span>
                {isActive && <Check size={14} strokeWidth={1.5} />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default LanguageSelector;
