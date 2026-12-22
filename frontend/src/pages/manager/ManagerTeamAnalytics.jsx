import React, { useContext, useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import managerService from '../../services/managerService';
import ManagerSidebar from '../../components/ManagerSidebar';
import { AlertCircle, BarChart3, Filter } from 'lucide-react';
import '../employee/EmployeeDashboard.css';

const formatDuration = (minutes) => {
  const totalMins = Math.round(Number(minutes) || 0);
  if (totalMins < 60) return `${totalMins}m`;
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  return `${h}h ${m}m`;
};

const DonutChart = ({ segments, centerValue, centerLabel, ariaLabel }) => {
  const r = 54;
  const c = 2 * Math.PI * r;
  let offset = 0;

  return (
    <svg width="140" height="140" viewBox="0 0 140 140" role="img" aria-label={ariaLabel}>
      <circle cx="70" cy="70" r={r} fill="none" stroke="var(--border-color, #e5e7eb)" strokeWidth="20" />
      {segments.map((seg) => {
        const len = (seg.percent / 100) * c;
        const currentOffset = offset;
        offset += len;
        if (len <= 0) return null;
        return (
          <circle
            key={seg.label}
            cx="70"
            cy="70"
            r={r}
            fill="none"
            stroke={seg.color}
            strokeWidth="20"
            strokeDasharray={`${len} ${c - len}`}
            strokeDashoffset={-currentOffset}
            transform="rotate(-90 70 70)"
          />
        );
      })}
      <text x="70" y="66" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--text-primary)">
        {centerValue}
      </text>
      <text x="70" y="83" textAnchor="middle" fontSize="10" fill="var(--text-muted)">
        {centerLabel}
      </text>
    </svg>
  );
};

