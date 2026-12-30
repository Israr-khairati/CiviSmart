import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Eye, EyeOff } from 'lucide-react';

const PasswordInput = (props) => {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;

  return (
    <span className="cs-password">
      <input {...props} type={visible ? 'text' : 'password'} />
      <button
        type="button"
        onClick={() => setVisible((prev) => !prev)}
        aria-label={visible ? t('auth_conceal') : t('auth_reveal')}
        aria-pressed={visible}
      >
        <Icon size={18} strokeWidth={1.8} />
      </button>
    </span>
  );
};

/** Ticks off the same rules the API enforces while the password is typed. */
export const PasswordRules = ({ value }) => {
  const { t } = useTranslation();
  const rules = [
    { label: t('rule_length'), met: value.length >= 8 },
    { label: t('rule_letter'), met: /[A-Za-z]/.test(value) },
    { label: t('rule_number'), met: /[0-9]/.test(value) },
  ];

  return (
    <ul className="cs-rules">
      {rules.map((rule) => (
        <li key={rule.label} className={rule.met ? 'is-met' : ''}>
          <span aria-hidden="true">{rule.met && <Check size={11} strokeWidth={3.4} />}</span>
          {rule.label}
        </li>
      ))}
    </ul>
  );
};

export default PasswordInput;
