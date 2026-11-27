import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import {
  ClipboardList,
  Map as MapIcon,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  AlertTriangle,
  MapPin,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import AppShell from '../components/AppShell';
import { StatusTag, CategoryLabel } from '../components/StatusPill';
import MapView from '../components/MapView';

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

const OfficerDashboard = () => {
  const API_BASE_URL = 'http://localhost:5005';
  const navigate = useNavigate();
  const [userInfo] = useState(() => {
    const saved = localStorage.getItem('userInfo');
    return saved ? JSON.parse(saved) : null;
  });

  const [activeView, setActiveView] = useState('queue');
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState('All');
  const [filterPriority, setFilterPriority] = useState('All');
  const [filterDate, setFilterDate] = useState('');
  const [notification, setNotification] = useState(null);
  const [showResolveModal, setShowResolveModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [selectedComplaint, setSelectedComplaint] = useState(null);
  const [selectedComplaintId, setSelectedComplaintId] = useState(null);
  const [selectedComplaintForMap, setSelectedComplaintForMap] = useState(null);
  const [resolvedImage, setResolvedImage] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showImagePreview, setShowImagePreview] = useState(false);
  const [previewImageUrl, setPreviewImageUrl] = useState('');
  const [isCompressing, setIsCompressing] = useState(false);

  const handleImageChange = async (file) => {
    if (file && file.type.startsWith('image/')) {
      setIsCompressing(true);
      try {
        const compressed = await compressImage(file);
        setResolvedImage(compressed);
      } catch (e) {
        setResolvedImage(file);
      } finally {
        setIsCompressing(false);
      }
    } else if (file) {
      setResolvedImage(file);
    }
  };

  useEffect(() => {
    if (notification) {
      const timer = setTimeout(() => setNotification(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [notification]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (showImagePreview) setShowImagePreview(false);
        else if (showResolveModal) {
          setShowResolveModal(false);
          setResolvedImage(null);
        } else if (showDetailModal) setShowDetailModal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showImagePreview, showResolveModal, showDetailModal]);

  const fetchComplaints = async (token) => {
    try {
      const { data } = await axios.get(`${API_BASE_URL}/api/complaints/admin/all`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      const deptToCategory = {
        Road: 'Road',
        Electricity: 'Electricity',
        Garbage: 'Garbage',
        Sewage: 'Sewage',
        'Water Supply': 'Water Supply',
      };

      const filteredByDept =
        userInfo.department && userInfo.department !== 'None'
          ? data.filter((c) => {
              const targetCategory = deptToCategory[userInfo.department];
              return c.category === targetCategory || c.category === userInfo.department;
            })
          : data;

      setComplaints(filteredByDept);
    } catch (error) {
      console.error('Error fetching complaints:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (userInfo) {
      if (userInfo.userType !== 'officer') {
        navigate('/');
        return;
      }
      fetchComplaints(userInfo.token);
    } else {
      navigate('/login');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigate, userInfo]);

  const handleStatusChange = async (id, newStatus) => {
    if (newStatus === 'Resolved') {
      setSelectedComplaintId(id);
      setShowResolveModal(true);
      return;
    }

    try {
      await axios.put(
        `${API_BASE_URL}/api/complaints/${id}/status`,
        { status: newStatus },
        { headers: { Authorization: `Bearer ${userInfo.token}` } }
      );
      fetchComplaints(userInfo.token);
      setNotification({ message: 'Status updated to In Progress', type: 'success' });
    } catch (error) {
      setNotification({ message: 'Failed to update status', type: 'error' });
    }
  };

  const handleResolveSubmit = async () => {
    if (!resolvedImage) {
      setNotification({ message: 'Upload a completion photograph first', type: 'error' });
      return;
    }

    setIsSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('status', 'Resolved');
      formData.append('resolvedImage', resolvedImage);

      await axios.put(`${API_BASE_URL}/api/complaints/${selectedComplaintId}/status`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
          Authorization: `Bearer ${userInfo.token}`,
        },
      });

      setShowResolveModal(false);
      setSelectedComplaintId(null);
      setResolvedImage(null);
      fetchComplaints(userInfo.token);
      setNotification({ message: 'Report marked resolved with evidence', type: 'success' });
    } catch (error) {
      setNotification({ message: 'Failed to resolve report', type: 'error' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteComplaint = async (id) => {
    if (!window.confirm('Delete this report permanently?')) return;
    try {
      await axios.delete(`${API_BASE_URL}/api/complaints/${id}`, {
        headers: { Authorization: `Bearer ${userInfo.token}` },
      });
      fetchComplaints(userInfo.token);
      setNotification({ message: 'Report deleted', type: 'success' });
    } catch (error) {
      setNotification({
        message: error.response?.data?.message || 'Failed to delete report',
        type: 'error',
      });
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('userInfo');
    navigate('/login');
  };

  const handleAddressClick = (complaint) => {
    setSelectedComplaintForMap(complaint);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (loading || !userInfo) {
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
        <span>Loading officer dashboard</span>
      </div>
    );
  }

  const filteredComplaints = complaints
    .filter((c) => {
      const statusMatch = filterStatus === 'All' || c.status === filterStatus;
      const priorityMatch = filterPriority === 'All' || c.priority === filterPriority;
      let dateMatch = true;
      if (filterDate) {
        const complaintDate = new Date(c.createdAt).toISOString().split('T')[0];
        dateMatch = complaintDate === filterDate;
      }
      return statusMatch && priorityMatch && dateMatch;
    })
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  const stats = {
    total: complaints.length,
    pending: complaints.filter((c) => c.status === 'Pending').length,
    inProgress: complaints.filter((c) => c.status === 'In Progress').length,
    resolved: complaints.filter((c) => c.status === 'Resolved').length,
  };

  const canWrite = userInfo?.permissions?.canWrite || false;
  const canDelete = userInfo?.permissions?.canDelete || false;
  const deptLabel =
    userInfo.department && userInfo.department !== 'None'
      ? `${userInfo.department} Officer`
      : 'Department Officer';

  return (
    <AppShell
      roleLabel={deptLabel}
      userName={userInfo.name}
      userMeta={userInfo.department || 'Field unit'}
      activeKey={activeView}
      onSelectNav={setActiveView}
      onLogout={handleLogout}
      logoutLabel="Sign out"
      pageTitle={activeView === 'map' ? 'Dispatch map' : 'Assigned complaints'}
      navSections={[
        {
          label: 'Dispatch',
          items: [
            { key: 'queue', label: 'Assigned queue', icon: ClipboardList, count: stats.total },
            { key: 'map', label: 'Map view', icon: MapIcon },
          ],
        },
      ]}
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

      {activeView === 'map' ? (
        <div className="cs-panel" style={{ padding: 'var(--space-4)' }}>
          <MapView complaints={complaints} selectedComplaint={selectedComplaintForMap} height="560px" />
          <div style={{ marginTop: 'var(--space-3)', fontSize: '12px', color: 'var(--text-muted)' }}>
            Showing {complaints.filter((c) => c.location?.latitude && c.location?.longitude).length} mapped reports
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
          {/* Compact stat bar */}
          <div className="cs-grid-4">
            {[
              { label: 'Pending', value: stats.pending, note: 'Awaiting dispatch', color: 'var(--warning)' },
              { label: 'In progress', value: stats.inProgress, note: 'Active field work', color: 'var(--accent)' },
              { label: 'Resolved', value: stats.resolved, note: 'Closed with photo', color: 'var(--positive)' },
              { label: 'Total assigned', value: stats.total, note: deptLabel, color: 'var(--text-primary)' },
            ].map((item) => (
              <div key={item.label} className="cs-card" style={{ padding: 'var(--space-5)' }}>
                <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>{item.label}</div>
                <div
                  className="tabular-nums"
                  style={{
                    fontSize: '30px',
                    lineHeight: 1.1,
                    fontWeight: 500,
                    color: item.color,
                    marginTop: 'var(--space-2)',
                  }}
                >
                  {item.value}
                </div>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: 'var(--space-2)' }}>
                  {item.note}
                </div>
              </div>
            ))}
          </div>

          {/* Dispatch Map */}
          <div className="cs-panel" style={{ padding: 'var(--space-4)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-3)' }}>
              <h2 style={{ fontSize: '15px', fontWeight: 500, color: 'var(--text-primary)' }}>
                Dispatch map
              </h2>
              <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                Select an address below to center
              </span>
            </div>
            <MapView complaints={complaints} selectedComplaint={selectedComplaintForMap} height="320px" />
          </div>

          {/* Filters */}
          <div
            className="cs-panel"
            style={{
              padding: 'var(--space-4)',
              display: 'flex',
              flexDirection: 'column',
              gap: 'var(--space-3)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-4)', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-secondary)', minWidth: '64px' }}>
                Status
              </span>
              <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
                {['All', 'Pending', 'In Progress', 'Resolved'].map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setFilterStatus(status)}
                    className={`cs-btn cs-btn-sm ${filterStatus === status ? 'cs-btn-primary' : 'cs-btn-secondary'}`}
                  >
                    {status}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-4)', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-secondary)', minWidth: '64px' }}>
                Priority
              </span>
              <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
                {['All', 'High', 'Medium', 'Low'].map((prio) => (
                  <button
                    key={prio}
                    type="button"
                    onClick={() => setFilterPriority(prio)}
                    className={`cs-btn cs-btn-sm ${filterPriority === prio ? 'cs-btn-primary' : 'cs-btn-secondary'}`}
                  >
                    {prio}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-4)', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-secondary)', minWidth: '64px' }}>
                Date
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                <input
                  type="date"
                  value={filterDate}
                  onChange={(e) => setFilterDate(e.target.value)}
                  className="cs-input"
                  style={{ width: '164px', height: '32px', fontSize: '13px' }}
                />
                {filterDate && (
                  <button
                    type="button"
                    onClick={() => setFilterDate('')}
                    className="cs-btn cs-btn-secondary cs-btn-sm"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Complaints Table */}
          <div className="cs-table-wrap">
            <table className="cs-table">
              <thead>
                <tr>
                  <th>Docket ID</th>
                  <th>Category</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Address</th>
                  <th>Reported</th>
                  <th>Evidence</th>
                  <th style={{ textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredComplaints.length > 0 ? (
                  filteredComplaints.map((complaint) => (
                    <tr key={complaint._id}>
                      <td>
                        <div className="mono" style={{ fontSize: '13px', fontWeight: 500, whiteSpace: 'nowrap' }}>
                          {complaint.complaintId}
                        </div>
                        <div
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            fontSize: '12px',
                            marginTop: '2px',
                            color: complaint.isAuthentic ? 'var(--accent)' : 'var(--danger)',
                          }}
                        >
                          {complaint.isAuthentic ? (
                            <ShieldCheck size={13} strokeWidth={1.5} />
                          ) : (
                            <AlertTriangle size={13} strokeWidth={1.5} />
                          )}
                          <span>{complaint.isAuthentic ? 'Authentic' : 'Unverified'}</span>
                        </div>
                      </td>
                      <td>
                        <CategoryLabel category={complaint.category} />
                      </td>
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '4px' }}>
                          <StatusTag label={complaint.priority || 'Medium'} tone={complaint.priority || 'Medium'} />
                          {complaint.reRaisedFrom && (
                            <span
                              style={{
                                fontSize: '11px',
                                color: 'var(--text-secondary)',
                                padding: '2px 6px',
                                borderRadius: 'var(--radius-xs)',
                                border: '1px solid var(--border)',
                                backgroundColor: 'var(--bg-raised)',
                              }}
                            >
                              Re-raised
                            </span>
                          )}
                        </div>
                      </td>
                      <td>
                        <StatusTag label={complaint.status} tone={complaint.status} />
                      </td>
                      <td style={{ maxWidth: '240px' }}>
                        <button
                          type="button"
                          onClick={() => handleAddressClick(complaint)}
                          style={{
                            background: 'none',
                            border: 'none',
                            padding: 0,
                            display: 'inline-flex',
                            alignItems: 'flex-start',
                            gap: '6px',
                            fontSize: '13px',
                            color: 'var(--accent)',
                            textAlign: 'left',
                          }}
                        >
                          <MapPin size={14} strokeWidth={1.5} style={{ flexShrink: 0, marginTop: '2px' }} />
                          <span>{complaint.address || 'N/A'}</span>
                        </button>
                      </td>
                      <td>
                        <span className="mono" style={{ fontSize: '12px', color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
                          {new Date(complaint.createdAt).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </span>
                      </td>
                      <td>
                        {complaint.image ? (
                          <img
                            src={`${API_BASE_URL}${complaint.image}`}
                            alt="Evidence"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPreviewImageUrl(`${API_BASE_URL}${complaint.image}`);
                              setShowImagePreview(true);
                            }}
                            style={{
                              width: '48px',
                              height: '48px',
                              borderRadius: 'var(--radius-md)',
                              objectFit: 'cover',
                              border: '1px solid var(--border)',
                              cursor: 'zoom-in',
                            }}
                          />
                        ) : (
                          <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>None</span>
                        )}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <button
                          type="button"
                          className="cs-btn cs-btn-secondary cs-btn-sm"
                          onClick={() => {
                            setSelectedComplaint(complaint);
                            setShowDetailModal(true);
                          }}
                        >
                          Manage
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={8} style={{ padding: 'var(--space-10)', textAlign: 'center', color: 'var(--text-muted)' }}>
                      No complaints found matching filters
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Detail & Manage Modal */}
      {showDetailModal && selectedComplaint && (
        <div className="cs-modal-overlay" onClick={() => setShowDetailModal(false)}>
          <div
            className="cs-modal"
            role="dialog"
            aria-modal="true"
            style={{ maxWidth: '820px', padding: 'var(--space-6)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                paddingBottom: 'var(--space-4)',
                borderBottom: '1px solid var(--border)',
                marginBottom: 'var(--space-5)',
              }}
            >
              <div>
                <h2 style={{ fontSize: '18px', fontWeight: 500, color: 'var(--text-primary)' }}>
                  Complaint details
                </h2>
                <div className="mono" style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
                  {selectedComplaint.complaintId}
                </div>
              </div>
              <button
                type="button"
                className="cs-btn cs-btn-ghost cs-btn-sm"
                style={{ width: '32px', padding: 0 }}
                onClick={() => setShowDetailModal(false)}
                aria-label="Close modal"
              >
                <X size={16} strokeWidth={1.5} />
              </button>
            </div>

            <div className="cs-grid-2" style={{ gap: 'var(--space-6)' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  <CategoryLabel category={selectedComplaint.category} />
                  <StatusTag label={selectedComplaint.status} tone={selectedComplaint.status} />
                  <StatusTag label={selectedComplaint.priority || 'Medium'} tone={selectedComplaint.priority || 'Medium'} />
                </div>

                {(selectedComplaint.description || selectedComplaint.issueDescription) && (
                  <div className="cs-card" style={{ padding: 'var(--space-4)', backgroundColor: 'var(--bg-page)' }}>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>Description</div>
                    <div style={{ fontSize: '14px', color: 'var(--text-primary)', lineHeight: 1.5 }}>
                      {selectedComplaint.description || selectedComplaint.issueDescription}
                    </div>
                  </div>
                )}

                <div className="cs-card" style={{ padding: 'var(--space-4)', backgroundColor: 'var(--bg-page)' }}>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>Location</div>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', fontSize: '14px', color: 'var(--text-primary)' }}>
                    <MapPin size={16} strokeWidth={1.5} style={{ color: 'var(--text-muted)', flexShrink: 0, marginTop: '2px' }} />
                    <span>{selectedComplaint.address || 'N/A'}</span>
                  </div>
                </div>

                {Array.isArray(selectedComplaint.aiRecommendations) &&
                  selectedComplaint.aiRecommendations.length > 0 && (
                    <div>
                      <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '8px' }}>
                        Dispatch recommendations
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        {selectedComplaint.aiRecommendations.map((rec, idx) => (
                          <div
                            key={idx}
                            style={{
                              fontSize: '13px',
                              color: 'var(--text-primary)',
                              backgroundColor: 'var(--info-bg)',
                              borderLeft: '3px solid var(--accent)',
                              padding: '8px 12px',
                              borderRadius: 'var(--radius-sm)',
                            }}
                          >
                            {rec}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                {canWrite && selectedComplaint.status !== 'Resolved' && (
                  <div style={{ paddingTop: 'var(--space-3)', borderTop: '1px solid var(--border)' }}>
                    {selectedComplaint.status === 'Pending' ? (
                      <button
                        type="button"
                        className="cs-btn cs-btn-accent"
                        style={{ width: '100%' }}
                        onClick={() => {
                          handleStatusChange(selectedComplaint._id, 'In Progress');
                          setShowDetailModal(false);
                        }}
                      >
                        Start progress
                      </button>
                    ) : (
                      <div className="cs-card" style={{ padding: 'var(--space-4)', backgroundColor: 'var(--bg-page)' }}>
                        <div style={{ fontSize: '14px', fontWeight: 500, color: 'var(--text-primary)', marginBottom: '4px' }}>
                          Resolve issue
                        </div>
                        <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '12px' }}>
                          Upload completion photograph to close this docket
                        </div>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => {
                            handleImageChange(e.target.files[0]);
                            setSelectedComplaintId(selectedComplaint._id);
                          }}
                          style={{ fontSize: '13px', marginBottom: '12px', width: '100%' }}
                        />
                        <button
                          type="button"
                          className="cs-btn cs-btn-accent"
                          style={{ width: '100%' }}
                          disabled={isSubmitting || isCompressing || !resolvedImage}
                          onClick={() => {
                            if (!resolvedImage) {
                              setNotification({ message: 'Select an image first', type: 'error' });
                              return;
                            }
                            handleResolveSubmit();
                            setShowDetailModal(false);
                          }}
                        >
                          {isSubmitting ? 'Uploading' : 'Confirm resolution'}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {canDelete && (
                  <button
                    type="button"
                    className="cs-btn cs-btn-danger"
                    style={{ width: '100%' }}
                    onClick={() => {
                      handleDeleteComplaint(selectedComplaint._id);
                      setShowDetailModal(false);
                    }}
                  >
                    <Trash2 size={16} strokeWidth={1.5} />
                    <span>Delete complaint</span>
                  </button>
                )}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
                <div className="cs-card" style={{ padding: 'var(--space-4)', backgroundColor: 'var(--bg-page)' }}>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '8px' }}>
                    Reported evidence
                  </div>
                  {selectedComplaint.image ? (
                    <img
                      src={`${API_BASE_URL}${selectedComplaint.image}`}
                      alt="Evidence"
                      onClick={() => {
                        setPreviewImageUrl(`${API_BASE_URL}${selectedComplaint.image}`);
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
                    <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>No image provided</div>
                  )}
                </div>

                <div className="cs-card" style={{ padding: 'var(--space-4)', backgroundColor: 'var(--bg-page)' }}>
                  <div style={{ fontSize: '12px', color: selectedComplaint.resolvedImage ? 'var(--positive)' : 'var(--text-muted)', marginBottom: '8px' }}>
                    Resolution evidence
                  </div>
                  {selectedComplaint.resolvedImage ? (
                    <img
                      src={`${API_BASE_URL}${selectedComplaint.resolvedImage}`}
                      alt="Resolution"
                      onClick={() => {
                        setPreviewImageUrl(`${API_BASE_URL}${selectedComplaint.resolvedImage}`);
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
                    <div
                      style={{
                        height: '160px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        borderRadius: 'var(--radius-md)',
                        border: '1px dashed var(--border-strong)',
                        fontSize: '13px',
                        color: 'var(--text-muted)',
                      }}
                    >
                      No resolution image yet
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Resolve Upload Modal */}
      {showResolveModal && (
        <div
          className="cs-modal-overlay"
          onClick={() => {
            setShowResolveModal(false);
            setResolvedImage(null);
          }}
        >
          <div
            className="cs-modal"
            role="dialog"
            aria-modal="true"
            style={{ maxWidth: '460px', padding: 'var(--space-6)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-3)' }}>
              <h2 style={{ fontSize: '18px', fontWeight: 500, color: 'var(--text-primary)' }}>
                Resolve complaint
              </h2>
              <button
                type="button"
                className="cs-btn cs-btn-ghost cs-btn-sm"
                style={{ width: '32px', padding: 0 }}
                onClick={() => {
                  setShowResolveModal(false);
                  setResolvedImage(null);
                }}
                aria-label="Close modal"
              >
                <X size={16} strokeWidth={1.5} />
              </button>
            </div>
            <p style={{ fontSize: '14px', color: 'var(--text-secondary)', marginBottom: 'var(--space-5)' }}>
              Upload a photograph showing the completed repair
            </p>

            <label
              htmlFor="resolve-upload"
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                padding: 'var(--space-6)',
                borderRadius: 'var(--radius-lg)',
                border: '1px dashed var(--border-strong)',
                backgroundColor: 'var(--bg-page)',
                cursor: 'pointer',
                marginBottom: 'var(--space-5)',
              }}
            >
              <input
                type="file"
                accept="image/*"
                onChange={(e) => handleImageChange(e.target.files[0])}
                style={{ display: 'none' }}
                id="resolve-upload"
              />
              <Upload size={18} strokeWidth={1.5} style={{ color: 'var(--text-muted)' }} />
              <span style={{ fontSize: '14px', fontWeight: 500, color: resolvedImage ? 'var(--accent)' : 'var(--text-primary)' }}>
                {resolvedImage ? resolvedImage.name : 'Select resolution image'}
              </span>
            </label>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-3)' }}>
              <button
                type="button"
                className="cs-btn cs-btn-secondary"
                onClick={() => {
                  setShowResolveModal(false);
                  setResolvedImage(null);
                }}
                disabled={isSubmitting || isCompressing}
              >
                Cancel
              </button>
              <button
                type="button"
                className="cs-btn cs-btn-accent"
                onClick={handleResolveSubmit}
                disabled={isSubmitting || isCompressing || !resolvedImage}
              >
                {isSubmitting ? 'Uploading' : isCompressing ? 'Compressing' : 'Confirm resolution'}
              </button>
            </div>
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
    </AppShell>
  );
};

export default OfficerDashboard;
