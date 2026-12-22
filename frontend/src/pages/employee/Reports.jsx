import React, { useContext, useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import attendanceService from '../../services/attendanceService';
import { EmployeeSidebar } from './EmployeeDashboard';
import { FileText, Download } from 'lucide-react';
import './EmployeeDashboard.css';

/* ── Helpers ──────────────────────────────────────────── */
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

/* ── Reports Page ─────────────────────────────────────── */
const Reports = () => {
  const { user, logout } = useContext(AuthContext);
  const navigate = useNavigate();

  // Date defaults: 1st of current month to end of current month
  const getStartOfMonth = () => {
    const d = new Date();
    d.setDate(1);
    return d.toISOString().split('T')[0];
  };
  const getEndOfMonth = () => {
    const d = new Date();
    d.setMonth(d.getMonth() + 1);
    d.setDate(0);
    return d.toISOString().split('T')[0];
  };

  const [startDate, setStartDate] = useState(getStartOfMonth());
  const [endDate, setEndDate] = useState(getEndOfMonth());

  const [report, setReport] = useState({ summary: {}, records: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const handleLogout = () => { logout(); navigate('/login'); };

  const fetchReport = useCallback(async () => {
    setError('');
    setLoading(true);
    try {
      const res = await attendanceService.getReport(startDate, endDate);
      setReport(res);
    } catch (err) {
      setError('Unable to load reports. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]); // Initial load

  const handleApplyFilter = (e) => {
    if (e) e.preventDefault();
    fetchReport();
  };

  return (
    <div className="dashboard-layout">
      <EmployeeSidebar user={user} onLogout={handleLogout} />

      <main className="dashboard-main">
        <div className="manager-dashboard-container">
          <header className="dashboard-header">
            <div>
              <h1 className="dashboard-title">My Reports</h1>
              <p className="dashboard-subtitle">Generate aggregated work and attendance reports</p>
            </div>
          </header>

          {error && <div className="error-banner">{error}</div>}

          {/* ── Date Filter ─────────────────────────────────── */}
          <div className="manager-overview-panel">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '20px', paddingBottom: '16px', borderBottom: '1px solid var(--border-color)' }}>
               <FileText size={18} style={{ color: 'var(--accent-purple)' }} />
               <h3 className="manager-overview-heading" style={{ margin: 0, border: 'none', padding: 0 }}>Report Parameters</h3>
            </div>
            
            <form onSubmit={handleApplyFilter}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '20px', marginBottom: '24px' }}>
                <div>
                  <label className="dash-label" style={{ marginBottom: '8px' }}>Start Date</label>
                  <input 
                    type="date" 
                    value={startDate} 
                    onChange={(e) => setStartDate(e.target.value)} 
                    className="dash-input" 
                    style={{ width: '100%', padding: '10px' }}
                    required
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
                    required
                  />
                </div>
              </div>
              <button 
                type="submit" 
                className="dash-btn primary" 
                disabled={loading} 
                style={{ width: '100%', height: '44px' }}
              >
                {loading ? 'Generating...' : <><Download size={16} /> Generate Report</>}
              </button>
            </form>
          </div>

          {/* ── Summary Cards ─────────────────────────────── */}
          {report.records?.length > 0 && !loading && (
            <>
              <div className="dash-summary-grid">
                <div className="dash-summary-card">
                  <div className="dash-summary-label">Total Working Days</div>
                  <div className="dash-summary-value">{report.summary?.totalWorkingDays || 0}</div>
                </div>
                <div className="dash-summary-card">
                  <div className="dash-summary-label">Present Days</div>
                  <div className="dash-summary-value">{report.summary?.presentDays || 0}</div>
                </div>
                <div className="dash-summary-card dash-summary-card--success">
                  <div className="dash-summary-label">Total Work Time</div>
                  <div className="dash-summary-value">{formatMinutes(report.summary?.totalWorkTime)}</div>
                </div>
                <div className="dash-summary-card dash-summary-card--warning">
                  <div className="dash-summary-label">Total Idle Time</div>
                  <div className="dash-summary-value">{formatMinutes(report.summary?.totalIdleTime)}</div>
                </div>
              </div>

              {/* ── Reports Table ─────────────────────────────── */}
              <div className="manager-overview-panel" style={{ padding: '0', overflow: 'hidden' }}>
                <div style={{ padding: '20px', borderBottom: '1px solid var(--border-color)' }}>
                  <h3 className="manager-overview-heading" style={{ margin: 0, border: 'none', padding: 0 }}>Report Results ({report.records.length} records)</h3>
                </div>
                <div style={{ overflowX: 'auto' }}>
                  <table className="dash-table">
                    <thead>
                      <tr>
                        <th style={{ padding: '12px 20px' }}>Date</th>
                        <th style={{ padding: '12px 20px' }}>Check In</th>
                        <th style={{ padding: '12px 20px' }}>Check Out</th>
                        <th style={{ padding: '12px 20px' }}>Total Duration</th>
                        <th style={{ padding: '12px 20px' }}>Active Time</th>
                        <th style={{ padding: '12px 20px' }}>Idle Time</th>
                        <th style={{ padding: '12px 20px' }}>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.records.map((row) => (
                        <tr key={row._id}>
                          <td style={{ padding: '12px 20px' }}>{formatDate(row.date)}</td>
                          <td style={{ padding: '12px 20px' }}>{formatTime(row.checkIn)}</td>
                          <td style={{ padding: '12px 20px' }}>{formatTime(row.checkOut)}</td>
                          <td className="cell-primary" style={{ padding: '12px 20px', fontWeight: 500 }}>{formatMinutes(row.workDuration)}</td>
                          <td style={{ padding: '12px 20px', color: 'var(--status-active-text)', fontWeight: 500 }}>{formatMinutes(row.activeDuration)}</td>
                          <td style={{ padding: '12px 20px', color: 'var(--status-idle-text)', fontWeight: 500 }}>{formatMinutes(row.idleDuration)}</td>
                          <td style={{ padding: '12px 20px' }}>
                            <StatusBadge status={row.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {report.records?.length === 0 && !loading && !error && (
            <div className="dash-empty-box">
              Select parameters and click "Generate Report" to view data.
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default Reports;
