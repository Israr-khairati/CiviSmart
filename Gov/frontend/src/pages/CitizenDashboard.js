import React, { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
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
  AlertCircle,
  Search,
  Crosshair,
  Camera,
  X,
  Wrench,
  Clock,
} from 'lucide-react';
import AppShell from '../components/AppShell';
import { StatusTag, CategoryLabel } from '../components/StatusPill';
import MapPicker from '../components/MapPicker';
import MapView from '../components/MapView';
import Chatbot from '../components/Chatbot';
import LanguageSelector from '../components/LanguageSelector';

const compressImage = (file, maxWidth = 800, maxHeight = 800, quality = 0.7) => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target.result;
      img.onload = () => {
        let width = img.width;
        let height = img.height;
        if (width > height) {
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }
        } else if (height > maxHeight) {
          width = Math.round((width * maxHeight) / height);
          height = maxHeight;
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error('Canvas is empty'));
              return;
            }
            const compressedFile = new File([blob], file.name, {
              type: file.type || 'image/jpeg',
              lastModified: Date.now(),
            });
            resolve(compressedFile);
          },
          file.type || 'image/jpeg',
          quality
        );
      };
      img.onerror = (error) => reject(error);
    };
    reader.onerror = (error) => reject(error);
  });
};

const CitizenDashboard = () => {
  const API_BASE_URL = 'http://localhost:5005';
  const { t } = useTranslation();
  const navigate = useNavigate();

  const [userInfo, setUserInfo] = useState(null);
  const [complaints, setComplaints] = useState([]);
  const [publicComplaints, setPublicComplaints] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [reRaiseSourceComplaint, setReRaiseSourceComplaint] = useState(null);
  const [notification, setNotification] = useState(null);
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [feedbackRating, setFeedbackRating] = useState(0);
  const [feedbackComment, setFeedbackComment] = useState('');
  const [selectedComplaintForFeedback, setSelectedComplaintForFeedback] = useState(null);
  const [activeTab, setActiveTab] = useState('Home');
  const [lastViewedNotifications, setLastViewedNotifications] = useState(
    localStorage.getItem('lastViewedNotifications')
      ? new Date(localStorage.getItem('lastViewedNotifications'))
      : new Date(0)
  );
  const [highlightedComplaintId, setHighlightedComplaintId] = useState(null);
  const [realTimeNotifications, setRealTimeNotifications] = useState(
    JSON.parse(localStorage.getItem('realTimeNotifications') || '[]')
  );
  const [selectedComplaintForMap, setSelectedComplaintForMap] = useState(null);
  const [showImagePreview, setShowImagePreview] = useState(false);
  const [previewImageUrl, setPreviewImageUrl] = useState('');
  const [showComplaintDetailModal, setShowComplaintDetailModal] = useState(false);
  const [selectedComplaintForDetail, setSelectedComplaintForDetail] = useState(null);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({ name: '', mobileNumber: '' });
  const [profileSaving, setProfileSaving] = useState(false);
  const [formData, setFormData] = useState({
    address: '',
    latitude: null,
    longitude: null,
    image: null,
    isAddressManual: false,
  });
  const [isGettingLocation, setIsGettingLocation] = useState(false);
  const [externalSearchQuery, setExternalSearchQuery] = useState('');
  const [isCompressing, setIsCompressing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const socketRef = useRef();

  useEffect(() => {
    localStorage.setItem('realTimeNotifications', JSON.stringify(realTimeNotifications));
  }, [realTimeNotifications]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (showImagePreview) setShowImagePreview(false);
        else if (showFeedbackModal) setShowFeedbackModal(false);
        else if (showComplaintDetailModal) setShowComplaintDetailModal(false);
        else if (showModal) {
          setShowModal(false);
          setReRaiseSourceComplaint(null);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showImagePreview, showFeedbackModal, showComplaintDetailModal, showModal]);

  const fetchComplaints = async (token) => {
    try {
      const { data } = await axios.get(`${API_BASE_URL}/api/complaints`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setComplaints(data);
    } catch (error) {
      console.error('Error fetching complaints:', error);
    }
  };

  const fetchPublicComplaints = async () => {
    try {
      const { data } = await axios.get(`${API_BASE_URL}/api/complaints/public`);
      setPublicComplaints(data);
    } catch (error) {
      console.error('Error fetching public complaints:', error);
    }
  };

  useEffect(() => {
    if (userInfo && userInfo._id) {
      socketRef.current = io(API_BASE_URL);

      socketRef.current.on('connect', () => {
        socketRef.current.emit('join', userInfo._id);
      });

      socketRef.current.on('notification', (data) => {
        setRealTimeNotifications((prev) => [data, ...prev]);
        setNotification({
          type: 'success',
          message: data.message,
        });
        fetchComplaints(userInfo.token);
      });

      return () => {
        if (socketRef.current) {
          socketRef.current.disconnect();
        }
      };
    }
  }, [userInfo]);

  useEffect(() => {
    if (activeTab === 'Notifications') {
      const now = new Date();
      setLastViewedNotifications(now);
      localStorage.setItem('lastViewedNotifications', now.toISOString());
    }
  }, [activeTab]);

  useEffect(() => {
    if (userInfo && !isEditingProfile) {
      setProfileForm({
        name: userInfo.name || '',
        mobileNumber: userInfo.mobileNumber || '',
      });
    }
  }, [userInfo, isEditingProfile]);

  useEffect(() => {
    const storedUserInfo = localStorage.getItem('userInfo');
    if (storedUserInfo) {
      const parsedUser = JSON.parse(storedUserInfo);
      if (parsedUser.userType === 'admin') {
        navigate('/admin-dashboard');
        return;
      }
      if (parsedUser.userType === 'officer') {
        navigate('/officer-dashboard');
        return;
      }
      setUserInfo(parsedUser);
      fetchComplaints(parsedUser.token);
      fetchPublicComplaints();
    } else {
      navigate('/login');
    }
  }, [navigate]);

  useEffect(() => {
    if (notification) {
      const timer = setTimeout(() => {
        setNotification(null);
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [notification]);

  useEffect(() => {
    if (!userInfo || !userInfo.token) return;
    const refresh = () => {
      fetchComplaints(userInfo.token);
      fetchPublicComplaints();
    };
    const intervalId = setInterval(refresh, 10000);
    return () => clearInterval(intervalId);
  }, [userInfo]);

  const processLocation = async (latitude, longitude) => {
    let fetchedAddress = '';
    try {
      const fetchers = [
        (async () => {
          const response = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=18&addressdetails=1`,
            {
              headers: { 'User-Agent': 'CiviSmart-Gov/1.0' },
              signal: AbortSignal.timeout(2500),
            }
          );
          const data = await response.json();
          if (data.address) {
            const addr = data.address;
            const parts = [];
            if (addr.house_number) parts.push(addr.house_number);
            if (addr.road) parts.push(addr.road);
            if (addr.suburb || addr.neighbourhood) parts.push(addr.suburb || addr.neighbourhood);
            if (addr.city_district) parts.push(addr.city_district);
            if (addr.city || addr.town || addr.village) parts.push(addr.city || addr.town || addr.village);
            if (parts.length > 0) return parts.join(', ');
            return data.display_name;
          }
          throw new Error('Nominatim failed');
        })(),
      ];

      if (window.google && window.google.maps) {
        fetchers.push(
          (async () => {
            const geocoder = new window.google.maps.Geocoder();
            const latlng = { lat: parseFloat(latitude), lng: parseFloat(longitude) };
            return new Promise((resolve, reject) => {
              geocoder.geocode({ location: latlng }, (results, status) => {
                if (status === 'OK' && results[0]) resolve(results[0].formatted_address);
                else reject(new Error('Google failed'));
              });
            });
          })()
        );
      }

      fetchedAddress = await Promise.any(fetchers);
    } catch (error) {
      fetchedAddress = '';
    }

    setFormData((prev) => ({
      ...prev,
      latitude,
      longitude,
      address: fetchedAddress || prev.address,
      isAddressManual: false,
    }));
    setNotification({ type: 'success', message: 'Location coordinates captured' });
    setIsGettingLocation(false);
  };

  const fetchIpBasedLocation = async () => {
    try {
      const response = await fetch('https://ipapi.co/json/');
      const data = await response.json();

      if (data.latitude && data.longitude) {
        processLocation(data.latitude, data.longitude);
        setNotification({ type: 'info', message: 'Location estimated from network' });
      } else {
        throw new Error('IP geolocation failed');
      }
    } catch (error) {
      setNotification({ type: 'error', message: 'Unable to retrieve location. Mark it manually on the map' });
      setIsGettingLocation(false);
    }
  };

  const getCurrentLocation = () => {
    setIsGettingLocation(true);

    if (
      !window.isSecureContext &&
      window.location.hostname !== 'localhost' &&
      window.location.hostname !== '127.0.0.1'
    ) {
      fetchIpBasedLocation();
      return;
    }

    if (!navigator.geolocation) {
      setNotification({ type: 'error', message: 'Geolocation is not supported by your browser' });
      setIsGettingLocation(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        processLocation(latitude, longitude);
      },
      (error) => {
        let errorMsg = 'Unable to retrieve your location';
        if (error.code === 1) {
          errorMsg = 'Location permission denied. Enable browser location access or pin manually';
        } else if (error.code === 2 || error.code === 3) {
          fetchIpBasedLocation();
          return;
        }
        setNotification({ type: 'error', message: errorMsg });
        setIsGettingLocation(false);
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 }
    );
  };

  const handleLogout = () => {
    localStorage.removeItem('userInfo');
    navigate('/login');
  };

  const handleStartEditProfile = () => {
    setProfileForm({
      name: userInfo?.name || '',
      mobileNumber: userInfo?.mobileNumber || '',
    });
    setIsEditingProfile(true);
  };

  const handleCancelEditProfile = () => {
    setProfileForm({
      name: userInfo?.name || '',
      mobileNumber: userInfo?.mobileNumber || '',
    });
    setIsEditingProfile(false);
  };

  const handleSaveProfile = async () => {
    if (!userInfo?.token || profileSaving) return;

    const name = String(profileForm.name || '').trim();
    const mobileDigits = String(profileForm.mobileNumber || '').replace(/\D/g, '');

    if (!name) {
      setNotification({ type: 'error', message: 'Name is required' });
      return;
    }
    if (mobileDigits.length !== 10) {
      setNotification({ type: 'error', message: 'Mobile number must be exactly 10 digits' });
      return;
    }

    setProfileSaving(true);
    try {
      const { data } = await axios.put(
        `${API_BASE_URL}/api/users/profile`,
        { name, mobileNumber: mobileDigits },
        { headers: { Authorization: `Bearer ${userInfo.token}` } }
      );
      setUserInfo(data);
      localStorage.setItem('userInfo', JSON.stringify(data));
      setIsEditingProfile(false);
      setNotification({ type: 'success', message: 'Profile details saved' });
    } catch (error) {
      setNotification({
        type: 'error',
        message: error.response?.data?.message || 'Failed to update profile',
      });
    } finally {
      setProfileSaving(false);
    }
  };

  const handleNotificationClick = (complaintId) => {
    setActiveTab('My Complaints');
    setHighlightedComplaintId(complaintId);

    setTimeout(() => {
      const element = document.getElementById(`complaint-${complaintId}`);
      if (element) {
        element.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 100);

    setTimeout(() => {
      setHighlightedComplaintId(null);
    }, 4000);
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

  useEffect(() => {
    if (formData.isAddressManual && formData.address.length >= 3) {
      const timer = setTimeout(() => {
        setExternalSearchQuery(formData.address);
      }, 500);
      return () => clearTimeout(timer);
    }
    if (formData.isAddressManual && formData.address.length < 3) {
      setExternalSearchQuery('');
    }
  }, [formData.address, formData.isAddressManual]);

  const handleFileChange = async (e) => {
    const file = e.target.files[0];
    if (file && file.type.startsWith('image/')) {
      setIsCompressing(true);
      try {
        const compressedFile = await compressImage(file);
        setFormData((prev) => ({ ...prev, image: compressedFile }));
      } catch (error) {
        setFormData((prev) => ({ ...prev, image: file }));
      } finally {
        setIsCompressing(false);
      }
    } else if (file) {
      setFormData((prev) => ({ ...prev, image: file }));
    }
  };

  const resetReportModal = () => {
    setShowModal(false);
    setFormData({ address: '', latitude: null, longitude: null, image: null, isAddressManual: false });
    setReRaiseSourceComplaint(null);
  };

  const handleSubmitComplaint = async (e) => {
    e.preventDefault();
    if (submitting) return;

    if (!formData.address && !formData.latitude) {
      setNotification({ message: 'Provide an address or mark the location on the map', type: 'error' });
      return;
    }

    setSubmitting(true);
    try {
      const submitData = new FormData();
      submitData.append('address', formData.address);
      if (formData.latitude) submitData.append('latitude', formData.latitude);
      if (formData.longitude) submitData.append('longitude', formData.longitude);
      if (formData.image) submitData.append('image', formData.image);
      if (reRaiseSourceComplaint?._id) submitData.append('reRaisedFrom', reRaiseSourceComplaint._id);
      if (reRaiseSourceComplaint?.category) submitData.append('category', reRaiseSourceComplaint.category);

      await axios.post(`${API_BASE_URL}/api/complaints`, submitData, {
        headers: { Authorization: `Bearer ${userInfo.token}` },
      });

      resetReportModal();
      fetchComplaints(userInfo.token);
      setNotification({ message: 'Report submitted', type: 'success' });
    } catch (error) {
      const message =
        error.response?.data?.message || error.message || 'Failed to submit report';
      setNotification({ message, type: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleFeedbackSubmit = async (e) => {
    e.preventDefault();
    if (feedbackRating === 0) {
      setNotification({ message: 'Select a rating before submitting', type: 'error' });
      return;
    }

    try {
      await axios.post(
        `${API_BASE_URL}/api/complaints/${selectedComplaintForFeedback._id}/feedback`,
        { rating: feedbackRating, comment: feedbackComment },
        { headers: { Authorization: `Bearer ${userInfo.token}` } }
      );

      setShowFeedbackModal(false);
      setNotification({ message: 'Feedback submitted', type: 'success' });
      fetchComplaints(userInfo.token);
    } catch (error) {
      setNotification({ message: 'Failed to submit feedback', type: 'error' });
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

  if (!userInfo) {
    return (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100vh',
          backgroundColor: 'var(--bg-page)',
          color: 'var(--text-secondary)',
          gap: '10px',
        }}
      >
        <span className="cs-spinner" />
        <span>Loading portal</span>
      </div>
    );
  }

  const pendingCount = complaints.filter((c) => c.status === 'Pending').length;
  const inProgressCount = complaints.filter((c) => c.status === 'In Progress').length;
  const resolvedCount = complaints.filter((c) => c.status === 'Resolved').length;
  const totalCount = complaints.length;
  const totalActive = pendingCount + inProgressCount;

  const newNotificationsCount = complaints.filter(
    (c) => c.status !== 'Pending' && new Date(c.updatedAt) > lastViewedNotifications
  ).length;

  const handledPercentage =
    totalCount > 0 ? Math.round((resolvedCount / totalCount) * 100) : 0;

  const pendingPct = totalCount > 0 ? (pendingCount / totalCount) * 100 : 0;
  const inProgressPct = totalCount > 0 ? (inProgressCount / totalCount) * 100 : 0;
  const resolvedPct = totalCount > 0 ? (resolvedCount / totalCount) * 100 : 0;

  const renderHome = () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
      {/* Compact stat row */}
      <div className="cs-grid-3">
        <div className="cs-card" style={{ padding: 'var(--space-5)' }}>
          <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
            {t('dashboard_active_complaints')}
          </div>
          <div
            className="tabular-nums"
            style={{
              fontSize: '30px',
              lineHeight: 1.1,
              fontWeight: 500,
              color: 'var(--text-primary)',
              marginTop: 'var(--space-2)',
            }}
          >
            {totalActive}
          </div>
          <div className="tabular-nums" style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: 'var(--space-2)' }}>
            {pendingCount} pending · {inProgressCount} in progress
          </div>
        </div>

        <div className="cs-card" style={{ padding: 'var(--space-5)' }}>
          <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
            {t('dashboard_status_resolved')}
          </div>
          <div
            className="tabular-nums"
            style={{
              fontSize: '30px',
              lineHeight: 1.1,
              fontWeight: 500,
              color: 'var(--text-primary)',
              marginTop: 'var(--space-2)',
            }}
          >
            {resolvedCount}
          </div>
          <div className="tabular-nums" style={{ fontSize: '12px', color: 'var(--positive)', marginTop: 'var(--space-2)' }}>
            {resolvedCount} closed with photo proof
          </div>
        </div>

        <div className="cs-card" style={{ padding: 'var(--space-5)' }}>
          <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
            {t('dashboard_resolution_rate')}
          </div>
          <div
            className="tabular-nums"
            style={{
              fontSize: '30px',
              lineHeight: 1.1,
              fontWeight: 500,
              color: 'var(--accent)',
              marginTop: 'var(--space-2)',
            }}
          >
            {handledPercentage}%
          </div>
          <div className="tabular-nums" style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: 'var(--space-2)' }}>
            {resolvedCount} of {totalCount} total reports
          </div>
        </div>
      </div>

      {/* Main asymmetric row */}
      <div className="cs-grid-asymmetric">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
          {/* Primary report intake card */}
          <section className="cs-panel" style={{ padding: 'var(--space-6)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 'var(--space-4)', flexWrap: 'wrap' }}>
              <div style={{ maxWidth: '520px' }}>
                <h2 style={{ fontSize: '20px', fontWeight: 500, color: 'var(--text-primary)', lineHeight: 1.25 }}>
                  {t('report_issue')}
                </h2>
                <p style={{ marginTop: 'var(--space-2)', fontSize: '14px', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                  {t('dashboard_upload_desc')}
                </p>
              </div>
              <button
                type="button"
                className="cs-btn cs-btn-accent"
                onClick={() => {
                  setReRaiseSourceComplaint(null);
                  setShowModal(true);
                }}
              >
                <Plus size={16} strokeWidth={1.5} />
                <span>{t('raise_complaint')}</span>
              </button>
            </div>
          </section>

          {/* Status breakdown chart */}
          <section className="cs-panel" style={{ padding: 'var(--space-6)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-4)' }}>
              <h2 style={{ fontSize: '16px', fontWeight: 500, color: 'var(--text-primary)' }}>
                {t('dashboard_analysis')}
              </h2>
              <button
                type="button"
                className="cs-btn cs-btn-secondary cs-btn-sm"
                onClick={() => setActiveTab('My Complaints')}
              >
                {t('view_all')}
              </button>
            </div>

            {/* Single stacked bar */}
            <div
              style={{
                height: '10px',
                borderRadius: 'var(--radius-xs)',
                backgroundColor: 'var(--bg-raised)',
                overflow: 'hidden',
                display: 'flex',
                gap: '2px',
              }}
            >
              {resolvedPct > 0 && (
                <div style={{ width: `${resolvedPct}%`, backgroundColor: 'var(--positive)' }} />
              )}
              {inProgressPct > 0 && (
                <div style={{ width: `${inProgressPct}%`, backgroundColor: 'var(--accent)' }} />
              )}
              {pendingPct > 0 && (
                <div style={{ width: `${pendingPct}%`, backgroundColor: 'var(--warning)' }} />
              )}
            </div>

            <div
              style={{
                marginTop: 'var(--space-5)',
                display: 'flex',
                flexDirection: 'column',
                borderTop: '1px solid var(--border)',
              }}
            >
              {[
                { label: t('dashboard_status_pending'), count: pendingCount, color: 'var(--warning)' },
                { label: t('dashboard_status_inprogress'), count: inProgressCount, color: 'var(--accent)' },
                { label: t('dashboard_status_resolved'), count: resolvedCount, color: 'var(--positive)' },
              ].map((row) => (
                <div
                  key={row.label}
                  style={{
                    height: '40px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    borderBottom: '1px solid var(--border)',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '14px', color: 'var(--text-secondary)' }}>
                    <span
                      aria-hidden="true"
                      style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: row.color }}
                    />
                    {row.label}
                  </span>
                  <span className="mono" style={{ fontSize: '14px', fontWeight: 500, color: 'var(--text-primary)' }}>
                    {row.count}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Right rail: nearby reports */}
        <section className="cs-panel" style={{ padding: 'var(--space-6)', display: 'flex', flexDirection: 'column' }}>
          <h2 style={{ fontSize: '16px', fontWeight: 500, color: 'var(--text-primary)', marginBottom: 'var(--space-4)' }}>
            {t('dashboard_nearby_issues')}
          </h2>

          {publicComplaints.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
              {publicComplaints.slice(0, 5).map((issue, idx) => (
                <div
                  key={issue._id || idx}
                  style={{
                    padding: 'var(--space-3) 0',
                    borderTop: idx === 0 ? '1px solid var(--border)' : 'none',
                    borderBottom: '1px solid var(--border)',
                    display: 'flex',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    gap: 'var(--space-3)',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '14px', fontWeight: 500, color: 'var(--text-primary)' }}>
                      {issue.category}
                    </div>
                    <div
                      style={{
                        fontSize: '13px',
                        color: 'var(--text-muted)',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        marginTop: '2px',
                      }}
                    >
                      {issue.address ? issue.address.split(',')[0] : 'Local street'}
                    </div>
                  </div>
                  <StatusTag label={issue.status || 'Pending'} tone={issue.status || 'Pending'} />
                </div>
              ))}
            </div>
          ) : (
            <div
              style={{
                padding: 'var(--space-6) 0',
                fontSize: '14px',
                color: 'var(--text-muted)',
                flex: 1,
              }}
            >
              {t('dashboard_no_nearby')}
            </div>
          )}

          <button
            type="button"
            className="cs-btn cs-btn-secondary"
            style={{ width: '100%', marginTop: 'var(--space-4)' }}
            onClick={() => {
              setReRaiseSourceComplaint(null);
              setShowModal(true);
            }}
          >
            {t('dashboard_report_issue_btn')}
          </button>
        </section>
      </div>
    </div>
  );

  const renderMyComplaints = () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
      <div className="cs-panel" style={{ padding: 'var(--space-4)' }}>
        <MapView complaints={complaints} selectedComplaint={selectedComplaintForMap} height="300px" />
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            fontSize: '12px',
            color: 'var(--text-muted)',
            marginTop: 'var(--space-3)',
          }}
        >
          <MapPin size={14} strokeWidth={1.5} />
          <span>Select any report address below to center the map</span>
        </div>
      </div>

      {complaints.length > 0 ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          {[...complaints]
            .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
            .map((c) => {
              const isHighlighted = highlightedComplaintId === c._id;
              return (
                <article
                  key={c._id}
                  id={`complaint-${c._id}`}
                  className="cs-card"
                  onClick={() => openComplaintDetail(c)}
                  style={{
                    padding: 'var(--space-5)',
                    cursor: 'pointer',
                    borderColor: isHighlighted ? 'var(--accent)' : 'var(--border)',
                    boxShadow: isHighlighted ? '0 0 0 2px var(--focus-ring)' : 'var(--shadow-xs)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    gap: 'var(--space-5)',
                    flexWrap: 'wrap',
                    transition: 'border-color var(--duration-fast) var(--ease-out)',
                  }}
                >
                  <div style={{ flex: 1, minWidth: '260px' }}>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 'var(--space-3)',
                        flexWrap: 'wrap',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
                        <span
                          className="mono"
                          style={{
                            fontSize: '12px',
                            fontWeight: 500,
                            color: 'var(--text-primary)',
                            backgroundColor: 'var(--bg-raised)',
                            padding: '3px 8px',
                            borderRadius: 'var(--radius-xs)',
                            border: '1px solid var(--border)',
                          }}
                        >
                          {c.complaintId}
                        </span>
                        <CategoryLabel category={c.category} />
                        <StatusTag label={c.priority || 'Medium'} tone={c.priority || 'Medium'} />
                        <StatusTag label={c.status} tone={c.status} />
                        {c.reRaisedFrom && (
                          <span
                            style={{
                              padding: '3px 8px',
                              borderRadius: 'var(--radius-sm)',
                              fontSize: '12px',
                              fontWeight: 500,
                              backgroundColor: 'var(--bg-raised)',
                              color: 'var(--text-secondary)',
                              border: '1px solid var(--border-strong)',
                            }}
                          >
                            Re-raised
                          </span>
                        )}
                      </div>

                      <span
                        className="mono"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          fontSize: '12px',
                          color: 'var(--text-muted)',
                        }}
                      >
                        <Calendar size={14} strokeWidth={1.5} />
                        {new Date(c.createdAt).toLocaleDateString()}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleAddressClick(c);
                      }}
                      style={{
                        marginTop: 'var(--space-3)',
                        background: 'none',
                        border: 'none',
                        padding: 0,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        fontSize: '14px',
                        color: 'var(--accent)',
                        textAlign: 'left',
                      }}
                    >
                      <MapPin size={15} strokeWidth={1.5} style={{ flexShrink: 0 }} />
                      <span>{c.address || 'N/A'}</span>
                    </button>

                    {c.feedback?.rating && (
                      <div
                        style={{
                          marginTop: 'var(--space-3)',
                          padding: 'var(--space-3)',
                          backgroundColor: 'var(--bg-page)',
                          borderRadius: 'var(--radius-md)',
                          border: '1px solid var(--border)',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <div style={{ display: 'inline-flex', gap: '2px', color: 'var(--warning)' }}>
                            {[...Array(5)].map((_, i) => (
                              <Star
                                key={i}
                                size={14}
                                strokeWidth={1.5}
                                fill={i < c.feedback.rating ? 'currentColor' : 'none'}
                                style={{ color: i < c.feedback.rating ? 'var(--warning)' : 'var(--border-strong)' }}
                              />
                            ))}
                          </div>
                          <span className="mono" style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                            {t('submitted')} {new Date(c.feedback.submittedAt).toLocaleDateString()}
                          </span>
                        </div>
                        {c.feedback.comment && (
                          <p style={{ marginTop: '4px', fontSize: '13px', color: 'var(--text-secondary)' }}>
                            {c.feedback.comment}
                          </p>
                        )}
                      </div>
                    )}

                    {c.status === 'Resolved' && (
                      <div style={{ display: 'flex', gap: 'var(--space-2)', marginTop: 'var(--space-3)', flexWrap: 'wrap' }}>
                        {!c.feedback?.rating && (
                          <button
                            type="button"
                            className="cs-btn cs-btn-secondary cs-btn-sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedComplaintForFeedback(c);
                              setShowFeedbackModal(true);
                              setFeedbackRating(0);
                              setFeedbackComment('');
                            }}
                          >
                            <Star size={14} strokeWidth={1.5} />
                            <span>{t('dashboard_give_feedback')}</span>
                          </button>
                        )}

                        <button
                          type="button"
                          className="cs-btn cs-btn-secondary cs-btn-sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            setReRaiseSourceComplaint(c);
                            setFormData({
                              address: c.address || '',
                              latitude: c.location?.latitude ?? null,
                              longitude: c.location?.longitude ?? null,
                              image: null,
                              isAddressManual: false,
                            });
                            setShowModal(true);
                          }}
                        >
                          <RotateCcw size={14} strokeWidth={1.5} />
                          <span>{t('re_raise')}</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {(c.image || c.resolvedImage) && (
                    <div style={{ display: 'flex', gap: 'var(--space-3)', flexShrink: 0 }}>
                      {c.image && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                            {t('reported_issue')}
                          </span>
                          <img
                            src={`${API_BASE_URL}${c.image}`}
                            alt="Reported evidence"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPreviewImageUrl(`${API_BASE_URL}${c.image}`);
                              setShowImagePreview(true);
                            }}
                            style={{
                              width: '88px',
                              height: '88px',
                              objectFit: 'cover',
                              borderRadius: 'var(--radius-md)',
                              border: '1px solid var(--border)',
                              cursor: 'zoom-in',
                            }}
                          />
                        </div>
                      )}
                      {c.resolvedImage && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <span style={{ fontSize: '11px', color: 'var(--positive)' }}>
                            {t('resolved_evidence')}
                          </span>
                          <img
                            src={`${API_BASE_URL}${c.resolvedImage}`}
                            alt="Resolved evidence"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPreviewImageUrl(`${API_BASE_URL}${c.resolvedImage}`);
                              setShowImagePreview(true);
                            }}
                            style={{
                              width: '88px',
                              height: '88px',
                              objectFit: 'cover',
                              borderRadius: 'var(--radius-md)',
                              border: '1px solid var(--positive-border)',
                              cursor: 'zoom-in',
                            }}
                          />
                        </div>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
        </div>
      ) : (
        <div className="cs-panel" style={{ padding: 'var(--space-12)', textAlign: 'center', color: 'var(--text-muted)' }}>
          {t('no_complaints_yet')}
        </div>
      )}
    </div>
  );

  const renderNotifications = () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2 style={{ fontSize: '18px', fontWeight: 500, color: 'var(--text-primary)' }}>
          {t('real_time_alerts')}
        </h2>
        {realTimeNotifications.length > 0 && (
          <button
            type="button"
            className="cs-btn cs-btn-secondary cs-btn-sm"
            onClick={() => setRealTimeNotifications([])}
          >
            {t('clear_all')}
          </button>
        )}
      </div>

      {realTimeNotifications.length > 0 ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          {realTimeNotifications.map((notif, index) => {
            const isResolved = notif.status === 'Resolved';
            return (
              <div
                key={index}
                className="cs-card"
                onClick={() => handleNotificationClick(notif.complaintId)}
                style={{
                  padding: 'var(--space-4)',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 'var(--space-3)',
                  cursor: 'pointer',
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
                  {isResolved ? <CheckCircle2 size={16} strokeWidth={1.5} /> : <Wrench size={16} strokeWidth={1.5} />}
                </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 'var(--space-3)' }}>
                    <span style={{ fontSize: '14px', fontWeight: 500, color: 'var(--text-primary)' }}>
                      {notif.title}
                    </span>
                    <span className="mono" style={{ fontSize: '12px', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                      {new Date(notif.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <p style={{ marginTop: '4px', fontSize: '13px', color: 'var(--text-secondary)' }}>
                    {notif.message}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div
          className="cs-panel"
          style={{
            padding: 'var(--space-10)',
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 'var(--space-2)',
          }}
        >
          <Bell size={18} strokeWidth={1.5} style={{ color: 'var(--text-muted)' }} />
          <div style={{ fontSize: '14px', fontWeight: 500, color: 'var(--text-primary)' }}>
            {t('dashboard_no_notifications')}
          </div>
          <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
            {t('dashboard_notification_hint')}
          </div>
        </div>
      )}

      {complaints.filter((c) => c.status !== 'Pending').length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          <h3 style={{ fontSize: '14px', fontWeight: 500, color: 'var(--text-secondary)' }}>
            {t('history')}
          </h3>
          {complaints
            .filter((c) => c.status !== 'Pending')
            .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
            .map((c) => {
              const isResolved = c.status === 'Resolved';
              return (
                <div
                  key={c._id}
                  className="cs-card"
                  onClick={() => handleNotificationClick(c._id)}
                  style={{
                    padding: 'var(--space-4)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 'var(--space-3)',
                    cursor: 'pointer',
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
                    {isResolved ? <CheckCircle2 size={16} strokeWidth={1.5} /> : <Clock size={16} strokeWidth={1.5} />}
                  </span>
                  <div style={{ flex: 1, fontSize: '14px', color: 'var(--text-secondary)' }}>
                    Report <span className="mono" style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{c.complaintId}</span> updated to{' '}
                    <span style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{c.status}</span>
                  </div>
                  <span className="mono" style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                    {new Date(c.updatedAt).toLocaleDateString()}
                  </span>
                </div>
              );
            })}
        </div>
      )}
    </div>
  );

  const renderProfile = () => (
    <div style={{ maxWidth: '580px' }}>
      <div className="cs-panel" style={{ padding: 'var(--space-6)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-4)', paddingBottom: 'var(--space-5)', borderBottom: '1px solid var(--border)' }}>
          <div
            aria-hidden="true"
            style={{
              width: '56px',
              height: '56px',
              borderRadius: 'var(--radius-lg)',
              backgroundColor: 'var(--accent-subtle)',
              color: 'var(--accent)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '20px',
              fontWeight: 600,
              flexShrink: 0,
            }}
          >
            {(isEditingProfile ? profileForm.name || 'U' : userInfo.name).charAt(0).toUpperCase()}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            {isEditingProfile ? (
              <input
                type="text"
                className="cs-input"
                value={profileForm.name}
                onChange={(e) => setProfileForm((prev) => ({ ...prev, name: e.target.value }))}
              />
            ) : (
              <h2 style={{ fontSize: '20px', fontWeight: 500, color: 'var(--text-primary)' }}>
                {userInfo.name}
              </h2>
            )}
            <div style={{ fontSize: '13px', color: 'var(--accent)', fontWeight: 500, marginTop: '4px' }}>
              {t('verified_citizen')}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ padding: 'var(--space-4) 0', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 'var(--space-4)' }}>
            <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>{t('citizen_id')}</span>
            <span className="mono" style={{ fontSize: '14px', fontWeight: 500, color: 'var(--text-primary)' }}>
              {userInfo.citizenId}
            </span>
          </div>

          <div style={{ padding: 'var(--space-4) 0', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 'var(--space-4)' }}>
            <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>{t('aadhar_number')}</span>
            <span className="mono" style={{ fontSize: '14px', fontWeight: 500, color: 'var(--text-primary)' }}>
              xxxx-xxxx-{userInfo.adharNumber.slice(-4)}
            </span>
          </div>

          <div style={{ padding: 'var(--space-4) 0', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 'var(--space-4)' }}>
            <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>{t('mobile_number')}</span>
            {isEditingProfile ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span className="mono" style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>+91</span>
                <input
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
              <span className="mono" style={{ fontSize: '14px', fontWeight: 500, color: 'var(--text-primary)' }}>
                +91 {userInfo.mobileNumber}
              </span>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', gap: 'var(--space-3)', marginTop: 'var(--space-6)', flexWrap: 'wrap' }}>
          {isEditingProfile ? (
            <>
              <button
                type="button"
                className="cs-btn cs-btn-accent"
                onClick={handleSaveProfile}
                disabled={profileSaving}
              >
                {profileSaving ? 'Saving' : t('save_changes')}
              </button>
              <button
                type="button"
                className="cs-btn cs-btn-secondary"
                onClick={handleCancelEditProfile}
                disabled={profileSaving}
              >
                {t('cancel')}
              </button>
            </>
          ) : (
            <button type="button" className="cs-btn cs-btn-secondary" onClick={handleStartEditProfile}>
              {t('edit_profile')}
            </button>
          )}
          <button type="button" className="cs-btn cs-btn-danger" onClick={handleLogout}>
            {t('logout')}
          </button>
        </div>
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
          label: 'Portal',
          items: [
            { key: 'Home', label: t('home'), icon: LayoutDashboard },
            { key: 'My Complaints', label: t('my_complaints'), icon: FileText, count: complaints.length },
            { key: 'Notifications', label: t('notifications'), icon: Bell, count: newNotificationsCount },
            { key: 'Profile', label: t('profile'), icon: User },
          ],
        },
      ]}
      sidebarFooterExtra={<LanguageSelector style={{ width: '100%' }} />}
      topActions={
        <button
          type="button"
          className="cs-btn cs-btn-accent cs-btn-sm"
          onClick={() => {
            setReRaiseSourceComplaint(null);
            setShowModal(true);
          }}
        >
          <Plus size={16} strokeWidth={1.5} />
          <span>{t('raise_complaint')}</span>
        </button>
      }
    >
      {notification && (
        <div className="cs-toast" role="status">
          {notification.type === 'success' ? (
            <CheckCircle2 size={16} strokeWidth={1.5} style={{ color: 'var(--positive)', flexShrink: 0 }} />
          ) : (
            <AlertCircle size={16} strokeWidth={1.5} style={{ color: 'var(--danger)', flexShrink: 0 }} />
          )}
          <span>{notification.message}</span>
        </div>
      )}

      {activeTab === 'Home' && renderHome()}
      {activeTab === 'My Complaints' && renderMyComplaints()}
      {activeTab === 'Notifications' && renderNotifications()}
      {activeTab === 'Profile' && renderProfile()}

      {/* Raise / Re-raise Complaint Modal */}
      {showModal && (
        <div className="cs-modal-overlay" onClick={resetReportModal}>
          <div
            className="cs-modal"
            role="dialog"
            aria-modal="true"
            style={{ maxWidth: '960px', padding: 'var(--space-6)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingBottom: 'var(--space-4)',
                borderBottom: '1px solid var(--border)',
                marginBottom: 'var(--space-5)',
              }}
            >
              <h2 style={{ fontSize: '20px', fontWeight: 500, color: 'var(--text-primary)' }}>
                {reRaiseSourceComplaint ? t('re_raise') : t('raise_complaint')}
              </h2>
              <button
                type="button"
                className="cs-btn cs-btn-ghost cs-btn-sm"
                style={{ width: '32px', padding: 0 }}
                onClick={resetReportModal}
                aria-label="Close modal"
              >
                <X size={16} strokeWidth={1.5} />
              </button>
            </div>

            <form onSubmit={handleSubmitComplaint}>
              <div style={{ marginBottom: 'var(--space-5)' }}>
                <label
                  htmlFor="complaint-address"
                  style={{ display: 'block', fontSize: '13px', fontWeight: 500, color: 'var(--text-primary)', marginBottom: '6px' }}
                >
                  {t('address')} {formData.latitude ? '(optional when pinned on map)' : ''}
                </label>
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                  <Search
                    size={16}
                    strokeWidth={1.5}
                    style={{ position: 'absolute', left: '12px', color: 'var(--text-muted)', pointerEvents: 'none' }}
                  />
                  <input
                    id="complaint-address"
                    type="text"
                    name="address"
                    className="cs-input"
                    style={{ paddingLeft: '38px', paddingRight: formData.address ? '36px' : '12px' }}
                    value={formData.address}
                    onChange={handleInputChange}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') e.preventDefault();
                    }}
                    onFocus={() => {
                      if (formData.address.length >= 3) {
                        setExternalSearchQuery(formData.address);
                      }
                    }}
                    onBlur={() => {
                      setTimeout(() => setExternalSearchQuery(''), 200);
                    }}
                    autoComplete="off"
                    placeholder={t('address_search_placeholder')}
                    required={!formData.latitude}
                  />

                  {formData.address && (
                    <button
                      type="button"
                      onClick={() =>
                        setFormData((prev) => ({
                          ...prev,
                          address: '',
                          latitude: null,
                          longitude: null,
                          isAddressManual: true,
                        }))
                      }
                      aria-label="Clear address"
                      style={{
                        position: 'absolute',
                        right: '8px',
                        width: '24px',
                        height: '24px',
                        borderRadius: 'var(--radius-xs)',
                        border: 'none',
                        backgroundColor: 'transparent',
                        color: 'var(--text-muted)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <X size={14} strokeWidth={1.5} />
                    </button>
                  )}

                  <MapPicker
                    onLocationSelect={(lat, lng, addr) => {
                      setFormData((prev) => ({
                        ...prev,
                        latitude: lat,
                        longitude: lng,
                        address: addr === null ? 'Fetching address...' : addr || prev.address,
                        isAddressManual: false,
                      }));
                    }}
                    initialLocation={
                      formData.latitude
                        ? { latitude: formData.latitude, longitude: formData.longitude }
                        : null
                    }
                    externalSearchQuery={externalSearchQuery}
                  />
                </div>
              </div>

              <div className="cs-grid-2" style={{ gap: 'var(--space-6)' }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                    <span style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-primary)' }}>
                      {t('mark_location')}
                    </span>
                    {formData.latitude && (
                      <button
                        type="button"
                        onClick={() =>
                          setFormData((prev) => {
                            const updated = { ...prev, latitude: null, longitude: null };
                            if (!prev.isAddressManual) updated.address = '';
                            return updated;
                          })
                        }
                        style={{
                          background: 'none',
                          border: 'none',
                          color: 'var(--danger)',
                          fontSize: '12px',
                          fontWeight: 500,
                          padding: 0,
                        }}
                      >
                        {t('clear_marker')}
                      </button>
                    )}
                  </div>

                  <div
                    id="map-only-container"
                    style={{
                      height: '260px',
                      borderRadius: 'var(--radius-lg)',
                      overflow: 'hidden',
                      border: '1px solid var(--border-strong)',
                    }}
                  />

                  <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', marginTop: 'var(--space-3)' }}>
                    <button
                      type="button"
                      onClick={getCurrentLocation}
                      disabled={isGettingLocation}
                      className="cs-btn cs-btn-secondary cs-btn-sm"
                    >
                      {isGettingLocation ? (
                        <>
                          <span className="cs-spinner" />
                          <span>Locating</span>
                        </>
                      ) : formData.latitude ? (
                        <>
                          <CheckCircle2 size={14} strokeWidth={1.5} style={{ color: 'var(--positive)' }} />
                          <span>Location captured</span>
                        </>
                      ) : (
                        <>
                          <Crosshair size={14} strokeWidth={1.5} />
                          <span>{t('use_gps')}</span>
                        </>
                      )}
                    </button>
                    {formData.latitude && formData.longitude && (
                      <span className="mono" style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                        {Number(formData.latitude).toFixed(4)}, {Number(formData.longitude).toFixed(4)}
                      </span>
                    )}
                  </div>
                </div>

                <div>
                  <span style={{ display: 'block', fontSize: '13px', fontWeight: 500, color: 'var(--text-primary)', marginBottom: '8px' }}>
                    {t('upload_photo')}
                  </span>
                  <button
                    type="button"
                    onClick={() => document.getElementById('file-input').click()}
                    style={{
                      width: '100%',
                      height: '260px',
                      border: '1px dashed var(--border-strong)',
                      borderRadius: 'var(--radius-lg)',
                      backgroundColor: 'var(--bg-page)',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                      padding: 'var(--space-4)',
                      color: 'var(--text-secondary)',
                      transition: 'border-color var(--duration-fast) var(--ease-out), background-color var(--duration-fast) var(--ease-out)',
                    }}
                  >
                    <input
                      id="file-input"
                      type="file"
                      accept="image/*"
                      onChange={handleFileChange}
                      style={{ display: 'none' }}
                    />
                    <Camera size={20} strokeWidth={1.5} style={{ color: 'var(--text-muted)' }} />
                    <span style={{ fontSize: '14px', fontWeight: 500, color: formData.image ? 'var(--accent)' : 'var(--text-primary)' }}>
                      {formData.image ? formData.image.name : t('click_to_select')}
                    </span>
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                      JPG or PNG up to 5 MB
                    </span>
                  </button>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-3)', marginTop: 'var(--space-6)', paddingTop: 'var(--space-4)', borderTop: '1px solid var(--border)' }}>
                <button type="button" className="cs-btn cs-btn-secondary" onClick={resetReportModal}>
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  className="cs-btn cs-btn-accent"
                  disabled={submitting || isCompressing}
                >
                  {submitting ? 'Submitting' : isCompressing ? 'Compressing image' : t('submit')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Complaint Detail Modal */}
      {showComplaintDetailModal && selectedComplaintForDetail && (
        <div className="cs-modal-overlay" onClick={closeComplaintDetail}>
          <div
            className="cs-modal"
            role="dialog"
            aria-modal="true"
            style={{ maxWidth: '880px', padding: 'var(--space-6)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                gap: 'var(--space-4)',
                paddingBottom: 'var(--space-4)',
                borderBottom: '1px solid var(--border)',
                marginBottom: 'var(--space-5)',
              }}
            >
              <div>
                <div className="mono" style={{ fontSize: '18px', fontWeight: 600, color: 'var(--text-primary)' }}>
                  {selectedComplaintForDetail.complaintId}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '8px' }}>
                  <CategoryLabel category={selectedComplaintForDetail.category} />
                  <StatusTag
                    label={selectedComplaintForDetail.priority || 'Medium'}
                    tone={selectedComplaintForDetail.priority || 'Medium'}
                  />
                  <StatusTag
                    label={selectedComplaintForDetail.status}
                    tone={selectedComplaintForDetail.status}
                  />
                  {selectedComplaintForDetail.reRaisedFrom && (
                    <span
                      style={{
                        padding: '3px 8px',
                        borderRadius: 'var(--radius-sm)',
                        fontSize: '12px',
                        fontWeight: 500,
                        backgroundColor: 'var(--bg-raised)',
                        color: 'var(--text-secondary)',
                        border: '1px solid var(--border-strong)',
                      }}
                    >
                      Re-raised
                    </span>
                  )}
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
                  <MapPin size={14} strokeWidth={1.5} />
                  <span>Locate on map</span>
                </button>
                <button
                  type="button"
                  className="cs-btn cs-btn-ghost cs-btn-sm"
                  style={{ width: '32px', padding: 0 }}
                  onClick={closeComplaintDetail}
                  aria-label="Close modal"
                >
                  <X size={16} strokeWidth={1.5} />
                </button>
              </div>
            </div>

            <div className="cs-grid-2" style={{ gap: 'var(--space-6)' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
                <div className="cs-card" style={{ padding: 'var(--space-4)', backgroundColor: 'var(--bg-page)' }}>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Address</div>
                  <div style={{ fontSize: '14px', fontWeight: 500, color: 'var(--text-primary)', marginTop: '4px' }}>
                    {selectedComplaintForDetail.address || 'N/A'}
                  </div>
                </div>

                <div className="cs-grid-2">
                  <div className="cs-card" style={{ padding: 'var(--space-4)', backgroundColor: 'var(--bg-page)' }}>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Created</div>
                    <div className="mono" style={{ fontSize: '13px', color: 'var(--text-primary)', marginTop: '4px' }}>
                      {new Date(selectedComplaintForDetail.createdAt).toLocaleString()}
                    </div>
                  </div>
                  <div className="cs-card" style={{ padding: 'var(--space-4)', backgroundColor: 'var(--bg-page)' }}>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Updated</div>
                    <div className="mono" style={{ fontSize: '13px', color: 'var(--text-primary)', marginTop: '4px' }}>
                      {new Date(selectedComplaintForDetail.updatedAt).toLocaleString()}
                    </div>
                  </div>
                </div>

                <div className="cs-grid-2">
                  <div className="cs-card" style={{ padding: 'var(--space-4)', backgroundColor: 'var(--bg-page)' }}>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{t('coordinates')}</div>
                    <div className="mono" style={{ fontSize: '13px', color: 'var(--text-primary)', marginTop: '4px' }}>
                      {selectedComplaintForDetail.location?.latitude != null &&
                      selectedComplaintForDetail.location?.longitude != null
                        ? `${selectedComplaintForDetail.location.latitude}, ${selectedComplaintForDetail.location.longitude}`
                        : 'N/A'}
                    </div>
                  </div>
                  <div className="cs-card" style={{ padding: 'var(--space-4)', backgroundColor: 'var(--bg-page)' }}>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Authenticity</div>
                    <div style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-primary)', marginTop: '4px' }}>
                      {selectedComplaintForDetail.isAuthentic ? 'Verified' : 'Unverified'}
                      {typeof selectedComplaintForDetail.authenticityScore === 'number'
                        ? ` (${selectedComplaintForDetail.authenticityScore.toFixed(2)})`
                        : ''}
                    </div>
                  </div>
                </div>

                {selectedComplaintForDetail.status === 'Resolved' && !selectedComplaintForDetail.feedback?.rating && (
                  <button
                    type="button"
                    className="cs-btn cs-btn-secondary"
                    onClick={() => {
                      setSelectedComplaintForFeedback(selectedComplaintForDetail);
                      setShowFeedbackModal(true);
                      setFeedbackRating(0);
                      setFeedbackComment('');
                      closeComplaintDetail();
                    }}
                  >
                    <Star size={16} strokeWidth={1.5} />
                    <span>{t('dashboard_give_feedback')}</span>
                  </button>
                )}

                {selectedComplaintForDetail.feedback?.rating && (
                  <div className="cs-card" style={{ padding: 'var(--space-4)', backgroundColor: 'var(--bg-page)' }}>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Feedback</div>
                    <div className="mono" style={{ fontSize: '14px', fontWeight: 500, color: 'var(--text-primary)', marginTop: '4px' }}>
                      {selectedComplaintForDetail.feedback.rating} / 5
                    </div>
                    {selectedComplaintForDetail.feedback.comment && (
                      <p style={{ marginTop: '6px', fontSize: '13px', color: 'var(--text-secondary)' }}>
                        {selectedComplaintForDetail.feedback.comment}
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
                <div className="cs-card" style={{ padding: 'var(--space-4)', backgroundColor: 'var(--bg-page)' }}>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '8px' }}>
                    {t('reported_issue')}
                  </div>
                  {selectedComplaintForDetail.image ? (
                    <img
                      src={`${API_BASE_URL}${selectedComplaintForDetail.image}`}
                      alt="Reported Issue"
                      onClick={() => {
                        setPreviewImageUrl(`${API_BASE_URL}${selectedComplaintForDetail.image}`);
                        setShowImagePreview(true);
                      }}
                      style={{
                        width: '100%',
                        height: '200px',
                        objectFit: 'cover',
                        borderRadius: 'var(--radius-md)',
                        border: '1px solid var(--border)',
                        cursor: 'zoom-in',
                      }}
                    />
                  ) : (
                    <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>No reported image</div>
                  )}
                </div>

                <div className="cs-card" style={{ padding: 'var(--space-4)', backgroundColor: 'var(--bg-page)' }}>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '8px' }}>
                    {t('resolved_evidence')}
                  </div>
                  {selectedComplaintForDetail.resolvedImage ? (
                    <img
                      src={`${API_BASE_URL}${selectedComplaintForDetail.resolvedImage}`}
                      alt="Resolved Evidence"
                      onClick={() => {
                        setPreviewImageUrl(`${API_BASE_URL}${selectedComplaintForDetail.resolvedImage}`);
                        setShowImagePreview(true);
                      }}
                      style={{
                        width: '100%',
                        height: '200px',
                        objectFit: 'cover',
                        borderRadius: 'var(--radius-md)',
                        border: '1px solid var(--positive-border)',
                        cursor: 'zoom-in',
                      }}
                    />
                  ) : (
                    <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>No resolution image yet</div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Feedback Modal */}
      {showFeedbackModal && (
        <div className="cs-modal-overlay" onClick={() => setShowFeedbackModal(false)}>
          <div
            className="cs-modal"
            role="dialog"
            aria-modal="true"
            style={{ maxWidth: '440px', padding: 'var(--space-6)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-3)' }}>
              <h2 style={{ fontSize: '18px', fontWeight: 500, color: 'var(--text-primary)' }}>
                Rate resolution
              </h2>
              <button
                type="button"
                className="cs-btn cs-btn-ghost cs-btn-sm"
                style={{ width: '32px', padding: 0 }}
                onClick={() => setShowFeedbackModal(false)}
                aria-label="Close modal"
              >
                <X size={16} strokeWidth={1.5} />
              </button>
            </div>
            <p style={{ fontSize: '14px', color: 'var(--text-secondary)', marginBottom: 'var(--space-5)' }}>
              How satisfied are you with the resolution of report{' '}
              <span className="mono">{selectedComplaintForFeedback?.complaintId}</span>
            </p>

            <form onSubmit={handleFeedbackSubmit}>
              <div style={{ display: 'flex', justifyContent: 'center', gap: 'var(--space-2)', marginBottom: 'var(--space-5)' }}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setFeedbackRating(star)}
                    aria-label={`Rate ${star} out of 5`}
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
                      transition: 'background-color var(--duration-fast) var(--ease-out), color var(--duration-fast) var(--ease-out)',
                    }}
                  >
                    <Star
                      size={18}
                      strokeWidth={1.5}
                      fill={star <= feedbackRating ? 'currentColor' : 'none'}
                    />
                  </button>
                ))}
              </div>

              <div style={{ marginBottom: 'var(--space-5)' }}>
                <label htmlFor="feedback-comment" style={{ display: 'block', fontSize: '13px', fontWeight: 500, color: 'var(--text-primary)', marginBottom: '6px' }}>
                  Comments (optional)
                </label>
                <textarea
                  id="feedback-comment"
                  className="cs-textarea"
                  value={feedbackComment}
                  onChange={(e) => setFeedbackComment(e.target.value)}
                  placeholder="Share details about the repair quality"
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-3)' }}>
                <button
                  type="button"
                  className="cs-btn cs-btn-secondary"
                  onClick={() => setShowFeedbackModal(false)}
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  className="cs-btn cs-btn-accent"
                  disabled={feedbackRating === 0}
                >
                  Submit feedback
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Fullscreen Image Preview */}
      {showImagePreview && (
        <div
          className="cs-modal-overlay"
          style={{ zIndex: 3100 }}
          onClick={() => setShowImagePreview(false)}
        >
          <div
            style={{ position: 'relative', maxWidth: '90vw', maxHeight: '88vh' }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setShowImagePreview(false)}
              aria-label="Close image preview"
              className="cs-btn cs-btn-secondary cs-btn-sm"
              style={{ position: 'absolute', top: '12px', right: '12px', zIndex: 2 }}
            >
              <X size={16} strokeWidth={1.5} />
            </button>
            <img
              src={previewImageUrl}
              alt="Full resolution evidence"
              style={{
                maxWidth: '90vw',
                maxHeight: '88vh',
                borderRadius: 'var(--radius-lg)',
                objectFit: 'contain',
                backgroundColor: 'var(--bg-dark)',
              }}
            />
          </div>
        </div>
      )}

      <Chatbot />
    </AppShell>
  );
};

export default CitizenDashboard;
