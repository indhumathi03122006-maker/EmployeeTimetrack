import React, { useContext, useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import appActivityService from '../../services/appActivityService';
import adminService from '../../services/adminService';
import AdminSidebar from '../../components/AdminSidebar';
import { AlertCircle, ChevronLeft, ChevronRight, Calendar as CalendarIcon, Monitor, Filter } from 'lucide-react';
import '../employee/EmployeeDashboard.css';

/* ── Date Helpers ───────────────────────────────────────── */
const formatDateForInput = (dateObj) => {
  const d = new Date(dateObj);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const formatDateForDisplay = (dateStr) => {
  if (!dateStr) return '';
  const [year, month, day] = dateStr.split('-').map(Number);
  const d = new Date(year, month - 1, day);
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

/* ── Classification Badge Component ─────────────────────── */
const TypeBadge = ({ classification }) => {
  const styles = {
    'Productive': { bg: 'var(--status-active-bg)', color: 'var(--status-active-text)', border: 'var(--status-active-border)' },
    'Non-productive': { bg: 'var(--status-ended-bg)', color: 'var(--status-ended-text)', border: 'var(--status-ended-border)' },
    'Neutral': { bg: 'var(--status-notstarted-bg)', color: 'var(--status-notstarted-text)', border: 'var(--status-notstarted-border)' },
  };
  const current = styles[classification] || styles['Neutral'];

  return (
    <span style={{
      backgroundColor: current.bg,
      color: current.color,
      border: `1px solid ${current.border}`,
      padding: '4px 10px',
      borderRadius: '12px',
      fontSize: '12px',
      fontWeight: '600',
      display: 'inline-block'
    }}>
      {classification || 'Neutral'}
    </span>
  );
};

const AdminApplicationActivity = () => {
  const { user, logout } = useContext(AuthContext);
  const navigate = useNavigate();

  const todayStr = formatDateForInput(new Date());
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [selectedEmployee, setSelectedEmployee] = useState('');
  const [employees, setEmployees] = useState([]);
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Application Classification state
  const [classifications, setClassifications] = useState([]);
  const [classLoading, setClassLoading] = useState(true);
  const [classError, setClassError] = useState('');
  const [classSuccess, setClassSuccess] = useState('');
  const [newAppName, setNewAppName] = useState('');
  const [newAppClass, setNewAppClass] = useState('Productive');
  const [savingId, setSavingId] = useState(null);
  const [pendingChanges, setPendingChanges] = useState({});

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  /* ── Load Employees ────────────────────────────────── */
  useEffect(() => {
    const fetchEmployees = async () => {
      try {
        const res = await adminService.getTeamMembers();
        if (res.success) {
          setEmployees(res.data || res.employees || []);
        }
      } catch (err) {
        // Silent fail or non-blocking
      }
    };
    fetchEmployees();
  }, []);

  /* ── Fetch aggregated activities ───────────────────── */
  const fetchActivities = useCallback(async (dateStr, empId) => {
    setError('');
    setLoading(true);
    try {
      const res = await appActivityService.getAppActivities(dateStr, empId);
      setActivities(res.activities || []);
    } catch (err) {
      setError(err.message || 'Failed to load organization application activity');
      setActivities([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchActivities(selectedDate, selectedEmployee);
  }, [selectedDate, selectedEmployee, fetchActivities]);

  /* ── Fetch Application Classifications ─────────────── */
  const fetchClassifications = useCallback(async () => {
    setClassError('');
    setClassLoading(true);
    try {
      const res = await appActivityService.getClassifications();
      if (res.success) {
        setClassifications(res.data || []);
      } else {
        setClassError(res.message || 'Failed to load application classifications');
      }
    } catch (err) {
      setClassError(err.message || 'Failed to load application classifications');
    } finally {
      setClassLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchClassifications();
  }, [fetchClassifications]);

  const handleAddClassification = async (e) => {
    e.preventDefault();
    setClassError('');
    setClassSuccess('');
    if (!newAppName.trim()) {
      setClassError('Application name is required');
      return;
    }
    setSavingId('new');
    try {
      const res = await appActivityService.createClassification({
        appName: newAppName.trim(),
        classification: newAppClass,
      });
      if (res.success) {
        setNewAppName('');
        setNewAppClass('Productive');
        setClassSuccess('Application classification added.');
        await fetchClassifications();
      } else {
        setClassError(res.message || 'Failed to add classification');
      }
    } catch (err) {
      setClassError(err.message || 'Failed to add classification');
    } finally {
      setSavingId(null);
    }
  };

  const handleSaveRow = async (item) => {
    setClassError('');
    setClassSuccess('');
    const key = item._id || item.normalizedAppName;
    const selectedClass = pendingChanges[key] ?? item.classification;
    setSavingId(key);
    try {
      const res = item._id
        ? await appActivityService.updateClassification(item._id, { classification: selectedClass })
        : await appActivityService.createClassification({
            appName: item.appName,
            classification: selectedClass,
          });
      if (res.success) {
        setClassSuccess(`Updated "${item.appName}" to ${selectedClass}.`);
        setPendingChanges((prev) => {
          const next = { ...prev };
          delete next[key];
          return next;
        });
        await fetchClassifications();
      } else {
        setClassError(res.message || 'Failed to update classification');
      }
    } catch (err) {
      setClassError(err.message || 'Failed to update classification');
    } finally {
      setSavingId(null);
    }
  };

  /* ── Date Navigation ────────────────────────────────── */
  const handlePrevDate = () => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    const prev = new Date(y, m - 1, d - 1);
    setSelectedDate(formatDateForInput(prev));
  };

  const handleNextDate = () => {
    if (selectedDate >= todayStr) return;
    const [y, m, d] = selectedDate.split('-').map(Number);
    const next = new Date(y, m - 1, d + 1);
    const nextStr = formatDateForInput(next);
    if (nextStr <= todayStr) {
      setSelectedDate(nextStr);
    }
  };

  const isToday = selectedDate === todayStr;

  return (
    <div className="dashboard-layout">
      <AdminSidebar user={user} onLogout={handleLogout} />

      <main className="dashboard-main">
        <h1 className="dashboard-page-title">Application Activity</h1>
        <p className="dashboard-page-subtitle">Organization-wide aggregated desktop application activity overview.</p>

        {error && (
          <div className="dash-error">
            <AlertCircle size={15} /> {error}
          </div>
        )}

        {/* ── Application Classification Card ─────────────── */}
        <div className="dash-card" style={{ marginBottom: '20px' }}>
          <div className="dash-card-header" style={{ marginBottom: '16px' }}>
            <div className="dash-card-icon"><Monitor size={16} /></div>
            <p className="dash-card-title">Application Classification</p>
          </div>

          {classError && (
            <div className="dash-error" style={{ marginBottom: '12px' }}>
              <AlertCircle size={15} /> {classError}
            </div>
          )}
          {classSuccess && (
            <div style={{ marginBottom: '12px', padding: '10px 14px', borderRadius: '8px', backgroundColor: 'var(--status-active-bg)', color: 'var(--status-active-text)', border: '1px solid var(--status-active-border)', fontSize: '13px' }}>
              {classSuccess}
            </div>
          )}

          <form onSubmit={handleAddClassification} style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '16px' }}>
            <input
              type="text"
              placeholder="Application name (e.g. Visual Studio Code)"
              value={newAppName}
              onChange={(e) => setNewAppName(e.target.value)}
              className="dash-input"
              style={{ flex: '1 1 220px' }}
            />
            <select
              value={newAppClass}
              onChange={(e) => setNewAppClass(e.target.value)}
              className="dash-select"
            >
              <option value="Productive">Productive</option>
              <option value="Non-Productive">Non-Productive</option>
              <option value="Uncategorized">Uncategorized</option>
            </select>
            <button type="submit" className="dash-btn primary" disabled={savingId === 'new'}>
              {savingId === 'new' ? 'Adding…' : 'Add Application'}
            </button>
          </form>

          {classLoading ? (
            <div className="dash-loading">Loading application classifications…</div>
          ) : classifications.length === 0 ? (
            <div style={{ padding: '24px 16px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '14px' }}>
              No applications have been detected or classified yet.
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table className="dash-table">
                <thead>
                  <tr>
                    <th>Application Name</th>
                    <th>Current Classification</th>
                    <th>Set Classification</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {classifications.map((item) => {
                    const key = item._id || item.normalizedAppName;
                    const value = pendingChanges[key] ?? item.classification;
                    return (
                      <tr key={key}>
                        <td className="cell-primary">{item.appName}</td>
                        <td><TypeBadge classification={item.classification} /></td>
                        <td>
                          <select
                            value={value}
                            onChange={(e) => setPendingChanges((prev) => ({ ...prev, [key]: e.target.value }))}
                            className="dash-select"
                          >
                            <option value="Productive">Productive</option>
                            <option value="Non-Productive">Non-Productive</option>
                            <option value="Uncategorized">Uncategorized</option>
                          </select>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="dash-btn primary"
                            disabled={savingId === key}
                            onClick={() => handleSaveRow(item)}
                          >
                            {savingId === key ? 'Saving…' : item._id ? 'Update' : 'Save'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* ── Filters Bar ───────────────────────────────── */}
        <div 
          className="dash-card" 
          style={{ 
            marginBottom: '20px', 
            padding: '16px 20px', 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px'
          }}
        >
          {/* Employee Filter */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Filter size={16} style={{ color: 'var(--text-muted)' }} />
            <select
              value={selectedEmployee}
              onChange={(e) => setSelectedEmployee(e.target.value)}
              className="dash-select"
              style={{ fontSize: '14px' }}
            >
              <option value="">All Organization Employees</option>
              {employees.map(emp => (
                <option key={emp._id} value={emp._id}>{emp.name} ({emp.department || 'Employee'})</option>
              ))}
            </select>
          </div>

          {/* Date Selector */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <button
              onClick={handlePrevDate}
              className="dash-btn secondary"
              style={{ padding: '8px 12px', height: 'auto' }}
            >
              <ChevronLeft size={16} /> Previous
            </button>

            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <input
                type="date"
                value={selectedDate}
                max={todayStr}
                onChange={(e) => setSelectedDate(e.target.value <= todayStr ? e.target.value : todayStr)}
                className="dash-input"
                style={{
                  padding: '7px 12px 7px 34px',
                  fontSize: '14px',
                  fontWeight: '500'
                }}
              />
              <CalendarIcon size={15} style={{ position: 'absolute', left: '10px', color: 'var(--text-muted)', pointerEvents: 'none' }} />
            </div>

            <button
              onClick={handleNextDate}
              disabled={isToday}
              className="dash-btn secondary"
              style={{
                padding: '8px 12px',
                height: 'auto'
              }}
            >
              Next <ChevronRight size={16} />
            </button>
          </div>
        </div>

        {/* ── Table ─────────────────────────────────────── */}
        <div className="dash-card">
          <div className="dash-card-header" style={{ marginBottom: '16px' }}>
            <div className="dash-card-icon"><Monitor size={16} /></div>
            <p className="dash-card-title">All Employees Aggregated Usage — {formatDateForDisplay(selectedDate)}</p>
          </div>

          {loading ? (
            <div className="dash-loading">Loading application activity…</div>
          ) : activities.length === 0 ? (
            <div style={{ padding: '40px 20px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '14px' }}>
              No application activity recorded for this date.
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table className="dash-table">
                <thead>
                  <tr>
                    <th>Employee</th>
                    <th>Department</th>
                    <th>Application</th>
                    <th>Total Time</th>
                    <th>Classification</th>
                  </tr>
                </thead>
                <tbody>
                  {activities.map((act, idx) => (
                    <tr key={act._id || idx}>
                      <td className="cell-primary">
                        {act.user?.name || 'Unknown'}
                      </td>
                      <td style={{ color: 'var(--text-muted)' }}>
                        {act.user?.department || 'General'}
                      </td>
                      <td style={{ fontWeight: '500', color: 'var(--text-primary)' }}>
                        {act.appName}
                      </td>
                      <td style={{ fontWeight: '600', color: 'var(--accent-blue)' }}>
                        {act.formattedDuration || '0m'}
                      </td>
                      <td>
                        <TypeBadge classification={act.classification} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default AdminApplicationActivity;
