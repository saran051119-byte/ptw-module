import { useState, type FormEvent} from 'react'
import './App.css'

type PermitStatus =
  | 'Draft'
  | 'Pending Approval'
  | 'Approved'
  | 'Active'
  | 'Closed'
  | 'Rejected'

type Permit = {
  id: string
  title: string
  type: string
  area: string
  requester: string
  startDate: string
  endDate: string
  status: PermitStatus
}

type User = {
  id: string
  name: string
  email: string
  role: string
  department: string
  status: string
}

type ApiUser = {
  id: number
  userId: string
  name: string
  email: string
  department: string | null
  role: string
  status: string
}

type LoggedInUser = {
  id: number
  userId: string
  name: string
  email: string
  role: string
  status: string
}

const menuGroups = [
  {
    title: 'WORKSPACE',
    items: [
      { label: 'Dashboard', icon: '▦' },
      { label: 'Permits to Work', icon: '▤' },
      { label: 'Work Orders', icon: '⚒' },
      { label: 'Assets', icon: '▣' },
      { label: 'Inspections', icon: '☑' },
    ],
  },
  {
    title: 'MANAGEMENT',
    items: [
      { label: 'Users & Roles', icon: '♙' },
      { label: 'Areas & Equipment', icon: '⌂' },
      { label: 'Audit Logs', icon: '◷' },
      { label: 'Settings', icon: '⚙' },
      { label: 'About', icon: 'ⓘ' },
    ],
  },
]

