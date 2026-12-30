import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import {
  User,
  Lock,
  ArrowLeft,
  ArrowRight,
  AlertCircle,
  CreditCard,
  Phone,
  KeyRound,
  CheckCircle2,
  ShieldCheck,
  MapPin,
  Camera,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import BrandMark from '../components/BrandMark';
import LanguageSelector from '../components/LanguageSelector';
import CityScene from '../components/landing/CityScene';
import { useCityFaults } from '../components/landing/useCityFaults';
import PasswordInput, { PasswordRules } from '../components/ui/PasswordInput';
import ThemeToggle from '../components/ui/ThemeToggle';
import { useInView } from '../utils/motion';
import '../styles/city.css';
import '../styles/auth.css';
import api from '../config/api';
import { writeSessionUser } from '../utils/storage';
import { homeFor } from '../utils/session';
import Captcha from '../components/ui/Captcha';

const AuthPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const isRegisterPage = location.pathname === '/register';

  const sceneRef = useRef(null);
  const sceneInView = useInView(sceneRef);
  const { stages, dispatchCrew } = useCityFaults(sceneInView);

  const [mode, setMode] = useState('default'); // 'default' | 'forgot'
  const [loginData, setLoginData] = useState({ adharNumber: '', password: '', mfaCode: '' });
  const [askCode, setAskCode] = useState(false);
  const [consent, setConsent] = useState(false);
  const [captcha, setCaptcha] = useState({ token: '', round: 0 });
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState('');

  const [regData, setRegData] = useState({
    name: '',
    adharNumber: '',
    mobileNumber: '',
    password: '',
    otp: '',
  });
  const [otpSent, setOtpSent] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [regLoading, setRegLoading] = useState(false);
  const [regError, setRegError] = useState('');
  const [regSuccess, setRegSuccess] = useState('');

  const [resetData, setResetData] = useState({
    adharNumber: '',
    mobileNumber: '',
    otp: '',
    newPassword: '',
  });
  const [resetOtpSent, setResetOtpSent] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [resetError, setResetError] = useState('');
  const [resetSuccess, setResetSuccess] = useState('');

  useEffect(() => {
    api.get('/api/users/csrf').catch(() => {});
  }, []);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => setResendCooldown((prev) => prev - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setLoginError('');
    setLoginLoading(true);

    const isNumeric = /^\d+$/.test(loginData.adharNumber);
    if (isNumeric && loginData.adharNumber.length !== 12) {
      setLoginError(t('auth_error_aadhar_length'));
      setLoginLoading(false);
      return;
    }

    try {
      const { data } = await api.post('/api/users/login', loginData);
      writeSessionUser(data);
      navigate(homeFor(data));
    } catch (err) {
      if (err.response?.data?.code === 'MFA_REQUIRED') setAskCode(true);
      else setLoginError(err.response?.data?.message || t('try_again'));
    } finally {
      setLoginLoading(false);
    }
  };

  const handleRegChange = (e) => {
    const { name, value } = e.target;
    setRegData((prev) => ({ ...prev, [name]: value }));
    if (name === 'mobileNumber' && otpSent) {
      setOtpSent(false);
      setRegData((prev) => ({ ...prev, mobileNumber: value, otp: '' }));
    }
    if (regError) setRegError('');
  };

  const onSendOtp = async (purpose = 'register') => {
    const mobile = purpose === 'reset_password' ? resetData.mobileNumber : regData.mobileNumber;
    if (!/^[0-9]{10}$/.test(mobile)) {
      if (purpose === 'reset_password') setResetError(t('auth_error_mobile_length'));
      else setRegError(t('auth_error_mobile_length'));
      return;
    }

    if (purpose === 'reset_password') {
      setResetLoading(true);
      setResetError('');
    } else {
      setRegLoading(true);
      setRegError('');
    }

    try {
      await api.post('/api/users/send-otp', { mobileNumber: mobile, purpose, captchaToken: captcha.token });
      setResendCooldown(45);
      if (purpose === 'reset_password') {
        setResetOtpSent(true);
        setResetSuccess(t('auth_success_reset_sent'));
      } else {
        setOtpSent(true);
        setRegSuccess(t('auth_success_otp_sent'));
        setTimeout(() => setRegSuccess(''), 3000);
      }
    } catch (err) {
      const msg = err.response?.data?.message || t('try_again');
      if (purpose === 'reset_password') setResetError(msg);
      else setRegError(msg);
    } finally {
      setCaptcha((prev) => ({ token: '', round: prev.round + 1 }));
      if (purpose === 'reset_password') setResetLoading(false);
      else setRegLoading(false);
    }
  };

  const handleRegSubmit = async (e) => {
    e.preventDefault();
    setRegError('');
    if (!otpSent || !/^[0-9]{6}$/.test(regData.otp.trim())) {
      setRegError(t('auth_error_send_otp_first'));
      return;
    }
    if (regData.password.length < 8 || !/[A-Za-z]/.test(regData.password) || !/[0-9]/.test(regData.password)) {
      setRegError(t('msg_password_rules'));
      return;
    }

    setRegLoading(true);
    try {
      const verifyRes = await api.post('/api/users/verify-otp', {
        mobileNumber: regData.mobileNumber,
        otp: regData.otp.trim(),
        purpose: 'register',
      });
      const { data } = await api.post('/api/users', {
        name: regData.name,
        adharNumber: regData.adharNumber,
        mobileNumber: regData.mobileNumber,
        password: regData.password,
        verificationToken: verifyRes.data.verificationToken,
        consent,
      });
      writeSessionUser(data);
      setRegSuccess(t('auth_success_register'));
      setTimeout(() => navigate('/dashboard'), 900);
    } catch (err) {
      setRegError(err.response?.data?.message || t('try_again'));
    } finally {
      setRegLoading(false);
    }
  };

  const handleResetSubmit = async (e) => {
    e.preventDefault();
    setResetError('');
    if (!/^[0-9]{12}$/.test(resetData.adharNumber)) {
      setResetError(t('auth_error_aadhar_length'));
      return;
    }
    if (!resetOtpSent || !/^[0-9]{6}$/.test(resetData.otp.trim())) {
      setResetError(t('auth_error_send_otp_first'));
      return;
    }
    if (resetData.newPassword.length < 8 || !/[A-Za-z]/.test(resetData.newPassword) || !/[0-9]/.test(resetData.newPassword)) {
      setResetError(t('msg_password_rules'));
      return;
    }

    setResetLoading(true);
    try {
      const verifyRes = await api.post('/api/users/verify-otp', {
        mobileNumber: resetData.mobileNumber,
        otp: resetData.otp.trim(),
        purpose: 'reset_password',
      });
      await api.post('/api/users/reset-password', {
        adharNumber: resetData.adharNumber,
        mobileNumber: resetData.mobileNumber,
        verificationToken: verifyRes.data.verificationToken,
        newPassword: resetData.newPassword,
      });
      setResetSuccess(t('reset_done'));
      setTimeout(() => {
        setMode('default');
        setResetData({ adharNumber: '', mobileNumber: '', otp: '', newPassword: '' });
        setResetOtpSent(false);
        setResetSuccess('');
      }, 1500);
    } catch (err) {
      setResetError(err.response?.data?.message || t('try_again'));
    } finally {
      setResetLoading(false);
    }
  };

  const features = [
    { icon: ShieldCheck, title: t('auth_feat_1_title'), desc: t('auth_feat_1_desc') },
    { icon: MapPin, title: t('auth_feat_2_title'), desc: t('auth_feat_2_desc') },
    { icon: Camera, title: t('auth_feat_3_title'), desc: t('auth_feat_3_desc') },
  ];

  return (
    <div className="ap">
      <aside className="ap-aside on-dark">
        <Link to="/" className="lp-brand">
          <BrandMark size={36} />
          <span>CiviSmart</span>
        </Link>
        <div ref={sceneRef} className={`ap-scene ${sceneInView ? '' : 'is-paused'}`}>
          <CityScene stages={stages} onSelect={dispatchCrew} label={t('city_label')} />
        </div>
        <ul className="ap-features">
          {features.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.title}>
                <Icon size={20} strokeWidth={1.8} aria-hidden="true" />
                <div>
                  <strong>{item.title}</strong>
                  <span>{item.desc}</span>
                </div>
              </li>
            );
          })}
        </ul>
      </aside>

      <div className="ap-side">
        <header className="ap-topbar">
          <Link to="/" className="cs-btn cs-btn-ghost">
            <ArrowLeft size={18} strokeWidth={1.8} />
            <span>{t('auth_back_home')}</span>
          </Link>
          <div>
            <ThemeToggle />
            <LanguageSelector />
          </div>
        </header>

        <main key={mode === 'forgot' ? 'forgot' : location.pathname} className="ap-main cs-stagger">
          <h1>
            {mode === 'forgot'
              ? t('reset_title')
              : isRegisterPage
              ? t('auth_create_account')
              : t('auth_welcome_back')}
          </h1>
          <p className="ap-lead">
            {mode === 'forgot'
              ? t('reset_lead')
              : isRegisterPage
              ? t('auth_register_subtitle')
              : t('auth_login_subtitle')}
          </p>
          {mode === 'forgot' ? (
            <form onSubmit={handleResetSubmit} className="ap-form">
              {resetError && (
                <div role="alert" className="ap-notice is-error">
                  <AlertCircle size={18} strokeWidth={1.8} />
                  <span>{resetError}</span>
                </div>
              )}
              {resetSuccess && (
                <div role="status" className="ap-notice is-ok">
                  <CheckCircle2 size={18} strokeWidth={1.8} />
                  <span>{resetSuccess}</span>
                </div>
              )}

              <div className="ap-field">
                <label htmlFor="reset-aadhar">
                  {t('auth_label_aadhar')}
                </label>
                <input
                  id="reset-aadhar"
                  inputMode="numeric"
                  autoComplete="off"
                  type="text"
                  className="cs-input mono"
                  value={resetData.adharNumber}
                  onChange={(e) => setResetData({ ...resetData, adharNumber: e.target.value })}
                  placeholder={t('auth_placeholder_aadhar')}
                  minLength={12}
                  maxLength={12}
                  required
                />
              </div>

              <div className="ap-field">
                <label htmlFor="reset-mobile">
                  {t('auth_label_mobile')}
                </label>
                <div className="ap-otp-row">
                  <input
                    id="reset-mobile"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    type="text"
                    className="cs-input mono"
                    value={resetData.mobileNumber}
                    onChange={(e) => setResetData({ ...resetData, mobileNumber: e.target.value })}
                    placeholder={t('auth_placeholder_mobile')}
                    minLength={10}
                    maxLength={10}
                    required
                  />
                  <button
                    type="button"
                    className="cs-btn cs-btn-secondary"
                    onClick={() => onSendOtp('reset_password')}
                    disabled={resetLoading || resendCooldown > 0}
                  >
                    {resendCooldown > 0 ? `${resendCooldown}s` : resetOtpSent ? t('resend') : t('auth_btn_send_otp')}
                  </button>
                </div>
              </div>

              {resetOtpSent && (
                <div className="ap-field">
                  <label htmlFor="reset-otp">
                    {t('auth_label_otp')}
                  </label>
                  <input
                    id="reset-otp"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    type="text"
                    className="cs-input mono"
                    value={resetData.otp}
                    onChange={(e) => setResetData({ ...resetData, otp: e.target.value })}
                    placeholder={t('auth_placeholder_otp')}
                    maxLength={6}
                    required
                  />
                </div>
              )}

              <div className="ap-field">
                <label htmlFor="reset-password">
                  {t('sec_new_password')}
                </label>
                <PasswordInput
                  id="reset-password"
                  autoComplete="new-password"
                  className="cs-input"
                  value={resetData.newPassword}
                  onChange={(e) => setResetData({ ...resetData, newPassword: e.target.value })}
                  placeholder={t('msg_password_rules')}
                  minLength={8}
                  required
                />
                <PasswordRules value={resetData.newPassword} />
              </div>

              <Captcha resetKey={captcha.round} onToken={(token) => setCaptcha((prev) => ({ ...prev, token }))} />

              <button type="submit" disabled={resetLoading} className="cs-btn cs-btn-lg cs-btn-brand" style={{ width: '100%' }}>
                {t('sec_change_password')}
              </button>

              <button
                type="button"
                className="cs-btn cs-btn-ghost"
                onClick={() => {
                  setMode('default');
                  setResetError('');
                }}
              >
                {t('auth_footer_login_instead')}
              </button>
            </form>
          ) : (
            <>
              <div className={`ap-tabs ${isRegisterPage ? 'is-second' : ''}`}>
                <Link
                  to="/login"
                  className={`ap-tab ${!isRegisterPage ? 'is-active' : ''}`}
                  aria-current={!isRegisterPage ? 'page' : undefined}
                  onClick={() => setMode('default')}
                >
                  {t('auth_btn_login')}
                </Link>
                <Link
                  to="/register"
                  className={`ap-tab ${isRegisterPage ? 'is-active' : ''}`}
                  aria-current={isRegisterPage ? 'page' : undefined}
                  onClick={() => setMode('default')}
                >
                  {t('nav_join')}
                </Link>
              </div>

              {!isRegisterPage ? (
                <form onSubmit={handleLoginSubmit} className="ap-form">
                  {loginError && (
                    <div role="alert" className="ap-notice is-error">
                      <AlertCircle size={18} strokeWidth={1.8} />
                      <span>{loginError}</span>
                    </div>
                  )}

                  <div className="ap-field">
                    <label htmlFor="login-aadhar">
                      {t('auth_label_aadhar_username')}
                    </label>
                    <div className="ap-input-wrap">
                      <span className="ap-input-icon">
                        <User size={18} strokeWidth={1.8} />
                      </span>
                      <input
                        id="login-aadhar"
                        autoComplete="username"
                        type="text"
                        className="cs-input ap-input"
                        value={loginData.adharNumber}
                        onChange={(e) => setLoginData({ ...loginData, adharNumber: e.target.value })}
                        placeholder={t('auth_placeholder_aadhar_username')}
                        maxLength={24}
                        required
                      />
                    </div>
                  </div>

                  <div className="ap-field">
                    <div className="ap-label-row">
                      <label htmlFor="login-password">
                        {t('auth_label_password')}
                      </label>
                      <button
                        type="button"
                        className="cs-link"
                        onClick={() => setMode('forgot')}
                      >
                        {t('forgot_password')}
                      </button>
                    </div>
                    <div className="ap-input-wrap">
                      <span className="ap-input-icon">
                        <Lock size={18} strokeWidth={1.8} />
                      </span>
                      <PasswordInput
                        id="login-password"
                        autoComplete="current-password"
                        className="cs-input ap-input"
                        value={loginData.password}
                        onChange={(e) => setLoginData({ ...loginData, password: e.target.value })}
                        placeholder={t('auth_placeholder_password')}
                        required
                      />
                    </div>
                  </div>

                  {askCode && (
                    <div className="ap-field">
                      <label htmlFor="login-code">{t('mfa_code')}</label>
                      <input
                        id="login-code"
                        className="cs-input mono"
                        autoComplete="one-time-code"
                        maxLength={11}
                        value={loginData.mfaCode}
                        onChange={(e) => setLoginData({ ...loginData, mfaCode: e.target.value })}
                        required
                      />
                      <small>{t('mfa_code_hint')}</small>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loginLoading}
                    className="cs-btn cs-btn-lg cs-btn-brand"
                    style={{ width: '100%', marginTop: '6px' }}
                  >
                    {loginLoading ? (
                      <>
                        <span className="cs-spinner" />
                        <span>{t('auth_btn_authenticating')}</span>
                      </>
                    ) : (
                      <>
                        <span>{t('auth_btn_login')}</span>
                        <ArrowRight size={18} strokeWidth={1.8} />
                      </>
                    )}
                  </button>

                  <p className="ap-foot">
                    {t('auth_footer_no_account')}{' '}
                    <Link to="/register" className="cs-link">
                      {t('auth_footer_register_now')}
                    </Link>
                  </p>
                </form>
              ) : (
                <form onSubmit={handleRegSubmit} className="ap-form">
                  {regError && (
                    <div role="alert" className="ap-notice is-error">
                      <AlertCircle size={18} strokeWidth={1.8} />
                      <span>{regError}</span>
                    </div>
                  )}

                  {regSuccess && (
                    <div role="status" className="ap-notice is-ok">
                      <CheckCircle2 size={18} strokeWidth={1.8} />
                      <span>{regSuccess}</span>
                    </div>
                  )}

                  <div className="ap-field">
                    <label htmlFor="reg-name">
                      {t('auth_label_fullname')}
                    </label>
                    <div className="ap-input-wrap">
                      <span className="ap-input-icon">
                        <User size={18} strokeWidth={1.8} />
                      </span>
                      <input
                        id="reg-name"
                        autoComplete="name"
                        type="text"
                        name="name"
                        className="cs-input ap-input"
                        value={regData.name}
                        onChange={handleRegChange}
                        placeholder={t('auth_placeholder_fullname')}
                        required
                      />
                    </div>
                  </div>

                  <div className="ap-field">
                    <label htmlFor="reg-aadhar">
                      {t('auth_label_aadhar')}
                    </label>
                    <div className="ap-input-wrap">
                      <span className="ap-input-icon">
                        <CreditCard size={18} strokeWidth={1.8} />
                      </span>
                      <input
                        id="reg-aadhar"
                        inputMode="numeric"
                        autoComplete="off"
                        type="text"
                        name="adharNumber"
                        className="cs-input ap-input mono"
                        value={regData.adharNumber}
                        onChange={handleRegChange}
                        placeholder={t('auth_placeholder_aadhar')}
                        minLength={12}
                        maxLength={12}
                        pattern="[0-9]{12}"
                        required
                      />
                    </div>
                  </div>

                  <div className="ap-field">
                    <label htmlFor="reg-mobile">
                      {t('auth_label_mobile')}
                    </label>
                    <div className="ap-otp-row">
                      <div className="ap-input-wrap">
                        <span className="ap-input-icon">
                          <Phone size={18} strokeWidth={1.8} />
                        </span>
                        <input
                          id="reg-mobile"
                          inputMode="numeric"
                          autoComplete="tel-national"
                          type="text"
                          name="mobileNumber"
                          className="cs-input ap-input mono"
                          value={regData.mobileNumber}
                          onChange={handleRegChange}
                          placeholder={t('auth_placeholder_mobile')}
                          minLength={10}
                          maxLength={10}
                          pattern="[0-9]{10}"
                          required
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => onSendOtp('register')}
                        disabled={regLoading || resendCooldown > 0}
                        className="cs-btn cs-btn-secondary"
                      >
                        {resendCooldown > 0 ? `${resendCooldown}s` : otpSent ? t('resend') : t('auth_btn_send_otp')}
                      </button>
                    </div>
                  </div>

                  {otpSent && (
                    <div className="ap-field">
                      <label htmlFor="reg-otp">
                        {t('auth_label_otp')}
                      </label>
                      <div className="ap-input-wrap">
                        <span className="ap-input-icon">
                          <KeyRound size={18} strokeWidth={1.8} />
                        </span>
                        <input
                          id="reg-otp"
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          type="text"
                          name="otp"
                          className="cs-input ap-input mono"
                          value={regData.otp}
                          onChange={handleRegChange}
                          placeholder={t('auth_placeholder_otp')}
                          maxLength={6}
                          required
                        />
                      </div>
                    </div>
                  )}

                  <div className="ap-field">
                    <label htmlFor="reg-password">
                      {t('auth_label_password')}
                    </label>
                    <div className="ap-input-wrap">
                      <span className="ap-input-icon">
                        <Lock size={18} strokeWidth={1.8} />
                      </span>
                      <PasswordInput
                        id="reg-password"
                        autoComplete="new-password"
                        name="password"
                        className="cs-input ap-input"
                        value={regData.password}
                        onChange={handleRegChange}
                        placeholder={t('msg_password_rules')}
                        minLength={8}
                        required
                      />
                    </div>
                    <PasswordRules value={regData.password} />
                  </div>

                  <Captcha resetKey={captcha.round} onToken={(token) => setCaptcha((prev) => ({ ...prev, token }))} />

                  <div className="cs-check">
                    <input id="reg-consent" type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} required />
                    <span>
                      <label htmlFor="reg-consent">{t('consent_text')}</label>{' '}
                      <Link to="/privacy" target="_blank" className="cs-link">
                        {t('footer_privacy_policy')}
                      </Link>
                      {', '}
                      <Link to="/terms" target="_blank" className="cs-link">
                        {t('footer_terms')}
                      </Link>
                    </span>
                  </div>

                  <button
                    type="submit"
                    disabled={regLoading || !otpSent || !regData.otp}
                    className="cs-btn cs-btn-lg cs-btn-brand"
                    style={{ width: '100%', marginTop: '6px' }}
                  >
                    {regLoading ? (
                      <>
                        <span className="cs-spinner" />
                        <span>{t('auth_btn_processing')}</span>
                      </>
                    ) : (
                      <>
                        <span>{t('auth_btn_register')}</span>
                        <CheckCircle2 size={18} strokeWidth={1.8} />
                      </>
                    )}
                  </button>


                  <p className="ap-foot">
                    {t('auth_footer_has_account')}{' '}
                    <Link to="/login" className="cs-link">
                      {t('auth_footer_login_instead')}
                    </Link>
                  </p>
                </form>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
};

export default AuthPage;
