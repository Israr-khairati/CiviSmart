import React, { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import axios from 'axios';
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

const AuthPage = () => {
  const { t } = useTranslation();
  const API_BASE_URL = 'http://localhost:5005';
  const navigate = useNavigate();
  const location = useLocation();
  const isRegisterPage = location.pathname === '/register';

  const [loginData, setLoginData] = useState({ adharNumber: '', password: '' });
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
  const [regLoading, setRegLoading] = useState(false);
  const [regError, setRegError] = useState('');
  const [regSuccess, setRegSuccess] = useState('');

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
      const { data } = await axios.post(`${API_BASE_URL}/api/users/login`, loginData);
      localStorage.setItem('userInfo', JSON.stringify(data));
      if (data.userType === 'admin') navigate('/admin-dashboard');
      else if (data.userType === 'officer') navigate('/officer-dashboard');
      else navigate('/dashboard');
    } catch (err) {
      setLoginError(err.response?.data?.message || 'Sign in failed');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleRegChange = (e) => {
    setRegData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    if (regError) setRegError('');
  };

  const onSendOtp = async () => {
    if (regData.mobileNumber.length !== 10) {
      setRegError(t('auth_error_mobile_length'));
      return;
    }
    setRegLoading(true);
    setRegError('');
    try {
      await axios.post(`${API_BASE_URL}/api/users/send-otp`, {
        mobileNumber: regData.mobileNumber,
      });
      setOtpSent(true);
      setRegSuccess(t('auth_success_otp_sent'));
      setTimeout(() => setRegSuccess(''), 3000);
    } catch (err) {
      setRegError(err.response?.data?.message || 'Failed to send OTP');
    } finally {
      setRegLoading(false);
    }
  };

  const handleRegSubmit = async (e) => {
    e.preventDefault();
    setRegError('');
    if (!otpSent) {
      setRegError(t('auth_error_send_otp_first'));
      return;
    }
    setRegLoading(true);
    try {
      await axios.post(`${API_BASE_URL}/api/users/verify-otp`, {
        mobileNumber: regData.mobileNumber,
        otp: regData.otp,
      });
      const { data } = await axios.post(`${API_BASE_URL}/api/users`, {
        ...regData,
        userType: 'citizen',
      });
      localStorage.setItem('userInfo', JSON.stringify(data));
      setRegSuccess(t('auth_success_register'));
      setTimeout(() => navigate('/dashboard'), 1200);
    } catch (err) {
      setRegError(err.response?.data?.message || 'Verification or registration failed');
    } finally {
      setRegLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', backgroundColor: 'var(--bg-page)', display: 'flex', flexDirection: 'column' }}>
      <style>{`
        .ap-topbar {
          height: 64px;
          max-width: 1120px;
          width: 100%;
          margin: 0 auto;
          padding: 0 var(--space-8);
          display: flex;
          align-items: center;
          justify-content: space-between;
        }
        .ap-back-link {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          font-size: 14px;
          font-weight: 500;
          color: var(--text-secondary);
          text-decoration: none;
          padding: 6px 10px;
          margin-left: -10px;
          border-radius: var(--radius-md);
          transition:
            background-color var(--duration-fast) var(--ease-out),
            color var(--duration-fast) var(--ease-out);
        }
        .ap-back-link:hover {
          background-color: var(--bg-raised);
          color: var(--text-primary);
        }
        .ap-main {
          flex: 1;
          width: 100%;
          max-width: 1120px;
          margin: 0 auto;
          padding: var(--space-8) var(--space-8) var(--space-16);
          display: grid;
          grid-template-columns: minmax(0, 1fr) 440px;
          gap: var(--space-12);
          align-items: center;
        }
        .ap-input-wrap {
          position: relative;
          display: flex;
          align-items: center;
        }
        .ap-input-icon {
          position: absolute;
          left: 12px;
          color: var(--text-muted);
          pointer-events: none;
          display: inline-flex;
        }
        .ap-input {
          padding-left: 38px !important;
        }
        .ap-tabs {
          display: grid;
          grid-template-columns: 1fr 1fr;
          padding: 4px;
          background-color: var(--bg-raised);
          border: 1px solid var(--border);
          border-radius: var(--radius-md);
          margin-bottom: var(--space-6);
        }
        .ap-tab {
          height: 32px;
          border-radius: var(--radius-sm);
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 13px;
          font-weight: 500;
          text-decoration: none;
          color: var(--text-secondary);
          transition:
            background-color var(--duration-fast) var(--ease-out),
            color var(--duration-fast) var(--ease-out);
        }
        .ap-tab.is-active {
          background-color: var(--bg-surface);
          color: var(--text-primary);
          box-shadow: var(--shadow-xs);
        }
        @media (max-width: 900px) {
          .ap-main {
            grid-template-columns: minmax(0, 1fr);
            gap: var(--space-8);
            align-items: start;
          }
        }
        @media (max-width: 600px) {
          .ap-topbar {
            padding: 0 var(--space-4);
          }
          .ap-main {
            padding: var(--space-4) var(--space-4) var(--space-10);
          }
        }
      `}</style>

      <header className="ap-topbar">
        <Link to="/" className="ap-back-link">
          <ArrowLeft size={16} strokeWidth={1.5} />
          <span>{t('auth_back_home')}</span>
        </Link>
        <LanguageSelector />
      </header>

      <main className="ap-main">
        {/* Left context panel */}
        <div className="cs-enter" style={{ maxWidth: '460px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: 'var(--space-6)' }}>
            <BrandMark size={28} />
            <span style={{ fontSize: '18px', fontWeight: 600, color: 'var(--text-primary)', lineHeight: 1 }}>
              CiviSmart
            </span>
          </div>

          <h1
            style={{
              fontSize: '36px',
              lineHeight: 1.12,
              fontWeight: 500,
              letterSpacing: '-0.02em',
              color: 'var(--text-primary)',
            }}
          >
            {isRegisterPage ? t('auth_create_account') : t('auth_welcome_back')}
          </h1>

          <p style={{ marginTop: 'var(--space-3)', fontSize: '16px', lineHeight: 1.55, color: 'var(--text-secondary)' }}>
            {isRegisterPage ? t('auth_register_subtitle') : t('auth_login_subtitle')}
          </p>

          <div
            style={{
              marginTop: 'var(--space-8)',
              paddingTop: 'var(--space-6)',
              borderTop: '1px solid var(--border)',
              display: 'flex',
              flexDirection: 'column',
              gap: 'var(--space-4)',
            }}
          >
            {[
              {
                icon: ShieldCheck,
                title: t('auth_feat_1_title'),
                desc: t('auth_feat_1_desc'),
              },
              {
                icon: MapPin,
                title: t('auth_feat_2_title'),
                desc: t('auth_feat_2_desc'),
              },
              {
                icon: Camera,
                title: t('auth_feat_3_title'),
                desc: t('auth_feat_3_desc'),
              },
            ].map((item, idx) => {
              const Icon = item.icon;
              return (
                <div key={idx} style={{ display: 'flex', gap: 'var(--space-3)', alignItems: 'flex-start' }}>
                  <span
                    style={{
                      width: '28px',
                      height: '28px',
                      borderRadius: 'var(--radius-sm)',
                      backgroundColor: 'var(--bg-surface)',
                      border: '1px solid var(--border)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: 'var(--text-secondary)',
                      flexShrink: 0,
                      marginTop: '2px',
                    }}
                  >
                    <Icon size={16} strokeWidth={1.5} />
                  </span>
                  <div>
                    <div style={{ fontSize: '14px', fontWeight: 500, color: 'var(--text-primary)' }}>
                      {item.title}
                    </div>
                    <div style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '2px', lineHeight: 1.5 }}>
                      {item.desc}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right authentication card */}
        <section
          className="cs-panel cs-enter"
          style={{
            padding: 'var(--space-8)',
            boxShadow: 'var(--shadow-sm)',
            animationDelay: '60ms',
          }}
        >
          <div className="ap-tabs" role="tablist" aria-label="Authentication mode">
            <Link to="/login" className={`ap-tab ${!isRegisterPage ? 'is-active' : ''}`}>
              {t('auth_btn_login')}
            </Link>
            <Link to="/register" className={`ap-tab ${isRegisterPage ? 'is-active' : ''}`}>
              {t('nav_join')}
            </Link>
          </div>

          {!isRegisterPage ? (
            <form
              onSubmit={handleLoginSubmit}
              style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}
            >
              {loginError && (
                <div
                  role="alert"
                  style={{
                    backgroundColor: 'var(--danger-bg)',
                    color: 'var(--danger)',
                    border: '1px solid var(--danger-border)',
                    borderRadius: 'var(--radius-md)',
                    padding: '10px 12px',
                    fontSize: '13px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                  }}
                >
                  <AlertCircle size={16} strokeWidth={1.5} style={{ flexShrink: 0 }} />
                  <span>{loginError}</span>
                </div>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label htmlFor="login-aadhar" style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-primary)' }}>
                  {t('auth_label_aadhar_username')}
                </label>
                <div className="ap-input-wrap">
                  <span className="ap-input-icon">
                    <User size={16} strokeWidth={1.5} />
                  </span>
                  <input
                    id="login-aadhar"
                    type="text"
                    className="cs-input ap-input"
                    value={loginData.adharNumber}
                    onChange={(e) => setLoginData({ ...loginData, adharNumber: e.target.value })}
                    placeholder={t('auth_placeholder_aadhar_username')}
                    maxLength={12}
                    required
                  />
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label htmlFor="login-password" style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-primary)' }}>
                  {t('auth_label_password')}
                </label>
                <div className="ap-input-wrap">
                  <span className="ap-input-icon">
                    <Lock size={16} strokeWidth={1.5} />
                  </span>
                  <input
                    id="login-password"
                    type="password"
                    className="cs-input ap-input"
                    value={loginData.password}
                    onChange={(e) => setLoginData({ ...loginData, password: e.target.value })}
                    placeholder={t('auth_placeholder_password')}
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loginLoading}
                className="cs-btn cs-btn-lg cs-btn-accent"
                style={{ width: '100%', marginTop: 'var(--space-2)' }}
              >
                {loginLoading ? (
                  <>
                    <span className="cs-spinner" style={{ borderTopColor: '#ffffff' }} />
                    <span>{t('auth_btn_authenticating')}</span>
                  </>
                ) : (
                  <>
                    <span>{t('auth_btn_login')}</span>
                    <ArrowRight size={16} strokeWidth={1.5} />
                  </>
                )}
              </button>

              <p style={{ marginTop: 'var(--space-2)', textAlign: 'center', fontSize: '13px', color: 'var(--text-secondary)' }}>
                {t('auth_footer_no_account')}{' '}
                <Link to="/register" style={{ color: 'var(--accent)', fontWeight: 500, textDecoration: 'none' }}>
                  {t('auth_footer_register_now')}
                </Link>
              </p>
            </form>
          ) : (
            <form
              onSubmit={handleRegSubmit}
              style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}
            >
              {regError && (
                <div
                  role="alert"
                  style={{
                    backgroundColor: 'var(--danger-bg)',
                    color: 'var(--danger)',
                    border: '1px solid var(--danger-border)',
                    borderRadius: 'var(--radius-md)',
                    padding: '10px 12px',
                    fontSize: '13px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                  }}
                >
                  <AlertCircle size={16} strokeWidth={1.5} style={{ flexShrink: 0 }} />
                  <span>{regError}</span>
                </div>
              )}

              {regSuccess && (
                <div
                  role="status"
                  style={{
                    backgroundColor: 'var(--positive-bg)',
                    color: 'var(--positive)',
                    border: '1px solid var(--positive-border)',
                    borderRadius: 'var(--radius-md)',
                    padding: '10px 12px',
                    fontSize: '13px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                  }}
                >
                  <CheckCircle2 size={16} strokeWidth={1.5} style={{ flexShrink: 0 }} />
                  <span>{regSuccess}</span>
                </div>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label htmlFor="reg-name" style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-primary)' }}>
                  {t('auth_label_fullname')}
                </label>
                <div className="ap-input-wrap">
                  <span className="ap-input-icon">
                    <User size={16} strokeWidth={1.5} />
                  </span>
                  <input
                    id="reg-name"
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

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label htmlFor="reg-aadhar" style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-primary)' }}>
                  {t('auth_label_aadhar')}
                </label>
                <div className="ap-input-wrap">
                  <span className="ap-input-icon">
                    <CreditCard size={16} strokeWidth={1.5} />
                  </span>
                  <input
                    id="reg-aadhar"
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

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label htmlFor="reg-mobile" style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-primary)' }}>
                  {t('auth_label_mobile')}
                </label>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <div className="ap-input-wrap" style={{ flex: 1 }}>
                    <span className="ap-input-icon">
                      <Phone size={16} strokeWidth={1.5} />
                    </span>
                    <input
                      id="reg-mobile"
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
                  {!otpSent && (
                    <button
                      type="button"
                      onClick={onSendOtp}
                      disabled={regLoading}
                      className="cs-btn cs-btn-secondary"
                      style={{ height: '40px' }}
                    >
                      {t('auth_btn_send_otp')}
                    </button>
                  )}
                </div>
              </div>

              {otpSent && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <label htmlFor="reg-otp" style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-primary)' }}>
                    {t('auth_label_otp')}
                  </label>
                  <div className="ap-input-wrap">
                    <span className="ap-input-icon">
                      <KeyRound size={16} strokeWidth={1.5} />
                    </span>
                    <input
                      id="reg-otp"
                      type="text"
                      name="otp"
                      className="cs-input ap-input mono"
                      value={regData.otp}
                      onChange={handleRegChange}
                      placeholder={t('auth_placeholder_otp')}
                      required
                    />
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label htmlFor="reg-password" style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-primary)' }}>
                  {t('auth_label_password')}
                </label>
                <div className="ap-input-wrap">
                  <span className="ap-input-icon">
                    <Lock size={16} strokeWidth={1.5} />
                  </span>
                  <input
                    id="reg-password"
                    type="password"
                    name="password"
                    className="cs-input ap-input"
                    value={regData.password}
                    onChange={handleRegChange}
                    placeholder={t('auth_placeholder_create_password')}
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={regLoading || (otpSent && !regData.otp)}
                className="cs-btn cs-btn-lg cs-btn-accent"
                style={{ width: '100%', marginTop: 'var(--space-2)' }}
              >
                {regLoading ? (
                  <>
                    <span className="cs-spinner" style={{ borderTopColor: '#ffffff' }} />
                    <span>{t('auth_btn_processing')}</span>
                  </>
                ) : (
                  <>
                    <span>{t('auth_btn_register')}</span>
                    <CheckCircle2 size={16} strokeWidth={1.5} />
                  </>
                )}
              </button>

              <p style={{ marginTop: 'var(--space-2)', textAlign: 'center', fontSize: '13px', color: 'var(--text-secondary)' }}>
                {t('auth_footer_has_account')}{' '}
                <Link to="/login" style={{ color: 'var(--accent)', fontWeight: 500, textDecoration: 'none' }}>
                  {t('auth_footer_login_instead')}
                </Link>
              </p>
            </form>
          )}
        </section>
      </main>
    </div>
  );
};

export default AuthPage;