function App() {
  const [loggedIn, setLoggedIn] = useState(false)

  const [email, setEmail] = useState('admin@opmaint.com')
  const [password, setPassword] = useState('Admin@123')
  const [showPassword, setShowPassword] = useState(false)

  const [loginLoading, setLoginLoading] = useState(false)
  const [loginError, setLoginError] = useState('')

  const [currentUser, setCurrentUser] = useState<LoggedInUser | null>(null)

  const [activePage, setActivePage] = useState('Dashboard')
  const [permits, setPermits] = useState<Permit[]>([])
  const [users, setUsers] = useState<User[]>([])

  const [showPermitForm, setShowPermitForm] = useState(false)
  const [showUserForm, setShowUserForm] = useState(false)

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')

  const [permitForm, setPermitForm] = useState({
    title: '',
    type: 'Hot Work',
    area: '',
    requester: 'System Admin',
    startDate: '',
    endDate: '',
    description: '',
  })

  const [userForm, setUserForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'Requester',
    department: '',
  })

  const [areas, setAreas] = useState([
    'Production Area',
    'Maintenance Area',
  ])

  const [newArea, setNewArea] = useState('')

  const [settings, setSettings] = useState({
    company: 'Opmaint Industries',
    timezone: 'Asia/Kolkata',
    notifications: true,
  })

  const [selectedPermit, setSelectedPermit] = useState<Permit | null>(null)

  // FORMAT USER ROLE
  function formatRole(role: string) {
    const roles: Record<string, string> = {
      ADMIN: 'Administrator',
      AREA_OWNER: 'Area Owner',
      SAFETY_OFFICER: 'Safety Officer',
      REQUESTER: 'Requester',
    }

    return roles[role] || role
  }

  // FETCH USERS FROM DATABASE
  async function fetchUsers() {
    const response = await fetch('https://ptw-module-evdr.onrender.com/api/users')

    const data = await response.json()

    if (!response.ok) {
      throw new Error(data.message || 'Unable to fetch users')
    }

    const apiUsers: ApiUser[] = Array.isArray(data)
      ? data
      : Array.isArray(data.users)
        ? data.users
        : []

    const formattedUsers: User[] = apiUsers.map((user) => ({
      id: user.userId,
      name: user.name,
      email: user.email,
      role: formatRole(user.role),
      department: user.department || '-',
      status: user.status === 'ACTIVE' ? 'Active' : 'Inactive',
    }))

    setUsers(formattedUsers)
  }

  // FETCH PERMITS FROM DATABASE
  async function fetchPermits() {
    try {
      const response = await fetch('https://ptw-module-evdr.onrender.com/api/permits')

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Unable to fetch permits')
      }

      const apiPermits = Array.isArray(data.permits)
        ? data.permits
        : []

      const formattedPermits: Permit[] = apiPermits.map((permit: any) => ({
        id: permit.permitNumber,
        title: permit.title,
        type: permit.permitType,
        area: permit.area?.name || '',
        requester: permit.requester?.name || '',
        startDate: permit.plannedStart.split('T')[0],
        endDate: permit.plannedEnd.split('T')[0],
        status: permit.status
          .split('_')
          .map((word: string) =>
            word.charAt(0) + word.slice(1).toLowerCase(),
          )
          .join(' ') as PermitStatus,
      }))

      setPermits(formattedPermits)
    } catch (error) {
      console.error('FETCH PERMITS ERROR:', error)
      throw error
    }
  }

  // REAL BACKEND LOGIN
  async function handleLogin(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()

    setLoginLoading(true)
    setLoginError('')

    try {
      const response = await fetch(
        'https://ptw-module-evdr.onrender.com/api/auth/login',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            email: email.trim(),
            password,
          }),
        },
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Invalid email or password')
      }

      localStorage.setItem('ptw_token', data.token)
      localStorage.setItem('ptw_user', JSON.stringify(data.user))

      setCurrentUser(data.user)

      await fetchUsers()
      await fetchPermits()

      setLoggedIn(true)
      setActivePage('Dashboard')
      setLoginError('')
    } catch (error) {
      setLoginError(
        error instanceof Error
          ? error.message
          : 'Unable to connect to server',
      )
    } finally {
      setLoginLoading(false)
    }
  }

  // LOGOUT
  function handleLogout() {
    localStorage.removeItem('ptw_token')
    localStorage.removeItem('ptw_user')

    setCurrentUser(null)
    setLoggedIn(false)
    setPassword('')
    setLoginError('')
    setActivePage('Dashboard')
    setUsers([])
    setPermits([])
  }

  // CREATE PERMIT - BACKEND DATABASE
  async function handleCreatePermit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()

    if (!currentUser) {
      alert('Please login again.')
      return
    }

    if (new Date(permitForm.endDate) < new Date(permitForm.startDate)) {
      alert('End date cannot be before start date.')
      return
    }

    try {
      const response = await fetch('https://ptw-module-evdr.onrender.com/api/permits', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title: permitForm.title.trim(),
          permitType: permitForm.type,
          description:
            permitForm.description.trim() || permitForm.title.trim(),
          area: permitForm.area,
          plannedStart: permitForm.startDate,
          plannedEnd: permitForm.endDate,
          requesterId: currentUser.id,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Unable to create permit')
      }

      await fetchPermits()

      setShowPermitForm(false)

      setPermitForm({
        title: '',
        type: 'Hot Work',
        area: '',
        requester: 'System Admin',
        startDate: '',
        endDate: '',
        description: '',
      })

      setActivePage('Permits to Work')

      alert('Permit created successfully!')
    } catch (error) {
      alert(
        error instanceof Error
          ? error.message
          : 'Unable to create permit',
      )
    }
  }

  // UPDATE PERMIT STATUS - BACKEND DATABASE
