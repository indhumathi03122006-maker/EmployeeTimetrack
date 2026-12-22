import React, { useContext, useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import ManagerSidebar from '../../components/ManagerSidebar';
import managerService from '../../services/managerService';
import notificationService from '../../services/notificationService';
import { Users, UserCheck, UserX, Activity, Coffee, RefreshCw } from 'lucide-react';
import '../employee/EmployeeDashboard.css';

import './ManagerDashboard.css';

const ManagerDashboard = () => {
  const { user, logout } = useContext(AuthContext);
  const navigate = useNavigate();
  
  const [summary, setSummary] = useState(null);
  const [liveActivities, setLiveActivities] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshingLive, setRefreshingLive] = useState(false);
  const [error, setError] = useState('');

  const fetchLiveActivities = useCallback(async () => {
    setRefreshingLive(true);
    try {
      const liveData = await managerService.getLiveTeamActivities();
      if (liveData.success) {
        setLiveActivities(liveData.data || []);
      }
    } catch (err) {
      setError('Failed to load live employee activity');
    } finally {
      setRefreshingLive(false);
    }
  }, []);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [summaryData, notifs, liveData] = await Promise.all([
          managerService.getDashboardSummary(),
          notificationService.getNotifications(),
          managerService.getLiveTeamActivities(),
        ]);
        
        if (summaryData.success) {
          setSummary(summaryData.data);
        }
        
        if (notifs.success) {
          const unread = (notifs.notifications || []).filter(n => !n.isRead).length;
          setUnreadCount(unread);
        }

        if (liveData.success) {
          setLiveActivities(liveData.data || []);
        }
      } catch (err) {
        setError('Failed to load dashboard data');
      } finally {
        setLoading(false);
      }
    };

    fetchData();

    const interval = setInterval(fetchLiveActivities, 30000);
    return () => clearInterval(interval);
  }, [fetchLiveActivities]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="dashboard-layout">
      <ManagerSidebar user={user} onLogout={handleLogout} unreadCount={unreadCount} />
      
      <main className="dashboard-main">
        <div className="manager-dashboard-container">
          <h1 className="dashboard-page-title">Manager Dashboard</h1>
          <p className="dashboard-page-subtitle">Welcome back, {user?.name}</p>

          {error && <div className="error-banner">{error}</div>}
          
          {loading ? (
            <div className="dash-loading">Loading dashboard...</div>
          ) : (
            <>
              <div className="dash-stats-grid">
                <div className="dash-stat-card">
                  <div className="dash-stat-header">
                    <Users size={16} style={{ color: '#3b82f6' }} />
                    <span className="dash-stat-label">Team Members</span>
                  </div>
                  <div className="dash-stat-value">{summary?.totalTeamMembers || 0}</div>
                </div>

                <div className="dash-stat-card">
                  <div className="dash-stat-header">
                    <UserCheck size={16} style={{ color: '#22c55e' }} />
                    <span className="dash-stat-label">Present</span>
                  </div>
                  <div className="dash-stat-value">{summary?.present || 0}</div>
                </div>

                <div className="dash-stat-card">
                  <div className="dash-stat-header">
                    <UserX size={16} style={{ color: '#ef4444' }} />
                    <span className="dash-stat-label">Absent</span>
                  </div>
                  <div className="dash-stat-value">{summary?.absent || 0}</div>
                </div>

                <div className="dash-stat-card">
                  <div className="dash-stat-header">
                    <Activity size={16} style={{ color: '#8b5cf6' }} />
                    <span className="dash-stat-label">Currently Working</span>
                  </div>
                  <div className="dash-stat-value">{summary?.currentlyWorking || 0}</div>
                </div>

                <div className="dash-stat-card">
                  <div className="dash-stat-header">
                    <Coffee size={16} style={{ color: '#f59e0b' }} />
                    <span className="dash-stat-label">Currently Idle</span>
                  </div>
                  <div className="dash-stat-value">{summary?.currentlyIdle || 0}</div>
                </div>
              </div>

              <div className="dashboard-grid">
                <div className="dash-card">
                  <div className="dash-card-header">
                    <div className="dash-card-icon"><UserCheck size={16} /></div>
                    <p className="dash-card-title">Team Attendance</p>
                  </div>
                  <div className="attendance-row">
                    <span className="attendance-label">Present</span>
                    <span className="attendance-value">{summary?.present || 0}</span>
                  </div>
                  <div className="attendance-row">
                    <span className="attendance-label">Absent</span>
                    <span className="attendance-value">{summary?.absent || 0}</span>
                  </div>
                </div>

                <div className="dash-card">
                  <div className="dash-card-header">
                    <div className="dash-card-icon"><Activity size={16} /></div>
                    <p className="dash-card-title">Team Activity</p>
                  </div>
                  <div className="attendance-row">
                    <span className="attendance-label">Currently Working</span>
                    <span className="attendance-value active-time" style={{ color: 'var(--status-active-text)' }}>{summary?.currentlyWorking || 0}</span>
                  </div>
                  <div className="attendance-row">
                    <span className="attendance-label">Currently Idle</span>
                    <span className="attendance-value idle-time" style={{ color: 'var(--status-idle-text)' }}>{summary?.currentlyIdle || 0}</span>
                  </div>
                </div>
              </div>

              {/* ── Live Employee Activity ───────────────────── */}
              <div className="dash-card" style={{ marginTop: '20px' }}>
                <div className="dash-card-header" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <div className="dash-card-icon"><Activity size={16} /></div>
                    <p className="dash-card-title">Live Employee Activity</p>
                  </div>
                  <button
                    type="button"
                    className="dash-btn secondary"
                    style={{ height: '34px', padding: '0 12px', fontSize: '12px' }}
                    onClick={fetchLiveActivities}
                    disabled={refreshingLive}
                  >
                    <RefreshCw size={13} />
                    {refreshingLive ? 'Refreshing…' : 'Refresh'}
                  </button>
                </div>

                {liveActivities.length === 0 ? (
                  <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px' }}>
                    No team members assigned.
                  </div>
                ) : (
                  <div style={{ overflowX: 'auto' }}>
                    <table className="dash-table">
                      <thead>
                        <tr>
                          <th>Employee</th>
                          <th>Status</th>
                          <th>Current Activity</th>
                          <th>Break Today</th>
                          <th>Official Work</th>
                          <th>Last Update</th>
                        </tr>
                      </thead>
                      <tbody>
                        {liveActivities.map((emp) => {
                          let statusLabel = 'Not Started';
                          let statusCls = 'not-started';

                          if (emp.activityCategory === 'Break') {
                            statusLabel = 'On Break';
                            statusCls = 'idle';
                          } else if (emp.activityCategory === 'Official Work Activity') {
                            statusLabel = emp.currentActivityName || 'Official Work';
                            statusCls = 'active';
                          } else if (emp.workSessionStatus === 'active') {
                            statusLabel = 'Active';
                            statusCls = 'active';
                          } else if (emp.workSessionStatus === 'idle') {
                            statusLabel = 'Idle';
                            statusCls = 'idle';
                          } else if (emp.workSessionStatus === 'ended') {
                            statusLabel = 'Ended';
                            statusCls = 'ended';
                          }

                          return (
                            <tr key={emp.employeeId}>
                              <td className="cell-primary">
                                {emp.name}
                                <div className="cell-sub">{emp.department}</div>
                              </td>
                              <td>
                                <span className={`status-badge ${statusCls}`}>
                                  <span className="badge-dot" />
                                  {statusLabel}
                                </span>
                              </td>
                              <td>
                                {emp.currentActivityName ? (
                                  <div>
                                    <span>
                                      {emp.currentActivityName} ({Math.round(emp.currentActivityDuration)}m)
                                    </span>
                                    {emp.activityReason && (
                                      <div className="cell-sub">Reason: {emp.activityReason}</div>
                                    )}
                                  </div>
                                ) : (
                                  <span style={{ color: 'var(--text-muted)' }}>—</span>
                                )}
                              </td>
                              <td>{Math.round(emp.totalBreakDuration)}m</td>
                              <td>{Math.round(emp.totalOfficialWorkActivityDuration)}m</td>
                              <td>
                                {emp.lastActivityUpdate
                                  ? new Date(emp.lastActivityUpdate).toLocaleTimeString([], {
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    })
                                  : '—'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
};

export default ManagerDashboard;
