import React, { useContext, useEffect, useState, useCallback } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import attendanceService from '../../services/attendanceService';
import workSessionService from '../../services/workSessionService';
import agentService from '../../services/agentService';
import activityService from '../../services/activityService';
import {
  Clock,
  LogIn,
  LogOut,
  Play,
  Square,
  Activity,
  Home,
  CalendarCheck,
  Timer,
  AlertCircle,
  Pause,
  FileText,
  Bell,
  Settings,
  Monitor,
  Menu,
  X,
  Download,
} from 'lucide-react';
import SidebarBrand from '../../components/SidebarBrand';
import './EmployeeDashboard.css';

/* ── Helpers ──────────────────────────────────────────── */
const formatTime = (dateStr) => {
  if (!dateStr) return null;
  return new Date(dateStr).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

const formatMinutes = (mins) => {
  if (mins == null || isNaN(mins)) return '0h 0m';
  const totalMins = Math.floor(mins);
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  return `${h}h ${m}m`;
};

/* ── Sidebar shared component ─────────────────────────── */
export const EmployeeSidebar = ({ user, onLogout, unreadCount = 0 }) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const closeMobile = () => setMobileOpen(false);

  return (
    <>
      {/* Mobile Top Header (only visible <= 768px via CSS) */}
      <header className="mobile-topbar">
        <SidebarBrand role="EMPLOYEE" />
        <button
          className="mobile-menu-btn"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label={mobileOpen ? 'Close navigation' : 'Open navigation'}
        >
          {mobileOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </header>

      {/* Backdrop for mobile drawer */}
      {mobileOpen && (
        <div className="sidebar-backdrop" onClick={closeMobile} />
      )}

      {/* Sidebar Drawer */}
      <aside className={`dashboard-sidebar ${mobileOpen ? 'mobile-open' : ''}`}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
          <SidebarBrand role="EMPLOYEE" />
        </div>

        <nav className="sidebar-nav">
          <NavLink to="/employee/dashboard" onClick={closeMobile} className={({ isActive }) => isActive ? 'active-link' : ''}>
            <Home size={16} /> Dashboard
          </NavLink>
          <NavLink to="/employee/attendance" onClick={closeMobile} className={({ isActive }) => isActive ? 'active-link' : ''}>
            <CalendarCheck size={16} /> Attendance
          </NavLink>
          <NavLink to="/employee/work-time" onClick={closeMobile} className={({ isActive }) => isActive ? 'active-link' : ''}>
            <Timer size={16} /> Work Time
          </NavLink>
          <NavLink to="/employee/current-activity" onClick={closeMobile} className={({ isActive }) => isActive ? 'active-link' : ''}>
            <Activity size={16} /> Current Activity
          </NavLink>
          <NavLink to="/employee/application-activity" onClick={closeMobile} className={({ isActive }) => isActive ? 'active-link' : ''}>
            <Monitor size={16} /> Application Activity
          </NavLink>
          <NavLink to="/employee/reports" onClick={closeMobile} className={({ isActive }) => isActive ? 'active-link' : ''}>
            <FileText size={16} /> Reports
          </NavLink>
          <NavLink to="/employee/notifications" onClick={closeMobile} className={({ isActive }) => isActive ? 'active-link' : ''}>
            <Bell size={16} /> Notifications
            {unreadCount > 0 && (
              <span className="notif-badge">{unreadCount > 99 ? '99+' : unreadCount}</span>
            )}
          </NavLink>
          <NavLink to="/employee/settings" onClick={closeMobile} className={({ isActive }) => isActive ? 'active-link' : ''}>
            <Settings size={16} /> Settings
          </NavLink>
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-user-info">
            <strong>{user?.name}</strong>
            {user?.role}
          </div>
          {user?.role === 'manager' && (
            <NavLink to="/manager/dashboard" onClick={closeMobile} className="dash-btn secondary" style={{ marginBottom: '10px', display: 'flex', justifyContent: 'center', width: '100%' }}>
              Manager View
            </NavLink>
          )}
          <button className="dash-btn logout-btn" onClick={onLogout}>
            <LogOut size={14} /> Logout
          </button>
        </div>
      </aside>
    </>
  );
};

/* ── Status Badge ─────────────────────────────────────── */
const StatusBadge = ({ status }) => {
  const map = {
    active: { label: 'Active', cls: 'active' },
    idle: { label: 'Idle', cls: 'idle' },
    ended: { label: 'Ended', cls: 'ended' },
    'not-started': { label: 'Not Started', cls: 'not-started' },
    present: { label: 'Present', cls: 'present' },
    absent: { label: 'Absent', cls: 'not-started' },
  };
  const { label, cls } = map[status] || { label: status, cls: 'not-started' };
  return (
    <span className={`status-badge ${cls}`}>
      <span className="badge-dot" />
      {label}
    </span>
  );
};

/* ── Main Dashboard ───────────────────────────────────── */
const EmployeeDashboard = () => {
  const { user, logout } = useContext(AuthContext);
  const navigate = useNavigate();

  const [attendance, setAttendance] = useState(null);   // today's attendance record or null
  const [session, setSession] = useState(null);   // current work session or null
  const [loadingInit, setLoadingInit] = useState(true);

  // Per-button loading states
  const [loadingCheckIn, setLoadingCheckIn] = useState(false);
  const [loadingCheckOut, setLoadingCheckOut] = useState(false);
  const [loadingStart, setLoadingStart] = useState(false);
  const [loadingActivity, setLoadingActivity] = useState(false);
  const [loadingEnd, setLoadingEnd] = useState(false);

  const [agentConnecting, setAgentConnecting] = useState(false);
  const [agentRegistered, setAgentRegistered] = useState(null);

  // Employee Activity & Break Management state
  const [availableActivities, setAvailableActivities] = useState([]);
  const [activeActivityLog, setActiveActivityLog] = useState(null);
  const [activitySummary, setActivitySummary] = useState({ breakDuration: 0, officialWorkActivityDuration: 0 });
  const [loadingCustomActivity, setLoadingCustomActivity] = useState(false);
  const [activityMsg, setActivityMsg] = useState('');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [breakReasonById, setBreakReasonById] = useState({});
  const [customReasonById, setCustomReasonById] = useState({});

  const BREAK_REASONS = [
    'Health Issue (Fever / Headache)',
    'Personal Work',
    'Emergency',
    'Other',
  ];

  const isPersonalBreakActivity = (act) => {
    if (!act || act.category !== 'Break') return false;
    const lower = (act.name || '').toLowerCase();
    return lower.includes('personal') || lower.includes('emergency');
  };

  const [error, setError] = useState('');

  // Monthly Work Activity Breakdown state
  const currentNow = new Date();
  const [monthlyYear, setMonthlyYear] = useState(currentNow.getFullYear());
  const [monthlyMonth, setMonthlyMonth] = useState(currentNow.getMonth() + 1);
  const [monthlySummary, setMonthlySummary] = useState(null);
  const [monthlyLoading, setMonthlyLoading] = useState(true);
  const [monthlyError, setMonthlyError] = useState('');

  const fetchMonthlyWorkSummary = useCallback(async (year, month) => {
    setMonthlyError('');
    setMonthlyLoading(true);
    try {
      const res = await workSessionService.getMonthlySummary(year, month);
      if (res?.success && res.data) {
        setMonthlySummary(res.data);
      } else {
        setMonthlyError(res?.message || 'Failed to load monthly work summary');
        setMonthlySummary(null);
      }
    } catch (err) {
      setMonthlyError(err.message || 'Failed to load monthly work summary');
      setMonthlySummary(null);
    } finally {
      setMonthlyLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMonthlyWorkSummary(monthlyYear, monthlyMonth);
  }, [monthlyYear, monthlyMonth, fetchMonthlyWorkSummary]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  /* ── Fetch initial state ───────────────────────────── */
  const fetchState = useCallback(async () => {
    setError('');
    try {
      const [attRes, sessRes, agentRes, availRes, currRes] = await Promise.all([
        attendanceService.getTodayAttendance(),
        workSessionService.getCurrentWorkSession(),
        user?.role === 'employee' ? agentService.getStatus() : Promise.resolve(null),
        user?.role === 'employee' ? activityService.getAvailable().catch(() => null) : Promise.resolve(null),
        user?.role === 'employee' ? activityService.getCurrent().catch(() => null) : Promise.resolve(null),
      ]);
      setAttendance(attRes.attendance || null);
      setSession(sessRes.session || null);
      if (agentRes && typeof agentRes.registered === 'boolean') {
        setAgentRegistered(agentRes.registered);
      }
      if (availRes?.success) {
        setAvailableActivities(availRes.data || []);
      }
      if (currRes?.success) {
        setActiveActivityLog(currRes.activeActivity || null);
        setActivitySummary(currRes.summary || { breakDuration: 0, officialWorkActivityDuration: 0 });
      }
    } catch (err) {
      setError(err.message || 'Failed to load dashboard data');
    }
  }, [user?.role]);

  useEffect(() => {
    fetchState().finally(() => setLoadingInit(false));
  }, [fetchState]);

  useEffect(() => {
    if (user?.role !== 'employee' || agentRegistered !== false) return;
    const handleFocus = async () => {
      const agentRes = await agentService.getStatus();
      if (agentRes && agentRes.registered) {
        setAgentRegistered(true);
      }
    };
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [user?.role, agentRegistered]);

  /* ── Actions ───────────────────────────────────────── */
  const handleCheckIn = async () => {
    setError('');
    setLoadingCheckIn(true);
    try {
      await attendanceService.checkIn();
      // Non-blocking attempt to wake/open the Desktop Agent if installed
      try {
        window.location.assign('employee-track://open');
      } catch {
        // Ignore protocol launch errors; agent will reconcile via 15s polling
      }
      await fetchState();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingCheckIn(false);
    }
  };

  const handleCheckOut = async () => {
    setError('');
    setLoadingCheckOut(true);
    try {
      await attendanceService.checkOut();
      await fetchState();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingCheckOut(false);
    }
  };

  const [pairingSuccess, setPairingSuccess] = useState('');
  const handlePairAgent = async () => {
    setError('');
    setPairingSuccess('');
    setAgentConnecting(true);
    try {
      const pairingRes = await agentService.requestPairingCode();
      if (pairingRes && pairingRes.success && pairingRes.code) {
        window.location.assign(`employee-track://connect/${pairingRes.code}`);
        setPairingSuccess('Pairing request sent to Desktop Agent.');
        setTimeout(async () => {
          const pollRes = await agentService.getStatus();
          if (pollRes && pollRes.registered) {
            setAgentRegistered(true);
          }
        }, 3000);
      } else {
        setError(pairingRes?.message || 'Failed to generate pairing code');
      }
    } catch (err) {
      setError(err.message || 'Failed to pair Desktop Agent');
    } finally {
      setAgentConnecting(false);
    }
  };

  const handleStartWork = async () => {
    setError('');
    setLoadingStart(true);
    try {
      const statusRes = await agentService.getStatus();
      if (statusRes && statusRes.connected) {
        window.location.href = 'employee-track://open';
        await workSessionService.startWorkSession();
        await fetchState();
        setLoadingStart(false);
      } else {
        setAgentConnecting(true);
        console.log('[Frontend] Requesting pairing code');
        const pairingRes = await agentService.requestPairingCode();
        if (pairingRes && pairingRes.success) {
          const code = pairingRes.code;
          console.log('[Frontend] Launching agent with protocol');
          window.location.href = `employee-track://connect/${code}`;

          let timeElapsed = 0;
          console.log('[Frontend] Waiting for agent connection...');
          const pollInterval = setInterval(async () => {
            timeElapsed += 3000;
            const pollRes = await agentService.getStatus();
            if (pollRes && pollRes.connected) {
              console.log('[Frontend] Agent detected');
              clearInterval(pollInterval);
              setAgentConnecting(false);
              await workSessionService.startWorkSession();
              await fetchState();
              setLoadingStart(false);
            } else if (timeElapsed >= 120000) {
              console.log('[Frontend] Waiting for agent timed out');
              clearInterval(pollInterval);
              setAgentConnecting(false);
              setLoadingStart(false);
              setError('Desktop Agent connection timed out. Please ensure it is installed and running.');
            }
          }, 3000);
        } else {
          setError('Failed to generate pairing code');
          setAgentConnecting(false);
          setLoadingStart(false);
        }
      }
    } catch (err) {
      setError(err.message || 'Error connecting to agent');
      setAgentConnecting(false);
      setLoadingStart(false);
    }
  };

  const handleActivity = async (status) => {
    setError('');
    setLoadingActivity(true);
    try {
      await workSessionService.updateActivity(status);
      await fetchState();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingActivity(false);
    }
  };

  const handleEndWork = async () => {
    setError('');
    setLoadingEnd(true);
    try {
      await workSessionService.endWorkSession();
      await fetchState();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingEnd(false);
    }
  };

  useEffect(() => {
    if (!activeActivityLog?.startTime) {
      setElapsedSeconds(0);
      return;
    }
    const updateElapsed = () => {
      const diff = Math.max(0, Math.floor((Date.now() - new Date(activeActivityLog.startTime).getTime()) / 1000));
      setElapsedSeconds(diff);
    };
    updateElapsed();
    const timer = setInterval(updateElapsed, 1000);
    return () => clearInterval(timer);
  }, [activeActivityLog]);

  const handleStartCustomActivity = async (act) => {
    setError('');
    setActivityMsg('');

    let reason = null;
    if (isPersonalBreakActivity(act)) {
      const selected = breakReasonById[act._id] || '';
      if (!selected) {
        setError('Please select a reason for Personal / Emergency Break.');
        return;
      }
      if (selected === 'Other') {
        const custom = (customReasonById[act._id] || '').trim();
        if (!custom) {
          setError('Please enter a custom reason when "Other" is selected.');
          return;
        }
        reason = custom;
      } else {
        reason = selected;
      }
    }

    setLoadingCustomActivity(true);
    try {
      const res = await activityService.startActivity(act._id, reason);
      if (res.success) {
        setActiveActivityLog(res.data || null);
        await fetchState();
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to start activity');
    } finally {
      setLoadingCustomActivity(false);
    }
  };

  const handleEndCustomActivity = async () => {
    setError('');
    setActivityMsg('');
    setLoadingCustomActivity(true);
    try {
      const res = await activityService.endActivity();
      if (res.success) {
        const mins = res.data?.duration ?? 0;
        setActiveActivityLog(null);
        setActivityMsg(`Completed ${res.data?.activityConfig?.name || 'activity'} (${mins} min).`);
        setTimeout(() => setActivityMsg(''), 4000);
        await fetchState();
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to end activity');
    } finally {
      setLoadingCustomActivity(false);
    }
  };

  const formatElapsed = (secs) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  /* ── Derived state ─────────────────────────────────── */
  const isCheckedIn = !!attendance?.checkIn;
  const isCheckedOut = !!attendance?.checkOut;
  const sessionStatus = session?.status || 'not-started';
  const sessionActive = sessionStatus === 'active' || sessionStatus === 'idle';

  /* ── Render ────────────────────────────────────────── */
  if (loadingInit) {
    return (
      <div className="dashboard-layout">
        <EmployeeSidebar user={user} onLogout={handleLogout} />
        <main className="dashboard-main">
          <div className="dash-loading">Loading your workspace…</div>
        </main>
      </div>
    );
  }

  return (
    <div className="dashboard-layout">
      <EmployeeSidebar user={user} onLogout={handleLogout} />

      <main className="dashboard-main">
        <h1 className="dashboard-page-title">Dashboard</h1>
        <p className="dashboard-page-subtitle">
          Welcome back, <strong>{user?.name}</strong>. Here's your work overview for today.
        </p>

        {/* Error Banner */}
        {error && (
          <div className="dash-error">
            <AlertCircle size={15} />
            {error}
          </div>
        )}

        {/* Desktop Agent Reminder (employees who have not registered/paired yet) */}
        {user?.role === 'employee' && agentRegistered === false && (
          <div className="agent-reminder-banner">
            <div className="agent-reminder-content">
              <div className="agent-reminder-icon">
                <Monitor size={18} />
              </div>
              <div>
                <p className="agent-reminder-title">Desktop Agent Not Registered</p>
                <p className="agent-reminder-sub">
                  Download and install the Desktop Agent to pair your device and enable automatic activity tracking.
                </p>
              </div>
            </div>
            <a
              href="/desktop-agent%20Setup%201.0.0.exe"
              download="desktop-agent Setup 1.0.0.exe"
              className="dash-btn primary"
            >
              <Download size={15} />
              Download Desktop Agent
            </a>
          </div>
        )}

        <div className="dash-stats-grid">
          <div className="dash-stat-card">
            <div className="dash-stat-header">
              <CalendarCheck size={16} style={{ color: '#3b82f6' }} />
              <span className="dash-stat-label">Attendance</span>
            </div>
            <div className="dash-stat-value" style={{ fontSize: '24px', display: 'flex', alignItems: 'center', height: '100%' }}>
              {isCheckedIn ? <StatusBadge status="present" /> : <StatusBadge status="absent" />}
            </div>
          </div>

          <div className="dash-stat-card">
            <div className="dash-stat-header">
              <Timer size={16} style={{ color: '#22c55e' }} />
              <span className="dash-stat-label">Work Time</span>
            </div>
            <div className="dash-stat-value">
              {isCheckedOut && attendance?.workDuration > 0
                ? formatMinutes(attendance.workDuration)
                : formatMinutes(session?.activeDuration)}
            </div>
          </div>

          <div className="dash-stat-card">
            <div className="dash-stat-header">
              <Pause size={16} style={{ color: '#f59e0b' }} />
              <span className="dash-stat-label">Break Time</span>
            </div>
            <div className="dash-stat-value">
              {formatMinutes(session?.idleDuration)}
            </div>
          </div>

          <div className="dash-stat-card">
            <div className="dash-stat-header">
              <Activity size={16} style={{ color: '#8b5cf6' }} />
              <span className="dash-stat-label">Current Status</span>
            </div>
            <div className="dash-stat-value" style={{ fontSize: '24px', display: 'flex', alignItems: 'center', height: '100%' }}>
              <StatusBadge status={sessionStatus} />
            </div>
          </div>
        </div>

        <div className="dashboard-grid">
          {/* ── Card A: Today's Attendance ─────────────── */}
          <div className="dash-card">
            <div className="dash-card-header">
              <div className="dash-card-icon"><CalendarCheck size={16} /></div>
              <p className="dash-card-title">Today's Attendance</p>
            </div>

            <div className="attendance-row">
              <span className="attendance-label">Status</span>
              {isCheckedIn
                ? <StatusBadge status="present" />
                : <span className="attendance-value not-set">Not Checked In</span>}
            </div>

            <div className="attendance-row">
              <span className="attendance-label">Check In</span>
              <span className={`attendance-value ${!attendance?.checkIn ? 'not-set' : ''}`}>
                {formatTime(attendance?.checkIn) || '—'}
              </span>
            </div>

            <div className="attendance-row">
              <span className="attendance-label">Check Out</span>
              <span className={`attendance-value ${!attendance?.checkOut ? 'not-set' : ''}`}>
                {formatTime(attendance?.checkOut) || '—'}
              </span>
            </div>

            {attendance?.workDuration > 0 && (
              <div className="attendance-row">
                <span className="attendance-label">Work Duration</span>
                <span className="attendance-value">{formatMinutes(attendance.workDuration)}</span>
              </div>
            )}

            <div className="btn-row">
              {!isCheckedIn && (
                <button
                  className="dash-btn success"
                  onClick={handleCheckIn}
                  disabled={loadingCheckIn}
                  id="btn-check-in"
                >
                  <LogIn size={14} />
                  {loadingCheckIn ? 'Checking In…' : 'Check In'}
                </button>
              )}
              {isCheckedIn && !isCheckedOut && (
                <button
                  className="dash-btn danger"
                  onClick={handleCheckOut}
                  disabled={loadingCheckOut}
                  id="btn-check-out"
                >
                  <LogOut size={14} />
                  {loadingCheckOut ? 'Checking Out…' : 'Check Out'}
                </button>
              )}
              {isCheckedOut && (
                <span className="status-badge ended"><span className="badge-dot" />Checked Out</span>
              )}
            </div>
          </div>

          {/* ── Card B+C+D: Work Session ───────────────── */}
          <div className="dash-card">
            <div className="dash-card-header">
              <div className="dash-card-icon"><Activity size={16} /></div>
              <p className="dash-card-title">Work Session</p>
            </div>

            {/* Current status */}
            <div className="attendance-row">
              <span className="attendance-label">Status</span>
              <StatusBadge status={sessionStatus} />
            </div>

            {/* Work time display (from backend) */}
            {session && (
              <div className="work-time-grid" style={{ marginTop: '14px' }}>
                <div className="work-time-item">
                  <div className="work-time-label">Active Time</div>
                  <div className="work-time-value active-time">
                    {formatMinutes(session.activeDuration)}
                  </div>
                </div>
                <div className="work-time-item">
                  <div className="work-time-label">Idle Time</div>
                  <div className="work-time-value idle-time">
                    {formatMinutes(session.idleDuration)}
                  </div>
                </div>
              </div>
            )}

            {sessionActive && agentRegistered === false && (
              <div style={{ marginTop: '10px', fontSize: '12px', color: 'var(--text-muted)' }}>
                Desktop Agent is not connected. Tracking will sync automatically once the agent is running.{' '}
                <a href="employee-track://open" style={{ color: 'var(--primary)', textDecoration: 'underline' }}>
                  Open Desktop Agent
                </a>
              </div>
            )}

            {/* Action buttons */}
            <div className="btn-row">
              {/* Not checked in — prompt */}
              {!isCheckedIn && (
                <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                  Please check in to start work.
                </span>
              )}

              {/* Checked in — WorkSession starts automatically on Check-in */}

              {/* Active session — tracking is automatic via Desktop Agent */}
              {sessionActive && (
                <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                  Active &amp; Idle time are tracked automatically by the Desktop Agent.
                </span>
              )}

              <button
                type="button"
                className="dash-btn secondary"
                onClick={handlePairAgent}
                disabled={agentConnecting}
                id="btn-pair-agent"
              >
                <Monitor size={14} />
                {agentConnecting ? 'Connecting…' : 'Pair / Reconnect Desktop Agent'}
              </button>
              {pairingSuccess && (
                <span style={{ fontSize: '12px', color: 'var(--status-active-text)', width: '100%' }}>
                  {pairingSuccess}
                </span>
              )}

              {/* Session ended — allow check out */}
              {sessionStatus === 'ended' && !isCheckedOut && (
                <button
                  className="dash-btn danger"
                  onClick={handleCheckOut}
                  disabled={loadingCheckOut}
                  id="btn-check-out-after-end"
                >
                  <LogOut size={14} />
                  {loadingCheckOut ? 'Checking Out…' : 'Check Out'}
                </button>
              )}

              {isCheckedOut && (
                <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                  Work day complete. See you tomorrow!
                </span>
              )}
            </div>
          </div>
          {/* ── Card C: My Shift ───────────────── */}
          <div className="dash-card">
            <div className="dash-card-header">
              <div className="dash-card-icon"><Clock size={16} /></div>
              <p className="dash-card-title">My Shift</p>
            </div>

            {!user?.shift ? (
              <div className="attendance-row" style={{ justifyContent: 'center', padding: '20px 0' }}>
                <span className="attendance-label" style={{ fontStyle: 'italic', color: 'var(--text-muted)' }}>No shift assigned</span>
              </div>
            ) : (
              <>
                <div className="attendance-row">
                  <span className="attendance-label">Shift Name</span>
                  <span className="attendance-value" style={{ fontWeight: '500' }}>{user.shift.name}</span>
                </div>
                <div className="attendance-row">
                  <span className="attendance-label">Time</span>
                  <span className="attendance-value">{user.shift.startTime} - {user.shift.endTime}</span>
                </div>
                <div className="attendance-row">
                  <span className="attendance-label">Working Days</span>
                  <span className="attendance-value" style={{ fontSize: '12px', textAlign: 'right' }}>{user.shift.workingDays?.join(', ')}</span>
                </div>
                {user.shift.extraBreaks && user.shift.extraBreaks.length > 0 && (
                  <div className="attendance-row" style={{ alignItems: 'flex-start' }}>
                    <span className="attendance-label">Breaks</span>
                    <div className="attendance-value" style={{ display: 'flex', flexDirection: 'column', gap: '4px', textAlign: 'right' }}>
                      {user.shift.extraBreaks.map((b, idx) => (
                        <span key={idx} style={{ fontSize: '12px', color: 'var(--text-muted)' }}>• {b.startTime} - {b.endTime}</span>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {/* ── Card D: Activity & Break Management (Employee only) ── */}
          {user?.role === 'employee' && (
            <div className="dash-card">
              <div className="dash-card-header">
                <div className="dash-card-icon"><Pause size={16} /></div>
                <p className="dash-card-title">Activity &amp; Break Management</p>
              </div>

              {activityMsg && (
                <div className="dash-success" style={{ marginBottom: '12px' }}>
                  {activityMsg}
                </div>
              )}

              <div className="work-time-grid" style={{ marginBottom: '14px' }}>
                <div className="work-time-item">
                  <div className="work-time-label">Break Duration</div>
                  <div className="work-time-value idle-time">
                    {formatMinutes(activitySummary.breakDuration)}
                  </div>
                </div>
                <div className="work-time-item">
                  <div className="work-time-label">Official Work Activity</div>
                  <div className="work-time-value active-time">
                    {formatMinutes(activitySummary.officialWorkActivityDuration)}
                  </div>
                </div>
              </div>

              {activeActivityLog ? (
                <div
                  style={{
                    border: '1px solid var(--border-color)',
                    borderRadius: '10px',
                    padding: '12px 14px',
                    background: 'var(--bg-primary)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', gap: '8px', flexWrap: 'wrap' }}>
                    <strong style={{ fontSize: '14px', color: 'var(--text-primary)' }}>
                      {activeActivityLog.activityConfig?.name || 'Active Activity'}
                    </strong>
                    <span className={`status-badge ${activeActivityLog.category === 'Break' ? 'idle' : 'active'}`}>
                      {activeActivityLog.category}
                    </span>
                  </div>
                  <div className="attendance-row">
                    <span className="attendance-label">Started At</span>
                    <span className="attendance-value">{formatTime(activeActivityLog.startTime)}</span>
                  </div>
                  {activeActivityLog.reason && (
                    <div className="attendance-row">
                      <span className="attendance-label">Reason</span>
                      <span className="attendance-value">{activeActivityLog.reason}</span>
                    </div>
                  )}
                  <div className="attendance-row" style={{ borderBottom: 'none' }}>
                    <span className="attendance-label">Elapsed</span>
                    <span className="attendance-value" style={{ fontFamily: 'var(--mono)' }}>
                      {formatElapsed(elapsedSeconds)}
                    </span>
                  </div>
                  {activeActivityLog.activityConfig?.allowedDuration &&
                    elapsedSeconds > activeActivityLog.activityConfig.allowedDuration * 60 && (
                      <div className="dash-error" style={{ marginTop: '10px', marginBottom: '0' }}>
                        <AlertCircle size={14} />
                        Allowed duration ({activeActivityLog.activityConfig.allowedDuration}m) exceeded. Break remains active until you end it.
                      </div>
                    )}
                  <div className="btn-row" style={{ marginTop: '10px' }}>
                    <button
                      type="button"
                      className="dash-btn danger"
                      onClick={handleEndCustomActivity}
                      disabled={loadingCustomActivity}
                    >
                      <Square size={14} />
                      {loadingCustomActivity ? 'Ending…' : 'End Activity'}
                    </button>
                  </div>
                </div>
              ) : availableActivities.length === 0 ? (
                <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                  No activities configured for your account.
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {availableActivities.map((act) => {
                    const needsReason = isPersonalBreakActivity(act);
                    const selectedReason = breakReasonById[act._id] || '';
                    return (
                      <div
                        key={act._id}
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '8px',
                          padding: '10px 12px',
                          borderRadius: '8px',
                          border: '1px solid var(--border-color)',
                          background: 'var(--bg-primary)',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
                              {act.name}
                            </div>
                            <div style={{ fontSize: '12px', color: 'var(--text-muted)', display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '2px' }}>
                              <span>{act.category}</span>
                              <span>• {act.allowedDuration}m allowed</span>
                              {act.scheduledStartTime && act.scheduledEndTime && (
                                <span>• {act.scheduledStartTime}–{act.scheduledEndTime}</span>
                              )}
                            </div>
                          </div>
                          <button
                            type="button"
                            className="dash-btn primary"
                            style={{ height: '34px', padding: '0 12px', fontSize: '12px' }}
                            onClick={() => handleStartCustomActivity(act)}
                            disabled={loadingCustomActivity || !isCheckedIn || !sessionActive || isCheckedOut}
                          >
                            <Play size={13} /> Start
                          </button>
                        </div>

                        {needsReason && (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                            <select
                              value={selectedReason}
                              onChange={(e) =>
                                setBreakReasonById((prev) => ({ ...prev, [act._id]: e.target.value }))
                              }
                              className="dash-select"
                              style={{ width: '100%' }}
                            >
                              <option value="">Select reason...</option>
                              {BREAK_REASONS.map((r) => (
                                <option key={r} value={r}>
                                  {r}
                                </option>
                              ))}
                            </select>
                            {selectedReason === 'Other' && (
                              <input
                                type="text"
                                value={customReasonById[act._id] || ''}
                                onChange={(e) =>
                                  setCustomReasonById((prev) => ({ ...prev, [act._id]: e.target.value }))
                                }
                                placeholder="Enter custom reason"
                                className="dash-input"
                                style={{ width: '100%' }}
                              />
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* ── Monthly Work Activity Breakdown ─────────────── */}
        <div className="dash-card" style={{ marginTop: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}>
            <div className="dash-card-header" style={{ marginBottom: 0 }}>
              <div className="dash-card-icon"><Activity size={16} /></div>
              <p className="dash-card-title">Monthly Work Activity Breakdown</p>
            </div>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <select
                value={monthlyMonth}
                onChange={(e) => setMonthlyMonth(Number(e.target.value))}
                className="dash-select"
                aria-label="Select Month"
              >
                {[
                  'January', 'February', 'March', 'April', 'May', 'June',
                  'July', 'August', 'September', 'October', 'November', 'December',
                ].map((name, idx) => (
                  <option key={name} value={idx + 1}>{name}</option>
                ))}
              </select>
              <select
                value={monthlyYear}
                onChange={(e) => setMonthlyYear(Number(e.target.value))}
                className="dash-select"
                aria-label="Select Year"
              >
                {[currentNow.getFullYear(), currentNow.getFullYear() - 1, currentNow.getFullYear() - 2].map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </div>
          </div>

          {monthlyError && (
            <div className="dash-error" style={{ marginBottom: '12px' }}>
              <AlertCircle size={15} /> {monthlyError}
            </div>
          )}

          {monthlyLoading ? (
            <div className="dash-loading">Loading monthly work activity…</div>
          ) : !monthlySummary || monthlySummary.totalAllMinutes === 0 ? (
            <div style={{ padding: '24px 16px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '14px' }}>
              No work activity or break records found for this month.
            </div>
          ) : (
            (() => {
              const r = 54;
              const c = 2 * Math.PI * r;
              const activeLen = (monthlySummary.activePercent / 100) * c;
              const idleLen = (monthlySummary.idlePercent / 100) * c;
              const breakLen = (monthlySummary.breakPercent / 100) * c;
              return (
                <div style={{ display: 'flex', alignItems: 'center', gap: '28px', flexWrap: 'wrap' }}>
                  <svg width="140" height="140" viewBox="0 0 140 140" role="img" aria-label="Monthly work activity donut chart">
                    <circle cx="70" cy="70" r={r} fill="none" stroke="var(--border-color, #e5e7eb)" strokeWidth="20" />
                    {activeLen > 0 && (
                      <circle
                        cx="70" cy="70" r={r} fill="none"
                        stroke="var(--status-active-text, #16a34a)" strokeWidth="20"
                        strokeDasharray={`${activeLen} ${c - activeLen}`}
                        transform="rotate(-90 70 70)"
                      />
                    )}
                    {idleLen > 0 && (
                      <circle
                        cx="70" cy="70" r={r} fill="none"
                        stroke="var(--status-ended-text, #dc2626)" strokeWidth="20"
                        strokeDasharray={`${idleLen} ${c - idleLen}`}
                        strokeDashoffset={-activeLen}
                        transform="rotate(-90 70 70)"
                      />
                    )}
                    {breakLen > 0 && (
                      <circle
                        cx="70" cy="70" r={r} fill="none"
                        stroke="var(--status-notstarted-text, #6b7280)" strokeWidth="20"
                        strokeDasharray={`${breakLen} ${c - breakLen}`}
                        strokeDashoffset={-(activeLen + idleLen)}
                        transform="rotate(-90 70 70)"
                      />
                    )}
                    <text x="70" y="66" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--text-primary)">
                      {formatMinutes(monthlySummary.totalWorkingMinutes)}
                    </text>
                    <text x="70" y="83" textAnchor="middle" fontSize="10" fill="var(--text-muted)">
                      Working
                    </text>
                  </svg>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', flex: '1 1 220px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>Total Working Time</span>
                      <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                        {formatMinutes(monthlySummary.totalWorkingMinutes)}
                      </span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ color: 'var(--status-active-text)', fontWeight: 600 }}>● Active Time</span>
                      <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                        {formatMinutes(monthlySummary.activeMinutes)} ({monthlySummary.activePercent}%)
                      </span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ color: 'var(--status-ended-text)', fontWeight: 600 }}>● Idle Time</span>
                      <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                        {formatMinutes(monthlySummary.idleMinutes)} ({monthlySummary.idlePercent}%)
                      </span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ color: 'var(--status-notstarted-text)', fontWeight: 600 }}>● Break Time</span>
                      <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                        {formatMinutes(monthlySummary.breakMinutes)} ({monthlySummary.breakPercent}%)
                      </span>
                    </div>
                    {monthlySummary.excludedLegacyCount > 0 && (
                      <div style={{ marginTop: '6px', fontSize: '12px', color: 'var(--text-muted)' }}>
                        Note: {monthlySummary.excludedLegacyCount} unverified legacy session(s) ({formatMinutes(monthlySummary.excludedLegacyMinutes)}) excluded from verified totals.
                      </div>
                    )}
                  </div>
                </div>
              );
            })()
          )}
        </div>
      </main>
    </div>
  );
};

export default EmployeeDashboard;
