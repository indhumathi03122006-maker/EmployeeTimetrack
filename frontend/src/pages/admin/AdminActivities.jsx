import React, { useContext, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import AdminSidebar from '../../components/AdminSidebar';
import adminActivityService from '../../services/adminActivityService';
import adminService from '../../services/adminService';
import notificationService from '../../services/notificationService';
import { ListChecks, Plus, Edit2, PowerOff, AlertCircle, CheckCircle2 } from 'lucide-react';
import '../manager/ManagerDashboard.css';

const VALID_CATEGORIES = ['Break', 'Official Work Activity'];
const VALID_DURATION_TYPES = ['Everyday', 'Assign'];
const VALID_DURATION_UNITS = ['Minutes', 'Hours', 'Days'];
const HH_MM_REGEX = /^\d{2}:\d{2}$/;

const initialFormState = {
  name: '',
  category: 'Break',
  durationType: 'Everyday',
  durationValue: '15',
  durationUnit: 'Minutes',
  scheduledStartTime: '',
  scheduledEndTime: '',
  applicableDepartments: '',
  applicableEmployees: [],
  isActive: true,
};

const AdminActivities = () => {
  const { user, logout } = useContext(AuthContext);
  const navigate = useNavigate();

  const [activities, setActivities] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [showModal, setShowModal] = useState(false);
  const [editingActivity, setEditingActivity] = useState(null);
  const [formData, setFormData] = useState(initialFormState);
  const [formError, setFormError] = useState('');

  const fetchData = async () => {
    setLoading(true);
    setError('');
    try {
      const [actRes, empRes, notifsRes] = await Promise.all([
        adminActivityService.listActivities(),
        adminService.getTeamMembers(),
        notificationService.getNotifications(),
      ]);

      if (actRes.success) {
        setActivities(actRes.data || []);
      }
      if (empRes.success) {
        setEmployees((empRes.data || []).filter((u) => u.role === 'employee'));
      }
      if (notifsRes.success) {
        setUnreadCount((notifsRes.notifications || []).filter((n) => !n.isRead).length);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load activity configurations');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const openAddModal = () => {
    setEditingActivity(null);
    setFormData(initialFormState);
    setFormError('');
    setShowModal(true);
  };

  const openEditModal = (activity) => {
    setEditingActivity(activity);
    setFormData({
      name: activity.name || '',
      category: VALID_CATEGORIES.includes(activity.category) ? activity.category : 'Break',
      durationType: VALID_DURATION_TYPES.includes(activity.durationType) ? activity.durationType : 'Everyday',
      durationValue: String(activity.durationValue ?? activity.allowedDuration ?? 15),
      durationUnit: VALID_DURATION_UNITS.includes(activity.durationUnit) ? activity.durationUnit : 'Minutes',
      scheduledStartTime: activity.scheduledStartTime || '',
      scheduledEndTime: activity.scheduledEndTime || '',
      applicableDepartments: (activity.applicableDepartments || []).join(', '),
      applicableEmployees: (activity.applicableEmployees || []).map((e) =>
        typeof e === 'string' ? e : e._id
      ),
      isActive: activity.isActive !== false,
    });
    setFormError('');
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingActivity(null);
    setFormError('');
  };

  const validateForm = () => {
    if (!formData.name.trim()) {
      return 'Activity name is required.';
    }
    if (!VALID_CATEGORIES.includes(formData.category)) {
      return 'Please select a valid category.';
    }
    const durationNum = Number(formData.durationValue);
    if (!Number.isFinite(durationNum) || durationNum <= 0) {
      return 'Duration must be greater than 0.';
    }
    const start = formData.scheduledStartTime.trim();
    const end = formData.scheduledEndTime.trim();
    if ((start && !end) || (!start && end)) {
      return 'Both scheduled start time and end time must be provided together.';
    }
    if (start && (!HH_MM_REGEX.test(start) || !HH_MM_REGEX.test(end))) {
      return 'Scheduled times must be in HH:mm format.';
    }
    if (start && end && start >= end) {
      return 'Scheduled end time must be later than start time.';
    }
    return null;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    const validationError = validateForm();
    if (validationError) {
      setFormError(validationError);
      return;
    }

    const departments = formData.applicableDepartments
      .split(',')
      .map((d) => d.trim())
      .filter(Boolean);

    const payload = {
      name: formData.name.trim(),
      category: formData.category,
      durationType: formData.durationType,
      durationValue: Number(formData.durationValue),
      durationUnit: formData.durationType === 'Everyday' ? 'Minutes' : formData.durationUnit,
      scheduledStartTime: formData.scheduledStartTime.trim() || null,
      scheduledEndTime: formData.scheduledEndTime.trim() || null,
      applicableDepartments: departments,
      applicableEmployees: formData.applicableEmployees,
      isActive: Boolean(formData.isActive),
    };

    setSaving(true);
    try {
      if (editingActivity) {
        const res = await adminActivityService.updateActivity(editingActivity._id, payload);
        if (res.success) {
          setSuccessMsg('Activity configuration updated.');
        }
      } else {
        const res = await adminActivityService.createActivity(payload);
        if (res.success) {
          setSuccessMsg('Activity configuration created.');
        }
      }
      closeModal();
      await fetchData();
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch (err) {
      setFormError(err.response?.data?.message || 'Failed to save activity configuration.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeactivate = async (activity) => {
    if (!activity.isActive) return;
    if (!window.confirm(`Are you sure you want to deactivate "${activity.name}"?`)) {
      return;
    }
    setError('');
    try {
      const res = await adminActivityService.deactivateActivity(activity._id);
      if (res.success) {
        setSuccessMsg(`"${activity.name}" deactivated.`);
        await fetchData();
        setTimeout(() => setSuccessMsg(''), 3000);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to deactivate activity');
    }
  };

  const handleEmployeeToggle = (empId) => {
    setFormData((prev) => ({
      ...prev,
      applicableEmployees: prev.applicableEmployees.includes(empId)
        ? prev.applicableEmployees.filter((id) => id !== empId)
        : [...prev.applicableEmployees, empId],
    }));
  };

  return (
    <div className="dashboard-layout">
      <AdminSidebar user={user} onLogout={handleLogout} unreadCount={unreadCount} />

      <main className="dashboard-main">
        <div className="manager-dashboard-container">
          <header className="dashboard-header" style={{ alignItems: 'center' }}>
            <div>
              <h1 className="dashboard-title">Activity Management</h1>
              <p className="dashboard-subtitle">Configure company breaks and official work activities</p>
            </div>
            <button onClick={openAddModal} className="dash-btn primary">
              <Plus size={16} /> Add Activity
            </button>
          </header>

          {error && (
            <div className="dash-error">
              <AlertCircle size={15} /> {error}
            </div>
          )}
          {successMsg && (
            <div className="dash-success">
              <CheckCircle2 size={15} /> {successMsg}
            </div>
          )}

          <div className="manager-overview-panel" style={{ padding: 0, overflow: 'hidden' }}>
            <div
              style={{
                padding: '20px',
                borderBottom: '1px solid var(--border-color)',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <ListChecks size={18} style={{ color: 'var(--text-muted)' }} />
              <h3 className="manager-overview-heading" style={{ margin: 0, border: 'none', padding: 0 }}>
                Activity Configurations
              </h3>
            </div>

            {loading ? (
              <div className="dash-loading" style={{ padding: '40px' }}>
                Loading activity configurations...
              </div>
            ) : activities.length === 0 ? (
              <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
                No activities configured yet. Click "Add Activity" to create one.
              </div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table className="dash-table">
                  <thead>
                    <tr>
                      <th style={{ padding: '12px 16px' }}>Activity Name</th>
                      <th style={{ padding: '12px 16px' }}>Category</th>
                      <th style={{ padding: '12px 16px' }}>Allowed Duration</th>
                      <th style={{ padding: '12px 16px' }}>Scheduled Start</th>
                      <th style={{ padding: '12px 16px' }}>Scheduled End</th>
                      <th style={{ padding: '12px 16px' }}>Departments</th>
                      <th style={{ padding: '12px 16px' }}>Status</th>
                      <th style={{ padding: '12px 16px' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activities.map((act) => (
                      <tr key={act._id}>
                        <td className="cell-primary" style={{ padding: '12px 16px' }}>
                          {act.name}
                        </td>
                        <td style={{ padding: '12px 16px' }}>
                          <span className={`status-badge ${act.category === 'Break' ? 'idle' : 'active'}`}>
                            {act.category}
                          </span>
                        </td>
                        <td style={{ padding: '12px 16px' }}>
                          {act.durationType === 'Assign'
                            ? `Assign: ${act.durationValue ?? act.allowedDuration} ${act.durationUnit || 'Minutes'}`
                            : `Everyday: ${act.durationValue ?? act.allowedDuration} min/day`}
                        </td>
                        <td style={{ padding: '12px 16px' }}>{act.scheduledStartTime || '—'}</td>
                        <td style={{ padding: '12px 16px' }}>{act.scheduledEndTime || '—'}</td>
                        <td style={{ padding: '12px 16px' }}>
                          {act.applicableDepartments && act.applicableDepartments.length > 0 ? (
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                              {act.applicableDepartments.map((dept, i) => (
                                <span key={i} className="dept-pill">
                                  {dept}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span style={{ color: 'var(--text-muted)' }}>All</span>
                          )}
                        </td>
                        <td style={{ padding: '12px 16px' }}>
                          <span className={`status-badge ${act.isActive ? 'active' : 'ended'}`}>
                            <span className="badge-dot" />
                            {act.isActive ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td style={{ padding: '12px 16px' }}>
                          <div style={{ display: 'flex', gap: '8px' }}>
                            <button
                              type="button"
                              onClick={() => openEditModal(act)}
                              className="dash-icon-btn"
                              style={{ color: 'var(--accent-blue)' }}
                              title="Edit Activity"
                              aria-label={`Edit ${act.name}`}
                            >
                              <Edit2 size={16} />
                            </button>
                            {act.isActive && (
                              <button
                                type="button"
                                onClick={() => handleDeactivate(act)}
                                className="dash-icon-btn"
                                style={{ color: 'var(--error-text)' }}
                                title="Deactivate Activity"
                                aria-label={`Deactivate ${act.name}`}
                              >
                                <PowerOff size={16} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Add / Edit Activity Modal */}
        {showModal && (
          <div className="modal-overlay">
            <div className="modal-content" style={{ width: '500px', maxHeight: '90vh', overflowY: 'auto' }}>
              <h2>{editingActivity ? 'Edit Activity' : 'Add Activity'}</h2>

              {formError && (
                <div className="dash-error" style={{ marginBottom: '16px' }}>
                  <AlertCircle size={15} /> {formError}
                </div>
              )}

              <form onSubmit={handleSubmit}>
                <div style={{ marginBottom: '14px' }}>
                  <label className="dash-label">Activity Name *</label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="e.g. Tea Break, Meeting, Training"
                    className="dash-input"
                    style={{ width: '100%' }}
                    required
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px', marginBottom: '14px' }}>
                  <div>
                    <label className="dash-label">Category *</label>
                    <select
                      value={formData.category}
                      onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                      className="dash-select"
                      style={{ width: '100%' }}
                      required
                    >
                      <option value="Break">Break</option>
                      <option value="Official Work Activity">Official Work Activity</option>
                    </select>
                  </div>
                  <div>
                    <label className="dash-label">Duration Type *</label>
                    <select
                      value={formData.durationType}
                      onChange={(e) => setFormData({ ...formData, durationType: e.target.value })}
                      className="dash-select"
                      style={{ width: '100%' }}
                      required
                    >
                      <option value="Everyday">Everyday</option>
                      <option value="Assign">Assign</option>
                    </select>
                  </div>
                </div>

                {formData.durationType === 'Everyday' ? (
                  <div style={{ marginBottom: '14px' }}>
                    <label className="dash-label">Allowed Daily Duration (minutes per day) *</label>
                    <input
                      type="number"
                      min="1"
                      value={formData.durationValue}
                      onChange={(e) => setFormData({ ...formData, durationValue: e.target.value })}
                      className="dash-input"
                      style={{ width: '100%' }}
                      required
                    />
                  </div>
                ) : (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px', marginBottom: '14px' }}>
                    <div>
                      <label className="dash-label">Validity Duration *</label>
                      <input
                        type="number"
                        min="1"
                        value={formData.durationValue}
                        onChange={(e) => setFormData({ ...formData, durationValue: e.target.value })}
                        className="dash-input"
                        style={{ width: '100%' }}
                        required
                      />
                    </div>
                    <div>
                      <label className="dash-label">Unit *</label>
                      <select
                        value={formData.durationUnit}
                        onChange={(e) => setFormData({ ...formData, durationUnit: e.target.value })}
                        className="dash-select"
                        style={{ width: '100%' }}
                        required
                      >
                        <option value="Minutes">Minutes</option>
                        <option value="Hours">Hours</option>
                        <option value="Days">Days</option>
                      </select>
                    </div>
                  </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px', marginBottom: '14px' }}>
                  <div>
                    <label className="dash-label">Scheduled Start Time (Optional)</label>
                    <input
                      type="time"
                      value={formData.scheduledStartTime}
                      onChange={(e) => setFormData({ ...formData, scheduledStartTime: e.target.value })}
                      className="dash-input"
                      style={{ width: '100%' }}
                    />
                  </div>
                  <div>
                    <label className="dash-label">Scheduled End Time (Optional)</label>
                    <input
                      type="time"
                      value={formData.scheduledEndTime}
                      onChange={(e) => setFormData({ ...formData, scheduledEndTime: e.target.value })}
                      className="dash-input"
                      style={{ width: '100%' }}
                    />
                  </div>
                </div>

                <div style={{ marginBottom: '14px' }}>
                  <label className="dash-label">Applicable Departments (comma-separated, leave blank for all)</label>
                  <input
                    type="text"
                    value={formData.applicableDepartments}
                    onChange={(e) => setFormData({ ...formData, applicableDepartments: e.target.value })}
                    placeholder="e.g. Engineering, HR, Sales"
                    className="dash-input"
                    style={{ width: '100%' }}
                  />
                </div>

                {employees.length > 0 && (
                  <div style={{ marginBottom: '14px' }}>
                    <label className="dash-label">Applicable Employees (leave unchecked for all)</label>
                    <div
                      style={{
                        maxHeight: '130px',
                        overflowY: 'auto',
                        border: '1px solid var(--border-input)',
                        borderRadius: '6px',
                        background: 'var(--bg-input)',
                      }}
                    >
                      {employees.map((emp) => (
                        <label
                          key={emp._id}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            padding: '8px 10px',
                            borderBottom: '1px solid var(--border-light)',
                            cursor: 'pointer',
                            fontSize: '13px',
                            color: 'var(--text-primary)',
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={formData.applicableEmployees.includes(emp._id)}
                            onChange={() => handleEmployeeToggle(emp._id)}
                          />
                          <span>
                            {emp.name} {emp.department ? `(${emp.department})` : ''}
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}

                <div style={{ marginBottom: '20px' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13px', color: 'var(--text-primary)' }}>
                    <input
                      type="checkbox"
                      checked={formData.isActive}
                      onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                    />
                    <span>Active</span>
                  </label>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                  <button type="button" onClick={closeModal} className="dash-btn secondary" disabled={saving}>
                    Cancel
                  </button>
                  <button type="submit" className="dash-btn primary" disabled={saving}>
                    {saving ? 'Saving...' : editingActivity ? 'Save Changes' : 'Create Activity'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default AdminActivities;
