import React, { useContext, useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import appActivityService from '../../services/appActivityService';
import managerService from '../../services/managerService';
import ManagerSidebar from '../../components/ManagerSidebar';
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

const formatDuration = (minutes) => {
  const totalMins = Math.round(Number(minutes) || 0);
  if (totalMins < 60) return `${totalMins}m`;
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  return `${h}h ${m}m`;
};

/* ── Classification Badge Component ─────────────────────── */
const TypeBadge = ({ classification }) => {
  const styles = {
    'Productive': { bg: 'var(--status-active-bg)', color: 'var(--status-active-text)', border: 'var(--status-active-border)' },
    'Non-Productive': { bg: 'var(--status-ended-bg)', color: 'var(--status-ended-text)', border: 'var(--status-ended-border)' },
    'Uncategorized': { bg: 'var(--status-notstarted-bg)', color: 'var(--status-notstarted-text)', border: 'var(--status-notstarted-border)' },
  };
  const current = styles[classification] || styles['Uncategorized'];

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
      {classification || 'Uncategorized'}
    </span>
  );
};

const ManagerApplicationActivity = () => {
  const { user, logout } = useContext(AuthContext);
  const navigate = useNavigate();

  const todayStr = formatDateForInput(new Date());
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [selectedEmployee, setSelectedEmployee] = useState('');
  const [employees, setEmployees] = useState([]);
  const [activities, setActivities] = useState([]);
  const [summary, setSummary] = useState({ totalProductive: 0, totalNonProductive: 0, totalUncategorized: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  /* ── Load Assigned Team Employees Only ──────────────── */
  useEffect(() => {
    const fetchEmployees = async () => {
      try {
        const res = await managerService.getTeamMembers();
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
      const res = await managerService.getTeamAppActivity(dateStr, empId);
      setActivities(res.activities || []);
      setSummary(res.summary || { totalProductive: 0, totalNonProductive: 0, totalUncategorized: 0 });
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to load team application activity');
      setActivities([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchActivities(selectedDate, selectedEmployee);
  }, [selectedDate, selectedEmployee, fetchActivities]);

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
      <ManagerSidebar user={user} onLogout={handleLogout} />

      <main className="dashboard-main">
        <h1 className="dashboard-page-title">Application Activity</h1>
        <p className="dashboard-page-subtitle">Monitor aggregated desktop application usage for assigned team members.</p>

        {error && (
          <div className="dash-error">
            <AlertCircle size={15} /> {error}
          </div>
        )}

        {/* ── Summary Totals ───────────────────────────────── */}
        <div className="work-time-grid" style={{ marginBottom: '20px', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))' }}>
          <div className="dash-card" style={{ padding: '16px 20px' }}>
            <div className="work-time-label">Total Productive Usage</div>
            <div className="work-time-value active-time">{formatDuration(summary.totalProductive)}</div>
          </div>
          <div className="dash-card" style={{ padding: '16px 20px' }}>
            <div className="work-time-label">Total Non-Productive Usage</div>
            <div className="work-time-value idle-time">{formatDuration(summary.totalNonProductive)}</div>
          </div>
          <div className="dash-card" style={{ padding: '16px 20px' }}>
            <div className="work-time-label">Total Uncategorized Usage</div>
            <div className="work-time-value" style={{ color: 'var(--text-primary)' }}>{formatDuration(summary.totalUncategorized)}</div>
          </div>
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
              <option value="">All Assigned Employees</option>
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
            <p className="dash-card-title">Team Aggregated Usage — {formatDateForDisplay(selectedDate)}</p>
          </div>

          {loading ? (
            <div className="dash-loading">Loading team application activity…</div>
          ) : activities.length === 0 ? (
            <div style={{ padding: '40px 20px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '14px' }}>
              No application activity recorded for assigned employees on this date.
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table className="dash-table">
                <thead>
                  <tr>
                    <th>Employee</th>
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
                      <td style={{ fontWeight: '500', color: 'var(--text-primary)' }}>
                        {act.appName}
                      </td>
                      <td style={{ fontWeight: '600', color: 'var(--accent-blue)' }}>
                        {formatDuration(act.durationMinutes)}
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

export default ManagerApplicationActivity;