const ManagerTeamAnalytics = () => {
  const { user, logout } = useContext(AuthContext);
  const navigate = useNavigate();

  const now = new Date();
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth() + 1);
  const [selectedEmployee, setSelectedEmployee] = useState('');
  const [teamMembers, setTeamMembers] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  useEffect(() => {
    const loadMembers = async () => {
      try {
        const res = await managerService.getTeamMembers();
        if (res.success) {
          setTeamMembers(res.employees || res.data || []);
        }
      } catch {
        // Non-blocking
      }
    };
    loadMembers();
  }, []);

  const fetchAnalytics = useCallback(async (year, month, empId) => {
    setError('');
    setLoading(true);
    try {
      const res = await managerService.getTeamAnalytics(year, month, empId);
      if (res?.success && res.data) {
        setAnalytics(res.data);
      } else {
        setError(res?.message || 'Failed to load team analytics');
        setAnalytics(null);
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to load team analytics');
      setAnalytics(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAnalytics(selectedYear, selectedMonth, selectedEmployee);
  }, [selectedYear, selectedMonth, selectedEmployee, fetchAnalytics]);

  const work = analytics?.workSummary;
  const app = analytics?.appSummary;
  const employees = analytics?.employees || [];

  return (
    <div className="dashboard-layout">
      <ManagerSidebar user={user} onLogout={handleLogout} />

      <main className="dashboard-main">
        <h1 className="dashboard-page-title">Team Analytics</h1>
        <p className="dashboard-page-subtitle">Monthly work activity and application productivity breakdown for your assigned team.</p>

        {error && (
          <div className="dash-error">
            <AlertCircle size={15} /> {error}
          </div>
        )}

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
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Filter size={16} style={{ color: 'var(--text-muted)' }} />
            <select
              value={selectedEmployee}
              onChange={(e) => setSelectedEmployee(e.target.value)}
              className="dash-select"
              aria-label="Filter by Employee"
            >
              <option value="">All Assigned Employees</option>
              {teamMembers.map((emp) => (
                <option key={emp._id} value={emp._id}>
                  {emp.name} ({emp.department || 'Employee'})
                </option>
              ))}
            </select>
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

        {loading ? (
          <div className="dash-card"><div className="dash-loading">Loading team analytics…</div></div>
        ) : (
          <>
            {/* ── Charts Grid ───────────────────────────────── */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '20px', marginBottom: '20px' }}>
              {/* Work Activity Breakdown */}
              <div className="dash-card">
                <div className="dash-card-header" style={{ marginBottom: '16px' }}>
                  <div className="dash-card-icon"><BarChart3 size={16} /></div>
                  <p className="dash-card-title">Work Activity Breakdown</p>
                </div>

                {!work || work.totalAllMinutes === 0 ? (
                  <div style={{ padding: '24px 16px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '14px' }}>
                    No work activity recorded for this month.
                  </div>
                ) : (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '24px', flexWrap: 'wrap' }}>
                    <DonutChart
                      ariaLabel="Team work activity breakdown chart"
                      centerValue={formatDuration(work.totalWorkingMinutes)}
                      centerLabel="Working"
                      segments={[
                        { label: 'Active', percent: work.activePercent, color: 'var(--status-active-text, #16a34a)' },
                        { label: 'Idle', percent: work.idlePercent, color: 'var(--status-ended-text, #dc2626)' },
                        { label: 'Break', percent: work.breakPercent, color: 'var(--status-notstarted-text, #6b7280)' },
                      ]}
                    />
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: '1 1 180px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ fontWeight: 600 }}>Total Working</span>
                        <span style={{ fontWeight: 700 }}>{formatDuration(work.totalWorkingMinutes)}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: 'var(--status-active-text)', fontWeight: 600 }}>● Active</span>
                        <span>{formatDuration(work.activeMinutes)} ({work.activePercent}%)</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: 'var(--status-ended-text)', fontWeight: 600 }}>● Idle</span>
                        <span>{formatDuration(work.idleMinutes)} ({work.idlePercent}%)</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: 'var(--status-notstarted-text)', fontWeight: 600 }}>● Break</span>
                        <span>{formatDuration(work.breakMinutes)} ({work.breakPercent}%)</span>
                      </div>
                      {work.excludedLegacyCount > 0 && (
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '4px' }}>
                          {work.excludedLegacyCount} unverified legacy session(s) excluded.
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Application Productivity Breakdown */}
              <div className="dash-card">
                <div className="dash-card-header" style={{ marginBottom: '16px' }}>
                  <div className="dash-card-icon"><BarChart3 size={16} /></div>
                  <p className="dash-card-title">Application Productivity Breakdown</p>
                </div>

                {!app || app.totalMinutes === 0 ? (
                  <div style={{ padding: '24px 16px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '14px' }}>
                    No application usage recorded for this month.
                  </div>
                ) : (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '24px', flexWrap: 'wrap' }}>
                    <DonutChart
                      ariaLabel="Team application productivity chart"
                      centerValue={formatDuration(app.totalMinutes)}
                      centerLabel="Total Apps"
                      segments={[
                        { label: 'Productive', percent: app.productivePercent, color: 'var(--status-active-text, #16a34a)' },
                        { label: 'Non-Productive', percent: app.nonProductivePercent, color: 'var(--status-ended-text, #dc2626)' },
                        { label: 'Uncategorized', percent: app.uncategorizedPercent, color: 'var(--status-notstarted-text, #6b7280)' },
                      ]}
                    />
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: '1 1 180px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: 'var(--status-active-text)', fontWeight: 600 }}>● Productive</span>
                        <span>{formatDuration(app.productiveMinutes)} ({app.productivePercent}%)</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: 'var(--status-ended-text)', fontWeight: 600 }}>● Non-Productive</span>
                        <span>{formatDuration(app.nonProductiveMinutes)} ({app.nonProductivePercent}%)</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: 'var(--status-notstarted-text)', fontWeight: 600 }}>● Uncategorized</span>
                        <span>{formatDuration(app.uncategorizedMinutes)} ({app.uncategorizedPercent}%)</span>
                      </div>
                      <div style={{ borderTop: '1px solid var(--border-color, #e5e7eb)', paddingTop: '6px', display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ fontWeight: 600 }}>Total App Usage</span>
                        <span style={{ fontWeight: 700 }}>{formatDuration(app.totalMinutes)}</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* ── Employee-wise Breakdown Table ──────────────── */}
            <div className="dash-card">
              <div className="dash-card-header" style={{ marginBottom: '16px' }}>
                <div className="dash-card-icon"><BarChart3 size={16} /></div>
                <p className="dash-card-title">Employee-wise Monthly Breakdown</p>
              </div>

              {employees.length === 0 ? (
                <div style={{ padding: '24px 16px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '14px' }}>
                  No assigned employees found.
                </div>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table className="dash-table">
                    <thead>
                      <tr>
                        <th>Employee</th>
                        <th>Active</th>
                        <th>Idle</th>
                        <th>Break</th>
                        <th>Total Working</th>
                        <th>Productive Apps</th>
                        <th>Non-Productive Apps</th>
                        <th>Uncategorized Apps</th>
                      </tr>
                    </thead>
                    <tbody>
                      {employees.map((emp) => (
                        <tr key={emp._id}>
                          <td className="cell-primary">{emp.name}</td>
                          <td>{formatDuration(emp.activeMinutes)}</td>
                          <td>{formatDuration(emp.idleMinutes)}</td>
                          <td>{formatDuration(emp.breakMinutes)}</td>
                          <td style={{ fontWeight: 600 }}>{formatDuration(emp.totalWorkingMinutes)}</td>
                          <td style={{ color: 'var(--status-active-text)', fontWeight: 600 }}>{formatDuration(emp.productiveMinutes)}</td>
                          <td style={{ color: 'var(--status-ended-text)', fontWeight: 600 }}>{formatDuration(emp.nonProductiveMinutes)}</td>
                          <td>{formatDuration(emp.uncategorizedMinutes)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
};

export default ManagerTeamAnalytics;
