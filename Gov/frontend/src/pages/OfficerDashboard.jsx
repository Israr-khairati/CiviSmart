import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ClipboardList,
  KeyRound,
  CheckCheck,
  HardHat,
  Hourglass,
  Map as MapIcon,
  ShieldCheck,
  AlertTriangle,
  MapPin,
  Trash2,
  X,
} from 'lucide-react';
import AppShell from '../components/AppShell';
import Dialog from '../components/ui/Dialog';
import ImagePreview from '../components/ui/ImagePreview';
import Pager from '../components/ui/Pager';
import PageLoader from '../components/ui/PageLoader';
import PhotoDrop from '../components/ui/PhotoDrop';
import StatCard from '../components/ui/StatCard';
import Toast from '../components/ui/Toast';
import { StatusTag, CategoryLabel } from '../components/StatusPill';
import MapView from '../components/MapView';
import ConfirmModal from '../components/ConfirmModal';
import { compressImage } from '../utils/image';
import { useComplaintMap, useComplaintQueue } from '../utils/useComplaintQueue';
import api, { getMediaUrl } from '../config/api';
import { readSessionUser, writeSessionUser, clearSessionUser } from '../utils/storage';
import { homeFor, signOut } from '../utils/session';

const OfficerDashboard = () => {
  const navigate = useNavigate();
  const [userInfo, setUserInfo] = useState(() => readSessionUser());

  const [activeView, setActiveView] = useState('queue');
  const [ready, setReady] = useState(false);
  const [page, setPage] = useState(1);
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
  const [deleteTargetId, setDeleteTargetId] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const queue = useComplaintQueue({ enabled: ready, status: filterStatus, priority: filterPriority, date: filterDate, page });
  const map = useComplaintMap(ready);
  const refreshComplaints = () => {
    queue.reload();
    map.reload();
  };
  // Every filter starts again at the first page
  const applyFilter = (setter) => (value) => {
    setter(value);
    setPage(1);
  };

  const handleImageChange = async (file) => {
    if (!file) return;
    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      setNotification({ message: 'Select a valid JPG or PNG file', type: 'error' });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setNotification({ message: 'Image must be smaller than 5 MB', type: 'error' });
      return;
    }

    setIsCompressing(true);
    try {
      const compressed = await compressImage(file);
      setResolvedImage(compressed);
    } catch (_e) {
      setResolvedImage(file);
    } finally {
      setIsCompressing(false);
    }
  };

  useEffect(() => {
    if (!notification) return;
    const timer = setTimeout(() => setNotification(null), 3000);
    return () => clearTimeout(timer);
  }, [notification]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { data } = await api.get('/api/users/me');
        if (!active) return;
        const safeUser = writeSessionUser(data);
        if (safeUser.userType !== 'officer' || homeFor(safeUser) === '/security') {
          navigate(homeFor(safeUser));
          return;
        }
        setUserInfo(safeUser);
        setReady(true);
      } catch (_err) {
        clearSessionUser();
        navigate('/login');
      }
    })();
    return () => {
      active = false;
    };
  }, [navigate]);

  const handleStatusChange = async (id, newStatus) => {
    if (newStatus === 'Resolved') {
      setSelectedComplaintId(id);
      setShowResolveModal(true);
      return;
    }

    try {
      await api.put(`/api/complaints/${id}/status`, { status: newStatus });
      refreshComplaints();
      setNotification({ message: 'Status updated to In Progress', type: 'success' });
    } catch (error) {
      setNotification({ message: error.response?.data?.message || 'Failed to update status', type: 'error' });
    }
  };

  const handleResolveSubmit = async () => {
    if (!resolvedImage) {
      setNotification({ message: 'Upload a completion photograph first', type: 'error' });
      return false;
    }

    setIsSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('status', 'Resolved');
      formData.append('resolvedImage', resolvedImage);

      await api.put(`/api/complaints/${selectedComplaintId}/status`, formData);

      setShowResolveModal(false);
      setShowDetailModal(false);
      setSelectedComplaintId(null);
      setResolvedImage(null);
      refreshComplaints();
      setNotification({ message: 'Report marked resolved with evidence', type: 'success' });
      return true;
    } catch (error) {
      setNotification({ message: error.response?.data?.message || 'Failed to resolve report', type: 'error' });
      return false;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteComplaint = async () => {
    if (!deleteTargetId) return;
    setDeleting(true);
    try {
      await api.delete(`/api/complaints/${deleteTargetId}`);
      setDeleteTargetId(null);
      setShowDetailModal(false);
      refreshComplaints();
      setNotification({ message: 'Report deleted', type: 'success' });
    } catch (error) {
      setNotification({
        message: error.response?.data?.message || 'Failed to delete report',
        type: 'error',
      });
    } finally {
      setDeleting(false);
    }
  };

  const handleLogout = async () => {
    await signOut();
    navigate('/login');
  };

  const handleAddressClick = (complaint) => {
    setSelectedComplaintForMap(complaint);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (!queue.loaded || !userInfo) {
    return <PageLoader label="Loading officer dashboard" />;
  }

  const stats = {
    total: queue.counts.total,
    pending: queue.counts.Pending,
    inProgress: queue.counts['In Progress'],
    resolved: queue.counts.Resolved,
  };

  const canWrite = Boolean(userInfo?.permissions?.canWrite);
  const canDelete = Boolean(userInfo?.permissions?.canDelete);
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
            { key: 'Security', label: 'Account security', icon: KeyRound, onClick: () => navigate('/security') },
          ],
        },
      ]}
    >
      <Toast notification={notification} />

      {activeView === 'map' ? (
        <div className="cs-panel" style={{ padding: 'var(--space-4)' }}>
          <MapView complaints={map.points} selectedComplaint={selectedComplaintForMap} height="560px" />
          <div style={{ marginTop: 'var(--space-3)', fontSize: '13px', color: 'var(--text-muted)' }}>
            Showing {map.points.length} mapped reports
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
          <div className="cs-grid-4 cs-stats cs-stagger">
            <StatCard label="Pending" value={stats.pending} note="Awaiting dispatch" icon={Hourglass} tone="warning" />
            <StatCard label="In progress" value={stats.inProgress} note="Active field work" icon={HardHat} tone="info" />
            <StatCard label="Resolved" value={stats.resolved} note="Closed with photo" icon={CheckCheck} tone="positive" />
            <StatCard label="Total assigned" value={stats.total} note={deptLabel} icon={ClipboardList} />
          </div>

          <div className="cs-panel" style={{ padding: 'var(--space-4)' }}>
            <div className="cs-panel-head" style={{ marginBottom: '14px' }}>
              <h2 className="cs-heading">Dispatch map</h2>
              <span className="cs-sub">Select an address below to center</span>
            </div>
            <MapView complaints={map.points} selectedComplaint={selectedComplaintForMap} height="320px" />
          </div>

          <div className="cs-filters">
            <div className="cs-filter" role="group" aria-label="Status">
              <span>Status</span>
              <div className="cs-seg">
                {['All', 'Pending', 'In Progress', 'Resolved'].map((status) => (
                  <button key={status} type="button" onClick={() => applyFilter(setFilterStatus)(status)} className={filterStatus === status ? 'is-active' : ''} aria-pressed={filterStatus === status}>
                    {status}
                  </button>
                ))}
              </div>
            </div>

            <div className="cs-filter" role="group" aria-label="Priority">
              <span>Priority</span>
              <div className="cs-seg">
                {['All', 'High', 'Medium', 'Low'].map((prio) => (
                  <button key={prio} type="button" onClick={() => applyFilter(setFilterPriority)(prio)} className={filterPriority === prio ? 'is-active' : ''} aria-pressed={filterPriority === prio}>
                    {prio}
                  </button>
                ))}
              </div>
            </div>

            <div className="cs-filter">
              <label htmlFor="officer-filter-date">Date</label>
              <div className="cs-filter-date">
                <input
                  id="officer-filter-date"
                  type="date"
                  value={filterDate}
                  onChange={(e) => applyFilter(setFilterDate)(e.target.value)}
                  className="cs-input"
                  style={{ width: '172px' }}
                />
                {filterDate && (
                  <button type="button" onClick={() => applyFilter(setFilterDate)('')} className="cs-btn cs-btn-secondary" style={{ height: '44px' }}>
                    Clear
                  </button>
                )}
              </div>
            </div>
          </div>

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
                {queue.items.length > 0 ? (
                  queue.items.map((complaint) => (
                    <tr key={complaint._id}>
                      <td data-label="Docket ID">
                        <div className="mono" style={{ fontSize: '13px', fontWeight: 500, whiteSpace: 'nowrap' }}>{complaint.complaintId}</div>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '13px', marginTop: '2px', color: complaint.isAuthentic ? 'var(--accent)' : 'var(--danger)' }}>
                          {complaint.isAuthentic ? <ShieldCheck size={13} strokeWidth={1.8} /> : <AlertTriangle size={13} strokeWidth={1.8} />}
                          <span>{complaint.isAuthentic ? 'Authentic' : 'Unverified'}</span>
                        </div>
                      </td>
                      <td data-label="Category"><CategoryLabel category={complaint.category} /></td>
                      <td data-label="Priority">
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '4px' }}>
                          <StatusTag label={complaint.priority || 'Medium'} tone={complaint.priority || 'Medium'} />
                          {complaint.reRaisedFrom && (
                            <span style={{ fontSize: '13px', color: 'var(--text-secondary)', padding: '2px 6px', borderRadius: 'var(--radius-xs)', border: '1px solid var(--border)', backgroundColor: 'var(--bg-raised)' }}>
                              Re-raised
                            </span>
                          )}
                        </div>
                      </td>
                      <td data-label="Status"><StatusTag label={complaint.status} tone={complaint.status} /></td>
                      <td data-label="Address" style={{ maxWidth: '240px' }}>
                        <button type="button" onClick={() => handleAddressClick(complaint)} className="cs-address">
                          <MapPin size={14} strokeWidth={1.8} style={{ flexShrink: 0, marginTop: '2px' }} />
                          <span>{complaint.address || 'N/A'}</span>
                        </button>
                      </td>
                      <td data-label="Reported">
                        <span className="mono" style={{ fontSize: '13px', color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
                          {new Date(complaint.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                        </span>
                      </td>
                      <td data-label="Evidence">
                        {complaint.image ? (
                          <button
                            type="button"
                            onClick={() => {
                              setPreviewImageUrl(getMediaUrl(complaint.image));
                              setShowImagePreview(true);
                            }}
                            aria-label={`View evidence photo for ${complaint.complaintId}`}
                            className="cs-photo" style={{ width: '56px', height: '56px', borderRadius: '10px' }}
                          >
                            <img src={getMediaUrl(complaint.image)} alt="Evidence" loading="lazy" />
                          </button>
                        ) : (
                          <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>None</span>
                        )}
                      </td>
                      <td data-label="Action" style={{ textAlign: 'right' }}>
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
                      {queue.failed ? 'Complaints could not be loaded. Please try again.' : 'No complaints found matching filters'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            <Pager page={page} totalPages={queue.totalPages} total={queue.total} onChange={setPage} />
          </div>
        </div>
      )}

      {/* Detail & Manage Modal */}
      {showDetailModal && selectedComplaint && (
        <Dialog label={`Complaint ${selectedComplaint.complaintId}`} onClose={() => setShowDetailModal(false)} style={{ maxWidth: '820px', padding: 'var(--space-6)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 'var(--space-4)', borderBottom: '1px solid var(--border)', marginBottom: 'var(--space-5)' }}>
            <div>
              <h2 style={{ fontSize: '24px', fontWeight: 700 }}>Complaint details</h2>
              <div className="mono" style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '2px' }}>{selectedComplaint.complaintId}</div>
            </div>
            <button type="button" className="cs-btn cs-btn-ghost cs-btn-sm cs-btn-icon" onClick={() => setShowDetailModal(false)} aria-label="Close modal">
              <X size={16} strokeWidth={1.8} />
            </button>
          </div>

          <div className="cs-grid-2" style={{ gap: 'var(--space-6)' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                <CategoryLabel category={selectedComplaint.category} />
                <StatusTag label={selectedComplaint.status} tone={selectedComplaint.status} />
                <StatusTag label={selectedComplaint.priority || 'Medium'} tone={selectedComplaint.priority || 'Medium'} />
              </div>
              {selectedComplaint.prioritySource === 'ai' && (
                <p className="cs-ai-note">Priority suggested by AI. Check it before you act.</p>
              )}

              {selectedComplaint.image && selectedComplaint.isVerified === false && (
                <p style={{ fontSize: '13px', color: 'var(--warning)', backgroundColor: 'var(--warning-bg)', border: '1px solid var(--warning-border)', borderRadius: 'var(--radius-md)', padding: '10px 14px' }}>
                  The photo was not confirmed automatically. Please check it before starting work.
                </p>
              )}

              {(selectedComplaint.description || selectedComplaint.issueDescription) && (
                <div className="cs-card" style={{ padding: 'var(--space-4)', backgroundColor: 'var(--bg-page)' }}>
                  <div style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '4px' }}>Description</div>
                  <div style={{ fontSize: '14px', lineHeight: 1.5 }}>{selectedComplaint.description || selectedComplaint.issueDescription}</div>
                </div>
              )}

              <div className="cs-card" style={{ padding: 'var(--space-4)', backgroundColor: 'var(--bg-page)' }}>
                <div style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '4px' }}>Location</div>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', fontSize: '14px' }}>
                  <MapPin size={16} strokeWidth={1.8} style={{ color: 'var(--text-muted)', flexShrink: 0, marginTop: '2px' }} />
                  <span>{selectedComplaint.address || 'N/A'}</span>
                </div>
              </div>

              {Array.isArray(selectedComplaint.aiRecommendations) && selectedComplaint.aiRecommendations.length > 0 && (
                <div>
                  <div style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '8px' }}>Dispatch recommendations (suggested by software)</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {selectedComplaint.aiRecommendations.map((rec, idx) => (
                      <div key={idx} style={{ fontSize: '13px', backgroundColor: 'var(--info-bg)', padding: '10px 14px', borderRadius: 'var(--radius-md)' }}>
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
                      <div style={{ fontSize: '14px', fontWeight: 500, marginBottom: '4px' }}>Resolve issue</div>
                      <div style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '12px' }}>Upload completion photograph to close this docket</div>
                      <div style={{ marginBottom: '12px' }}>
                        <PhotoDrop
                          id="detail-resolve-upload"
                          file={resolvedImage}
                          busy={isCompressing}
                          onSelect={(file) => {
                            handleImageChange(file);
                            setSelectedComplaintId(selectedComplaint._id);
                          }}
                        />
                      </div>
                      <button
                        type="button"
                        className="cs-btn cs-btn-accent"
                        style={{ width: '100%' }}
                        disabled={isSubmitting || isCompressing || !resolvedImage}
                        onClick={handleResolveSubmit}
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
                  onClick={() => setDeleteTargetId(selectedComplaint._id)}
                >
                  <Trash2 size={16} strokeWidth={1.8} />
                  <span>Delete complaint</span>
                </button>
              )}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
              <div className="cs-card" style={{ padding: 'var(--space-4)', backgroundColor: 'var(--bg-page)' }}>
                <div style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '8px' }}>Reported evidence</div>
                {selectedComplaint.image ? (
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewImageUrl(getMediaUrl(selectedComplaint.image));
                      setShowImagePreview(true);
                    }}
                    aria-label="Inspect full reported evidence"
                    className="cs-photo" style={{ width: '100%', height: '210px' }}
                  >
                    <img src={getMediaUrl(selectedComplaint.image)} alt="Evidence" loading="lazy" />
                  </button>
                ) : (
                  <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>No image provided</div>
                )}
              </div>

              <div className="cs-card" style={{ padding: 'var(--space-4)', backgroundColor: 'var(--bg-page)' }}>
                <div style={{ fontSize: '13px', color: selectedComplaint.resolvedImage ? 'var(--positive)' : 'var(--text-muted)', marginBottom: '8px' }}>
                  Resolution evidence
                </div>
                {selectedComplaint.resolvedImage ? (
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewImageUrl(getMediaUrl(selectedComplaint.resolvedImage));
                      setShowImagePreview(true);
                    }}
                    aria-label="Inspect full resolution evidence"
                    className="cs-photo" style={{ width: '100%', height: '210px' }}
                  >
                    <img src={getMediaUrl(selectedComplaint.resolvedImage)} alt="Resolution" loading="lazy" />
                  </button>
                ) : (
                  <div style={{ height: '160px', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 'var(--radius-md)', border: '1px dashed var(--border-strong)', fontSize: '13px', color: 'var(--text-muted)' }}>
                    No resolution image yet
                  </div>
                )}
              </div>
            </div>
          </div>
        </Dialog>
      )}

      {/* Resolve Upload Modal */}
      {showResolveModal && (
        <Dialog label={"Resolve complaint"} onClose={() => {
            setShowResolveModal(false);
            setResolvedImage(null);
          }} style={{ maxWidth: '460px', padding: 'var(--space-6)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-3)' }}>
            <h2 style={{ fontSize: '24px', fontWeight: 700 }}>Resolve complaint</h2>
            <button
              type="button"
              className="cs-btn cs-btn-ghost cs-btn-sm cs-btn-icon"
              onClick={() => {
                setShowResolveModal(false);
                setResolvedImage(null);
              }}
              aria-label="Close modal"
            >
              <X size={16} strokeWidth={1.8} />
            </button>
          </div>
          <p style={{ fontSize: '14px', color: 'var(--text-secondary)', marginBottom: 'var(--space-5)' }}>
            Upload a photograph showing the completed repair
          </p>
          <div style={{ marginBottom: 'var(--space-5)' }}>
            <PhotoDrop id="resolve-upload" file={resolvedImage} busy={isCompressing} onSelect={handleImageChange} />
          </div>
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
            <button type="button" className="cs-btn cs-btn-accent" onClick={handleResolveSubmit} disabled={isSubmitting || isCompressing || !resolvedImage}>
              {isSubmitting ? 'Uploading' : isCompressing ? 'Compressing' : 'Confirm resolution'}
            </button>
          </div>
        </Dialog>
      )}

      {/* Fullscreen Image Preview */}
      {showImagePreview && <ImagePreview src={previewImageUrl} onClose={() => setShowImagePreview(false)} />}

      <ConfirmModal
        isOpen={Boolean(deleteTargetId)}
        title="Delete complaint"
        message="Remove this complaint and its uploaded evidence permanently?"
        confirmLabel="Delete report"
        isBusy={deleting}
        onCancel={() => setDeleteTargetId(null)}
        onConfirm={handleDeleteComplaint}
      />
    </AppShell>
  );
};

export default OfficerDashboard;
