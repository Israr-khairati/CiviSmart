import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, KeyRound, LogOut, ShieldCheck } from 'lucide-react';
import '../styles/auth.css';
import LanguageSelector from '../components/LanguageSelector';
import PageLoader from '../components/ui/PageLoader';
import PasswordInput, { PasswordRules } from '../components/ui/PasswordInput';
import ThemeToggle from '../components/ui/ThemeToggle';
import api from '../config/api';
import { writeSessionUser } from '../utils/storage';
import { homeFor, signOut } from '../utils/session';

const Notice = ({ error, done }) =>
  error || done ? (
    <div role={error ? 'alert' : 'status'} className={`ap-notice ${error ? 'is-error' : 'is-ok'}`}>
      <span>{error || done}</span>
    </div>
  ) : null;

const PasswordStep = ({ onDone }) => {
  const { t } = useTranslation();
  const [form, setForm] = useState({ currentPassword: '', newPassword: '' });
  const [status, setStatus] = useState({});

  const submit = async (event) => {
    event.preventDefault();
    setStatus({ busy: true });
    try {
      const { data } = await api.put('/api/users/change-password', form);
      setForm({ currentPassword: '', newPassword: '' });
      setStatus({ done: t('sec_password_done') });
      onDone(data);
    } catch (err) {
      setStatus({ error: err.response?.data?.message || t('try_again') });
    }
  };

  return (
    <form className="ap-form" onSubmit={submit}>
      <Notice {...status} />
      <div className="ap-field">
        <label htmlFor="sec-current">{t('sec_current_password')}</label>
        <PasswordInput
          id="sec-current"
          autoComplete="current-password"
          className="cs-input"
          value={form.currentPassword}
          onChange={(e) => setForm({ ...form, currentPassword: e.target.value })}
          required
        />
      </div>
      <div className="ap-field">
        <label htmlFor="sec-new">{t('sec_new_password')}</label>
        <PasswordInput
          id="sec-new"
          autoComplete="new-password"
          className="cs-input"
          value={form.newPassword}
          onChange={(e) => setForm({ ...form, newPassword: e.target.value })}
          minLength={8}
          required
        />
        <PasswordRules value={form.newPassword} />
      </div>
      <button type="submit" className="cs-btn cs-btn-lg cs-btn-brand" disabled={status.busy}>
        {t('sec_change_password')}
      </button>
    </form>
  );
};

