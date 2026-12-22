import React, { useContext, useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import appActivityService from '../../services/appActivityService';
import { EmployeeSidebar } from './EmployeeDashboard';
import { AlertCircle, ChevronLeft, ChevronRight, Calendar as CalendarIcon, Monitor } from 'lucide-react';
import './EmployeeDashboard.css';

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

/* ── ApplicationActivity Page Component ─────────────────── */
const ApplicationActivity = () => {
  const { user, logout } = useContext(AuthContext);
  const navigate = useNavigate();

  const now = new Date();
  const todayStr = formatDateForInput(now);
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [activities, setActivities] = useState([]);
  const [summary, setSummary] = useState({ totalProductive: 0, totalNonProductive: 0, totalUncategorized: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Monthly Pie Chart state
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth() + 1);
  const [monthlyData, setMonthlyData] = useState(null);
  const [monthlyLoading, setMonthlyLoading] = useState(true);
  const [monthlyError, setMonthlyError] = useState('');

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  /* ── Fetch activities for selected date ─────────────── */
  const fetchActivities = useCallback(async (dateStr) => {
    setError('');
    setLoading(true);
    try {
      const res = await appActivityService.getAppActivities(dateStr);
      setActivities(res.activities || []);
      setSummary(res.summary || { totalProductive: 0, totalNonProductive: 0, totalUncategorized: 0 });
    } catch (err) {
      setError(err.message || 'Failed to load application activity');
      setActivities([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchActivities(selectedDate);
  }, [selectedDate, fetchActivities]);

  /* ── Fetch monthly productivity breakdown ──────────── */
  const fetchMonthlySummary = useCallback(async (year, month) => {
    setMonthlyError('');
    setMonthlyLoading(true);
    try {
      const res = await appActivityService.getMonthlySummary(year, month);
      if (res?.success && res.data) {
        setMonthlyData(res.data);
      } else {
        setMonthlyError(res?.message || 'Failed to load monthly summary');
        setMonthlyData(null);
      }
    } catch (err) {
      setMonthlyError(err.message || 'Failed to load monthly summary');
      setMonthlyData(null);
    } finally {
      setMonthlyLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMonthlySummary(selectedYear, selectedMonth);
  }, [selectedYear, selectedMonth, fetchMonthlySummary]);

  /* ── Date Navigation Controls ────────────────────────── */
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

  const handleDateInputChange = (e) => {
    const val = e.target.value;
    if (!val) return;
    if (val > todayStr) {
      setSelectedDate(todayStr);
    } else {
      setSelectedDate(val);
    }
  };

  const isToday = selectedDate === todayStr;

  return (
    <div className="dashboard-layout">
      <EmployeeSidebar user={user} onLogout={handleLogout} />

      <main className="dashboard-main">
        <h1 className="dashboard-page-title">Application Activity</h1>
        <p className="dashboard-page-subtitle">View your daily aggregated application usage breakdown.</p>

        {error && (
          <div className="dash-error">
            <AlertCircle size={15} /> {error}
          </div>
        )}

        {/* ── Monthly Productivity Breakdown (Pie Chart) ────── */}
        <div className="dash-card" style={{ marginBottom: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}>
            <div className="dash-card-header" style={{ marginBottom: 0 }}>
              <div className="dash-card-icon"><Monitor size={16} /></div>
              <p className="dash-card-title">Monthly Productivity Breakdown</p>
            </div>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(Number(e.target.value))}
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
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                className="dash-select"
                aria-label="Select Year"
              >
                {[now.getFullYear(), now.getFullYear() - 1, now.getFullYear() - 2].map((y) => (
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
            <div className="dash-loading">Loading monthly productivity breakdown…</div>
          ) : !monthlyData || monthlyData.totalMinutes === 0 ? (
            <div style={{ padding: '24px 16px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '14px' }}>
              No application usage recorded for this month.
            </div>
          ) : (
            (() => {
              const r = 54;
              const c = 2 * Math.PI * r;
              const prodLen = (monthlyData.productivePercent / 100) * c;
              const nonProdLen = (monthlyData.nonProductivePercent / 100) * c;
              const uncatLen = (monthlyData.uncategorizedPercent / 100) * c;
              return (
                <div style={{ display: 'flex', alignItems: 'center', gap: '28px', flexWrap: 'wrap' }}>
                  <svg width="140" height="140" viewBox="0 0 140 140" role="img" aria-label="Monthly application usage pie chart">
                    <circle cx="70" cy="70" r={r} fill="none" stroke="var(--border-color, #e5e7eb)" strokeWidth="20" />
                    {prodLen > 0 && (
                      <circle
                        cx="70" cy="70" r={r} fill="none"
                        stroke="var(--status-active-text, #16a34a)" strokeWidth="20"
                        strokeDasharray={`${prodLen} ${c - prodLen}`}
                        transform="rotate(-90 70 70)"
                      />
                    )}
                    {nonProdLen > 0 && (
                      <circle
                        cx="70" cy="70" r={r} fill="none"
                        stroke="var(--status-ended-text, #dc2626)" strokeWidth="20"
                        strokeDasharray={`${nonProdLen} ${c - nonProdLen}`}
                        strokeDashoffset={-prodLen}
                        transform="rotate(-90 70 70)"
                      />
                    )}
                    {uncatLen > 0 && (
                      <circle
                        cx="70" cy="70" r={r} fill="none"
                        stroke="var(--status-notstarted-text, #6b7280)" strokeWidth="20"
                        strokeDasharray={`${uncatLen} ${c - uncatLen}`}
                        strokeDashoffset={-(prodLen + nonProdLen)}
                        transform="rotate(-90 70 70)"
                      />
                    )}
                    <text x="70" y="66" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--text-primary)">
                      {formatDuration(monthlyData.totalMinutes)}
                    </text>
                    <text x="70" y="83" textAnchor="middle" fontSize="10" fill="var(--text-muted)">
                      Total
                    </text>
                  </svg>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', flex: '1 1 220px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ color: 'var(--status-active-text)', fontWeight: 600 }}>● Productive</span>
                      <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                        {formatDuration(monthlyData.productiveMinutes)} ({monthlyData.productivePercent}%)
                      </span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ color: 'var(--status-ended-text)', fontWeight: 600 }}>● Non-Productive</span>
                      <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                        {formatDuration(monthlyData.nonProductiveMinutes)} ({monthlyData.nonProductivePercent}%)
                      </span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ color: 'var(--status-notstarted-text)', fontWeight: 600 }}>● Uncategorized</span>
                      <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                        {formatDuration(monthlyData.uncategorizedMinutes)} ({monthlyData.uncategorizedPercent}%)
                      </span>
                    </div>
                    <div style={{ borderTop: '1px solid var(--border-color, #e5e7eb)', paddingTop: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>Total Usage</span>
                      <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                        {formatDuration(monthlyData.totalMinutes)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })()
          )}
        </div>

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

        {/* ── Date Filter Bar ───────────────────────────────── */}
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
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Monitor size={18} style={{ color: 'var(--accent-blue)' }} />
            <span style={{ fontWeight: '600', color: 'var(--text-primary)', fontSize: '15px' }}>Date Filter</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <button
              onClick={handlePrevDate}
              className="dash-btn secondary"
              style={{ padding: '8px 12px', height: 'auto' }}
              title="Previous Date"
            >
              <ChevronLeft size={16} /> Previous
            </button>

            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <input
                type="date"
                value={selectedDate}
                max={todayStr}
                onChange={handleDateInputChange}
                className="dash-input"
                style={{
                  padding: '7px 12px 7px 34px',
                  fontSize: '14px',
                  fontWeight: '500',
                  cursor: 'pointer'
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
              title="Next Date"
            >
              Next <ChevronRight size={16} />
            </button>
          </div>
        </div>

        {/* ── Activity Display Table ──────────────────────────── */}
        <div className="dash-card">
          <div className="dash-card-header" style={{ marginBottom: '16px' }}>
            <div className="dash-card-icon"><Monitor size={16} /></div>
            <p className="dash-card-title">Daily Application Summary — {formatDateForDisplay(selectedDate)}</p>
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
                    <th>Application</th>
                    <th>Total Time</th>
                    <th>Classification</th>
                  </tr>
                </thead>
                <tbody>
                  {activities.map((act, idx) => (
                    <tr key={act._id || idx}>
                      <td className="cell-primary">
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

export default ApplicationActivity;
