import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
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
import { CategoryLabel, StatusTag } from '../components/StatusPill';
import ConfirmModal from '../components/ConfirmModal';
import api from '../config/api';
import { readSessionUser, writeSessionUser, clearSessionUser } from '../utils/storage';

const AdminPortal = () => {
  const navigate = useNavigate();
  const [userInfo, setUserInfo] = useState(() => readSessionUser());
  const [officers, setOfficers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notification, setNotification] = useState(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedOfficer, setSelectedOfficer] = useState(null);
  const [createdOfficer, setCreatedOfficer] = useState(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [confirmAction, setConfirmAction] = useState(null); // { type: 'delete'|'reset', officer }
  const [confirmBusy, setConfirmBusy] = useState(false);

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
      permissions: { canRead: true, canWrite: true, canDelete: false },
    });
  };

  const fetchOfficers = useCallback(async () => {
    try {
      const { data } = await api.get('/api/admin/officers');
      setOfficers(Array.isArray(data) ? data : data.items || []);
    } catch (_error) {
      setNotification({ type: 'error', message: 'Failed to load department officers' });
    } finally {
      setLoading(false);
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
        fetchOfficers();
      } catch (_err) {
        clearSessionUser();
        navigate('/login');
      }
    })();
    return () => {
      active = false;
    };
  }, [navigate, fetchOfficers]);

  useEffect(() => {
    if (!notification) return;
    const timer = setTimeout(() => setNotification(null), 3000);
    return () => clearTimeout(timer);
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
        permissions: { ...prev.permissions, [permKey]: checked },
      }));
    } else {
      setFormData((prev) => ({ ...prev, [name]: value }));
    }
  };

  const handleAddOfficer = async (e) => {
    e.preventDefault();
    if (!/^[0-9]{12}$/.test(formData.adharNumber)) {
      setNotification({ type: 'error', message: 'Aadhaar number must be exactly 12 digits' });
      return;
    }
    if (!/^[0-9]{10}$/.test(formData.mobileNumber)) {
      setNotification({ type: 'error', message: 'Mobile number must be exactly 10 digits' });
      return;
    }

    try {
      const { data } = await api.post('/api/admin/officers', formData);
      setCreatedOfficer(data);
      setCopiedCode(false);
      setNotification({ message: `Officer ${data.name} added`, type: 'success' });
      setShowAddModal(false);
      resetForm();
      fetchOfficers();
    } catch (error) {
      setNotification({ message: error.response?.data?.message || 'Failed to add officer', type: 'error' });
    }
  };

  const handleEditClick = (officer) => {
    setSelectedOfficer(officer);
    setFormData({
      name: officer.name,
      adharNumber: '',
      mobileNumber: officer.mobileNumber,
      department: officer.department,
      permissions: {
        canRead: officer.permissions?.canRead !== undefined ? officer.permissions.canRead : true,
        canWrite: officer.permissions?.canWrite !== undefined ? officer.permissions.canWrite : true,
        canDelete: Boolean(officer.permissions?.canDelete),
      },
    });
    setShowEditModal(true);
  };

  const handleUpdateOfficer = async (e) => {
    e.preventDefault();
    if (formData.adharNumber && !/^[0-9]{12}$/.test(formData.adharNumber)) {
      setNotification({ type: 'error', message: 'Aadhaar number must be exactly 12 digits' });
      return;
    }
    if (!/^[0-9]{10}$/.test(formData.mobileNumber)) {
      setNotification({ type: 'error', message: 'Mobile number must be exactly 10 digits' });
      return;
    }

    try {
      const payload = {
        name: formData.name,
        mobileNumber: formData.mobileNumber,
        department: formData.department,
        permissions: formData.permissions,
      };
      if (formData.adharNumber) payload.adharNumber = formData.adharNumber;

      await api.put(`/api/admin/officers/${selectedOfficer._id}`, payload);
      setNotification({ message: 'Officer updated', type: 'success' });
      setShowEditModal(false);
      setSelectedOfficer(null);
      resetForm();
      fetchOfficers();
    } catch (error) {
      setNotification({ message: error.response?.data?.message || 'Failed to update officer', type: 'error' });
    }
  };

  const handleToggleSuspend = async (officer) => {
    try {
      await api.put(`/api/admin/officers/${officer._id}/suspend`, { isSuspended: !officer.isSuspended });
      setNotification({
        message: officer.isSuspended ? 'Officer activated' : 'Officer suspended',
        type: 'success',
      });
      fetchOfficers();
    } catch (error) {
      setNotification({ message: error.response?.data?.message || 'Failed to update status', type: 'error' });
    }
  };

  const handleConfirmAction = async () => {
    if (!confirmAction) return;
    setConfirmBusy(true);
    try {
      if (confirmAction.type === 'delete') {
        await api.delete(`/api/admin/officers/${confirmAction.officer._id}`);
        setNotification({ message: 'Officer removed', type: 'success' });
        fetchOfficers();
      } else if (confirmAction.type === 'reset') {
        const { data } = await api.put(`/api/admin/officers/${confirmAction.officer._id}/reset-password`);
        setCreatedOfficer(data);
        setCopiedCode(false);
        setNotification({ message: `New login code generated for ${data.name}`, type: 'success' });
      }
      setConfirmAction(null);
    } catch (error) {
      setNotification({
        message: error.response?.data?.message || 'Action failed',
        type: 'error',
      });
    } finally {
      setConfirmBusy(false);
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
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', backgroundColor: 'var(--bg-page)', color: 'var(--text-secondary)', gap: '10px' }}>
        <span className="cs-spinner" />
        <span>Loading officer management</span>
      </div>
    );
  }

  const renderOfficerFormFields = (isEdit) => (
    <>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <label htmlFor="officer-name" style={{ fontSize: '13px', fontWeight: 500 }}>Full name</label>
        <input id="officer-name" className="cs-input" name="name" value={formData.name} onChange={handleInputChange} placeholder="Officer full name" required />
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <label htmlFor="officer-dept" style={{ fontSize: '13px', fontWeight: 500 }}>Department</label>
        <select id="officer-dept" className="cs-select" name="department" value={formData.department} onChange={handleInputChange}>
          <option value="Road">Road</option>
          <option value="Electricity">Electricity</option>
          <option value="Sewage">Sewage</option>
          <option value="Garbage">Garbage</option>
          <option value="Water Supply">Water Supply</option>
        </select>
      </div>

      <div className="cs-grid-2">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <label htmlFor="officer-aadhar" style={{ fontSize: '13px', fontWeight: 500 }}>
            Aadhaar number {isEdit ? '(leave blank to keep unchanged)' : '(12 digits)'}
          </label>
          <input
            id="officer-aadhar"
            className="cs-input mono"
            name="adharNumber"
            value={formData.adharNumber}
            onChange={handleInputChange}
            placeholder={isEdit ? selectedOfficer?.adharMasked || '12 digits' : '12 digits'}
            required={!isEdit}
            maxLength={12}
          />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <label htmlFor="officer-mobile" style={{ fontSize: '13px', fontWeight: 500 }}>Mobile number (10 digits)</label>
          <input id="officer-mobile" className="cs-input mono" name="mobileNumber" value={formData.mobileNumber} onChange={handleInputChange} placeholder="10 digits" required maxLength={10} />
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <span style={{ fontSize: '13px', fontWeight: 500 }}>Access privileges</span>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', backgroundColor: 'var(--bg-page)', padding: 'var(--space-3)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)' }}>
          {[
            { name: 'perm_canRead', checked: formData.permissions.canRead, label: 'Read assigned complaints' },
            { name: 'perm_canWrite', checked: formData.permissions.canWrite, label: 'Update status and upload resolution' },
            { name: 'perm_canDelete', checked: formData.permissions.canDelete, label: 'Delete complaints' },
          ].map((perm) => (
            <label key={perm.name} htmlFor={perm.name} style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '13px', cursor: 'pointer' }}>
              <input id={perm.name} type="checkbox" name={perm.name} checked={perm.checked} onChange={handleInputChange} style={{ width: '16px', height: '16px', accentColor: 'var(--accent)' }} />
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
            { key: 'Complaints', label: 'Complaints', icon: ClipboardList, onClick: () => navigate('/admin-dashboard', { state: { tab: 'Complaints' } }) },
            { key: 'Analytics', label: 'Analytics', icon: BarChart3, onClick: () => navigate('/admin-dashboard', { state: { tab: 'Analytics' } }) },
            { key: 'Geospatial View', label: 'Map view', icon: MapIcon, onClick: () => navigate('/admin-dashboard', { state: { tab: 'Geospatial View' } }) },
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
              <th>Status</th>
              <th>Privileges</th>
              <th style={{ textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {officers.length > 0 ? (
              officers.map((officer) => (
                <tr key={officer._id}>
                  <td style={{ fontWeight: 500 }}>{officer.name}</td>
                  <td><CategoryLabel category={officer.department} /></td>
                  <td>
                    <span className="mono" style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                      {officer.adharMasked || `xxxx-xxxx-${officer.adharLast4 || 'xxxx'}`}
                    </span>
                  </td>
                  <td>
                    <span className="mono" style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                      {officer.mobileNumber}
                    </span>
                  </td>
                  <td>
                    <StatusTag
                      label={officer.isSuspended ? 'Suspended' : 'Active'}
                      tone={officer.isSuspended ? 'High' : 'Resolved'}
                    />
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                      {officer.permissions?.canRead !== false && <span className="cs-kbd">Read</span>}
                      {officer.permissions?.canWrite !== false && <span className="cs-kbd">Write</span>}
                      {officer.permissions?.canDelete && (
                        <span className="cs-kbd" style={{ color: 'var(--danger)', borderColor: 'var(--danger-border)' }}>
                          Delete
                        </span>
                      )}
                    </div>
                  </td>
                  <td>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', flexWrap: 'wrap' }}>
                      <button type="button" className="cs-btn cs-btn-secondary cs-btn-sm" onClick={() => handleEditClick(officer)}>
                        Edit
                      </button>
                      <button type="button" className="cs-btn cs-btn-secondary cs-btn-sm" onClick={() => handleToggleSuspend(officer)}>
                        {officer.isSuspended ? 'Activate' : 'Suspend'}
                      </button>
                      <button type="button" className="cs-btn cs-btn-secondary cs-btn-sm" onClick={() => setConfirmAction({ type: 'reset', officer })}>
                        Reset code
                      </button>
                      <button type="button" className="cs-btn cs-btn-danger cs-btn-sm" onClick={() => setConfirmAction({ type: 'delete', officer })}>
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={7} style={{ padding: 'var(--space-10)', textAlign: 'center', color: 'var(--text-muted)' }}>
                  No department officers registered yet
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {showAddModal && (
        <div className="cs-modal-overlay" onClick={() => setShowAddModal(false)}>
          <div className="cs-modal" role="dialog" aria-modal="true" style={{ maxWidth: '480px', padding: 'var(--space-6)' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-5)' }}>
              <h2 style={{ fontSize: '18px', fontWeight: 500 }}>Add department officer</h2>
              <button type="button" className="cs-btn cs-btn-ghost cs-btn-sm" style={{ width: '32px', padding: 0 }} onClick={() => setShowAddModal(false)} aria-label="Close modal">
                <X size={16} strokeWidth={1.5} />
              </button>
            </div>
            <form onSubmit={handleAddOfficer} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
              {renderOfficerFormFields(false)}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-3)', marginTop: 'var(--space-2)' }}>
                <button type="button" className="cs-btn cs-btn-secondary" onClick={() => setShowAddModal(false)}>Cancel</button>
                <button type="submit" className="cs-btn cs-btn-accent">Create officer</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showEditModal && (
        <div
          className="cs-modal-overlay"
          onClick={() => {
            setShowEditModal(false);
            setSelectedOfficer(null);
            resetForm();
          }}
        >
          <div className="cs-modal" role="dialog" aria-modal="true" style={{ maxWidth: '480px', padding: 'var(--space-6)' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-5)' }}>
              <h2 style={{ fontSize: '18px', fontWeight: 500 }}>Edit department officer</h2>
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
            <form onSubmit={handleUpdateOfficer} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
              {renderOfficerFormFields(true)}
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
                <button type="submit" className="cs-btn cs-btn-accent">Update officer</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {createdOfficer && (
        <div className="cs-modal-overlay" onClick={() => setCreatedOfficer(null)}>
          <div className="cs-modal" role="dialog" aria-modal="true" style={{ maxWidth: '420px', padding: 'var(--space-6)' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: 'var(--space-3)' }}>
              <span style={{ width: '32px', height: '32px', borderRadius: 'var(--radius-md)', backgroundColor: 'var(--positive-bg)', color: 'var(--positive)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                <KeyRound size={16} strokeWidth={1.5} />
              </span>
              <h2 style={{ fontSize: '18px', fontWeight: 500 }}>Officer credentials ready</h2>
            </div>
            <p style={{ fontSize: '14px', color: 'var(--text-secondary)', marginBottom: 'var(--space-4)' }}>
              Share this one-time sign-in code with {createdOfficer.name}. They should update it after signing in.
            </p>
            <div className="cs-card" style={{ padding: 'var(--space-4)', backgroundColor: 'var(--bg-page)', display: 'flex', flexDirection: 'column', gap: 'var(--space-3)', marginBottom: 'var(--space-5)' }}>
              <div>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Aadhaar account</div>
                <div className="mono" style={{ fontSize: '15px', fontWeight: 500, marginTop: '2px' }}>
                  {createdOfficer.adharMasked || `xxxx-xxxx-${createdOfficer.adharLast4 || 'xxxx'}`}
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                <div>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Temporary password</div>
                  <div className="mono" style={{ fontSize: '18px', fontWeight: 600, color: 'var(--accent)', marginTop: '2px' }}>
                    {createdOfficer.generatedPassword}
                  </div>
                </div>
                <button type="button" className="cs-btn cs-btn-secondary cs-btn-sm" onClick={handleCopyCode}>
                  {copiedCode ? <Check size={14} strokeWidth={1.5} /> : <Copy size={14} strokeWidth={1.5} />}
                  <span>{copiedCode ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>
            <button type="button" className="cs-btn cs-btn-primary" style={{ width: '100%' }} onClick={() => setCreatedOfficer(null)}>
              Done
            </button>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={Boolean(confirmAction)}
        title={confirmAction?.type === 'delete' ? 'Delete officer account' : 'Reset officer password'}
        message={
          confirmAction?.type === 'delete'
            ? `Permanently delete officer ${confirmAction?.officer?.name}?`
            : `Generate a new temporary login password and revoke active sessions for ${confirmAction?.officer?.name}?`
        }
        confirmLabel={confirmAction?.type === 'delete' ? 'Delete officer' : 'Reset password'}
        variant={confirmAction?.type === 'delete' ? 'danger' : 'accent'}
        isBusy={confirmBusy}
        onCancel={() => setConfirmAction(null)}
        onConfirm={handleConfirmAction}
      />
    </AppShell>
  );
};

export default AdminPortal;
