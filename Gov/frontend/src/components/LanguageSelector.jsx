import React, { useState, useRef, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Globe, ChevronDown, Check } from 'lucide-react';

const LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिंदी' },
  { code: 'kn', label: 'ಕನ್ನಡ' },
];

const LanguageSelector = ({ style }) => {
  const { t, i18n } = useTranslation();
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
    <div ref={dropdownRef} className="cs-lang" style={style}>
      <button
        type="button"
        className="cs-lang-trigger"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        aria-label={`${currentLang.label}. ${t('language')}`}
      >
        <span>
          <Globe size={16} strokeWidth={1.7} />
          <span>{currentLang.label}</span>
        </span>
        <ChevronDown size={15} strokeWidth={1.8} />
      </button>

      {isOpen && (
        <div className="cs-lang-menu" role="listbox" aria-label={t('language')}>
          {LANGUAGES.map((lang) => {
            const isActive = currentLang.code === lang.code;
            return (
              <button
                key={lang.code}
                lang={lang.code}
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
