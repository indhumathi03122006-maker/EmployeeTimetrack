import React, { useContext, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import AdminSidebar from '../../components/AdminSidebar';
import adminService from '../../services/adminService';
import notificationService from '../../services/notificationService';
import { CalendarCheck, Search } from 'lucide-react';
import '../manager/ManagerDashboard.css';

const formatTime = (dateStr) => {
  if (!dateStr) return '--:--';
  return new Date(dateStr).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

const formatDate = (dateStr) => {
  if (!dateStr) return '';
  return new Date(dateStr).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
};

const formatMinutes = (mins) => {
  if (mins == null || isNaN(mins)) return '0h 0m';
  const totalMins = Math.floor(mins);
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  return `${h}h ${m}m`;
};

const StatusBadge = ({ status }) => {
  const map = {
    present: { label: 'Present', cls: 'present' },
    absent: { label: 'Absent', cls: 'absent' },
  };
  const { label, cls } = map[status] || { label: status, cls: 'absent' };
  
  return (
    <span className={`status-badge ${cls}`}>
      {label}
    </span>
  );
};

const AdminAttendance = () => {
  const { user, logout } = useContext(AuthContext);
  const navigate = useNavigate();
  
  const [attendance, setAttendance] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  const todayStr = new Date().toISOString().split('T')[0];
  const [startDate, setStartDate] = useState(todayStr);
  const [endDate, setEndDate] = useState(todayStr);
  const [searchTerm, setSearchTerm] = useState('');

  const fetchData = async () => {
    setLoading(true);
    try {
      const [attData, notifs] = await Promise.all([
        adminService.getTeamAttendance(startDate, endDate),
        notificationService.getNotifications()
      ]);
      
      if (attData.success) {
        setAttendance(attData.data);
      }
      
      if (notifs.success) {
        const unread = (notifs.notifications || []).filter(n => !n.isRead).length;
        setUnreadCount(unread);
      }
    } catch (err) {
      setError('Failed to load attendance records');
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

  const filteredAttendance = attendance.filter(record => 
    record.user?.name?.toLowerCase().includes(searchTerm.toLowerCase()) || 
    record.user?.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    record.user?.department?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="dashboard-layout">
      <AdminSidebar user={user} onLogout={handleLogout} unreadCount={unreadCount} />
      
      <main className="dashboard-main">
        <div className="manager-dashboard-container">
          <header className="dashboard-header">
            <div>
              <h1 className="dashboard-title">Organization Attendance</h1>
              <p className="dashboard-subtitle">View attendance records across the entire organization</p>
            </div>
          </header>

          {error && <div className="error-banner">{error}</div>}
          
          <div className="manager-overview-panel" style={{ padding: '0', overflow: 'hidden' }}>
            <div style={{ padding: '20px', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                 <CalendarCheck size={18} style={{ color: 'var(--text-muted)' }} />
                 <h3 className="manager-overview-heading" style={{ margin: 0, border: 'none', padding: 0 }}>Attendance Log</h3>
              </div>
              
              <div style={{ display: 'flex', gap: '16px', alignItems: 'center', flexWrap: 'wrap' }}>
                <div style={{ position: 'relative' }}>
                  <Search size={16} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                  <input 
                    type="text" 
                    placeholder="Search employee..." 
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="dash-input"
                    style={{ padding: '6px 12px 6px 32px', width: '200px' }}
                  />
                </div>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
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
            </div>

            {loading ? (
              <div className="dash-loading" style={{ padding: '40px' }}>Loading attendance records...</div>
            ) : filteredAttendance.length === 0 ? (
              <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
                No attendance records found for the selected date range.
              </div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table className="dash-table">
                  <thead>
                    <tr>
                      <th style={{ padding: '12px 20px' }}>Employee</th>
                      <th style={{ padding: '12px 20px' }}>Date</th>
                      <th style={{ padding: '12px 20px' }}>Check In</th>
                      <th style={{ padding: '12px 20px' }}>Arrival</th>
                      <th style={{ padding: '12px 20px' }}>Check Out</th>
                      <th style={{ padding: '12px 20px' }}>Departure</th>
                      <th style={{ padding: '12px 20px' }}>Duration</th>
                      <th style={{ padding: '12px 20px' }}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredAttendance.map(record => (
                      <tr key={record._id}>
                        <td className="cell-primary" style={{ padding: '12px 20px', fontWeight: 500 }}>
                          {record.user?.name || 'Unknown User'}
                          <div className="cell-sub">{record.user?.department || 'No Dept'}</div>
                        </td>
                        <td style={{ padding: '12px 20px' }}>{formatDate(record.date)}</td>
                        <td style={{ padding: '12px 20px' }}>{formatTime(record.checkIn)}</td>
                        <td style={{ padding: '12px 20px', fontSize: '13px' }}>
                          {record.status === 'absent' ? (
                            <span style={{ color: 'var(--text-muted)' }}>—</span>
                          ) : record.isLate ? (
                            <span style={{ color: 'var(--warning-text)', fontWeight: 500 }}>Late Arrival</span>
                          ) : (
                            <span style={{ color: 'var(--success-text)', fontWeight: 500 }}>On Time</span>
                          )}
                        </td>
                        <td style={{ padding: '12px 20px' }}>{formatTime(record.checkOut)}</td>
                        <td style={{ padding: '12px 20px', fontSize: '13px' }}>
                          {record.status === 'absent' ? (
                            <span style={{ color: 'var(--text-muted)' }}>—</span>
                          ) : !record.checkOut ? (
                            <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>Not Checked Out</span>
                          ) : record.isEarlyCheckout ? (
                            <span style={{ color: 'var(--error-text)', fontWeight: 500 }}>Early Checkout</span>
                          ) : (
                            <span style={{ color: 'var(--success-text)', fontWeight: 500 }}>On Time</span>
                          )}
                        </td>
                        <td style={{ padding: '12px 20px', fontWeight: 500 }}>{formatMinutes(record.workDuration)}</td>
                        <td style={{ padding: '12px 20px' }}>
                          <StatusBadge status={record.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};

export default AdminAttendance;