async function updatePermitStatus(id: string, status: PermitStatus) {
  const response = await fetch(
    `https://ptw-module-evdr.onrender.com/api/permits/${encodeURIComponent(id)}/status`,
    {
      method: 'PUT',
      headers: {
  'Content-Type': 'application/json',
  Authorization: `Bearer ${localStorage.getItem('ptw_token')}`,
},
      body: JSON.stringify({ status }),
    },
  )

  const data = await response.json()

  if (!response.ok) {
    throw new Error(data.message || 'Unable to update permit status')
  }

  await fetchPermits()
}

  // CREATE USER - BACKEND DATABASE
  async function handleCreateUser(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()

    try {
      const response = await fetch('https://ptw-module-evdr.onrender.com/api/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(userForm),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Unable to create user')
      }

      await fetchUsers()

      alert('User created successfully!')

      setShowUserForm(false)

      setUserForm({
        name: '',
        email: '',
        password: '',
        role: 'Requester',
        department: '',
      })
    } catch (error) {
      alert(
        error instanceof Error
          ? error.message
          : 'Unable to create user',
      )
    }
  }

  const filteredPermits = permits.filter((permit) => {
    const matchesSearch =
      permit.id.toLowerCase().includes(search.toLowerCase()) ||
      permit.title.toLowerCase().includes(search.toLowerCase()) ||
      permit.area.toLowerCase().includes(search.toLowerCase())

    const matchesStatus =
      statusFilter === 'All' || permit.status === statusFilter

    return matchesSearch && matchesStatus
  })

  const activeCount = permits.filter((p) => p.status === 'Active').length

  const pendingCount = permits.filter(
    (p) => p.status === 'Pending Approval',
  ).length

  const approvedCount = permits.filter(
    (p) => p.status === 'Approved',
  ).length

  // LOGIN PAGE
  if (!loggedIn) {
    return (
      <div className="login-page">
        <div className="login-card">
          <div className="login-logo">
            <div className="logo-symbol">O</div>
            <span>opmaint</span>
          </div>

          <h1>Welcome back</h1>

          <p className="login-subtitle">
            Sign in to your maintenance workspace
          </p>

          <form onSubmit={handleLogin}>
            <label>Email address</label>

            <input
              type="email"
              placeholder="Enter your email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />

            <label>Password</label>

            <div className="password-wrapper">
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />

              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPassword((previous) => !previous)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? '🙈' : '👁️'}
              </button>
            </div>

            {loginError && (
              <p
                style={{
                  color: '#dc2626',
                  fontSize: '14px',
                  marginTop: '12px',
                }}
              >
                {loginError}
              </p>
            )}

            <button
              type="submit"
              className="login-button"
              disabled={loginLoading}
            >
              {loginLoading ? 'Signing In...' : 'Sign In'}
            </button>
          </form>

          <div className="demo-login">
            <strong>Demo Admin Account</strong>
            <p>Email: admin@opmaint.com</p>
            <p>Password: Admin@123</p>
          </div>

          <p className="login-footer">
            © 2026 Opmaint. All rights reserved.
          </p>
        </div>
      </div>
    )
  }

  // DASHBOARD
  function renderDashboard() {
    return (
      <>
        <div className="page-heading">
          <div>
            <h1>Dashboard</h1>
            <p>Welcome back! Here's what's happening today.</p>
          </div>

          <button
            className="primary-button"
            onClick={() => {
              setActivePage('Permits to Work')
              setShowPermitForm(true)
            }}
          >
            + Create Permit
          </button>
        </div>

        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-top">
              <span>Total Permits</span>
              <span className="stat-icon blue">▤</span>
            </div>
            <h2>{permits.length}</h2>
            <p>All registered permits</p>
          </div>

          <div className="stat-card">
            <div className="stat-top">
              <span>Active Permits</span>
              <span className="stat-icon green">✓</span>
            </div>
            <h2>{activeCount}</h2>
            <p>Currently in progress</p>
          </div>

          <div className="stat-card">
            <div className="stat-top">
              <span>Pending Approval</span>
              <span className="stat-icon orange">◷</span>
            </div>
            <h2>{pendingCount}</h2>
            <p>Waiting for approval</p>
          </div>

          <div className="stat-card">
            <div className="stat-top">
              <span>Approved Permits</span>
              <span className="stat-icon purple">✓</span>
            </div>
            <h2>{approvedCount}</h2>
            <p>Ready to start</p>
          </div>
        </div>

        <div className="content-card">
          <div className="section-header">
            <div>
              <h2>Recent Permits</h2>
              <p>Latest permit activity in your workspace</p>
            </div>

            <button
              className="secondary-button"
              onClick={() => setActivePage('Permits to Work')}
            >
              View All
            </button>
          </div>

          {renderPermitTable(permits.slice(0, 5))}
        </div>

        <div className="bottom-grid">
          <div className="content-card">
            <h2>Quick Actions</h2>

            <div className="quick-actions">
              <button
                onClick={() => {
                  setActivePage('Permits to Work')
                  setShowPermitForm(true)
                }}
              >
                <span>＋</span>
                Create Permit
              </button>

              <button onClick={() => setActivePage('Work Orders')}>
                <span>⚒</span>
                Work Orders
              </button>

              <button onClick={() => setActivePage('Inspections')}>
                <span>☑</span>
                Inspections
              </button>
            </div>
          </div>

          <div className="content-card">
            <h2>Workspace Overview</h2>

            <div className="overview-row">
              <span>Registered Users</span>
              <strong>{users.length}</strong>
            </div>

            <div className="overview-row">
              <span>Areas</span>
              <strong>{areas.length}</strong>
            </div>

            <div className="overview-row">
              <span>Total Permits</span>
              <strong>{permits.length}</strong>
            </div>
          </div>
        </div>
      </>
    )
  }

  // PERMIT TABLE
  function renderPermitTable(data: Permit[]) {
    if (data.length === 0) {
      return <div className="empty-state">No permits found.</div>
    }

    return (
      <div className="table-container">
        <table>
          <thead>
            <tr>
              <th>Permit ID</th>
              <th>Work Description</th>
              <th>Permit Type</th>
              <th>Area</th>
              <th>Requester</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>

          <tbody>
            {data.map((permit) => (
              <tr key={permit.id}>
                <td className="permit-id">{permit.id}</td>
                <td>{permit.title}</td>
                <td>{permit.type}</td>
                <td>{permit.area}</td>
                <td>{permit.requester}</td>

                <td>
                  <span
                    className={`status-badge ${permit.status
                      .toLowerCase()
                      .replaceAll(' ', '-')}`}
                  >
                    {permit.status}
                  </span>
                </td>

                <td>
                  <button
                    className="text-button"
                    onClick={() => setSelectedPermit(permit)}
                  >
                    View
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )
  }

  // PERMITS PAGE
  function renderPermits() {
    return (
      <>
        <div className="page-heading">
          <div>
            <h1>Permits to Work</h1>
            <p>Create, manage and track work permits.</p>
          </div>

          <button
            className="primary-button"
            onClick={() => setShowPermitForm(true)}
          >
            + Create Permit
          </button>
        </div>

        <div className="content-card">
          <div className="filters">
            <input
              type="search"
              placeholder="Search permits..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="All">All Statuses</option>
              <option value="Draft">Draft</option>
              <option value="Pending Approval">Pending Approval</option>
              <option value="Approved">Approved</option>
              <option value="Active">Active</option>
              <option value="Closed">Closed</option>
              <option value="Rejected">Rejected</option>
            </select>
          </div>

          {renderPermitTable(filteredPermits)}
        </div>
      </>
    )
  }

  // USERS PAGE
  function renderUsers() {
    return (
      <>
        <div className="page-heading">
          <div>
            <h1>Users & Roles</h1>
            <p>Manage workspace users and their permissions.</p>
          </div>

          <button
            className="primary-button"
            onClick={() => setShowUserForm(true)}
          >
            + Add User
          </button>
        </div>

        <div className="content-card">
          <div className="section-header">
            <div>
              <h2>Registered Users</h2>
              <p>{users.length} users found in database</p>
            </div>

            <button
              className="secondary-button"
              onClick={() => {
                fetchUsers().catch((error) => {
                  alert(error.message)
                })
              }}
            >
              ↻ Refresh
            </button>
          </div>

          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>User ID</th>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Department</th>
                  <th>Role</th>
                  <th>Status</th>
                </tr>
              </thead>

              <tbody>
                {users.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center' }}>
                      No users found.
                    </td>
                  </tr>
                ) : (
                  users.map((user) => (
                    <tr key={user.id}>
                      <td className="permit-id">{user.id}</td>
                      <td>{user.name}</td>
                      <td>{user.email}</td>
                      <td>{user.department}</td>
                      <td>{user.role}</td>
                      <td>
                        <span
                          className={`status-badge ${
                            user.status === 'Active' ? 'active' : 'rejected'
                          }`}
                        >
                          {user.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </>
    )
  }

  // AREAS PAGE
  function renderAreas() {
    return (
      <>
        <div className="page-heading">
          <div>
            <h1>Areas & Equipment</h1>
            <p>Manage plant areas and work locations.</p>
          </div>
        </div>

        <div className="content-card">
          <h2>Registered Areas</h2>

          <form
            className="inline-form"
            onSubmit={(e) => {
              e.preventDefault()

              if (newArea.trim() && !areas.includes(newArea.trim())) {
                setAreas((previous) => [...previous, newArea.trim()])
                setNewArea('')
              }
            }}
          >
            <input
              placeholder="Enter new area name"
              value={newArea}
              onChange={(e) => setNewArea(e.target.value)}
              required
            />

            <button className="primary-button" type="submit">
              + Add Area
            </button>
          </form>

          <div className="area-list">
            {areas.map((area) => (
              <div className="area-item" key={area}>
                <span>⌂ {area}</span>

                <button
                  className="delete-button"
                  onClick={() =>
                    setAreas((previous) =>
                      previous.filter((item) => item !== area),
                    )
                  }
                >
                  Delete
                </button>
              </div>
            ))}
          </div>
        </div>
      </>
    )
  }

  // SETTINGS PAGE
  function renderSettings() {
    return (
      <>
        <div className="page-heading">
          <div>
            <h1>Settings</h1>
            <p>Configure your workspace preferences.</p>
          </div>
        </div>

        <div className="content-card settings-content">
          <h2>General Settings</h2>

          <label>Company Name</label>

          <input
            value={settings.company}
            onChange={(e) =>
              setSettings({ ...settings, company: e.target.value })
            }
          />

          <label>Timezone</label>

          <select
            value={settings.timezone}
            onChange={(e) =>
              setSettings({ ...settings, timezone: e.target.value })
            }
          >
            <option value="Asia/Kolkata">India Standard Time</option>
            <option value="UTC">UTC</option>
            <option value="America/New_York">Eastern Time</option>
          </select>

          <div className="notification-setting">
            <div>
              <strong>Notifications</strong>
              <p>Receive workspace notifications.</p>
            </div>

            <input
              type="checkbox"
              checked={settings.notifications}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  notifications: e.target.checked,
                })
              }
            />
          </div>

          <button
            className="primary-button"
            onClick={() => alert('Settings saved for this session.')}
          >
            Save Settings
          </button>
        </div>
      </>
    )
  }

  // EMPTY MODULES
  function renderSimplePage(title: string, description: string) {
    return (
      <>
        <div className="page-heading">
          <div>
            <h1>{title}</h1>
            <p>{description}</p>
          </div>
        </div>

        <div className="content-card empty-module">
          <div className="empty-icon">▦</div>
          <h2>{title}</h2>
          <p>This module is ready for the next development phase.</p>
        </div>
      </>
    )
  }

  // PAGE ROUTING
  function renderPage() {
    switch (activePage) {
      case 'Dashboard':
        return renderDashboard()

      case 'Permits to Work':
        return renderPermits()

      case 'Users & Roles':
        return renderUsers()

      case 'Areas & Equipment':
        return renderAreas()

      case 'Settings':
        return renderSettings()

      case 'Work Orders':
        return renderSimplePage(
          'Work Orders',
          'Create and manage maintenance work orders.',
        )

      case 'Assets':
        return renderSimplePage(
          'Assets',
          'Manage equipment and asset information.',
        )

      case 'Inspections':
        return renderSimplePage(
          'Inspections',
          'Schedule and track safety inspections.',
        )

      case 'Audit Logs':
        return renderSimplePage(
          'Audit Logs',
          'Review workspace activities and changes.',
        )

      case 'About':
        return (
          <>
            <div className="page-heading">
              <div>
                <h1>About Opmaint</h1>
                <p>Permit to Work Management Workspace</p>
              </div>
            </div>

            <div className="content-card about-card">
              <div className="about-logo">O</div>
              <h2>Opmaint PTW</h2>

              <p>
                A Permit to Work management interface designed to help
                organizations manage workplace safety, approvals and
                maintenance activities.
              </p>

              <p><strong>Version:</strong> 1.0.0</p>
              <p><strong>Module:</strong> Permit to Work</p>
            </div>
          </>
        )

      default:
        return renderDashboard()
    }
  }

  const displayName = currentUser?.name || 'System Admin'
  const displayRole = formatRole(currentUser?.role || 'ADMIN')

  const initials = displayName
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  // MAIN APPLICATION
  return (
    <div className="app-layout">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">O</div>
          <span>opmaint</span>
        </div>

        <div className="workspace-label">WORKSPACE</div>

        <nav>
          {menuGroups.map((group) => (
            <div className="menu-group" key={group.title}>
              {group.title === 'MANAGEMENT' && (
                <div className="workspace-label management-label">
                  {group.title}
                </div>
              )}

              {group.items.map((item) => (
                <button
                  key={item.label}
                  className={`menu-item ${
                    activePage === item.label ? 'selected' : ''
                  }`}
                  onClick={() => {
                    setActivePage(item.label)
                    setShowPermitForm(false)
                    setShowUserForm(false)
                    setSelectedPermit(null)
                  }}
                >
                  <span className="menu-icon">{item.icon}</span>
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-user">
            <div className="avatar">{initials}</div>

            <div>
              <strong>{displayName}</strong>
              <span>{displayRole}</span>
            </div>
          </div>

          <button className="logout-button" onClick={handleLogout}>
            ↪ Sign Out
          </button>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumb">
            Workspace <span>/</span> <strong>{activePage}</strong>
          </div>

          <div className="topbar-right">
            <span className="notification-icon">♧</span>

            <div className="top-profile">
              <div className="avatar">{initials}</div>

              <div>
                <strong>{displayName}</strong>
                <span>{displayRole}</span>
              </div>
            </div>
          </div>
        </header>

        <div className="page-content">
          {renderPage()}
        </div>
      </main>

      {/* CREATE PERMIT MODAL */}
      {showPermitForm && (
        <div className="modal-overlay">
          <div className="modal-card">
            <div className="modal-header">
              <div>
                <h2>Create New Permit</h2>
                <p>Enter the work permit details below.</p>
              </div>

              <button
                className="close-button"
                onClick={() => setShowPermitForm(false)}
              >
                ×
              </button>
            </div>

            <form onSubmit={handleCreatePermit}>
              <label>Work Description</label>

              <input
                value={permitForm.title}
                onChange={(e) =>
                  setPermitForm({ ...permitForm, title: e.target.value })
                }
                placeholder="Enter work description"
                required
              />

              <label>Permit Type</label>

              <select
                value={permitForm.type}
                onChange={(e) =>
                  setPermitForm({ ...permitForm, type: e.target.value })
                }
              >
                <option>Hot Work</option>
                <option>Confined Space</option>
                <option>Working at Height</option>
                <option>Electrical / LOTO</option>
              </select>

              <label>Area / Location</label>

              <select
                value={permitForm.area}
                onChange={(e) =>
                  setPermitForm({ ...permitForm, area: e.target.value })
                }
                required
              >
                <option value="">Select Area</option>

                {areas.map((area) => (
                  <option key={area} value={area}>
                    {area}
                  </option>
                ))}
              </select>

              <div className="form-row">
                <div>
                  <label>Planned Start Date</label>

                  <input
                    type="date"
                    value={permitForm.startDate}
                    onChange={(e) =>
                      setPermitForm({
                        ...permitForm,
                        startDate: e.target.value,
                      })
                    }
                    required
                  />
                </div>

                <div>
                  <label>Planned End Date</label>

                  <input
                    type="date"
                    value={permitForm.endDate}
                    min={permitForm.startDate}
                    onChange={(e) =>
                      setPermitForm({
                        ...permitForm,
                        endDate: e.target.value,
                      })
                    }
                    required
                  />
                </div>
              </div>

              <label>Work Details</label>

              <textarea
                rows={3}
                placeholder="Describe the work and safety requirements..."
                value={permitForm.description}
                onChange={(e) =>
                  setPermitForm({
                    ...permitForm,
                    description: e.target.value,
                  })
                }
              />

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setShowPermitForm(false)}
                >
                  Cancel
                </button>

                <button type="submit" className="primary-button">
                  Submit for Approval
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CREATE USER MODAL */}
      {showUserForm && (
        <div className="modal-overlay">
          <div className="modal-card">
            <div className="modal-header">
              <div>
                <h2>Add New User</h2>
                <p>Create a workspace user account.</p>
              </div>

              <button
                className="close-button"
                onClick={() => setShowUserForm(false)}
              >
                ×
              </button>
            </div>

            <form onSubmit={handleCreateUser}>
              <label>Full Name</label>

              <input
                value={userForm.name}
                onChange={(e) =>
                  setUserForm({ ...userForm, name: e.target.value })
                }
                placeholder="Enter full name"
                required
              />

              <label>Email Address</label>

              <input
                type="email"
                value={userForm.email}
                onChange={(e) =>
                  setUserForm({ ...userForm, email: e.target.value })
                }
                placeholder="Enter email address"
                required
              />

              <label>Password</label>

              <input
                type="password"
                value={userForm.password}
                onChange={(e) =>
                  setUserForm({ ...userForm, password: e.target.value })
                }
                placeholder="Minimum 8 characters"
                minLength={8}
                required
              />

              <label>Department</label>

              <input
                value={userForm.department}
                onChange={(e) =>
                  setUserForm({ ...userForm, department: e.target.value })
                }
                placeholder="Enter department"
                required
              />

              <label>Role</label>

              <select
                value={userForm.role}
                onChange={(e) =>
                  setUserForm({ ...userForm, role: e.target.value })
                }
              >
                <option>Requester</option>
                <option>Area Owner</option>
                <option>Safety Officer</option>
                <option>Administrator</option>
              </select>

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setShowUserForm(false)}
                >
                  Cancel
                </button>

                <button type="submit" className="primary-button">
                  Create User
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PERMIT DETAILS MODAL */}
      {selectedPermit && (
        <div className="modal-overlay">
          <div className="modal-card">
            <div className="modal-header">
              <div>
                <h2>Permit Details</h2>
                <p>{selectedPermit.id}</p>
              </div>

              <button
                className="close-button"
                onClick={() => setSelectedPermit(null)}
              >
                ×
              </button>
            </div>

            <div className="permit-details">
              <div>
                <span>Description</span>
                <strong>{selectedPermit.title}</strong>
              </div>

              <div>
                <span>Type</span>
                <strong>{selectedPermit.type}</strong>
              </div>

              <div>
                <span>Area</span>
                <strong>{selectedPermit.area}</strong>
              </div>

              <div>
                <span>Requester</span>
                <strong>{selectedPermit.requester}</strong>
              </div>

              <div>
                <span>Start Date</span>
                <strong>{selectedPermit.startDate}</strong>
              </div>

              <div>
                <span>End Date</span>
                <strong>{selectedPermit.endDate}</strong>
              </div>

              <div>
                <span>Status</span>
                <strong>{selectedPermit.status}</strong>
              </div>
            </div>

            <label>Update Status</label>

            <select
              value={selectedPermit.status}
              onChange={async (e) => {
  const newStatus = e.target.value as PermitStatus

  try {
    await updatePermitStatus(selectedPermit.id, newStatus)

    setSelectedPermit({
      ...selectedPermit,
      status: newStatus,
    })
  } catch (error) {
    alert(
      error instanceof Error
        ? error.message
        : 'Unable to update permit status',
    )
  }
}}
            >
              <option>Draft</option>
              <option>Pending Approval</option>
              <option>Approved</option>
              <option>Active</option>
              <option>Closed</option>
              <option>Rejected</option>
            </select>

            <div className="modal-actions">
              <button
                className="primary-button"
                onClick={() => setSelectedPermit(null)}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default App