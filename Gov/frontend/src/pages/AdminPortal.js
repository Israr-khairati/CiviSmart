import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import {
  ClipboardList,
  BarChart3,
  Map as MapIcon,
  Users,
  UserPlus,
  CheckCircle2,
  AlertCircle,
  KeyRound,
  Copy,
  Check,
  X,
} from 'lucide-react';
import AppShell from '../components/AppShell';
import { CategoryLabel } from '../components/StatusPill';

const AdminPortal = () => {
  const API_BASE_URL = 'http://localhost:5005';
  const navigate = useNavigate();
  const [userInfo, setUserInfo] = useState(null);
  const [officers, setOfficers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notification, setNotification] = useState(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedOfficer, setSelectedOfficer] = useState(null);
  const [createdOfficer, setCreatedOfficer] = useState(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    adharNumber: '',
    mobileNumber: '',
    department: 'Road',
    permissions: {
      canRead: true,
      canWrite: true,
      canDelete: false,
    },
  });

  const resetForm = () => {
    setFormData({
      name: '',
      adharNumber: '',
      mobileNumber: '',
      department: 'Road',
      permissions: {
        canRead: true,
        canWrite: true,
        canDelete: false,
      },
    });
  };

  const fetchOfficers = async (token) => {
    try {
      const { data } = await axios.get(`${API_BASE_URL}/api/admin/officers`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setOfficers(data);
    } catch (error) {
      console.error('Error fetching officers:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const storedUserInfo = localStorage.getItem('userInfo');
    if (storedUserInfo) {
      const parsedUser = JSON.parse(storedUserInfo);
      if (parsedUser.userType !== 'admin') {
        navigate('/');
        return;
      }
      setUserInfo(parsedUser);
      fetchOfficers(parsedUser.token);
    } else {
      navigate('/login');
    }
  }, [navigate]);

  useEffect(() => {
    if (notification) {
      const timer = setTimeout(() => setNotification(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [notification]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (createdOfficer) setCreatedOfficer(null);
        else if (showEditModal) {
          setShowEditModal(false);
          setSelectedOfficer(null);
          resetForm();
        } else if (showAddModal) setShowAddModal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [createdOfficer, showEditModal, showAddModal]);

  const handleInputChange = (e) => {
    const { name, value, checked } = e.target;
    if (name.startsWith('perm_')) {
      const permKey = name.replace('perm_', '');
      setFormData((prev) => ({
        ...prev,
        permissions: {
          ...prev.permissions,
          [permKey]: checked,
        },
      }));
    } else {
      setFormData((prev) => ({ ...prev, [name]: value }));
    }
  };

  const handleAddOfficer = async (e) => {
    e.preventDefault();

    if (formData.adharNumber.length !== 12 || !/^[0-9]{12}$/.test(formData.adharNumber)) {
      setNotification({ type: 'error', message: 'Aadhaar number must be exactly 12 digits' });
      return;
    }
    if (formData.mobileNumber.length !== 10 || !/^[0-9]{10}$/.test(formData.mobileNumber)) {
      setNotification({ type: 'error', message: 'Mobile number must be exactly 10 digits' });
      return;
    }

    try {
      const { data } = await axios.post(`${API_BASE_URL}/api/admin/officers`, formData, {
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userInfo.token}`,
        },
      });

      setCreatedOfficer(data);
      setCopiedCode(false);
      setNotification({ message: `Officer ${data.name} added`, type: 'success' });
      setShowAddModal(false);
      resetForm();
      fetchOfficers(userInfo.token);
    } catch (error) {
      setNotification({
        message: error.response?.data?.message || 'Failed to add officer',
        type: 'error',
      });
    }
  };

  const handleEditClick = (officer) => {
    setSelectedOfficer(officer);
    setFormData({
      name: officer.name,
      adharNumber: officer.adharNumber,
      mobileNumber: officer.mobileNumber,
      department: officer.department,
      permissions: {
        canRead: officer.permissions?.canRead !== undefined ? officer.permissions.canRead : true,
        canWrite: officer.permissions?.canWrite !== undefined ? officer.permissions.canWrite : true,
        canDelete: officer.permissions?.canDelete || false,
      },
    });
    setShowEditModal(true);
  };

  const handleUpdateOfficer = async (e) => {
    e.preventDefault();

    if (formData.adharNumber.length !== 12 || !/^[0-9]{12}$/.test(formData.adharNumber)) {
      setNotification({ type: 'error', message: 'Aadhaar number must be exactly 12 digits' });
      return;
    }
    if (formData.mobileNumber.length !== 10 || !/^[0-9]{10}$/.test(formData.mobileNumber)) {
      setNotification({ type: 'error', message: 'Mobile number must be exactly 10 digits' });
      return;
    }

    try {
      await axios.put(`${API_BASE_URL}/api/admin/officers/${selectedOfficer._id}`, formData, {
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userInfo.token}`,
        },
      });

      setNotification({ message: 'Officer updated', type: 'success' });
      setShowEditModal(false);
      setSelectedOfficer(null);
      resetForm();
      fetchOfficers(userInfo.token);
    } catch (error) {
      setNotification({
        message: error.response?.data?.message || 'Failed to update officer',
        type: 'error',
      });
    }
  };

  const handleDeleteOfficer = async (officerId) => {
    if (!window.confirm('Remove this officer account permanently?')) return;

    try {
      await axios.delete(`${API_BASE_URL}/api/admin/officers/${officerId}`, {
        headers: { Authorization: `Bearer ${userInfo.token}` },
      });
      setNotification({ message: 'Officer removed', type: 'success' });
      fetchOfficers(userInfo.token);
    } catch (error) {
      setNotification({
        message: error.response?.data?.message || 'Failed to delete officer',
        type: 'error',
      });
    }
  };

  const handleResetPassword = async (officerId) => {
    if (!window.confirm('Generate a new login code for this officer?')) return;

    try {
      const { data } = await axios.put(
        `${API_BASE_URL}/api/admin/officers/${officerId}/reset-password`,
        {},
        { headers: { Authorization: `Bearer ${userInfo.token}` } }
      );
      setCreatedOfficer(data);
      setCopiedCode(false);
      setNotification({ message: `New login code generated for ${data.name}`, type: 'success' });
    } catch (error) {
      setNotification({
        message: error.response?.data?.message || 'Failed to reset login code',
        type: 'error',
      });
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('userInfo');
    navigate('/login');
  };

  const handleCopyCode = () => {
    if (!createdOfficer?.generatedPassword) return;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(createdOfficer.generatedPassword);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    }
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
        <span>Loading officer management</span>
      </div>
    );
  }

  const renderOfficerFormFields = () => (
    <>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <label style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-primary)' }}>
          Full name
        </label>
        <input
          className="cs-input"
          name="name"
          value={formData.name}
          onChange={handleInputChange}
          placeholder="Officer full name"
          required
        />
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <label style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-primary)' }}>
          Department
        </label>
        <select
          className="cs-select"
          name="department"
          value={formData.department}
          onChange={handleInputChange}
        >
          <option value="Road">Road</option>
          <option value="Electricity">Electricity</option>
          <option value="Sewage">Sewage</option>
          <option value="Garbage">Garbage</option>
          <option value="Water Supply">Water Supply</option>
        </select>
      </div>

      <div className="cs-grid-2">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <label style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-primary)' }}>
            Aadhaar number (12 digits)
          </label>
          <input
            className="cs-input mono"
            name="adharNumber"
            value={formData.adharNumber}
            onChange={handleInputChange}
            placeholder="12 digits"
            required
            maxLength={12}
          />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <label style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-primary)' }}>
            Mobile number (10 digits)
          </label>
          <input
            className="cs-input mono"
            name="mobileNumber"
            value={formData.mobileNumber}
            onChange={handleInputChange}
            placeholder="10 digits"
            required
            maxLength={10}
          />
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <span style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-primary)' }}>
          Access privileges
        </span>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
            backgroundColor: 'var(--bg-page)',
            padding: 'var(--space-3)',
            borderRadius: 'var(--radius-md)',
            border: '1px solid var(--border)',
          }}
        >
          {[
            { name: 'perm_canRead', checked: formData.permissions.canRead, label: 'Read assigned complaints' },
            { name: 'perm_canWrite', checked: formData.permissions.canWrite, label: 'Update status and upload resolution' },
            { name: 'perm_canDelete', checked: formData.permissions.canDelete, label: 'Delete complaints' },
          ].map((perm) => (
            <label
              key={perm.name}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                fontSize: '13px',
                color: 'var(--text-primary)',
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                name={perm.name}
                checked={perm.checked}
                onChange={handleInputChange}
                style={{ width: '16px', height: '16px', accentColor: 'var(--accent)' }}
              />
              <span>{perm.label}</span>
            </label>
          ))}
        </div>
      </div>
    </>
  );

  return (
    <AppShell
      roleLabel="System Administrator"
      userName={userInfo.name}
      userMeta="Municipal Admin"
      activeKey="Officers"
      onLogout={handleLogout}
      logoutLabel="Sign out"
      pageTitle="Department officers"
      navSections={[
        {
          label: 'Operations',
          items: [
            {
              key: 'Complaints',
              label: 'Complaints',
              icon: ClipboardList,
              onClick: () => navigate('/admin-dashboard', { state: { tab: 'Complaints' } }),
            },
            {
              key: 'Analytics',
              label: 'Analytics',
              icon: BarChart3,
              onClick: () => navigate('/admin-dashboard', { state: { tab: 'Analytics' } }),
            },
            {
              key: 'Geospatial View',
              label: 'Map view',
              icon: MapIcon,
              onClick: () => navigate('/admin-dashboard', { state: { tab: 'Geospatial View' } }),
            },
          ],
        },
        {
          label: 'Administration',
          items: [{ key: 'Officers', label: 'Officers', icon: Users, count: officers.length }],
        },
      ]}
      topActions={
        <button
          type="button"
          className="cs-btn cs-btn-accent cs-btn-sm"
          onClick={() => {
            resetForm();
            setShowAddModal(true);
          }}
        >
          <UserPlus size={16} strokeWidth={1.5} />
          <span>Add officer</span>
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

      <div className="cs-table-wrap">
        <table className="cs-table">
          <thead>
            <tr>
              <th>Officer</th>
              <th>Department</th>
              <th>Aadhaar</th>
              <th>Mobile</th>
              <th>Privileges</th>
              <th style={{ textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {officers.length > 0 ? (
              officers.map((officer) => (
                <tr key={officer._id}>
                  <td style={{ fontWeight: 500 }}>{officer.name}</td>
                  <td>
                    <CategoryLabel category={officer.department} />
                  </td>
                  <td>
                    <span className="mono" style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                      {officer.adharNumber}
                    </span>
                  </td>
                  <td>
                    <span className="mono" style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                      {officer.mobileNumber}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                      {officer.permissions?.canRead !== false && (
                        <span className="cs-kbd">Read</span>
                      )}
                      {officer.permissions?.canWrite !== false && (
                        <span className="cs-kbd">Write</span>
                      )}
                      {officer.permissions?.canDelete && (
                        <span className="cs-kbd" style={{ color: 'var(--danger)', borderColor: 'var(--danger-border)' }}>
                          Delete
                        </span>
                      )}
                    </div>
                  </td>
                  <td>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                      <button
                        type="button"
                        className="cs-btn cs-btn-secondary cs-btn-sm"
                        onClick={() => handleEditClick(officer)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="cs-btn cs-btn-secondary cs-btn-sm"
                        onClick={() => handleResetPassword(officer._id)}
                      >
                        Reset code
                      </button>
                      <button
                        type="button"
                        className="cs-btn cs-btn-danger cs-btn-sm"
                        onClick={() => handleDeleteOfficer(officer._id)}
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={6} style={{ padding: 'var(--space-10)', textAlign: 'center', color: 'var(--text-muted)' }}>
                  No department officers registered yet
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Add Officer Modal */}
      {showAddModal && (
        <div className="cs-modal-overlay" onClick={() => setShowAddModal(false)}>
          <div
            className="cs-modal"
            role="dialog"
            aria-modal="true"
            style={{ maxWidth: '480px', padding: 'var(--space-6)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-5)' }}>
              <h2 style={{ fontSize: '18px', fontWeight: 500, color: 'var(--text-primary)' }}>
                Add department officer
              </h2>
              <button
                type="button"
                className="cs-btn cs-btn-ghost cs-btn-sm"
                style={{ width: '32px', padding: 0 }}
                onClick={() => setShowAddModal(false)}
                aria-label="Close modal"
              >
                <X size={16} strokeWidth={1.5} />
              </button>
            </div>

            <form
              onSubmit={handleAddOfficer}
              style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}
            >
              {renderOfficerFormFields()}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-3)', marginTop: 'var(--space-2)' }}>
                <button
                  type="button"
                  className="cs-btn cs-btn-secondary"
                  onClick={() => setShowAddModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="cs-btn cs-btn-accent">
                  Create officer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Officer Modal */}
      {showEditModal && (
        <div
          className="cs-modal-overlay"
          onClick={() => {
            setShowEditModal(false);
            setSelectedOfficer(null);
            resetForm();
          }}
        >
          <div
            className="cs-modal"
            role="dialog"
            aria-modal="true"
            style={{ maxWidth: '480px', padding: 'var(--space-6)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-5)' }}>
              <h2 style={{ fontSize: '18px', fontWeight: 500, color: 'var(--text-primary)' }}>
                Edit department officer
              </h2>
              <button
                type="button"
                className="cs-btn cs-btn-ghost cs-btn-sm"
                style={{ width: '32px', padding: 0 }}
                onClick={() => {
                  setShowEditModal(false);
                  setSelectedOfficer(null);
                  resetForm();
                }}
                aria-label="Close modal"
              >
                <X size={16} strokeWidth={1.5} />
              </button>
            </div>

            <form
              onSubmit={handleUpdateOfficer}
              style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}
            >
              {renderOfficerFormFields()}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-3)', marginTop: 'var(--space-2)' }}>
                <button
                  type="button"
                  className="cs-btn cs-btn-secondary"
                  onClick={() => {
                    setShowEditModal(false);
                    setSelectedOfficer(null);
                    resetForm();
                  }}
                >
                  Cancel
                </button>
                <button type="submit" className="cs-btn cs-btn-accent">
                  Update officer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Generated Credentials Modal */}
      {createdOfficer && (
        <div className="cs-modal-overlay" onClick={() => setCreatedOfficer(null)}>
          <div
            className="cs-modal"
            role="dialog"
            aria-modal="true"
            style={{ maxWidth: '420px', padding: 'var(--space-6)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: 'var(--space-3)' }}>
              <span
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: 'var(--positive-bg)',
                  color: 'var(--positive)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <KeyRound size={16} strokeWidth={1.5} />
              </span>
              <h2 style={{ fontSize: '18px', fontWeight: 500, color: 'var(--text-primary)' }}>
                Officer credentials ready
              </h2>
            </div>

            <p style={{ fontSize: '14px', color: 'var(--text-secondary)', marginBottom: 'var(--space-4)' }}>
              Share these sign-in credentials with {createdOfficer.name}
            </p>

            <div
              className="cs-card"
              style={{
                padding: 'var(--space-4)',
                backgroundColor: 'var(--bg-page)',
                display: 'flex',
                flexDirection: 'column',
                gap: 'var(--space-3)',
                marginBottom: 'var(--space-5)',
              }}
            >
              <div>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Aadhaar username</div>
                <div className="mono" style={{ fontSize: '15px', fontWeight: 500, color: 'var(--text-primary)', marginTop: '2px' }}>
                  {createdOfficer.adharNumber}
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                <div>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Login code</div>
                  <div className="mono" style={{ fontSize: '20px', fontWeight: 600, color: 'var(--accent)', marginTop: '2px' }}>
                    {createdOfficer.generatedPassword}
                  </div>
                </div>
                <button type="button" className="cs-btn cs-btn-secondary cs-btn-sm" onClick={handleCopyCode}>
                  {copiedCode ? <Check size={14} strokeWidth={1.5} /> : <Copy size={14} strokeWidth={1.5} />}
                  <span>{copiedCode ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>

            <button
              type="button"
              className="cs-btn cs-btn-primary"
              style={{ width: '100%' }}
              onClick={() => setCreatedOfficer(null)}
            >
              Done
            </button>
          </div>
        </div>
      )}
    </AppShell>
  );
};

export default AdminPortal;
