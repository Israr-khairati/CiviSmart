import React, { useEffect, useState, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import { useTranslation } from 'react-i18next';
import {
  LayoutDashboard,
  FileText,
  Bell,
  User,
  Plus,
  MapPin,
  Calendar,
  Star,
  RotateCcw,
  CheckCircle2,
  Search,
  Crosshair,
  X,
  Wrench,
  Clock,
  Download,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import AppShell from '../components/AppShell';
import Dialog from '../components/ui/Dialog';
import ImagePreview from '../components/ui/ImagePreview';
import Pager from '../components/ui/Pager';
import VoiceInput from '../components/ui/VoiceInput';
import Captcha from '../components/ui/Captcha';
import CitizenHero from '../components/CitizenHero';
import CategoryIcon from '../components/ui/CategoryIcon';
import EmptyState from '../components/ui/EmptyState';
import PageLoader from '../components/ui/PageLoader';
import PasswordInput from '../components/ui/PasswordInput';
import PhotoDrop from '../components/ui/PhotoDrop';
import ProgressTrack from '../components/ui/ProgressTrack';
import StatCard from '../components/ui/StatCard';
import Toast from '../components/ui/Toast';
import { StatusTag, CategoryLabel } from '../components/StatusPill';
import MapPicker from '../components/MapPicker';
import MapView from '../components/MapView';
import Chatbot from '../components/Chatbot';
import LanguageSelector from '../components/LanguageSelector';
import { CATEGORIES, LABEL_KEYS } from '../utils/categories';
import { compressImage } from '../utils/image';
import { newId } from '../utils/id';
import { homeFor, signOut } from '../utils/session';
import api, { SOCKET_URL, getMediaUrl } from '../config/api';
import {
  readSessionUser,
  writeSessionUser,
  clearSessionUser,
  readSafeJson,
  writeSafeJson,
} from '../utils/storage';

const PAGE_SIZE = 20;
const NO_REPORTS = { items: [], totalPages: 1, counts: { total: 0, Pending: 0, 'In Progress': 0, Resolved: 0 } };

const CitizenDashboard = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const [userInfo, setUserInfo] = useState(() => readSessionUser());
  const [signedIn, setSignedIn] = useState(false);
  const [recent, setRecent] = useState(NO_REPORTS); // The newest page, for the overview and alerts
  const [listPage, setListPage] = useState(1);
  const [olderPage, setOlderPage] = useState(null); // Page 2 and later of the report list
  const [publicComplaints, setPublicComplaints] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [reRaiseSourceComplaint, setReRaiseSourceComplaint] = useState(null);
  const [notification, setNotification] = useState(null);
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [feedbackRating, setFeedbackRating] = useState(0);
  const [feedbackComment, setFeedbackComment] = useState('');
  const [selectedComplaintForFeedback, setSelectedComplaintForFeedback] = useState(null);
  const [activeTab, setActiveTab] = useState('Home');
  const [lastViewedNotifications, setLastViewedNotifications] = useState(() => {
    const raw = window.localStorage.getItem('lastViewedNotifications');
    const parsed = raw ? new Date(raw) : new Date(0);
    return Number.isNaN(parsed.getTime()) ? new Date(0) : parsed;
  });
  const [highlightedComplaintId, setHighlightedComplaintId] = useState(null);
  const [realTimeNotifications, setRealTimeNotifications] = useState(() =>
    readSafeJson('realTimeNotifications', [])
  );
  const [selectedComplaintForMap, setSelectedComplaintForMap] = useState(null);
  const [showImagePreview, setShowImagePreview] = useState(false);
  const [previewImageUrl, setPreviewImageUrl] = useState('');
  const [showComplaintDetailModal, setShowComplaintDetailModal] = useState(false);
  const [selectedComplaintForDetail, setSelectedComplaintForDetail] = useState(null);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({ name: '', mobileNumber: '', currentPassword: '' });
  const [profileSaving, setProfileSaving] = useState(false);

  const [phoneCode, setPhoneCode] = useState({ sentTo: '', value: '', sending: false });
  const [captcha, setCaptcha] = useState({ token: '', round: 0 });
  const [showDeleteAccountModal, setShowDeleteAccountModal] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);

  const [formData, setFormData] = useState({
    category: '',
    address: '',
    description: '',
    latitude: null,
    longitude: null,
    image: null,
    isAddressManual: false,
  });
  const [isGettingLocation, setIsGettingLocation] = useState(false);
  const [addressSearch, setAddressSearch] = useState(null);
  const [isCompressing, setIsCompressing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const socketRef = useRef(null);
  // Sent with the form, so a repeated request does not create a second report
  const submissionId = useRef(newId());

  useEffect(() => {
    writeSafeJson('realTimeNotifications', realTimeNotifications);
  }, [realTimeNotifications]);

  const loadPage = useCallback(async (page) => {
    const { data } = await api.get('/api/complaints', { params: { paginated: true, limit: PAGE_SIZE, page } });
    return { ...NO_REPORTS, ...data };
  }, []);

  const fetchComplaints = useCallback(async () => {
    try {
      const [first, current] = await Promise.all([loadPage(1), listPage > 1 ? loadPage(listPage) : null]);
      setRecent(first);
      setOlderPage(current);
    } catch (_error) {
      // Handled by the 401 interceptor if the session is invalid
    }
  }, [loadPage, listPage]);

  useEffect(() => {
    if (signedIn) fetchComplaints();
  }, [signedIn, fetchComplaints]);

  const fetchPublicComplaints = useCallback(async () => {
    try {
      const { data } = await api.get('/api/complaints/public');
      setPublicComplaints(Array.isArray(data) ? data : []);
    } catch (_error) {
      // Non-critical nearby feed
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { data } = await api.get('/api/users/me');
        if (!active) return;
        const safeUser = writeSessionUser(data);
        if (homeFor(safeUser) !== '/dashboard') {
          navigate(homeFor(safeUser));
          return;
        }
        setUserInfo(safeUser);
        setSignedIn(true);
        fetchPublicComplaints();
      } catch (_err) {
        clearSessionUser();
        navigate('/login');
      }
    })();
    return () => {
      active = false;
    };
  }, [navigate, fetchPublicComplaints]);

  const refreshRef = useRef(fetchComplaints);
  refreshRef.current = fetchComplaints;

  useEffect(() => {
    if (!userInfo?._id) return;

    socketRef.current = io(SOCKET_URL, { withCredentials: true });
    socketRef.current.on('notification', (data) => {
      setRealTimeNotifications((prev) => [data, ...prev].slice(0, 50));
      setNotification({ type: 'success', message: data.message });
      refreshRef.current();
    });

    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect();
      }
    };
  }, [userInfo?._id]);

  useEffect(() => {
    if (activeTab === 'Notifications') {
      const now = new Date();
      setLastViewedNotifications(now);
      try {
        window.localStorage.setItem('lastViewedNotifications', now.toISOString());
      } catch (_e) {
        // Ignore storage write errors
      }
    }
  }, [activeTab]);

  useEffect(() => {
    if (userInfo && !isEditingProfile) {
      setProfileForm({
        name: userInfo.name || '',
        mobileNumber: userInfo.mobileNumber || '',
        currentPassword: '',
      });
    }
  }, [userInfo, isEditingProfile]);

  useEffect(() => {
    if (!notification) return;
    const timer = setTimeout(() => setNotification(null), 3500);
    return () => clearTimeout(timer);
  }, [notification]);

  const processLocation = async (latitude, longitude) => {
    let fetchedAddress = '';
    try {
      const { data } = await api.get('/api/geocode/reverse', { params: { lat: latitude, lng: longitude }, timeout: 8000 });
      fetchedAddress = data.address || '';
    } catch (_error) {
      // The position is enough; the resident can type the address
    }

    setFormData((prev) => ({
      ...prev,
      latitude,
      longitude,
      address: fetchedAddress || prev.address,
      isAddressManual: false,
    }));
    setNotification({ type: 'success', message: t('msg_location_captured') });
    setIsGettingLocation(false);
  };

  const getCurrentLocation = () => {
    setIsGettingLocation(true);

    if (
      !window.isSecureContext &&
      window.location.hostname !== 'localhost' &&
      window.location.hostname !== '127.0.0.1'
    ) {
      setNotification({ type: 'error', message: t('msg_gps_https') });
      setIsGettingLocation(false);
      return;
    }

    if (!navigator.geolocation) {
      setNotification({ type: 'error', message: t('msg_gps_unsupported') });
      setIsGettingLocation(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        processLocation(latitude, longitude);
      },
      (error) => {
        const errorMsg =
          error.code === 1
            ? t('msg_gps_denied')
            : t('msg_gps_failed');
        setNotification({ type: 'error', message: errorMsg });
        setIsGettingLocation(false);
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 }
    );
  };

  const handleLogout = async () => {
    await signOut();
    navigate('/login');
  };

  const handleDownloadData = async () => {
    try {
      const { data } = await api.get('/api/users/me/export', { responseType: 'blob' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(data);
      link.download = 'civismart-my-data.json';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    } catch (_error) {
      setNotification({ type: 'error', message: t('try_again') });
    }
  };

  const handleSendPhoneCode = async () => {
    const mobileNumber = profileForm.mobileNumber;
    if (mobileNumber.length !== 10) {
      setNotification({ type: 'error', message: t('auth_error_mobile_length') });
      return;
    }
    setPhoneCode({ sentTo: '', value: '', sending: true });
    try {
      await api.post('/api/users/send-otp', { mobileNumber, purpose: 'profile_phone', captchaToken: captcha.token });
      setPhoneCode({ sentTo: mobileNumber, value: '', sending: false });
      setNotification({ type: 'success', message: t('auth_success_otp_sent') });
    } catch (error) {
      setPhoneCode({ sentTo: '', value: '', sending: false });
      setNotification({ type: 'error', message: error.response?.data?.message || t('try_again') });
    } finally {
      setCaptcha((prev) => ({ token: '', round: prev.round + 1 }));
    }
  };

  const handleStartEditProfile = () => {
    setProfileForm({
      name: userInfo?.name || '',
      mobileNumber: userInfo?.mobileNumber || '',
      currentPassword: '',
    });
    setIsEditingProfile(true);
  };

  const handleCancelEditProfile = () => {
    setProfileForm({
      name: userInfo?.name || '',
      mobileNumber: userInfo?.mobileNumber || '',
      currentPassword: '',
    });
    setIsEditingProfile(false);
  };

  const handleSaveProfile = async () => {
    if (!userInfo || profileSaving) return;

    const name = String(profileForm.name || '').trim();
    const mobileDigits = String(profileForm.mobileNumber || '').replace(/\D/g, '');
    const phoneChanged = mobileDigits !== userInfo.mobileNumber;

    if (!name) {
      setNotification({ type: 'error', message: t('msg_name_required') });
      return;
    }
    if (mobileDigits.length !== 10) {
      setNotification({ type: 'error', message: t('auth_error_mobile_length') });
      return;
    }
    if (phoneChanged && !profileForm.currentPassword) {
      setNotification({ type: 'error', message: t('msg_password_for_phone') });
      return;
    }

    if (phoneChanged && (phoneCode.sentTo !== mobileDigits || !/^\d{6}$/.test(phoneCode.value))) {
      setNotification({ type: 'error', message: t('auth_error_send_otp_first') });
      return;
    }

    setProfileSaving(true);
    try {
      const payload = { name, mobileNumber: mobileDigits };
      if (phoneChanged) {
        const proof = await api.post('/api/users/verify-otp', { mobileNumber: mobileDigits, otp: phoneCode.value, purpose: 'profile_phone' });
        payload.currentPassword = profileForm.currentPassword;
        payload.verificationToken = proof.data.verificationToken;
      }
      const { data } = await api.put('/api/users/profile', payload);
      const updated = writeSessionUser(data);
      setUserInfo(updated);
      setIsEditingProfile(false);
      setPhoneCode({ sentTo: '', value: '', sending: false });
      setNotification({ type: 'success', message: t('msg_profile_saved') });
    } catch (error) {
      setNotification({
        type: 'error',
        message: error.response?.data?.message || t('try_again'),
      });
    } finally {
      setProfileSaving(false);
    }
  };

  const handleConfirmDeleteAccount = async () => {
    if (!deletePassword) {
      setNotification({ type: 'error', message: t('msg_delete_password') });
      return;
    }

    setDeletingAccount(true);
    try {
      await api.delete('/api/users/me', { data: { password: deletePassword } });
      clearSessionUser();
      navigate('/');
    } catch (error) {
      setNotification({
        type: 'error',
        message: error.response?.data?.message || t('try_again'),
      });
      setDeletingAccount(false);
    }
  };

  const handleNotificationClick = (complaintId) => {
    setListPage(1);
    setActiveTab('My Complaints');
    setHighlightedComplaintId(complaintId);

    setTimeout(() => {
      const element = document.getElementById(`complaint-${complaintId}`);
      if (element) element.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 100);

    setTimeout(() => setHighlightedComplaintId(null), 4000);
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => {
      const newData = { ...prev, [name]: value };
      if (name === 'address') {
        newData.isAddressManual = true;
        if (!value) {
          newData.latitude = null;
          newData.longitude = null;
        }
      }
      return newData;
    });
  };

  const searchAddress = () => {
    if (formData.address.trim().length >= 3) setAddressSearch({ text: formData.address.trim() });
  };

  const handlePhotoSelect = async (file) => {
    if (!file) return;
    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      setNotification({ type: 'error', message: t('msg_photo_type') });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setNotification({ type: 'error', message: t('msg_photo_size') });
      return;
    }

    setIsCompressing(true);
    try {
      const compressedFile = await compressImage(file);
      setFormData((prev) => ({ ...prev, image: compressedFile }));
    } catch (_error) {
      setFormData((prev) => ({ ...prev, image: file }));
    } finally {
      setIsCompressing(false);
    }
  };

  const resetReportModal = () => {
    submissionId.current = newId();
    setAddressSearch(null);
    setShowModal(false);
    setFormData({
      category: '',
      address: '',
      description: '',
      latitude: null,
      longitude: null,
      image: null,
      isAddressManual: false,
    });
    setReRaiseSourceComplaint(null);
  };

  const handleSubmitComplaint = async (e) => {
    e.preventDefault();
    if (submitting) return;

    if (!formData.category) {
      setNotification({ message: t('issue_type_required'), type: 'error' });
      return;
    }

    if (!formData.address && formData.latitude === null) {
      setNotification({ message: t('msg_location_required'), type: 'error' });
      return;
    }

    if (!formData.image && !formData.description.trim()) {
      setNotification({ message: t('msg_details_required'), type: 'error' });
      return;
    }

    setSubmitting(true);
    try {
      const submitData = new FormData();
      submitData.append('submissionId', submissionId.current);
      submitData.append('category', formData.category);
      submitData.append('address', formData.address);
      if (formData.description.trim()) submitData.append('description', formData.description.trim());
      if (formData.latitude !== null) submitData.append('latitude', formData.latitude);
      if (formData.longitude !== null) submitData.append('longitude', formData.longitude);
      if (formData.image) submitData.append('image', formData.image);
      if (reRaiseSourceComplaint?._id) submitData.append('reRaisedFrom', reRaiseSourceComplaint._id);

      // Checking a photo can take longer than a normal request
      await api.post('/api/complaints', submitData, { timeout: 60000 });

      resetReportModal();
      setListPage(1);
      fetchComplaints();
      fetchPublicComplaints();
      setNotification({ message: t('msg_report_sent'), type: 'success' });
    } catch (error) {
      const message = error.response?.data?.message || t('try_again');
      setNotification({ message, type: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleFeedbackSubmit = async (e) => {
    e.preventDefault();
    if (feedbackRating === 0) {
      setNotification({ message: t('msg_rating_required'), type: 'error' });
      return;
    }

    try {
      await api.post(`/api/complaints/${selectedComplaintForFeedback._id}/feedback`, {
        rating: feedbackRating,
        comment: feedbackComment,
      });

      setShowFeedbackModal(false);
      setNotification({ message: t('msg_feedback_sent'), type: 'success' });
      fetchComplaints();
    } catch (error) {
      setNotification({ message: error.response?.data?.message || t('try_again'), type: 'error' });
    }
  };

  const handleAddressClick = (complaint) => {
    setSelectedComplaintForMap(complaint);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openComplaintDetail = (complaint) => {
    setSelectedComplaintForDetail(complaint);
    setShowComplaintDetailModal(true);
  };

  const closeComplaintDetail = () => {
    setShowComplaintDetailModal(false);
    setSelectedComplaintForDetail(null);
  };

  const openNewReport = () => {
    setReRaiseSourceComplaint(null);
    setShowModal(true);
  };

  const tLabel = (value) => (LABEL_KEYS[value] ? t(LABEL_KEYS[value]) : value);

  if (!userInfo) {
    return <PageLoader label={t('loading')} />;
  }

  const { Pending: pendingCount, 'In Progress': inProgressCount, Resolved: resolvedCount, total: totalCount } = recent.counts;
  const listed = (listPage > 1 && olderPage) || recent;
  const totalActive = pendingCount + inProgressCount;
  const updatedReports = recent.items.filter((c) => c.status !== 'Pending');
  const newNotificationsCount = recent.items.filter(
    (c) => c.status !== 'Pending' && new Date(c.updatedAt) > lastViewedNotifications
  ).length;
  const handledPercentage = totalCount > 0 ? Math.round((resolvedCount / totalCount) * 100) : 0;
  const pendingPct = totalCount > 0 ? (pendingCount / totalCount) * 100 : 0;
  const inProgressPct = totalCount > 0 ? (inProgressCount / totalCount) * 100 : 0;
  const resolvedPct = totalCount > 0 ? (resolvedCount / totalCount) * 100 : 0;

  const latest = recent.items[0];
  const breakdown = [
    { label: t('dashboard_status_resolved'), count: resolvedCount, share: resolvedPct, color: 'var(--positive)' },
    { label: t('dashboard_status_inprogress'), count: inProgressCount, share: inProgressPct, color: 'var(--info)' },
    { label: t('dashboard_status_pending'), count: pendingCount, share: pendingPct, color: 'var(--marigold)' },
  ];

  const openPreview = (path) => {
    setPreviewImageUrl(getMediaUrl(path));
    setShowImagePreview(true);
  };

  const renderHome = () => (
    <div className="cs-stack cs-stagger">
      <CitizenHero name={userInfo.name}>
        <p>{t('dashboard_first_hint')}</p>
        <button type="button" className="cs-btn cs-btn-lg cs-btn-brand" onClick={openNewReport}>
          <Plus size={19} strokeWidth={2.2} />
          <span>{t('dashboard_report_issue_btn')}</span>
        </button>
      </CitizenHero>

      <div className="cs-grid-3 cs-stats is-three">
        <StatCard
          label={t('dashboard_active_complaints')}
          value={totalActive}
          icon={Wrench}
          tone="warning"
          note={`${pendingCount} ${t('dashboard_status_pending')} · ${inProgressCount} ${t('dashboard_status_inprogress')}`}
        />
        <StatCard
          label={t('dashboard_status_resolved')}
          value={resolvedCount}
          icon={CheckCircle2}
          tone="positive"
          note={t('features_resolution_title')}
        />
        <StatCard
          label={t('dashboard_resolution_rate')}
          value={handledPercentage}
          suffix="%"
          icon={Star}
          share={handledPercentage}
          note={`${resolvedCount} / ${totalCount}`}
        />
      </div>

      <div className="cs-grid-asymmetric">
        <div className="cs-stack">
          {latest && (
            <section className="cs-panel cs-panel-pad">
              <div className="cs-panel-head">
                <h2 className="cs-heading">{t('dashboard_latest')}</h2>
                <button type="button" className="cs-btn cs-btn-secondary cs-btn-sm" onClick={() => openComplaintDetail(latest)}>
                  {t('details')}
                </button>
              </div>
              <div className={`cz-latest ${latest.image ? '' : 'is-plain'}`}>
                {latest.image && (
                  <button
                    type="button"
                    className="cs-photo"
                    onClick={() => openPreview(latest.image)}
                    aria-label={t('reported_issue')}
                  >
                    <img src={getMediaUrl(latest.image)} alt={t('reported_issue')} />
                  </button>
                )}
                <div>
                  <h3>{latest.address || tLabel(latest.category)}</h3>
                  <span className="cs-sub">
                    {tLabel(latest.category)} · <span className="mono">{latest.complaintId}</span>
                  </span>
                </div>
              </div>
              <div style={{ marginTop: '24px' }}>
                <ProgressTrack status={latest.status} />
              </div>
            </section>
          )}

          <section className="cs-panel cs-panel-pad">
            <div className="cs-panel-head">
              <h2 className="cs-heading">{t('dashboard_analysis')}</h2>
              <button type="button" className="cs-btn cs-btn-secondary cs-btn-sm" onClick={() => setActiveTab('My Complaints')}>
                {t('view_all')}
              </button>
            </div>
            <div className="cz-split" aria-hidden="true">
              {breakdown
                .filter((row) => row.count > 0)
                .map((row) => (
                  <span key={row.label} style={{ width: `${row.share}%`, backgroundColor: row.color }} />
                ))}
            </div>
            <div className="cz-legend">
              {breakdown.map((row) => (
                <div key={row.label}>
                  <strong className="tabular-nums">{row.count}</strong>
                  <span>
                    <i style={{ backgroundColor: row.color }} aria-hidden="true" />
                    {row.label}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>

        <section className="cs-panel cs-panel-pad">
          <h2 className="cs-heading">{t('dashboard_nearby_issues')}</h2>
          {publicComplaints.length > 0 ? (
            <ul className="cz-nearby">
              {publicComplaints.slice(0, 6).map((issue, idx) => (
                <li key={issue._id || idx}>
                  <CategoryIcon category={issue.category} />
                  <div>
                    <strong>{tLabel(issue.category)}</strong>
                    <span>{issue.area}</span>
                  </div>
                  <StatusTag label={issue.status || 'Pending'} tone={issue.status || 'Pending'} />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={MapPin} title={t('dashboard_no_nearby')} />
          )}
        </section>
      </div>
    </div>
  );

  const renderMyComplaints = () => (
    <div className="cs-stack">
      <div className="cs-panel" style={{ padding: '14px' }}>
        <MapView complaints={listed.items} selectedComplaint={selectedComplaintForMap} height="320px" />
        <p className="cs-sub" style={{ margin: '12px 6px 0' }}>{t('dashboard_map_hint')}</p>
      </div>

      {listed.items.length > 0 ? (
        <div className="cs-stack cs-stagger" style={{ gap: '14px' }}>
          {listed.items.map((c) => (
            <article
              key={c._id}
              id={`complaint-${c._id}`}
              className={`cs-card cs-card-hover cz-report ${highlightedComplaintId === c._id ? 'is-highlighted' : ''}`}
            >
              <div>
                <div className="cz-report-top">
                  <button type="button" className="cz-report-id mono" onClick={() => openComplaintDetail(c)}>
                    {c.complaintId}
                  </button>
                  <CategoryLabel category={c.category} />
                  <StatusTag label={c.priority || 'Medium'} tone={c.priority || 'Medium'} />
                  {c.reRaisedFrom && <CategoryLabel category="re-raised" />}
                  <span className="cs-sub" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <Calendar size={14} strokeWidth={1.8} aria-hidden="true" />
                    {new Date(c.createdAt).toLocaleDateString()}
                  </span>
                </div>

                <button type="button" className="cs-address" onClick={() => handleAddressClick(c)}>
                  <MapPin size={17} strokeWidth={1.8} />
                  <span>{c.address || 'N/A'}</span>
                </button>

                <ProgressTrack status={c.status} />

                <div className="cz-report-actions">
                  <button type="button" className="cs-btn cs-btn-secondary cs-btn-sm" onClick={() => openComplaintDetail(c)}>
                    {t('details')}
                  </button>

                  {c.status === 'Resolved' && !c.feedback?.rating && (
                    <button
                      type="button"
                      className="cs-btn cs-btn-secondary cs-btn-sm"
                      onClick={() => {
                        setSelectedComplaintForFeedback(c);
                        setShowFeedbackModal(true);
                        setFeedbackRating(0);
                        setFeedbackComment('');
                      }}
                    >
                      <Star size={15} strokeWidth={1.8} />
                      <span>{t('dashboard_give_feedback')}</span>
                    </button>
                  )}

                  {c.status === 'Resolved' && (
                    <button
                      type="button"
                      className="cs-btn cs-btn-secondary cs-btn-sm"
                      onClick={() => {
                        setReRaiseSourceComplaint(c);
                        setFormData({
                          category: c.category || '',
                          address: c.address || '',
                          description: '',
                          latitude: c.location?.latitude ?? null,
                          longitude: c.location?.longitude ?? null,
                          image: null,
                          isAddressManual: false,
                        });
                        setShowModal(true);
                      }}
                    >
                      <RotateCcw size={15} strokeWidth={1.8} />
                      <span>{t('re_raise')}</span>
                    </button>
                  )}
                </div>

                {c.feedback?.rating && (
                  <div className="cz-feedback">
                    <span role="img" aria-label={t('rating_of_5', { n: c.feedback.rating })}>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star
                          key={n}
                          size={16}
                          strokeWidth={1.8}
                          fill={n <= c.feedback.rating ? 'var(--marigold)' : 'none'}
                          color={n <= c.feedback.rating ? 'var(--marigold)' : 'var(--border-strong)'}
                        />
                      ))}
                    </span>
                    <span className="cs-sub">
                      {t('submitted')} {new Date(c.feedback.submittedAt).toLocaleDateString()}
                    </span>
                    {c.feedback.comment && <p>{c.feedback.comment}</p>}
                  </div>
                )}
              </div>

              {(c.image || c.resolvedImage) && (
                <div className="cz-photos">
                  {c.image && (
                    <figure>
                      <button
                        type="button"
                        className="cs-photo"
                        onClick={() => openPreview(c.image)}
                        aria-label={t('reported_issue')}
                      >
                        <img src={getMediaUrl(c.image)} alt={t('reported_issue')} loading="lazy" />
                      </button>
                      <figcaption>{t('reported_issue')}</figcaption>
                    </figure>
                  )}
                  {c.resolvedImage && (
                    <figure>
                      <button
                        type="button"
                        className="cs-photo"
                        onClick={() => openPreview(c.resolvedImage)}
                        aria-label={t('resolved_evidence')}
                      >
                        <img src={getMediaUrl(c.resolvedImage)} alt={t('resolved_evidence')} loading="lazy" />
                      </button>
                      <figcaption className="cz-photo-ok">{t('resolved_evidence')}</figcaption>
                    </figure>
                  )}
                </div>
              )}
            </article>
          ))}
          <Pager page={listPage} totalPages={listed.totalPages} total={totalCount} onChange={setListPage} />
        </div>
      ) : (
        <div className="cs-panel">
          <EmptyState
            icon={FileText}
            title={t('no_complaints_yet')}
            hint={t('dashboard_first_hint')}
            action={
              <button type="button" className="cs-btn cs-btn-brand" onClick={openNewReport}>
                <Plus size={17} strokeWidth={2.2} />
                <span>{t('dashboard_report_issue_btn')}</span>
              </button>
            }
          />
        </div>
      )}
    </div>
  );

  const renderNotifications = () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2 style={{ fontSize: '24px', fontWeight: 700 }}>{t('real_time_alerts')}</h2>
        {realTimeNotifications.length > 0 && (
          <button type="button" className="cs-btn cs-btn-secondary cs-btn-sm" onClick={() => setRealTimeNotifications([])}>
            {t('clear_all')}
          </button>
        )}
      </div>

      {realTimeNotifications.length > 0 ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          {realTimeNotifications.map((notif, index) => {
            const isResolved = notif.status === 'Resolved';
            return (
              <button
                key={index}
                type="button"
                className="cs-card cs-card-hover"
                onClick={() => handleNotificationClick(notif.complaintId)}
                style={{
                  padding: 'var(--space-4)',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 'var(--space-3)',
                  textAlign: 'left',
                  width: '100%',
                }}
              >
                <span
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: 'var(--radius-md)',
                    backgroundColor: isResolved ? 'var(--positive-bg)' : 'var(--info-bg)',
                    color: isResolved ? 'var(--positive)' : 'var(--accent)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  {isResolved ? <CheckCircle2 size={16} strokeWidth={1.8} /> : <Wrench size={16} strokeWidth={1.8} />}
                </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 'var(--space-3)' }}>
                    <span style={{ fontSize: '14px', fontWeight: 500, color: 'var(--text-primary)' }}>{notif.title}</span>
                    <span className="mono" style={{ fontSize: '13px', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                      {new Date(notif.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <p style={{ marginTop: '4px', fontSize: '13px', color: 'var(--text-secondary)' }}>{notif.message}</p>
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="cs-panel">
          <EmptyState icon={Bell} title={t('dashboard_no_notifications')} hint={t('dashboard_notification_hint')} />
        </div>
      )}

      {updatedReports.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          <h3 style={{ fontSize: '14px', fontWeight: 500, color: 'var(--text-secondary)' }}>{t('history')}</h3>
          {updatedReports
            .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
            .map((c) => {
              const isResolved = c.status === 'Resolved';
              return (
                <button
                  key={c._id}
                  type="button"
                  className="cs-card cs-card-hover"
                  onClick={() => handleNotificationClick(c._id)}
                  style={{
                    padding: 'var(--space-4)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 'var(--space-3)',
                    width: '100%',
                    textAlign: 'left',
                  }}
                >
                  <span
                    style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: 'var(--radius-md)',
                      backgroundColor: isResolved ? 'var(--positive-bg)' : 'var(--info-bg)',
                      color: isResolved ? 'var(--positive)' : 'var(--accent)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    {isResolved ? <CheckCircle2 size={16} strokeWidth={1.8} /> : <Clock size={16} strokeWidth={1.8} />}
                  </span>
                  <div style={{ flex: 1, fontSize: '14px', color: 'var(--text-secondary)' }}>
                    {t('notif_updated', { id: c.complaintId, status: tLabel(c.status) })}
                  </div>
                  <span className="mono" style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                    {new Date(c.updatedAt).toLocaleDateString()}
                  </span>
                </button>
              );
            })}
        </div>
      )}
    </div>
  );

  const renderProfile = () => (
    <div className="cz-profile cs-stagger">
      <div className="cs-panel" style={{ padding: 'var(--space-6)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-4)', paddingBottom: 'var(--space-5)', borderBottom: '1px solid var(--border)' }}>
          <span className="cs-avatar is-large" aria-hidden="true">
            {(isEditingProfile ? profileForm.name || 'U' : userInfo.name).charAt(0).toUpperCase()}
          </span>
          <div style={{ flex: 1, minWidth: 0 }}>
            {isEditingProfile ? (
              <input
                id="profile-name"
                aria-label={t('auth_label_fullname')}
                type="text"
                className="cs-input"
                value={profileForm.name}
                onChange={(e) => setProfileForm((prev) => ({ ...prev, name: e.target.value }))}
              />
            ) : (
              <h2 style={{ fontSize: '26px', fontWeight: 700 }}>{userInfo.name}</h2>
            )}
            <div style={{ fontSize: '13px', color: 'var(--accent)', fontWeight: 500, marginTop: '4px' }}>
              {t('verified_citizen')}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ padding: 'var(--space-4) 0', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 'var(--space-4)' }}>
            <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>{t('citizen_id')}</span>
            <span className="mono" style={{ fontSize: '14px', fontWeight: 500 }}>{userInfo.citizenId}</span>
          </div>

          <div style={{ padding: 'var(--space-4) 0', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 'var(--space-4)' }}>
            <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>{t('aadhar_number')}</span>
            <span className="mono" style={{ fontSize: '14px', fontWeight: 500 }}>
              {userInfo.adharMasked || `xxxx-xxxx-${userInfo.adharLast4 || 'xxxx'}`}
            </span>
          </div>

          <div style={{ padding: 'var(--space-4) 0', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 'var(--space-4)' }}>
            <label htmlFor="profile-mobile" style={{ fontSize: '13px', color: 'var(--text-muted)' }}>{t('mobile_number')}</label>
            {isEditingProfile ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span className="mono" style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>+91</span>
                <input
                  id="profile-mobile"
                  type="text"
                  inputMode="numeric"
                  className="cs-input mono"
                  style={{ width: '160px', height: '36px' }}
                  value={profileForm.mobileNumber}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, '').slice(0, 10);
                    setProfileForm((prev) => ({ ...prev, mobileNumber: digits }));
                  }}
                  maxLength={10}
                />
              </div>
            ) : (
              <span className="mono" style={{ fontSize: '14px', fontWeight: 500 }}>+91 {userInfo.mobileNumber}</span>
            )}
          </div>

          {isEditingProfile && profileForm.mobileNumber !== userInfo.mobileNumber && (
            <div style={{ padding: 'var(--space-4) 0', borderBottom: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <label htmlFor="profile-curr-pass" style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                {t('msg_password_for_phone')}
              </label>
              <PasswordInput
                id="profile-curr-pass"
                className="cs-input"
                value={profileForm.currentPassword}
                onChange={(e) => setProfileForm((prev) => ({ ...prev, currentPassword: e.target.value }))}
                placeholder={t('sec_current_password')}
              />
              <Captcha resetKey={captcha.round} onToken={(token) => setCaptcha((prev) => ({ ...prev, token }))} />
              <label htmlFor="profile-code" style={{ marginTop: '8px', fontSize: '13px', color: 'var(--text-secondary)' }}>
                {t('phone_code_label')}
              </label>
              <div style={{ display: 'flex', gap: '8px' }}>
                <input
                  id="profile-code"
                  className="cs-input mono"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={phoneCode.value}
                  onChange={(e) => setPhoneCode({ ...phoneCode, value: e.target.value.replace(/\D/g, '') })}
                />
                <button type="button" className="cs-btn cs-btn-secondary" onClick={handleSendPhoneCode} disabled={phoneCode.sending}>
                  {t('auth_btn_send_otp')}
                </button>
              </div>
            </div>
          )}
        </div>

        <div style={{ display: 'flex', gap: 'var(--space-3)', marginTop: 'var(--space-6)', flexWrap: 'wrap' }}>
          {isEditingProfile ? (
            <>
              <button type="button" className="cs-btn cs-btn-accent" onClick={handleSaveProfile} disabled={profileSaving}>
                {t('save_changes')}
              </button>
              <button type="button" className="cs-btn cs-btn-secondary" onClick={handleCancelEditProfile} disabled={profileSaving}>
                {t('cancel')}
              </button>
            </>
          ) : (
            <button type="button" className="cs-btn cs-btn-secondary" onClick={handleStartEditProfile}>
              {t('edit_profile')}
            </button>
          )}
          <button type="button" className="cs-btn cs-btn-secondary" onClick={handleLogout}>
            {t('logout')}
          </button>
        </div>
      </div>

      <div className="cs-panel" style={{ padding: 'var(--space-6)' }}>
        <h3 style={{ fontSize: '22px', fontWeight: 700 }}>{t('sec_title')}</h3>
        <p style={{ margin: '6px 0 var(--space-4)', fontSize: '14px', color: 'var(--text-secondary)' }}>{t('sec_lead')}</p>
        <div style={{ display: 'flex', gap: 'var(--space-3)', flexWrap: 'wrap' }}>
          <button type="button" className="cs-btn cs-btn-secondary" onClick={() => navigate('/security')}>
            <ShieldCheck size={16} strokeWidth={1.8} />
            <span>{t('sec_open')}</span>
          </button>
          <button type="button" className="cs-btn cs-btn-secondary" onClick={handleDownloadData}>
            <Download size={16} strokeWidth={1.8} />
            <span>{t('download_data')}</span>
          </button>
        </div>
      </div>

      {/* Account deletion */}
      <div className="cs-panel" style={{ padding: 'var(--space-6)', borderColor: 'var(--danger-border)' }}>
        <h3 style={{ fontSize: '22px', fontWeight: 700, color: 'var(--danger)' }}>{t('delete_account')}</h3>
        <p style={{ marginTop: '6px', fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
          {t('delete_hint')}
        </p>
        <button
          type="button"
          className="cs-btn cs-btn-danger cs-btn-sm"
          style={{ marginTop: 'var(--space-4)' }}
          onClick={() => {
            setDeletePassword('');
            setShowDeleteAccountModal(true);
          }}
        >
          <Trash2 size={14} strokeWidth={1.8} />
          <span>{t('delete_account')}</span>
        </button>
      </div>
    </div>
  );

  const pageTitleMap = {
    Home: t('home'),
    'My Complaints': t('my_complaints'),
    Notifications: t('notifications'),
    Profile: t('profile'),
  };

  return (
    <AppShell
      roleLabel={t('citizen_dashboard')}
      userName={userInfo.name}
      userMeta={userInfo.citizenId}
      activeKey={activeTab}
      onSelectNav={setActiveTab}
      onLogout={handleLogout}
      logoutLabel={t('logout')}
      pageTitle={pageTitleMap[activeTab] || t('home')}
      navSections={[
        {
          label: t('nav_portal'),
          items: [
            { key: 'Home', label: t('home'), icon: LayoutDashboard },
            { key: 'My Complaints', label: t('my_complaints'), icon: FileText, count: totalCount },
            { key: 'Notifications', label: t('notifications'), icon: Bell, count: newNotificationsCount },
            { key: 'Profile', label: t('profile'), icon: User },
          ],
        },
      ]}
      sidebarFooterExtra={<LanguageSelector style={{ width: '100%' }} />}
      topActions={
        <button
          type="button"
          className="cs-btn cs-btn-brand"
          onClick={openNewReport}
        >
          <Plus size={16} strokeWidth={1.8} />
          <span>{t('raise_complaint')}</span>
        </button>
      }
    >
      <Toast notification={notification} />

      {activeTab === 'Home' && renderHome()}
      {activeTab === 'My Complaints' && renderMyComplaints()}
      {activeTab === 'Notifications' && renderNotifications()}
      {activeTab === 'Profile' && renderProfile()}

      {/* Raise / Re-raise Modal */}
      {showModal && (
        <Dialog label={reRaiseSourceComplaint ? t('re_raise') : t('raise_complaint')} onClose={resetReportModal} style={{ maxWidth: '960px', padding: 'var(--space-6)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 'var(--space-4)', borderBottom: '1px solid var(--border)', marginBottom: 'var(--space-5)' }}>
            <h2 style={{ fontSize: '26px', fontWeight: 700 }}>{reRaiseSourceComplaint ? t('re_raise') : t('raise_complaint')}</h2>
            <button type="button" className="cs-btn cs-btn-ghost cs-btn-sm cs-btn-icon" onClick={resetReportModal} aria-label={t('close')}>
              <X size={16} strokeWidth={1.8} />
            </button>
          </div>

          <form onSubmit={handleSubmitComplaint}>
            <div style={{ marginBottom: 'var(--space-4)' }}>
              <label htmlFor="complaint-category" style={{ display: 'block', fontSize: '13px', fontWeight: 500, marginBottom: '6px' }}>
                {t('issue_type')}
              </label>
              <select
                id="complaint-category"
                name="category"
                className="cs-select"
                value={formData.category}
                onChange={handleInputChange}
                required
              >
                <option value="" disabled>{t('issue_type_placeholder')}</option>
                {CATEGORIES.map(({ value, labelKey }) => (
                  <option key={value} value={value}>{t(labelKey)}</option>
                ))}
              </select>
            </div>

            <div style={{ marginBottom: 'var(--space-4)' }}>
              <label htmlFor="complaint-address" style={{ display: 'block', fontSize: '13px', fontWeight: 500, marginBottom: '6px' }}>
                {t('address')} {formData.latitude !== null && t('address_optional')}
              </label>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <Search size={16} strokeWidth={1.8} style={{ position: 'absolute', left: '12px', color: 'var(--text-muted)', pointerEvents: 'none' }} />
                <input
                  id="complaint-address"
                  type="text"
                  name="address"
                  className="cs-input"
                  style={{ paddingLeft: '38px', paddingRight: formData.address ? '36px' : '12px' }}
                  value={formData.address}
                  onChange={handleInputChange}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      searchAddress();
                    }
                  }}
                  autoComplete="off"
                  placeholder={t('address_search_placeholder')}
                  required={formData.latitude === null}
                />
                {formData.address && (
                  <button
                    type="button"
                    onClick={() => setFormData((prev) => ({ ...prev, address: '', latitude: null, longitude: null, isAddressManual: true }))}
                    aria-label={t('clear_address')}
                    style={{ position: 'absolute', right: '100px', width: '24px', height: '24px', borderRadius: 'var(--radius-xs)', border: 'none', backgroundColor: 'transparent', color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                  >
                    <X size={14} strokeWidth={1.8} />
                  </button>
                )}

                <button type="button" className="cs-btn cs-btn-secondary" style={{ marginLeft: '8px', flexShrink: 0 }} onClick={searchAddress}>
                  {t('search')}
                </button>
              </div>
              <MapPicker
                onLocationSelect={(latitude, longitude, address) => {
                  setAddressSearch(null);
                  setFormData((prev) => ({
                    ...prev,
                    latitude,
                    longitude,
                    address: address === null ? '' : address || prev.address,
                    isAddressManual: false,
                  }));
                }}
                location={formData.latitude !== null ? { latitude: formData.latitude, longitude: formData.longitude } : null}
                search={addressSearch}
              />
            </div>

            <div style={{ marginBottom: 'var(--space-5)' }}>
              <label htmlFor="complaint-description" style={{ display: 'block', fontSize: '13px', fontWeight: 500, marginBottom: '6px' }}>
                {t('description')} {t('optional')}
              </label>
              <textarea
                id="complaint-description"
                name="description"
                className="cs-textarea"
                style={{ minHeight: '68px' }}
                value={formData.description}
                onChange={handleInputChange}
                maxLength={2000}
                placeholder={t('description_placeholder')}
              />
              <div style={{ marginTop: '8px' }}>
                <VoiceInput
                  onError={(message) => setNotification({ type: 'error', message })}
                  onResult={({ transcription, category }) =>
                    setFormData((prev) => ({
                      ...prev,
                      description: [prev.description.trim(), transcription].filter(Boolean).join(' ').slice(0, 2000),
                      category: prev.category || (category === 'Other Issue' ? '' : category),
                    }))
                  }
                />
                <p className="cs-ai-note">{t('ai_note')}</p>
              </div>
            </div>

            <div className="cs-grid-2" style={{ gap: 'var(--space-6)' }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <span style={{ fontSize: '13px', fontWeight: 500 }}>{t('mark_location')}</span>
                  {formData.latitude !== null && (
                    <button
                      type="button"
                      onClick={() =>
                        setFormData((prev) => {
                          const updated = { ...prev, latitude: null, longitude: null };
                          if (!prev.isAddressManual) updated.address = '';
                          return updated;
                        })
                      }
                      style={{ background: 'none', border: 'none', color: 'var(--danger)', fontSize: '13px', fontWeight: 500, padding: 0 }}
                    >
                      {t('clear_marker')}
                    </button>
                  )}
                </div>

                <div id="map-only-container" style={{ height: '240px', borderRadius: 'var(--radius-lg)', overflow: 'hidden', border: '1px solid var(--border-strong)' }} />

                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', marginTop: 'var(--space-3)' }}>
                  <button type="button" onClick={getCurrentLocation} disabled={isGettingLocation} className="cs-btn cs-btn-secondary cs-btn-sm">
                    {isGettingLocation ? (
                      <>
                        <span className="cs-spinner" />
                        <span>{t('locating')}</span>
                      </>
                    ) : formData.latitude !== null ? (
                      <>
                        <CheckCircle2 size={14} strokeWidth={1.8} style={{ color: 'var(--positive)' }} />
                        <span>{t('msg_location_captured')}</span>
                      </>
                    ) : (
                      <>
                        <Crosshair size={14} strokeWidth={1.8} />
                        <span>{t('use_gps')}</span>
                      </>
                    )}
                  </button>
                  {formData.latitude !== null && formData.longitude !== null && (
                    <span className="mono" style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                      {Number(formData.latitude).toFixed(4)}, {Number(formData.longitude).toFixed(4)}
                    </span>
                  )}
                </div>
              </div>

              <div>
                <span style={{ display: 'block', fontSize: '13px', fontWeight: 500, marginBottom: '8px' }}>{t('upload_photo')}</span>
                <PhotoDrop id="file-input" file={formData.image} busy={isCompressing} onSelect={handlePhotoSelect} />
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-3)', marginTop: 'var(--space-6)', paddingTop: 'var(--space-4)', borderTop: '1px solid var(--border)' }}>
              <button type="button" className="cs-btn cs-btn-secondary" onClick={resetReportModal}>{t('cancel')}</button>
              <button type="submit" className="cs-btn cs-btn-accent" disabled={submitting || isCompressing}>
                {submitting ? t('submitting') : isCompressing ? t('preparing_photo') : t('submit')}
              </button>
            </div>
          </form>
        </Dialog>
      )}

      {/* Detail Modal */}
      {showComplaintDetailModal && selectedComplaintForDetail && (
        <Dialog label={selectedComplaintForDetail.complaintId} onClose={closeComplaintDetail} style={{ maxWidth: '880px', padding: 'var(--space-6)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 'var(--space-4)', paddingBottom: 'var(--space-4)', borderBottom: '1px solid var(--border)', marginBottom: 'var(--space-5)' }}>
            <div>
              <div className="mono" style={{ fontSize: '18px', fontWeight: 600 }}>{selectedComplaintForDetail.complaintId}</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '8px' }}>
                <CategoryLabel category={selectedComplaintForDetail.category} />
                <StatusTag label={selectedComplaintForDetail.priority || 'Medium'} tone={selectedComplaintForDetail.priority || 'Medium'} />
                <StatusTag label={selectedComplaintForDetail.status} tone={selectedComplaintForDetail.status} />
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <button
                type="button"
                className="cs-btn cs-btn-secondary cs-btn-sm"
                onClick={() => {
                  setActiveTab('My Complaints');
                  handleAddressClick(selectedComplaintForDetail);
                  closeComplaintDetail();
                }}
              >
                <MapPin size={14} strokeWidth={1.8} />
                <span>{t('locate_on_map')}</span>
              </button>
              <button type="button" className="cs-btn cs-btn-ghost cs-btn-sm cs-btn-icon" onClick={closeComplaintDetail} aria-label={t('close')}>
                <X size={16} strokeWidth={1.8} />
              </button>
            </div>
          </div>

          <div className="cs-grid-2" style={{ gap: 'var(--space-6)' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
              <div className="cs-card" style={{ padding: 'var(--space-4)', backgroundColor: 'var(--bg-page)' }}>
                <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>{t('address')}</div>
                <div style={{ fontSize: '14px', fontWeight: 500, marginTop: '4px' }}>{selectedComplaintForDetail.address || 'N/A'}</div>
              </div>
              {selectedComplaintForDetail.description && (
                <div className="cs-card" style={{ padding: 'var(--space-4)', backgroundColor: 'var(--bg-page)' }}>
                  <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>{t('description')}</div>
                  <div style={{ fontSize: '14px', marginTop: '4px' }}>{selectedComplaintForDetail.description}</div>
                </div>
              )}
              <div className="cs-grid-2">
                <div className="cs-card" style={{ padding: 'var(--space-4)', backgroundColor: 'var(--bg-page)' }}>
                  <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>{t('submitted')}</div>
                  <div className="mono" style={{ fontSize: '13px', marginTop: '4px' }}>{new Date(selectedComplaintForDetail.createdAt).toLocaleString()}</div>
                </div>
                <div className="cs-card" style={{ padding: 'var(--space-4)', backgroundColor: 'var(--bg-page)' }}>
                  <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>{t('photo_check')}</div>
                  <div style={{ fontSize: '13px', fontWeight: 500, marginTop: '4px' }}>
                    {t(selectedComplaintForDetail.isAuthentic ? 'photo_check_ok' : 'photo_check_pending')}
                  </div>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
              <div className="cs-card" style={{ padding: 'var(--space-4)', backgroundColor: 'var(--bg-page)' }}>
                <div style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '8px' }}>{t('reported_issue')}</div>
                {selectedComplaintForDetail.image ? (
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewImageUrl(getMediaUrl(selectedComplaintForDetail.image));
                      setShowImagePreview(true);
                    }}
                    aria-label={t('reported_issue')}
                    className="cs-photo" style={{ width: '100%', height: '210px' }}
                  >
                    <img src={getMediaUrl(selectedComplaintForDetail.image)} alt={t('reported_issue')} loading="lazy" />
                  </button>
                ) : (
                  <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>{t('no_photo')}</div>
                )}
              </div>

              <div className="cs-card" style={{ padding: 'var(--space-4)', backgroundColor: 'var(--bg-page)' }}>
                <div style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '8px' }}>{t('resolved_evidence')}</div>
                {selectedComplaintForDetail.resolvedImage ? (
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewImageUrl(getMediaUrl(selectedComplaintForDetail.resolvedImage));
                      setShowImagePreview(true);
                    }}
                    aria-label={t('resolved_evidence')}
                    className="cs-photo" style={{ width: '100%', height: '210px' }}
                  >
                    <img src={getMediaUrl(selectedComplaintForDetail.resolvedImage)} alt={t('resolved_evidence')} loading="lazy" />
                  </button>
                ) : (
                  <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>{t('no_photo')}</div>
                )}
              </div>
            </div>
          </div>
        </Dialog>
      )}

      {/* Feedback Modal */}
      {showFeedbackModal && (
        <Dialog label={t('rate_title')} onClose={() => setShowFeedbackModal(false)} style={{ maxWidth: '440px', padding: 'var(--space-6)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-3)' }}>
            <h2 style={{ fontSize: '24px', fontWeight: 700 }}>{t('rate_title')}</h2>
            <button type="button" className="cs-btn cs-btn-ghost cs-btn-sm cs-btn-icon" onClick={() => setShowFeedbackModal(false)} aria-label={t('close')}>
              <X size={16} strokeWidth={1.8} />
            </button>
          </div>
          <p style={{ fontSize: '14px', color: 'var(--text-secondary)', marginBottom: 'var(--space-5)' }}>
            {t('rate_question', { id: selectedComplaintForFeedback?.complaintId })}
          </p>
          <form onSubmit={handleFeedbackSubmit}>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 'var(--space-2)', marginBottom: 'var(--space-5)' }}>
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setFeedbackRating(star)}
                  aria-label={t('rating_of_5', { n: star })}
                  style={{
                    width: '40px',
                    height: '40px',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--border)',
                    backgroundColor: star <= feedbackRating ? 'var(--warning-bg)' : 'var(--bg-surface)',
                    color: star <= feedbackRating ? 'var(--warning)' : 'var(--text-muted)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Star size={18} strokeWidth={1.8} fill={star <= feedbackRating ? 'currentColor' : 'none'} />
                </button>
              ))}
            </div>
            <div style={{ marginBottom: 'var(--space-5)' }}>
              <label htmlFor="feedback-comment" style={{ display: 'block', fontSize: '13px', fontWeight: 500, marginBottom: '6px' }}>{t('comments')} {t('optional')}</label>
              <textarea id="feedback-comment" className="cs-textarea" value={feedbackComment} onChange={(e) => setFeedbackComment(e.target.value)} placeholder={t('comments_placeholder')} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-3)' }}>
              <button type="button" className="cs-btn cs-btn-secondary" onClick={() => setShowFeedbackModal(false)}>{t('cancel')}</button>
              <button type="submit" className="cs-btn cs-btn-accent" disabled={feedbackRating === 0}>{t('send_feedback')}</button>
            </div>
          </form>
        </Dialog>
      )}

      {/* Delete Account Confirmation Modal */}
      {showDeleteAccountModal && (
        <Dialog label={t('delete_title')} onClose={() => !deletingAccount && setShowDeleteAccountModal(false)} style={{ maxWidth: '420px', padding: 'var(--space-6)' }}>
          <h2 style={{ fontSize: '24px', fontWeight: 700, color: 'var(--danger)' }}>{t('delete_title')}</h2>
          <p style={{ marginTop: '8px', fontSize: '14px', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
            {t('delete_hint')} {t('msg_delete_password')}.
          </p>
          <div style={{ marginTop: 'var(--space-4)' }}>
            <label htmlFor="delete-acc-password" style={{ display: 'block', fontSize: '13px', fontWeight: 500, marginBottom: '6px' }}>
              {t('auth_label_password')}
            </label>
            <input
              id="delete-acc-password"
              type="password"
              className="cs-input"
              value={deletePassword}
              onChange={(e) => setDeletePassword(e.target.value)}
              required
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-3)', marginTop: 'var(--space-5)' }}>
            <button type="button" className="cs-btn cs-btn-secondary" onClick={() => setShowDeleteAccountModal(false)} disabled={deletingAccount}>
              {t('cancel')}
            </button>
            <button type="button" className="cs-btn cs-btn-danger" onClick={handleConfirmDeleteAccount} disabled={deletingAccount || !deletePassword}>
              {t('delete_confirm')}
            </button>
          </div>
        </Dialog>
      )}

      {/* Fullscreen Image Preview */}
      {showImagePreview && <ImagePreview src={previewImageUrl} onClose={() => setShowImagePreview(false)} />}

      <Chatbot />
    </AppShell>
  );
};

export default CitizenDashboard;
