import React, { useContext, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import ManagerSidebar from '../../components/ManagerSidebar';
import managerService from '../../services/managerService';
import notificationService from '../../services/notificationService';
import { Timer } from 'lucide-react';
import '../employee/EmployeeDashboard.css';

const formatTime = (dateStr) => {
  if (!dateStr) return '--:--';
  return new Date(dateStr).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

const formatDate = (dateStr) => {
  if (!dateStr) return '';
  return new Date(dateStr).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
};

const formatDuration = (mins) => {
  if (mins == null || isNaN(mins)) return '0h 0m';
  const totalMins = Math.floor(mins);
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  return `${h}h ${m}m`;
};

const StatusBadge = ({ status }) => {
  const map = {
    active:      { label: 'Active',      cls: 'active' },
    idle:        { label: 'Idle',        cls: 'idle' },
    ended:       { label: 'Ended',       cls: 'ended' },
  };
  const { label, cls } = map[status] || { label: status, cls: 'ended' };
  
  return (
    <span className={`status-badge ${cls}`}>
      {label}
    </span>
  );
};

const ManagerWorkTime = () => {
  const { user, logout } = useContext(AuthContext);
  const navigate = useNavigate();
  
  const [sessions, setSessions] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  const d = new Date();
  const todayStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const firstDayOfMonthStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
  const [startDate, setStartDate] = useState(firstDayOfMonthStr);
  const [endDate, setEndDate] = useState(todayStr);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [sessionData, notifs] = await Promise.all([
        managerService.getTeamWorkSessions(startDate, endDate),
        notificationService.getNotifications()
      ]);
      
      if (sessionData.success) {
        setSessions(sessionData.data);
      }
      
      if (notifs.success) {
        const unread = (notifs.notifications || []).filter(n => !n.isRead).length;
        setUnreadCount(unread);
      }
    } catch (err) {
      setError('Failed to load work sessions');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line
  }, [startDate, endDate]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="dashboard-layout">
      <ManagerSidebar user={user} onLogout={handleLogout} unreadCount={unreadCount} />
      
      <main className="dashboard-main">
        <header className="dashboard-header">
          <div>
            <h1 className="dashboard-title">Team Work Time</h1>
            <p className="dashboard-subtitle">View detailed work sessions for your team</p>
          </div>
        </header>

        {error && <div className="error-banner">{error}</div>}
        
        <div className="dash-card">
          <div className="dash-card-header" style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: '16px', marginBottom: '16px', justifyContent: 'space-between', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
               <Timer size={18} style={{ color: 'var(--text-muted)' }} />
               <h3 className="dash-card-title" style={{ margin: 0 }}>Work Session Log</h3>
            </div>
            
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>From:</span>
              <input 
                type="date" 
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="dash-input"
                style={{ padding: '6px 10px', width: 'auto' }}
              />
              <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>To:</span>
              <input 
                type="date" 
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="dash-input"
                style={{ padding: '6px 10px', width: 'auto' }}
              />
            </div>
          </div>

          {loading ? (
            <div className="dash-loading">Loading work sessions...</div>
          ) : sessions.length === 0 ? (
            <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
              No work sessions found for the selected date range.
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table className="dash-table">
                <thead>
                  <tr>
                    <th style={{ padding: '12px' }}>Employee</th>
                    <th style={{ padding: '12px' }}>Date</th>
                    <th style={{ padding: '12px' }}>Start Time</th>
                    <th style={{ padding: '12px' }}>End Time</th>
                    <th style={{ padding: '12px' }}>Active</th>
                    <th style={{ padding: '12px' }}>Idle</th>
                    <th style={{ padding: '12px' }}>Break</th>
                    <th style={{ padding: '12px' }}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {sessions.map(session => (
                    <tr key={session._id}>
                      <td className="cell-primary" style={{ padding: '12px', fontWeight: 500 }}>
                        {session.user?.name || 'Unknown'}
                        <div className="cell-sub">{session.user?.email}</div>
                      </td>
                      <td style={{ padding: '12px' }}>{formatDate(session.startTime)}</td>
                      <td style={{ padding: '12px' }}>{formatTime(session.startTime)}</td>
                      <td style={{ padding: '12px' }}>{formatTime(session.endTime)}</td>
                      <td style={{ padding: '12px', fontWeight: 500 }}>{formatDuration(session.activeDuration)}</td>
                      <td style={{ padding: '12px' }}>{formatDuration(session.idleDuration)}</td>
                      <td style={{ padding: '12px' }}>{formatDuration(session.attendance?.breakDuration || 0)}</td>
                      <td style={{ padding: '12px' }}>
                        <StatusBadge status={session.status} />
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

export default ManagerWorkTime;
