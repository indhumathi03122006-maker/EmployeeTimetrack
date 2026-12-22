import React, { useContext, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import AdminSidebar from '../../components/AdminSidebar';
import adminService from '../../services/adminService';
import notificationService from '../../services/notificationService';
import { Users, Search, Plus, Edit2, Shield, ShieldOff, CheckCircle2 } from 'lucide-react';
import '../manager/ManagerDashboard.css';

const AdminEmployees = () => {
  const { user, logout } = useContext(AuthContext);
  const navigate = useNavigate();
  
  const [employees, setEmployees] = useState([]);
  const [managersList, setManagersList] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  // Modals
  const [showAddEmployee, setShowAddEmployee] = useState(false);
  const [showAddManager, setShowAddManager] = useState(false);
  const [showEditUser, setShowEditUser] = useState(false);
  const [editingUser, setEditingUser] = useState(null);

  // Form states
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    department: '',
    password: '',
    manager: ''
  });

  const fetchData = async () => {
    setLoading(true);
    try {
      const [empData, notifs] = await Promise.all([
        adminService.getTeamMembers(),
        notificationService.getNotifications()
      ]);
      
      if (empData.success) {
        setEmployees(empData.data);
        setManagersList(empData.data.filter(u => u.role === 'manager'));
      }
      
      if (notifs.success) {
        const unread = (notifs.notifications || []).filter(n => !n.isRead).length;
        setUnreadCount(unread);
      }
    } catch (err) {
      setError('Failed to load employees');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleInputChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const openAddEmployee = () => {
    setFormData({ name: '', email: '', department: '', password: '', manager: '' });
    setShowAddEmployee(true);
    setError('');
  };

  const openAddManager = () => {
    setFormData({ name: '', email: '', department: '', password: '' });
    setShowAddManager(true);
    setError('');
  };

  const openEditUser = (user) => {
    setEditingUser(user);
    setFormData({
      name: user.name,
      department: user.department || '',
      manager: user.manager ? user.manager._id : ''
    });
    setShowEditUser(true);
    setError('');
  };

  const handleAddEmployee = async (e) => {
    e.preventDefault();
    try {
      const res = await adminService.addEmployee({
        ...formData,
        manager: formData.manager || null
      });
      if (res.success) {
        setShowAddEmployee(false);
        setSuccessMsg('Employee added successfully');
        fetchData();
        setTimeout(() => setSuccessMsg(''), 3000);
      }
    } catch (err) {
      setError(err.message || 'Failed to add employee');
    }
  };

  const handleAddManager = async (e) => {
    e.preventDefault();
    try {
      const res = await adminService.addManager(formData);
      if (res.success) {
        setShowAddManager(false);
        setSuccessMsg('Manager added successfully');
        fetchData();
        setTimeout(() => setSuccessMsg(''), 3000);
      }
    } catch (err) {
      setError(err.message || 'Failed to add manager');
    }
  };

  const handleEditUser = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        name: formData.name,
        department: formData.department,
        manager: editingUser.role === 'employee' ? (formData.manager || null) : undefined
      };
      
      const res = await adminService.updateUser(editingUser._id, payload);
      if (res.success) {
        setShowEditUser(false);
        setSuccessMsg('User updated successfully');
        fetchData();
        setTimeout(() => setSuccessMsg(''), 3000);
      }
    } catch (err) {
      setError(err.message || 'Failed to update user');
    }
  };

  const toggleUserStatus = async (userId, currentStatus) => {
    if (!window.confirm(`Are you sure you want to ${currentStatus ? 'deactivate' : 'activate'} this user?`)) {
      return;
    }
    try {
      const res = await adminService.updateUserStatus(userId, !currentStatus);
      if (res.success) {
        setSuccessMsg(`User ${currentStatus ? 'deactivated' : 'activated'} successfully`);
        fetchData();
        setTimeout(() => setSuccessMsg(''), 3000);
      }
    } catch (err) {
      setError(err.message || 'Failed to update status');
      setTimeout(() => setError(''), 3000);
    }
  };

  const filteredEmployees = employees.filter(emp => 
    emp.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    emp.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (emp.department && emp.department.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  return (
    <div className="dashboard-layout">
      <AdminSidebar user={user} onLogout={handleLogout} unreadCount={unreadCount} />
      
      <main className="dashboard-main">
        <div className="manager-dashboard-container">
          <header className="dashboard-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <h1 className="dashboard-title">All Employees</h1>
              <p className="dashboard-subtitle">Organization-wide user directory</p>
            </div>
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <button onClick={openAddEmployee} className="dash-btn primary">
                <Plus size={16} /> Add Employee
              </button>
              <button onClick={openAddManager} className="dash-btn dark">
                <Plus size={16} /> Add Manager
              </button>
            </div>
          </header>

          {error && <div className="dash-error" style={{ marginBottom: '16px' }}>{error}</div>}
          {successMsg && (
             <div className="dash-success">
                <CheckCircle2 size={15} /> {successMsg}
             </div>
          )}
          
          <div className="manager-overview-panel" style={{ padding: '0', overflow: 'hidden' }}>
            <div style={{ padding: '20px', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                 <Users size={18} style={{ color: 'var(--text-muted)' }} />
                 <h3 className="manager-overview-heading" style={{ margin: 0, border: 'none', padding: 0 }}>Directory</h3>
              </div>
              
              <div style={{ position: 'relative' }}>
                <Search size={16} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input 
                  type="text" 
                  placeholder="Search organization..." 
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="dash-input"
                  style={{ paddingLeft: '32px', width: '250px' }}
                />
              </div>
            </div>

            {loading ? (
              <div className="dash-loading" style={{ padding: '40px' }}>Loading directory...</div>
            ) : filteredEmployees.length === 0 ? (
              <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
                No users found.
              </div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table className="dash-table">
                  <thead>
                    <tr>
                      <th style={{ padding: '12px 20px' }}>Name</th>
                      <th style={{ padding: '12px 20px' }}>Email</th>
                      <th style={{ padding: '12px 20px' }}>Role</th>
                      <th style={{ padding: '12px 20px' }}>Department</th>
                      <th style={{ padding: '12px 20px' }}>Manager</th>
                      <th style={{ padding: '12px 20px' }}>Status</th>
                      <th style={{ padding: '12px 20px' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredEmployees.map(emp => (
                      <tr key={emp._id}>
                        <td className="cell-primary" style={{ padding: '12px 20px', fontWeight: 500 }}>{emp.name}</td>
                        <td style={{ padding: '12px 20px' }}>{emp.email}</td>
                        <td style={{ padding: '12px 20px', textTransform: 'capitalize' }}>
                          <span style={{ fontWeight: emp.role === 'manager' ? '600' : '400', color: emp.role === 'manager' ? 'var(--accent-indigo-text)' : 'inherit' }}>
                            {emp.role}
                          </span>
                        </td>
                        <td style={{ padding: '12px 20px' }}>
                          {emp.department ? (
                             <span className="dept-pill">
                               {emp.department}
                             </span>
                          ) : (
                            <span style={{ color: 'var(--text-muted)' }}>—</span>
                          )}
                        </td>
                        <td style={{ padding: '12px 20px' }}>
                          {emp.role === 'manager' ? (
                            <span style={{ color: 'var(--text-muted)' }}>N/A</span>
                          ) : emp.manager ? (
                            emp.manager.name
                          ) : (
                            <span style={{ color: 'var(--text-muted)' }}>Unassigned</span>
                          )}
                        </td>
                        <td style={{ padding: '12px 20px' }}>
                          {emp.isActive ? (
                             <span style={{ color: 'var(--status-active-text)', fontSize: '12px', fontWeight: 500, display: 'flex', alignItems: 'center', gap: '4px' }}>
                                <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'var(--status-active-text)' }}></span> Active
                             </span>
                          ) : (
                             <span style={{ color: 'var(--status-ended-text)', fontSize: '12px', fontWeight: 500, display: 'flex', alignItems: 'center', gap: '4px' }}>
                                <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'var(--status-ended-text)' }}></span> Inactive
                             </span>
                          )}
                        </td>
                        <td style={{ padding: '12px 20px' }}>
                          <div style={{ display: 'flex', gap: '8px' }}>
                            <button onClick={() => openEditUser(emp)} className="dash-icon-btn" style={{ color: 'var(--accent-blue)' }} title="Edit" aria-label={`Edit ${emp.name}`}>
                              <Edit2 size={16} />
                            </button>
                            <button onClick={() => toggleUserStatus(emp._id, emp.isActive)} className="dash-icon-btn" style={{ color: emp.isActive ? 'var(--error-text)' : 'var(--status-active-text)' }} title={emp.isActive ? "Deactivate" : "Activate"} aria-label={emp.isActive ? `Deactivate ${emp.name}` : `Activate ${emp.name}`}>
                              {emp.isActive ? <ShieldOff size={16} /> : <Shield size={16} />}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Add Employee Modal */}
        {showAddEmployee && (
          <div className="modal-overlay">
            <div className="modal-content">
              <h2>Add Employee</h2>
              <form onSubmit={handleAddEmployee}>
                <div style={{ marginBottom: '16px' }}>
                  <label className="dash-label">Name *</label>
                  <input type="text" name="name" value={formData.name} onChange={handleInputChange} required className="dash-input" style={{ width: '100%' }} />
                </div>
                <div style={{ marginBottom: '16px' }}>
                  <label className="dash-label">Email *</label>
                  <input type="email" name="email" value={formData.email} onChange={handleInputChange} required className="dash-input" style={{ width: '100%' }} />
                </div>
                <div style={{ marginBottom: '16px' }}>
                  <label className="dash-label">Password *</label>
                  <input type="password" name="password" value={formData.password} onChange={handleInputChange} required className="dash-input" style={{ width: '100%' }} />
                </div>
                <div style={{ marginBottom: '16px' }}>
                  <label className="dash-label">Department</label>
                  <input type="text" name="department" value={formData.department} onChange={handleInputChange} className="dash-input" style={{ width: '100%' }} />
                </div>
                <div style={{ marginBottom: '24px' }}>
                  <label className="dash-label">Assign Manager</label>
                  <select name="manager" value={formData.manager} onChange={handleInputChange} className="dash-select" style={{ width: '100%' }}>
                    <option value="">Unassigned</option>
                    {managersList.map(m => (
                      <option key={m._id} value={m._id}>{m.name} ({m.department || 'No dept'})</option>
                    ))}
                  </select>
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                  <button type="button" onClick={() => setShowAddEmployee(false)} className="dash-btn secondary">Cancel</button>
                  <button type="submit" className="dash-btn primary">Save Employee</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Add Manager Modal */}
        {showAddManager && (
          <div className="modal-overlay">
            <div className="modal-content">
              <h2>Add Manager</h2>
              <form onSubmit={handleAddManager}>
                <div style={{ marginBottom: '16px' }}>
                  <label className="dash-label">Name *</label>
                  <input type="text" name="name" value={formData.name} onChange={handleInputChange} required className="dash-input" style={{ width: '100%' }} />
                </div>
                <div style={{ marginBottom: '16px' }}>
                  <label className="dash-label">Email *</label>
                  <input type="email" name="email" value={formData.email} onChange={handleInputChange} required className="dash-input" style={{ width: '100%' }} />
                </div>
                <div style={{ marginBottom: '16px' }}>
                  <label className="dash-label">Password *</label>
                  <input type="password" name="password" value={formData.password} onChange={handleInputChange} required className="dash-input" style={{ width: '100%' }} />
                </div>
                <div style={{ marginBottom: '24px' }}>
                  <label className="dash-label">Department</label>
                  <input type="text" name="department" value={formData.department} onChange={handleInputChange} className="dash-input" style={{ width: '100%' }} />
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                  <button type="button" onClick={() => setShowAddManager(false)} className="dash-btn secondary">Cancel</button>
                  <button type="submit" className="dash-btn dark">Save Manager</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Edit User Modal */}
        {showEditUser && editingUser && (
          <div className="modal-overlay">
            <div className="modal-content">
              <h2>Edit {editingUser.role === 'manager' ? 'Manager' : 'Employee'}</h2>
              <form onSubmit={handleEditUser}>
                <div style={{ marginBottom: '16px' }}>
                  <label className="dash-label">Name *</label>
                  <input type="text" name="name" value={formData.name} onChange={handleInputChange} required className="dash-input" style={{ width: '100%' }} />
                </div>
                <div style={{ marginBottom: '16px' }}>
                  <label className="dash-label" style={{ color: 'var(--text-muted)' }}>Email (Cannot be changed)</label>
                  <input type="email" value={editingUser.email} disabled className="dash-input" style={{ width: '100%' }} />
                </div>
                <div style={{ marginBottom: '16px' }}>
                  <label className="dash-label">Department</label>
                  <input type="text" name="department" value={formData.department} onChange={handleInputChange} className="dash-input" style={{ width: '100%' }} />
                </div>
                {editingUser.role === 'employee' && (
                  <div style={{ marginBottom: '24px' }}>
                    <label className="dash-label">Assign Manager</label>
                    <select name="manager" value={formData.manager} onChange={handleInputChange} className="dash-select" style={{ width: '100%' }}>
                      <option value="">Unassigned</option>
                      {managersList.map(m => (
                        <option key={m._id} value={m._id}>{m.name} ({m.department || 'No dept'})</option>
                      ))}
                    </select>
                  </div>
                )}
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                  <button type="button" onClick={() => setShowEditUser(false)} className="dash-btn secondary">Cancel</button>
                  <button type="submit" className="dash-btn primary">Save Changes</button>
                </div>
              </form>
            </div>
          </div>
        )}

      </main>
    </div>
  );
};

export default AdminEmployees;