const TwoStep = ({ user, onDone }) => {
  const { t } = useTranslation();
  const [password, setPassword] = useState('');
  const [setup, setSetup] = useState(null);
  const [code, setCode] = useState('');
  const [recovery, setRecovery] = useState(null);
  const [status, setStatus] = useState({});

  const run = (action) => async (event) => {
    event.preventDefault();
    setStatus({ busy: true });
    try {
      await action();
      setStatus({});
    } catch (err) {
      setStatus({ error: err.response?.data?.message || t('try_again') });
    }
  };

  const start = run(async () => {
    setSetup((await api.post('/api/users/mfa/setup', { password })).data);
    setPassword('');
  });
  const confirm = run(async () => setRecovery((await api.post('/api/users/mfa/enable', { code })).data));
  const turnOff = run(async () => {
    const { data } = await api.post('/api/users/mfa/disable', { password });
    setPassword('');
    onDone(data);
  });

  if (recovery) {
    return (
      <div className="ap-form">
        <Notice done={t('sec_mfa_on')} />
        <p>{t('sec_recovery_hint')}</p>
        <ul className="sec-codes mono">
          {recovery.recoveryCodes.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <button type="button" className="cs-btn cs-btn-lg cs-btn-brand" onClick={() => onDone(recovery.user)}>
          {t('sec_recovery_saved')}
        </button>
      </div>
    );
  }

  if (setup) {
    return (
      <form className="ap-form" onSubmit={confirm}>
        <Notice {...status} />
        <p>{t('sec_scan')}</p>
        <img className="sec-qr" src={setup.qrCode} alt={t('sec_qr_alt')} width="220" height="220" />
        <p>
          {t('sec_manual')} <code className="mono sec-secret">{setup.secret}</code>
        </p>
        <div className="ap-field">
          <label htmlFor="sec-code">{t('mfa_code')}</label>
          <input
            id="sec-code"
            className="cs-input mono"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
            required
          />
        </div>
        <button type="submit" className="cs-btn cs-btn-lg cs-btn-brand" disabled={status.busy || code.length !== 6}>
          {t('sec_mfa_confirm')}
        </button>
      </form>
    );
  }

  if (user.mfaEnabled && user.userType === 'admin') return <Notice done={t('sec_mfa_required_on')} />;

  return (
    <form className="ap-form" onSubmit={user.mfaEnabled ? turnOff : start}>
      <Notice {...status} done={user.mfaEnabled ? t('sec_mfa_on') : undefined} />
      <p>{t('sec_mfa_hint')}</p>
      <div className="ap-field">
        <label htmlFor="sec-mfa-password">{t('sec_current_password')}</label>
        <PasswordInput
          id="sec-mfa-password"
          autoComplete="current-password"
          className="cs-input"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
      </div>
      <button type="submit" className={`cs-btn cs-btn-lg ${user.mfaEnabled ? 'cs-btn-secondary' : 'cs-btn-brand'}`} disabled={status.busy}>
        {t(user.mfaEnabled ? 'sec_mfa_off' : 'sec_mfa_start')}
      </button>
    </form>
  );
};

/** Password, two-step sign-in and sessions. Shown first when an account still has to set these up. */
const SecurityPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [user, setUser] = useState(null);

  useEffect(() => {
    api
      .get('/api/users/me')
      .then(({ data }) => setUser(writeSessionUser(data)))
      .catch(() => navigate('/login'));
  }, [navigate]);

  if (!user) return <PageLoader label={t('loading')} />;

  const setupStep = homeFor(user) === '/security' && (user.mustChangePassword ? 'password' : 'mfa');
  const update = (data) => {
    const next = writeSessionUser(data);
    setUser(next);
    if (setupStep && homeFor(next) !== '/security') navigate(homeFor(next), { replace: true });
  };
  const leave = async (allDevices) => {
    await signOut(allDevices);
    navigate('/login');
  };

  return (
    <div>
      <header className="pg-head on-dark">
        <div className="pg-bar">
          {setupStep ? (
            <span />
          ) : (
            <button type="button" className="cs-btn cs-btn-secondary" onClick={() => navigate(homeFor(user))}>
              <ArrowLeft size={18} strokeWidth={1.8} />
              <span>{t('back')}</span>
            </button>
          )}
          <div style={{ display: 'flex', gap: '8px' }}>
            <ThemeToggle />
            <LanguageSelector />
          </div>
        </div>
        <div className="cs-stagger">
          <h1>{t('sec_title')}</h1>
          <p>{t(setupStep === 'password' ? 'sec_setup_password' : setupStep === 'mfa' ? 'sec_setup_mfa' : 'sec_lead')}</p>
        </div>
      </header>

      <main className="pg-body sec-body">
        {setupStep !== 'mfa' && (
          <section>
            <h2>
              <KeyRound size={22} strokeWidth={1.8} aria-hidden="true" /> {t('sec_password_title')}
            </h2>
            <PasswordStep onDone={update} />
          </section>
        )}
        {setupStep !== 'password' && (
          <section>
            <h2>
              <ShieldCheck size={22} strokeWidth={1.8} aria-hidden="true" /> {t('sec_mfa_title')}
            </h2>
            <TwoStep user={user} onDone={update} />
          </section>
        )}
        <section>
          <h2>
            <LogOut size={22} strokeWidth={1.8} aria-hidden="true" /> {t('logout')}
          </h2>
          <div className="ap-form">
            <button type="button" className="cs-btn cs-btn-lg cs-btn-secondary" onClick={() => leave(false)}>
              {t('sec_sign_out_here')}
            </button>
            <button type="button" className="cs-btn cs-btn-lg cs-btn-secondary" onClick={() => leave(true)}>
              {t('sec_sign_out_all')}
            </button>
          </div>
        </section>
      </main>
    </div>
  );
};

export default SecurityPage;
