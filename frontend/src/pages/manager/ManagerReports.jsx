import React, { useContext, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import ManagerSidebar from '../../components/ManagerSidebar';
import managerService from '../../services/managerService';
import notificationService from '../../services/notificationService';
import { FileText, Download } from 'lucide-react';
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

const ManagerReports = () => {
  const { user, logout } = useContext(AuthContext);
  const navigate = useNavigate();
  
  const [reports, setReports] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  const todayStr = new Date().toISOString().split('T')[0];
  const lastWeekStr = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
  
  const [startDate, setStartDate] = useState(lastWeekStr);
  const [endDate, setEndDate] = useState(todayStr);
  const [selectedEmployee, setSelectedEmployee] = useState('');

  useEffect(() => {
    // Initial load: get employees for the dropdown and unread notifications
    const initData = async () => {
      try {
        const [empData, notifs] = await Promise.all([
          managerService.getTeamMembers(),
          notificationService.getNotifications()
        ]);
        if (empData.success) setEmployees(empData.data);
        if (notifs.success) {
          setUnreadCount((notifs.notifications || []).filter(n => !n.isRead).length);
        }
      } catch (err) {
        console.error("Failed to init", err);
      }
    };
    initData();
  }, []);

  const generateReport = async () => {
    setLoading(true);
    setError('');
    try {
      const reportData = await managerService.getTeamReports(startDate, endDate, selectedEmployee);
      if (reportData.success) {
        setReports(reportData.data);
      }
    } catch (err) {
      setError('Failed to generate report');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  // Aggregated totals
  const totalPresent = reports.length;
  const totalWorkDuration = reports.reduce((acc, curr) => acc + (curr.workDuration || 0), 0);
  const totalActive = reports.reduce((acc, curr) => acc + (curr.activeTime || 0), 0);
  const totalIdle = reports.reduce((acc, curr) => acc + (curr.idleTime || 0), 0);

  return (
    <div className="dashboard-layout">
      <ManagerSidebar user={user} onLogout={handleLogout} unreadCount={unreadCount} />
      
      <main className="dashboard-main">
        <div className="manager-dashboard-container">
          <header className="dashboard-header">
            <div>
              <h1 className="dashboard-title">Team Reports</h1>
              <p className="dashboard-subtitle">Generate aggregated attendance and work time reports</p>
            </div>
          </header>

          {error && <div className="error-banner">{error}</div>}
          
          <div className="manager-overview-panel">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '20px', paddingBottom: '16px', borderBottom: '1px solid var(--border-color)' }}>
               <FileText size={18} style={{ color: 'var(--accent-purple)' }} />
               <h3 className="manager-overview-heading" style={{ margin: 0, border: 'none', padding: 0 }}>Report Parameters</h3>
            </div>
            
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '20px', marginBottom: '24px' }}>
              <div>
                <label className="dash-label" style={{ marginBottom: '8px' }}>Start Date</label>
                <input 
                  type="date" 
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="dash-input"
                  style={{ width: '100%', padding: '10px' }}
                />
              </div>
              <div>
                <label className="dash-label" style={{ marginBottom: '8px' }}>End Date</label>
                <input 
                  type="date" 
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="dash-input"
                  style={{ width: '100%', padding: '10px' }}
                />
              </div>
              <div>
                <label className="dash-label" style={{ marginBottom: '8px' }}>Employee (Optional)</label>
                <select 
                  value={selectedEmployee}
                  onChange={(e) => setSelectedEmployee(e.target.value)}
                  className="dash-select"
                  style={{ width: '100%', padding: '10px' }}
                >
                  <option value="">All Team Members</option>
                  {employees.map(emp => (
                    <option key={emp._id} value={emp._id}>{emp.name}</option>
                  ))}
                </select>
              </div>
            </div>
            
            <button 
              className="dash-btn primary"
              onClick={generateReport}
              disabled={loading}
              style={{ width: '100%', height: '44px' }}
            >
              {loading ? 'Generating...' : <><Download size={16} /> Generate Report</>}
            </button>
          </div>

          {reports.length > 0 && !loading && (
            <>
              {/* Summary Metrics */}
              <div className="dash-summary-grid">
                <div className="dash-summary-card">
                  <div className="dash-summary-label">Total Present Days</div>
                  <div className="dash-summary-value">{totalPresent}</div>
                </div>
                <div className="dash-summary-card">
                  <div className="dash-summary-label">Total Work Duration</div>
                  <div className="dash-summary-value">{formatDuration(totalWorkDuration)}</div>
                </div>
                <div className="dash-summary-card dash-summary-card--success">
                  <div className="dash-summary-label">Total Active Time</div>
                  <div className="dash-summary-value">{formatDuration(totalActive)}</div>
                </div>
                <div className="dash-summary-card dash-summary-card--warning">
                  <div className="dash-summary-label">Total Idle Time</div>
                  <div className="dash-summary-value">{formatDuration(totalIdle)}</div>
                </div>
              </div>

              {/* Data Table */}
              <div className="manager-overview-panel" style={{ padding: '0', overflow: 'hidden' }}>
                <div style={{ padding: '20px', borderBottom: '1px solid var(--border-color)' }}>
                  <h3 className="manager-overview-heading" style={{ margin: 0, border: 'none', padding: 0 }}>Report Results ({reports.length} records)</h3>
                </div>
                <div style={{ overflowX: 'auto' }}>
                  <table className="dash-table">
                    <thead>
                      <tr>
                        <th style={{ padding: '12px 20px' }}>Employee</th>
                        <th style={{ padding: '12px 20px' }}>Date</th>
                        <th style={{ padding: '12px 20px' }}>Status</th>
                        <th style={{ padding: '12px 20px' }}>Work Duration</th>
                        <th style={{ padding: '12px 20px' }}>Active Time</th>
                        <th style={{ padding: '12px 20px' }}>Idle Time</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reports.map((record, index) => (
                        <tr key={`${record._id}-${index}`}>
                          <td className="cell-primary" style={{ padding: '12px 20px', fontWeight: 500 }}>{record.user?.name}</td>
                          <td style={{ padding: '12px 20px' }}>{formatDate(record.date)}</td>
                          <td style={{ padding: '12px 20px' }}>
                            <StatusBadge status={record.status} />
                          </td>
                          <td className="cell-primary" style={{ padding: '12px 20px', fontWeight: 500 }}>{formatDuration(record.workDuration)}</td>
                          <td style={{ padding: '12px 20px', color: 'var(--status-active-text)', fontWeight: 500 }}>{formatDuration(record.activeTime)}</td>
                          <td style={{ padding: '12px 20px', color: 'var(--status-idle-text)', fontWeight: 500 }}>{formatDuration(record.idleTime)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
          
          {!loading && reports.length === 0 && !error && (
             <div className="dash-empty-box">
                Select parameters and click "Generate Report" to view data.
             </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default ManagerReports;
