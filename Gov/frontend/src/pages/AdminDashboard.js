import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  ClipboardList,
  CheckCheck,
  HardHat,
  Hourglass,
  BarChart3,
  Map as MapIcon,
  Users,
  ShieldAlert,
  CheckCircle2,
  ShieldCheck,
  AlertTriangle,
  MapPin,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import AppShell from '../components/AppShell';
import CountUp from '../components/ui/CountUp';
import PageLoader from '../components/ui/PageLoader';
import StatCard from '../components/ui/StatCard';
import Toast from '../components/ui/Toast';
import { StatusTag, CategoryLabel } from '../components/StatusPill';
import MapView from '../components/MapView';
import ConfirmModal from '../components/ConfirmModal';
import { toLocalDateKey } from '../utils/date';
import api, { getMediaUrl } from '../config/api';
import { readSessionUser, writeSessionUser, clearSessionUser } from '../utils/storage';

const AdminDashboard = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [userInfo, setUserInfo] = useState(() => readSessionUser());

  const [complaints, setComplaints] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState('All');
  const [filterCategory, setFilterCategory] = useState('All');
  const [filterPriority, setFilterPriority] = useState('All');
  const [filterDate, setFilterDate] = useState('');
  const [notification, setNotification] = useState(null);
  const [selectedComplaintForMap, setSelectedComplaintForMap] = useState(null);
  const [selectedComplaint, setSelectedComplaint] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [analytics, setAnalytics] = useState(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState(() => location.state?.tab || 'Complaints');
  const [showImagePreview, setShowImagePreview] = useState(false);
  const [previewImageUrl, setPreviewImageUrl] = useState('');
  const [deleteTargetId, setDeleteTargetId] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (location.state?.tab) {
      setActiveTab(location.state.tab);
    }
  }, [location.state]);

  useEffect(() => {
    if (!notification) return;
    const timer = setTimeout(() => setNotification(null), 3000);
    return () => clearTimeout(timer);
  }, [notification]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (showImagePreview) setShowImagePreview(false);
        else if (showModal) setShowModal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showImagePreview, showModal]);

  const fetchAnalytics = useCallback(async () => {
    try {
      const { data } = await api.get('/api/admin/analytics');
      setAnalytics(data);
    } catch (_error) {
      // Non-blocking error
    } finally {
      setAnalyticsLoading(false);
    }
  }, []);

  const fetchComplaints = useCallback(async () => {
    try {
      const { data } = await api.get('/api/complaints/admin/all');
      setComplaints(Array.isArray(data) ? data : data.items || []);
    } catch (_error) {
      setNotification({ message: 'Failed to load complaints', type: 'error' });
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchAuditLogs = useCallback(async () => {
    try {
      const { data } = await api.get('/api/admin/audit-logs?limit=50');
      setAuditLogs(data.items || []);
    } catch (_error) {
      // Non-blocking
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { data } = await api.get('/api/users/me');
        if (!active) return;
        const safeUser = writeSessionUser(data);
        if (safeUser.userType !== 'admin') {
          navigate('/');
          return;
        }
        setUserInfo(safeUser);
        fetchComplaints();
        fetchAnalytics();
        fetchAuditLogs();
      } catch (_err) {
        clearSessionUser();
        navigate('/login');
      }
    })();
    return () => {
      active = false;
    };
  }, [navigate, fetchComplaints, fetchAnalytics, fetchAuditLogs]);

  const handleConfirmDelete = async () => {
    if (!deleteTargetId) return;
    setDeleting(true);
    try {
      await api.delete(`/api/complaints/${deleteTargetId}`);
      setDeleteTargetId(null);
      setShowModal(false);
      fetchComplaints();
      fetchAnalytics();
      fetchAuditLogs();
      setNotification({ message: 'Report deleted', type: 'success' });
    } catch (_error) {
      setNotification({ message: 'Failed to delete report', type: 'error' });
    } finally {
      setDeleting(false);
    }
  };

  const handleLogout = async () => {
    try {
      await api.post('/api/users/logout');
    } catch (_e) {
      // Proceed cleanly
    }
    clearSessionUser();
    navigate('/login');
  };

  const handleAddressClick = (complaint) => {
    setSelectedComplaintForMap(complaint);
    setActiveTab('Geospatial View');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (loading || !userInfo) {
    return <PageLoader label="Loading administration portal" />;
  }

  const filteredComplaints = complaints
    .filter((c) => {
      const statusMatch = filterStatus === 'All' || c.status === filterStatus;
      const categoryMatch = filterCategory === 'All' || c.category === filterCategory;
      const priorityMatch = filterPriority === 'All' || c.priority === filterPriority;
      let dateMatch = true;
      if (filterDate) {
        dateMatch = toLocalDateKey(c.createdAt) === filterDate;
      }
      return statusMatch && categoryMatch && priorityMatch && dateMatch;
    })
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  const categories = [
    'All',
    'Road',
    'Electricity',
    'Garbage',
    'Sewage',
    'Water Supply',
    ...new Set(
      complaints
        .filter((c) => !['Road', 'Electricity', 'Garbage', 'Sewage', 'Water Supply'].includes(c.category))
        .map((c) => c.category)
    ),
  ];

  const summary = analytics?.summary || {
    total: complaints.length,
    pending: complaints.filter((c) => c.status === 'Pending').length,
    inProgress: complaints.filter((c) => c.status === 'In Progress').length,
    resolved: complaints.filter((c) => c.status === 'Resolved').length,
    highPriority: complaints.filter((c) => c.priority === 'High').length,
  };

  const categoryStats =
    analytics?.categoryStats && analytics.categoryStats.length > 0
      ? [...analytics.categoryStats].sort((a, b) => b.count - a.count)
      : [];

  const chartCategories = categoryStats.map((stat) => {
    const matching = complaints.filter((c) => c.category === stat._id);
    const resolved = matching.filter((c) => c.status === 'Resolved').length;
    return { name: stat._id, total: stat.count, resolved };
  });

  // Rounded up to a multiple of four so every gridline lands on a whole number
  const maxChartValue = Math.ceil((Math.max(4, ...chartCategories.map((c) => c.total))) / 4) * 4;
  const chartWidth = Math.max(540, chartCategories.length * 108);
  const chartSlot = (chartWidth - 60) / Math.max(1, chartCategories.length);
  const resolveRate = summary.total > 0 ? Math.round((summary.resolved / summary.total) * 100) : 0;

  const pageTitleMap = {
    Complaints: 'Complaints queue',
    Analytics: 'Operations analytics',
    'Geospatial View': 'Geospatial map',
    'Audit Logs': 'Security & audit log',
  };

  const summaryCards = (
    <div className="cs-grid-4 cs-stats cs-stagger">
      <StatCard label="Total reports" value={summary.total} note={`${summary.highPriority} high priority`} icon={ClipboardList} />
      <StatCard label="Pending" value={summary.pending} note="Awaiting officer action" icon={Hourglass} tone="warning" />
      <StatCard label="In progress" value={summary.inProgress} note="Active field dispatch" icon={HardHat} tone="info" />
      <StatCard label="Resolved" value={summary.resolved} note={`${resolveRate}% resolve rate`} icon={CheckCheck} tone="positive" />
    </div>
  );

  return (
    <AppShell
      roleLabel="System Administrator"
      userName={userInfo.name}
      userMeta="Municipal Admin"
      activeKey={activeTab}
      onSelectNav={(tab) => {
        setActiveTab(tab);
        if (tab === 'Audit Logs') fetchAuditLogs();
      }}
      onLogout={handleLogout}
      logoutLabel="Sign out"
      pageTitle={pageTitleMap[activeTab] || 'Operations'}
      navSections={[
        {
          label: 'Operations',
          items: [
            { key: 'Complaints', label: 'Complaints', icon: ClipboardList, count: summary.total },
            { key: 'Analytics', label: 'Analytics', icon: BarChart3 },
            { key: 'Geospatial View', label: 'Map view', icon: MapIcon },
          ],
        },
        {
          label: 'Administration',
          items: [
            { key: 'Officers', label: 'Officers', icon: Users, onClick: () => navigate('/admin-portal') },
            { key: 'Audit Logs', label: 'Audit log', icon: ShieldAlert },
          ],
        },
      ]}
    >
      <Toast notification={notification} />

      {activeTab === 'Analytics' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
          {summaryCards}

          <div className="cs-grid-asymmetric">
            <section className="cs-panel" style={{ padding: 'var(--space-6)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 'var(--space-3)', marginBottom: 'var(--space-5)' }}>
                <div>
                  <h2 className="cs-heading">Reports vs resolved by department</h2>
                  <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '2px' }}>Comparison of total filed dockets against verified closures</p>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-4)', fontSize: '13px', color: 'var(--text-secondary)' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ width: '10px', height: '10px', borderRadius: '2px', backgroundColor: 'var(--chart-total)' }} />
                    Total filed
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ width: '10px', height: '10px', borderRadius: '2px', backgroundColor: 'var(--chart-resolved)' }} />
                    Resolved
                  </span>
                </div>
              </div>

              {analyticsLoading ? (
                <div style={{ height: '280px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>Loading analytics</div>
              ) : chartCategories.length === 0 ? (
                <div style={{ height: '280px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>No category data recorded yet</div>
              ) : (
                <div style={{ width: '100%', overflowX: 'auto' }}>
                  <svg viewBox={`0 0 ${chartWidth} 290`} style={{ width: '100%', height: '290px', display: 'block' }} role="img" aria-label="Bar chart comparing total complaints and resolved complaints per category">
                    {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                      const y = 230 - ratio * 190;
                      const tickVal = Math.round(maxChartValue * ratio);
                      return (
                        <g key={ratio}>
                          <line x1="40" y1={y} x2={chartWidth - 16} y2={y} stroke="var(--border)" strokeDasharray={ratio === 0 ? undefined : '3 3'} />
                          <text x="32" y={y + 4} textAnchor="end" fill="var(--text-muted)" fontSize="13" fontFamily="IBM Plex Mono, monospace">{tickVal}</text>
                        </g>
                      );
                    })}
                    {chartCategories.map((cat, idx) => {
                      const xCenter = 42 + chartSlot * (idx + 0.5);
                      const totalH = (cat.total / maxChartValue) * 190;
                      const resolvedH = (cat.resolved / maxChartValue) * 190;
                      return (
                        <g key={cat.name}>
                          <rect x={xCenter - 28} y={230 - totalH} width="26" height={Math.max(2, totalH)} rx="3" fill="var(--chart-total)" className="cs-bar" style={{ animationDelay: `${idx * 70}ms` }} />
                          <rect x={xCenter + 2} y={230 - resolvedH} width="26" height={Math.max(cat.resolved > 0 ? 2 : 0, resolvedH)} rx="3" fill="var(--chart-resolved)" className="cs-bar" style={{ animationDelay: `${idx * 70 + 120}ms` }} />
                          <text x={xCenter} y="254" textAnchor="middle" fill="var(--text-secondary)" fontSize="14" fontFamily="IBM Plex Sans, sans-serif">{cat.name}</text>
                        </g>
                      );
                    })}
                  </svg>
                </div>
              )}
            </section>

            <section className="cs-panel" style={{ padding: 'var(--space-6)', display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
              <div style={{ paddingBottom: 'var(--space-4)', borderBottom: '1px solid var(--border)' }}>
                <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Overall resolution rate</div>
                <div className="tabular-nums" style={{ fontFamily: 'var(--font-display)', fontSize: '64px', fontWeight: 700, letterSpacing: '-0.03em', lineHeight: 1, marginTop: '6px' }}><CountUp value={resolveRate} suffix="%" /></div>
                <div className="tabular-nums" style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '4px' }}>{summary.resolved} of {summary.total} dockets closed</div>
              </div>
              <div>
                <h2 className="cs-heading" style={{ marginBottom: '14px' }}>Category breakdown</h2>
                {categoryStats.length === 0 ? (
                  <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>No category stats available</div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
                    {categoryStats.map((stat) => {
                      const pct = summary.total > 0 ? (stat.count / summary.total) * 100 : 0;
                      return (
                        <div key={stat._id} style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                            <span style={{ fontWeight: 500 }}>{stat._id}</span>
                            <span className="mono" style={{ color: 'var(--text-secondary)' }}>{stat.count}</span>
                          </div>
                          <div className="cs-meter" style={{ marginTop: 0 }}>
                            <span style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>
          </div>
        </div>
      )}

      {activeTab === 'Geospatial View' && (
        <div className="cs-panel" style={{ padding: 'var(--space-4)' }}>
          <MapView complaints={complaints} selectedComplaint={selectedComplaintForMap} height="560px" />
          <div style={{ marginTop: 'var(--space-3)', fontSize: '13px', color: 'var(--text-muted)' }}>
            Showing {complaints.filter((c) => c.location?.latitude && c.location?.longitude).length} mapped complaints
          </div>
        </div>
      )}

      {activeTab === 'Audit Logs' && (
        <div className="cs-table-wrap">
          <table className="cs-table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Action</th>
                <th>Actor</th>
                <th>Target</th>
                <th>Request ID</th>
              </tr>
            </thead>
            <tbody>
              {auditLogs.length > 0 ? (
                auditLogs.map((log) => (
                  <tr key={log._id}>
                    <td data-label="Time">
                      <span className="mono" style={{ fontSize: '13px', color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
                        {new Date(log.createdAt).toLocaleString()}
                      </span>
                    </td>
                    <td data-label="Action"><span className="cs-kbd">{log.action}</span></td>
                    <td data-label="Actor">{log.actorId?.name || log.actorRole}</td>
                    <td data-label="Target"><span className="mono" style={{ fontSize: '13px' }}>{log.targetType}: {log.targetId || '—'}</span></td>
                    <td data-label="Request ID"><span className="mono" style={{ fontSize: '13px', color: 'var(--text-muted)' }}>{log.requestId || '—'}</span></td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} style={{ padding: 'var(--space-10)', textAlign: 'center', color: 'var(--text-muted)' }}>
                    No audit entries recorded yet
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'Complaints' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
          {summaryCards}

          <div className="cs-filters">
            <div className="cs-filter" role="group" aria-label="Status">
              <span>Status</span>
              <div className="cs-seg">
                {['All', 'Pending', 'In Progress', 'Resolved'].map((status) => (
                  <button key={status} type="button" onClick={() => setFilterStatus(status)} className={filterStatus === status ? 'is-active' : ''} aria-pressed={filterStatus === status}>
                    {status}
                  </button>
                ))}
              </div>
            </div>

            <div className="cs-filter" role="group" aria-label="Priority">
              <span>Priority</span>
              <div className="cs-seg">
                {['All', 'High', 'Medium', 'Low'].map((prio) => (
                  <button key={prio} type="button" onClick={() => setFilterPriority(prio)} className={filterPriority === prio ? 'is-active' : ''} aria-pressed={filterPriority === prio}>
                    {prio}
                  </button>
                ))}
              </div>
            </div>

            <div className="cs-filter" role="group" aria-label="Category">
              <span>Category</span>
              <div className="cs-seg">
                {categories.map((cat) => (
                  <button key={cat} type="button" onClick={() => setFilterCategory(cat)} className={filterCategory === cat ? 'is-active' : ''} aria-pressed={filterCategory === cat}>
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="cs-filter">
              <label htmlFor="admin-filter-date">Date</label>
              <div className="cs-filter-date">
                <input id="admin-filter-date" type="date" value={filterDate} onChange={(e) => setFilterDate(e.target.value)} className="cs-input" style={{ width: '172px' }} />
                {filterDate && (
                  <button type="button" onClick={() => setFilterDate('')} className="cs-btn cs-btn-secondary" style={{ height: '44px' }}>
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
                  <th style={{ textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredComplaints.length > 0 ? (
                  filteredComplaints.map((complaint) => (
                    <tr key={complaint._id}>
                      <td data-label="Docket ID"><span className="mono" style={{ fontSize: '13px', fontWeight: 500 }}>{complaint.complaintId || 'N/A'}</span></td>
                      <td data-label="Category"><CategoryLabel category={complaint.category} /></td>
                      <td data-label="Priority"><StatusTag label={complaint.priority || 'Medium'} tone={complaint.priority || 'Medium'} /></td>
                      <td data-label="Status">
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                          <StatusTag label={complaint.status} tone={complaint.status} />
                          {complaint.reRaisedFrom && (
                            <span style={{ fontSize: '13px', color: 'var(--text-secondary)', padding: '2px 6px', borderRadius: 'var(--radius-xs)', border: '1px solid var(--border)', backgroundColor: 'var(--bg-raised)' }}>
                              Re-raised
                            </span>
                          )}
                        </div>
                      </td>
                      <td data-label="Address" style={{ maxWidth: '240px' }}>
                        <span style={{ display: 'block', fontSize: '13px', color: 'var(--text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {complaint.address || 'N/A'}
                        </span>
                      </td>
                      <td data-label="Reported">
                        <span className="mono" style={{ fontSize: '13px', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                          {new Date(complaint.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                        </span>
                      </td>
                      <td data-label="Action" style={{ textAlign: 'right' }}>
                        <button
                          type="button"
                          className="cs-btn cs-btn-secondary cs-btn-sm"
                          onClick={() => {
                            setSelectedComplaint(complaint);
                            setShowModal(true);
                          }}
                        >
                          Review
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={7} style={{ padding: 'var(--space-10)', textAlign: 'center', color: 'var(--text-muted)' }}>
                      No complaints found matching filters
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Detail Modal */}
      {showModal && selectedComplaint && (
        <div className="cs-modal-overlay" onClick={() => setShowModal(false)}>
          <div className="cs-modal" role="dialog" aria-modal="true" style={{ maxWidth: '880px', padding: 'var(--space-6)' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 'var(--space-4)', borderBottom: '1px solid var(--border)', marginBottom: 'var(--space-5)' }}>
              <div>
                <h2 style={{ fontSize: '24px', fontWeight: 700 }}>Complaint details</h2>
                <div className="mono" style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '2px' }}>{selectedComplaint.complaintId}</div>
              </div>
              <button type="button" className="cs-btn cs-btn-ghost cs-btn-sm cs-btn-icon" onClick={() => setShowModal(false)} aria-label="Close modal">
                <X size={16} strokeWidth={1.8} />
              </button>
            </div>

            <div className="cs-grid-2" style={{ gap: 'var(--space-6)' }}>
              <div className="cs-card" style={{ padding: 'var(--space-4)', backgroundColor: 'var(--bg-page)', display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
                <div style={{ fontSize: '13px', fontWeight: 500, paddingBottom: '8px', borderBottom: '1px solid var(--border)' }}>Complaint record</div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Category</span>
                  <CategoryLabel category={selectedComplaint.category} />
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Priority</span>
                  <StatusTag label={selectedComplaint.priority || 'Medium'} tone={selectedComplaint.priority || 'Medium'} />
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Status</span>
                  <StatusTag label={selectedComplaint.status} tone={selectedComplaint.status} />
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Reported on</span>
                  <span className="mono">{new Date(selectedComplaint.createdAt).toLocaleString('en-IN')}</span>
                </div>
              </div>

              <div className="cs-card" style={{ padding: 'var(--space-4)', backgroundColor: 'var(--bg-page)', display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
                <div style={{ fontSize: '13px', fontWeight: 500, paddingBottom: '8px', borderBottom: '1px solid var(--border)' }}>Citizen and location</div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Name</span>
                  <span style={{ fontWeight: 500 }}>{selectedComplaint.user?.name || 'Anonymous'}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Citizen ID</span>
                  <span className="mono">{selectedComplaint.user?.citizenId || 'N/A'}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Mobile</span>
                  <span className="mono">{selectedComplaint.user?.mobileNumber || 'N/A'}</span>
                </div>
                <div style={{ borderTop: '1px solid var(--border)', paddingTop: '8px', display: 'flex', justifyContent: 'space-between', gap: '12px', alignItems: 'flex-start' }}>
                  <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Address</span>
                  <div style={{ textAlign: 'right' }}>
                    <button
                      type="button"
                      onClick={() => {
                        handleAddressClick(selectedComplaint);
                        setShowModal(false);
                      }}
                      style={{ background: 'none', border: 'none', padding: 0, display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '13px', color: 'var(--accent)', textAlign: 'right' }}
                    >
                      <MapPin size={14} strokeWidth={1.8} style={{ flexShrink: 0 }} />
                      <span>{selectedComplaint.address || 'N/A'}</span>
                    </button>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px', fontSize: '13px' }}>
                      {selectedComplaint.isVerified && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: 'var(--positive)' }}>
                          <CheckCircle2 size={13} strokeWidth={1.8} />
                          Verified
                        </span>
                      )}
                      {selectedComplaint.isAuthentic ? (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: 'var(--accent)' }}>
                          <ShieldCheck size={13} strokeWidth={1.8} />
                          Authentic
                        </span>
                      ) : (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: 'var(--danger)' }}>
                          <AlertTriangle size={13} strokeWidth={1.8} />
                          Unverified
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {Array.isArray(selectedComplaint.aiRecommendations) && selectedComplaint.aiRecommendations.length > 0 && (
              <div style={{ marginTop: 'var(--space-5)' }}>
                <div style={{ fontSize: '13px', fontWeight: 500, marginBottom: '8px' }}>Dispatch recommendations</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {selectedComplaint.aiRecommendations.map((rec, idx) => (
                    <div key={idx} style={{ fontSize: '13px', backgroundColor: 'var(--info-bg)', padding: '8px 12px', borderRadius: 'var(--radius-sm)', borderLeft: '3px solid var(--accent)' }}>
                      {rec}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="cs-grid-2" style={{ marginTop: 'var(--space-4)', gap: 'var(--space-4)' }}>
              <div className="cs-card" style={{ padding: 'var(--space-4)', backgroundColor: 'var(--bg-page)' }}>
                <div style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '8px' }}>Original evidence</div>
                {selectedComplaint.image ? (
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewImageUrl(getMediaUrl(selectedComplaint.image));
                      setShowImagePreview(true);
                    }}
                    aria-label="Inspect full original photo"
                    className="cs-photo" style={{ width: '100%', height: '210px' }}
                  >
                    <img src={getMediaUrl(selectedComplaint.image)} alt="Original" loading="lazy" />
                  </button>
                ) : (
                  <div style={{ height: '140px', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 'var(--radius-md)', border: '1px dashed var(--border-strong)', fontSize: '13px', color: 'var(--text-muted)' }}>No image provided</div>
                )}
              </div>

              <div className="cs-card" style={{ padding: 'var(--space-4)', backgroundColor: 'var(--bg-page)' }}>
                <div style={{ fontSize: '13px', color: 'var(--positive)', marginBottom: '8px' }}>Resolution proof</div>
                {selectedComplaint.resolvedImage ? (
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewImageUrl(getMediaUrl(selectedComplaint.resolvedImage));
                      setShowImagePreview(true);
                    }}
                    aria-label="Inspect full resolution photo"
                    className="cs-photo" style={{ width: '100%', height: '210px' }}
                  >
                    <img src={getMediaUrl(selectedComplaint.resolvedImage)} alt="Resolved" loading="lazy" />
                  </button>
                ) : (
                  <div style={{ height: '140px', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 'var(--radius-md)', border: '1px dashed var(--border-strong)', fontSize: '13px', color: 'var(--text-muted)' }}>No resolution image yet</div>
                )}
              </div>
            </div>

            {selectedComplaint.feedback?.rating && (
              <div className="cs-card" style={{ marginTop: 'var(--space-5)', padding: 'var(--space-4)', backgroundColor: 'var(--warning-bg)', borderColor: 'var(--warning-border)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <span style={{ fontSize: '13px', fontWeight: 500, color: 'var(--warning)' }}>Citizen feedback</span>
                  <div style={{ display: 'inline-flex', gap: '2px' }}>
                    {[...Array(5)].map((_, i) => (
                      <Star
                        key={i}
                        size={14}
                        strokeWidth={1.8}
                        fill={i < selectedComplaint.feedback.rating ? 'currentColor' : 'none'}
                        style={{ color: i < selectedComplaint.feedback.rating ? 'var(--warning)' : 'var(--border-strong)' }}
                      />
                    ))}
                  </div>
                </div>
                <p style={{ fontSize: '13px' }}>{selectedComplaint.feedback.comment || 'No comment provided'}</p>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-3)', marginTop: 'var(--space-6)', paddingTop: 'var(--space-4)', borderTop: '1px solid var(--border)' }}>
              <button type="button" className="cs-btn cs-btn-danger" onClick={() => setDeleteTargetId(selectedComplaint._id)}>
                <Trash2 size={16} strokeWidth={1.8} />
                <span>Delete report</span>
              </button>
              <button type="button" className="cs-btn cs-btn-secondary" onClick={() => setShowModal(false)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {showImagePreview && (
        <div className="cs-modal-overlay" style={{ zIndex: 3100 }} onClick={() => setShowImagePreview(false)}>
          <div style={{ position: 'relative', maxWidth: '90vw', maxHeight: '88vh' }} onClick={(e) => e.stopPropagation()}>
            <button type="button" onClick={() => setShowImagePreview(false)} aria-label="Close image preview" className="cs-btn cs-btn-secondary cs-btn-sm" style={{ position: 'absolute', top: '12px', right: '12px', zIndex: 2 }}>
              <X size={16} strokeWidth={1.8} />
            </button>
            <img src={previewImageUrl} alt="Full resolution evidence" style={{ maxWidth: '90vw', maxHeight: '88vh', borderRadius: 'var(--radius-lg)', objectFit: 'contain', backgroundColor: 'var(--bg-dark)' }} />
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={Boolean(deleteTargetId)}
        title="Delete complaint"
        message="Permanently delete this complaint record and associated photographs?"
        confirmLabel="Delete report"
        isBusy={deleting}
        onCancel={() => setDeleteTargetId(null)}
        onConfirm={handleConfirmDelete}
      />
    </AppShell>
  );
};

export default AdminDashboard;
