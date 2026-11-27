import React, { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import axios from 'axios';
import {
  ClipboardList,
  BarChart3,
  Map as MapIcon,
  Users,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  AlertTriangle,
  MapPin,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import AppShell from '../components/AppShell';
import { StatusTag, CategoryLabel } from '../components/StatusPill';
import MapView from '../components/MapView';

const AdminDashboard = () => {
  const API_BASE_URL = 'http://localhost:5005';
  const navigate = useNavigate();
  const location = useLocation();
  const [userInfo] = useState(() => {
    const saved = localStorage.getItem('userInfo');
    return saved ? JSON.parse(saved) : null;
  });

  const [complaints, setComplaints] = useState([]);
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

  useEffect(() => {
    if (location.state?.tab) {
      setActiveTab(location.state.tab);
    }
  }, [location.state]);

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
        else if (showModal) setShowModal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showImagePreview, showModal]);

  const fetchAnalytics = async (token) => {
    try {
      const { data } = await axios.get(`${API_BASE_URL}/api/admin/analytics`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setAnalytics(data);
    } catch (error) {
      console.error('Error fetching analytics:', error);
    } finally {
      setAnalyticsLoading(false);
    }
  };

  const fetchComplaints = async (token) => {
    try {
      const { data } = await axios.get(`${API_BASE_URL}/api/complaints/admin/all`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setComplaints(data);
    } catch (error) {
      console.error('Error fetching complaints:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (userInfo) {
      if (userInfo.userType !== 'admin') {
        navigate('/');
        return;
      }
      fetchComplaints(userInfo.token);
      fetchAnalytics(userInfo.token);
    } else {
      navigate('/login');
    }
  }, [navigate, userInfo]);

  const handleDelete = async (id) => {
    if (!window.confirm('Permanently delete this complaint record?')) return;
    try {
      await axios.delete(`${API_BASE_URL}/api/complaints/${id}`, {
        headers: { Authorization: `Bearer ${userInfo.token}` },
      });
      fetchComplaints(userInfo.token);
      fetchAnalytics(userInfo.token);
      setNotification({ message: 'Report deleted', type: 'success' });
    } catch (error) {
      setNotification({ message: 'Failed to delete report', type: 'error' });
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('userInfo');
    navigate('/login');
  };

  const handleAddressClick = (complaint) => {
    setSelectedComplaintForMap(complaint);
    setActiveTab('Geospatial View');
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
        <span>Loading administration portal</span>
      </div>
    );
  }

  const filteredComplaints = complaints
    .filter((c) => {
      const statusMatch = filterStatus === 'All' || c.status === filterStatus;
      const categoryMatch = filterCategory === 'All' || c.category === filterCategory;
      const priorityMatch = filterPriority === 'All' || c.priority === filterPriority;
      let dateMatch = true;
      if (filterDate) {
        const complaintDate = new Date(c.createdAt).toISOString().split('T')[0];
        dateMatch = complaintDate === filterDate;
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
    ...new Set(
      complaints
        .filter((c) => !['Road', 'Electricity', 'Garbage', 'Sewage'].includes(c.category))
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
    return {
      name: stat._id,
      total: stat.count,
      resolved,
    };
  });

  const maxChartValue = Math.max(4, ...chartCategories.map((c) => c.total));
  const resolveRate =
    summary.total > 0 ? Math.round((summary.resolved / summary.total) * 100) : 0;

  const pageTitleMap = {
    Complaints: 'Complaints queue',
    Analytics: 'Operations analytics',
    'Geospatial View': 'Geospatial map',
  };

  return (
    <AppShell
      roleLabel="System Administrator"
      userName={userInfo.name}
      userMeta="Municipal Admin"
      activeKey={activeTab}
      onSelectNav={setActiveTab}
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
            {
              key: 'Officers',
              label: 'Officers',
              icon: Users,
              onClick: () => navigate('/admin-portal'),
            },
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

      {activeTab === 'Analytics' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
          <div className="cs-grid-4">
            {[
              { label: 'Total reports', value: summary.total, note: `${summary.highPriority} high priority`, color: 'var(--text-primary)' },
              { label: 'Pending', value: summary.pending, note: 'Awaiting officer action', color: 'var(--warning)' },
              { label: 'In progress', value: summary.inProgress, note: 'Active field dispatch', color: 'var(--accent)' },
              { label: 'Resolved', value: summary.resolved, note: `${resolveRate}% resolve rate`, color: 'var(--positive)' },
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

          <div className="cs-grid-asymmetric">
            {/* Main comparison chart */}
            <section className="cs-panel" style={{ padding: 'var(--space-6)' }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 'var(--space-3)',
                  marginBottom: 'var(--space-5)',
                }}
              >
                <div>
                  <h2 style={{ fontSize: '16px', fontWeight: 500, color: 'var(--text-primary)' }}>
                    Reports vs resolved by department
                  </h2>
                  <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '2px' }}>
                    Comparison of total filed dockets against verified closures
                  </p>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-4)', fontSize: '12px', color: 'var(--text-secondary)' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ width: '10px', height: '10px', borderRadius: '2px', backgroundColor: '#d4d2c9' }} />
                    Total filed
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ width: '10px', height: '10px', borderRadius: '2px', backgroundColor: 'var(--accent)' }} />
                    Resolved
                  </span>
                </div>
              </div>

              {analyticsLoading ? (
                <div style={{ height: '280px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
                  Loading analytics
                </div>
              ) : chartCategories.length === 0 ? (
                <div style={{ height: '280px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
                  No category data recorded yet
                </div>
              ) : (
                <div style={{ width: '100%', overflowX: 'auto' }}>
                  <svg
                    viewBox={`0 0 ${Math.max(540, chartCategories.length * 108)} 290`}
                    style={{ width: '100%', height: '290px', display: 'block' }}
                    role="img"
                    aria-label="Bar chart comparing total complaints and resolved complaints per category"
                  >
                    {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                      const y = 230 - ratio * 190;
                      const tickVal = Math.round(maxChartValue * ratio);
                      return (
                        <g key={ratio}>
                          <line
                            x1="40"
                            y1={y}
                            x2={Math.max(520, chartCategories.length * 108 - 16)}
                            y2={y}
                            stroke="rgba(22, 23, 26, 0.08)"
                            strokeDasharray={ratio === 0 ? undefined : '3 3'}
                          />
                          <text
                            x="32"
                            y={y + 4}
                            textAnchor="end"
                            fill="#6c7078"
                            fontSize="11"
                            fontFamily="IBM Plex Mono, monospace"
                          >
                            {tickVal}
                          </text>
                        </g>
                      );
                    })}

                    {chartCategories.map((cat, idx) => {
                      const xCenter = 96 + idx * 104;
                      const totalH = (cat.total / maxChartValue) * 190;
                      const resolvedH = (cat.resolved / maxChartValue) * 190;
                      return (
                        <g key={cat.name}>
                          <rect
                            x={xCenter - 22}
                            y={230 - totalH}
                            width="20"
                            height={Math.max(2, totalH)}
                            rx="3"
                            fill="#d4d2c9"
                          />
                          <rect
                            x={xCenter + 2}
                            y={230 - resolvedH}
                            width="20"
                            height={Math.max(cat.resolved > 0 ? 2 : 0, resolvedH)}
                            rx="3"
                            fill="#1b4d89"
                          />
                          <text
                            x={xCenter}
                            y="254"
                            textAnchor="middle"
                            fill="#4e5259"
                            fontSize="12"
                            fontFamily="IBM Plex Sans, sans-serif"
                          >
                            {cat.name}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>
              )}
            </section>

            {/* Narrower ranked list + resolve rate */}
            <section className="cs-panel" style={{ padding: 'var(--space-6)', display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
              <div style={{ paddingBottom: 'var(--space-4)', borderBottom: '1px solid var(--border)' }}>
                <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Overall resolution rate</div>
                <div className="tabular-nums" style={{ fontSize: '32px', fontWeight: 500, color: 'var(--accent)', lineHeight: 1.1, marginTop: '6px' }}>
                  {resolveRate}%
                </div>
                <div className="tabular-nums" style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '4px' }}>
                  {summary.resolved} of {summary.total} dockets closed
                </div>
              </div>

              <div>
                <h2 style={{ fontSize: '15px', fontWeight: 500, color: 'var(--text-primary)', marginBottom: 'var(--space-3)' }}>
                  Category breakdown
                </h2>
                {categoryStats.length === 0 ? (
                  <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>No category stats available</div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
                    {categoryStats.map((stat, idx) => {
                      const pct = summary.total > 0 ? (stat.count / summary.total) * 100 : 0;
                      return (
                        <div key={stat._id} style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                            <span style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{stat._id}</span>
                            <span className="mono" style={{ color: 'var(--text-secondary)' }}>{stat.count}</span>
                          </div>
                          <div style={{ height: '6px', backgroundColor: 'var(--bg-raised)', borderRadius: '3px', overflow: 'hidden' }}>
                            <div
                              style={{
                                height: '100%',
                                width: `${pct}%`,
                                backgroundColor: idx === 0 ? 'var(--accent)' : '#9498a1',
                                borderRadius: '3px',
                              }}
                            />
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
          <div style={{ marginTop: 'var(--space-3)', fontSize: '12px', color: 'var(--text-muted)' }}>
            Showing {complaints.filter((c) => c.location?.latitude && c.location?.longitude).length} mapped complaints. Select any complaint address in the queue to center the map
          </div>
        </div>
      )}

      {activeTab === 'Complaints' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
          <div className="cs-grid-4">
            {[
              { label: 'Total reports', value: summary.total, note: `${summary.highPriority} high priority`, color: 'var(--text-primary)' },
              { label: 'Pending', value: summary.pending, note: 'Awaiting action', color: 'var(--warning)' },
              { label: 'In progress', value: summary.inProgress, note: 'Assigned to field', color: 'var(--accent)' },
              { label: 'Resolved', value: summary.resolved, note: `${resolveRate}% resolved`, color: 'var(--positive)' },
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

          {/* Filter Bar */}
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
              <span style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-secondary)', minWidth: '72px' }}>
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
              <span style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-secondary)', minWidth: '72px' }}>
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
              <span style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-secondary)', minWidth: '72px' }}>
                Category
              </span>
              <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setFilterCategory(cat)}
                    className={`cs-btn cs-btn-sm ${filterCategory === cat ? 'cs-btn-primary' : 'cs-btn-secondary'}`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-4)', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-secondary)', minWidth: '72px' }}>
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
                  <th style={{ textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredComplaints.length > 0 ? (
                  filteredComplaints.map((complaint) => (
                    <tr
                      key={complaint._id}
                      className="cs-row-clickable"
                      onClick={() => {
                        setSelectedComplaint(complaint);
                        setShowModal(true);
                      }}
                    >
                      <td>
                        <span className="mono" style={{ fontSize: '13px', fontWeight: 500 }}>
                          {complaint.complaintId || 'N/A'}
                        </span>
                      </td>
                      <td>
                        <CategoryLabel category={complaint.category} />
                      </td>
                      <td>
                        <StatusTag label={complaint.priority || 'Medium'} tone={complaint.priority || 'Medium'} />
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                          <StatusTag label={complaint.status} tone={complaint.status} />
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
                      <td style={{ maxWidth: '240px' }}>
                        <span
                          style={{
                            display: 'block',
                            fontSize: '13px',
                            color: 'var(--text-secondary)',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {complaint.address || 'N/A'}
                        </span>
                      </td>
                      <td>
                        <span className="mono" style={{ fontSize: '12px', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                          {new Date(complaint.createdAt).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <button
                          type="button"
                          className="cs-btn cs-btn-secondary cs-btn-sm"
                          onClick={(e) => {
                            e.stopPropagation();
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

      {/* Complaint Detail Modal */}
      {showModal && selectedComplaint && (
        <div className="cs-modal-overlay" onClick={() => setShowModal(false)}>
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
                onClick={() => setShowModal(false)}
                aria-label="Close modal"
              >
                <X size={16} strokeWidth={1.5} />
              </button>
            </div>

            <div className="cs-grid-2" style={{ gap: 'var(--space-6)' }}>
              {/* Left column */}
              <div className="cs-card" style={{ padding: 'var(--space-4)', backgroundColor: 'var(--bg-page)', display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
                <div style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-primary)', paddingBottom: '8px', borderBottom: '1px solid var(--border)' }}>
                  Complaint record
                </div>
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
                  <span className="mono" style={{ color: 'var(--text-primary)' }}>
                    {new Date(selectedComplaint.createdAt).toLocaleString('en-IN')}
                  </span>
                </div>
                {selectedComplaint.reRaisedFrom && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                    <span style={{ color: 'var(--text-muted)' }}>Flag</span>
                    <span style={{ fontWeight: 500, color: 'var(--text-primary)' }}>Re-raised issue</span>
                  </div>
                )}
              </div>

              {/* Right column */}
              <div className="cs-card" style={{ padding: 'var(--space-4)', backgroundColor: 'var(--bg-page)', display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
                <div style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-primary)', paddingBottom: '8px', borderBottom: '1px solid var(--border)' }}>
                  Citizen and location
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Name</span>
                  <span style={{ fontWeight: 500, color: 'var(--text-primary)' }}>
                    {selectedComplaint.user?.name || 'Anonymous'}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Citizen ID</span>
                  <span className="mono" style={{ color: 'var(--text-primary)' }}>
                    {selectedComplaint.user?.citizenId || 'N/A'}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Mobile</span>
                  <span className="mono" style={{ color: 'var(--text-primary)' }}>
                    {selectedComplaint.user?.mobileNumber || 'N/A'}
                  </span>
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
                      style={{
                        background: 'none',
                        border: 'none',
                        padding: 0,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        fontSize: '13px',
                        color: 'var(--accent)',
                        textAlign: 'right',
                      }}
                    >
                      <MapPin size={14} strokeWidth={1.5} style={{ flexShrink: 0 }} />
                      <span>{selectedComplaint.address || 'N/A'}</span>
                    </button>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px', fontSize: '12px' }}>
                      {selectedComplaint.isVerified && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: 'var(--positive)' }}>
                          <CheckCircle2 size={13} strokeWidth={1.5} />
                          Verified
                        </span>
                      )}
                      {selectedComplaint.isAuthentic ? (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: 'var(--accent)' }}>
                          <ShieldCheck size={13} strokeWidth={1.5} />
                          Authentic
                        </span>
                      ) : (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: 'var(--danger)' }}>
                          <AlertTriangle size={13} strokeWidth={1.5} />
                          Unverified
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {Array.isArray(selectedComplaint.aiRecommendations) &&
              selectedComplaint.aiRecommendations.length > 0 && (
                <div style={{ marginTop: 'var(--space-5)' }}>
                  <div style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-primary)', marginBottom: '8px' }}>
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
                          padding: '8px 12px',
                          borderRadius: 'var(--radius-sm)',
                          borderLeft: '3px solid var(--accent)',
                        }}
                      >
                        {rec}
                      </div>
                    ))}
                  </div>
                </div>
              )}

            <div className="cs-grid-2" style={{ marginTop: 'var(--space-4)', gap: 'var(--space-4)' }}>
              <div className="cs-card" style={{ padding: 'var(--space-4)', backgroundColor: 'var(--bg-page)' }}>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '8px' }}>
                  Original evidence
                </div>
                {selectedComplaint.image ? (
                  <img
                    src={`${API_BASE_URL}${selectedComplaint.image}`}
                    alt="Original"
                    onClick={() => {
                      setPreviewImageUrl(`${API_BASE_URL}${selectedComplaint.image}`);
                      setShowImagePreview(true);
                    }}
                    style={{
                      width: '100%',
                      height: '140px',
                      objectFit: 'cover',
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid var(--border)',
                      cursor: 'zoom-in',
                    }}
                  />
                ) : (
                  <div
                    style={{
                      height: '140px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderRadius: 'var(--radius-md)',
                      border: '1px dashed var(--border-strong)',
                      fontSize: '13px',
                      color: 'var(--text-muted)',
                    }}
                  >
                    No image provided
                  </div>
                )}
              </div>

              <div className="cs-card" style={{ padding: 'var(--space-4)', backgroundColor: 'var(--bg-page)' }}>
                <div style={{ fontSize: '12px', color: 'var(--positive)', marginBottom: '8px' }}>
                  Resolution proof
                </div>
                {selectedComplaint.resolvedImage ? (
                  <img
                    src={`${API_BASE_URL}${selectedComplaint.resolvedImage}`}
                    alt="Resolved"
                    onClick={() => {
                      setPreviewImageUrl(`${API_BASE_URL}${selectedComplaint.resolvedImage}`);
                      setShowImagePreview(true);
                    }}
                    style={{
                      width: '100%',
                      height: '140px',
                      objectFit: 'cover',
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid var(--positive-border)',
                      cursor: 'zoom-in',
                    }}
                  />
                ) : (
                  <div
                    style={{
                      height: '140px',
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

            {selectedComplaint.feedback && (
              <div
                className="cs-card"
                style={{
                  marginTop: 'var(--space-5)',
                  padding: 'var(--space-4)',
                  backgroundColor: 'var(--warning-bg)',
                  borderColor: 'var(--warning-border)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <span style={{ fontSize: '13px', fontWeight: 500, color: 'var(--warning)' }}>
                    Citizen feedback
                  </span>
                  <div style={{ display: 'inline-flex', gap: '2px' }}>
                    {[...Array(5)].map((_, i) => (
                      <Star
                        key={i}
                        size={14}
                        strokeWidth={1.5}
                        fill={i < selectedComplaint.feedback.rating ? 'currentColor' : 'none'}
                        style={{ color: i < selectedComplaint.feedback.rating ? 'var(--warning)' : 'var(--border-strong)' }}
                      />
                    ))}
                  </div>
                </div>
                <p style={{ fontSize: '13px', color: 'var(--text-primary)' }}>
                  {selectedComplaint.feedback.comment || 'No comment provided'}
                </p>
              </div>
            )}

            <div
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: 'var(--space-3)',
                marginTop: 'var(--space-6)',
                paddingTop: 'var(--space-4)',
                borderTop: '1px solid var(--border)',
              }}
            >
              <button
                type="button"
                className="cs-btn cs-btn-danger"
                onClick={() => {
                  handleDelete(selectedComplaint._id);
                  setShowModal(false);
                }}
              >
                <Trash2 size={16} strokeWidth={1.5} />
                <span>Delete report</span>
              </button>
              <button type="button" className="cs-btn cs-btn-secondary" onClick={() => setShowModal(false)}>
                Close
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

export default AdminDashboard;
