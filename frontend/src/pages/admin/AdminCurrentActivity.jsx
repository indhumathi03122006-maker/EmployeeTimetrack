import React, { useContext, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import AdminSidebar from '../../components/AdminSidebar';
import adminService from '../../services/adminService';
import notificationService from '../../services/notificationService';
import { Activity, RefreshCw } from 'lucide-react';
import '../manager/ManagerDashboard.css';

const formatTime = (dateStr) => {
  if (!dateStr) return '--:--';
  return new Date(dateStr).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

const formatDuration = (mins) => {
  if (mins == null || isNaN(mins)) return '0h 0m';
  const totalMins = Math.floor(mins);
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  return `${h}h ${m}m`;
};

const StatusBadge = ({ status, isOnBreak }) => {
  if (isOnBreak) {
    return (
      <span className="status-badge break">
        <span className="badge-dot" />
        On Break
      </span>
    );
  }
  const map = {
    active:      { label: 'Active',      cls: 'active' },
    idle:        { label: 'Idle',        cls: 'idle' },
  };
  const { label, cls } = map[status] || { label: status, cls: 'idle' };
  
  return (
    <span className={`status-badge ${cls}`}>
      <span className="badge-dot" />
      {label}
    </span>
  );
};

const AdminCurrentActivity = () => {
  const { user, logout } = useContext(AuthContext);
  const navigate = useNavigate();
  
  const [sessions, setSessions] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const fetchData = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    
    try {
      const [sessionData, notifs] = await Promise.all([
        adminService.getTeamCurrentActivity(),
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
      setError('Failed to load current activity');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="dashboard-layout">
      <AdminSidebar user={user} onLogout={handleLogout} unreadCount={unreadCount} />
      
      <main className="dashboard-main">
        <div className="manager-dashboard-container">
          <header className="dashboard-header">
            <div>
              <h1 className="dashboard-title">Organization Activity</h1>
              <p className="dashboard-subtitle">Real-time status of all working employees</p>
            </div>
            
            <button 
              className="dash-btn secondary" 
              onClick={() => fetchData(true)}
              disabled={refreshing}
            >
              <RefreshCw size={14} className={refreshing ? "spin-animation" : ""} /> 
              {refreshing ? 'Refreshing...' : 'Refresh'}
            </button>
          </header>

          {error && <div className="error-banner">{error}</div>}
          
          <div className="manager-overview-panel" style={{ padding: '20px' }}>
            <div style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: '16px', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
               <Activity size={18} style={{ color: 'var(--accent-blue)' }} />
               <h3 className="manager-overview-heading" style={{ margin: 0, border: 'none', padding: 0 }}>Active & Idle Sessions</h3>
            </div>

            {loading ? (
              <div className="dash-loading" style={{ padding: '40px' }}>Loading activity...</div>
            ) : sessions.length === 0 ? (
              <div style={{ padding: '60px 20px', textAlign: 'center', color: 'var(--text-muted)' }}>
                <Activity size={40} style={{ opacity: 0.35, margin: '0 auto 16px' }} />
                <h3 style={{ margin: '0 0 8px', color: 'var(--text-secondary)' }}>No Active Sessions</h3>
                <p style={{ margin: 0, fontSize: '14px' }}>No employees are currently working or idle.</p>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '16px' }}>
                {sessions.map(session => (
                  <div key={session._id} className={`activity-session-card ${session.status === 'active' ? 'activity-session-card--active' : 'activity-session-card--idle'}`}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px' }}>
                      <div>
                        <h4 style={{ margin: '0 0 4px', fontSize: '15px', color: 'var(--text-primary)' }}>{session.user?.name || 'Unknown'}</h4>
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{session.user?.department || 'No Dept'}</div>
                      </div>
                      <StatusBadge status={session.status} />
                    </div>
                    
                    <div className="activity-session-metrics">
                       <div>
                         <div style={{ color: 'var(--text-muted)', fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '4px' }}>Started</div>
                         <div style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{formatTime(session.startTime)}</div>
                       </div>
                       <div>
                         <div style={{ color: 'var(--text-muted)', fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '4px' }}>Last Activity</div>
                         <div style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{formatTime(session.lastActivityAt)}</div>
                       </div>
                       <div>
                         <div style={{ color: 'var(--text-muted)', fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '4px' }}>Active Time</div>
                         <div style={{ fontWeight: 600, color: 'var(--status-active-text)' }}>{formatDuration(session.activeDuration)}</div>
                       </div>
                       <div>
                         <div style={{ color: 'var(--text-muted)', fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '4px' }}>Idle Time</div>
                         <div style={{ fontWeight: 600, color: 'var(--status-idle-text)' }}>{formatDuration(session.idleDuration)}</div>
                       </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
      <style dangerouslySetInnerHTML={{__html: `
        .spin-animation { animation: spin 1s linear infinite; }
        @keyframes spin { 100% { transform: rotate(360deg); } }
      `}} />
    </div>
  );
};

export default AdminCurrentActivity;
