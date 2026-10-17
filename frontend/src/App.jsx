import { useEffect, useState } from 'react'
import { Routes, Route, NavLink, Link, useNavigate } from 'react-router-dom'
import { api } from './api'
import { useAuth } from './auth'
import './App.css'

const ROLE_LABELS = { student: 'Student', mentor: 'Mentor', admin: 'Admin' }

function Layout({ children }) {
  const { user, logout } = useAuth()

  return (
    <div className="app-shell">
      <header className="app-header">
        <Link to="/" className="logo">
          mentor.com
        </Link>
        <nav className="nav-links" aria-label="Main">
          <NavLink to="/" end>
            Home
          </NavLink>
          {user ? (
            <>
              <NavLink to="/dashboard">Dashboard</NavLink>
              <button type="button" className="nav-btn-ghost" onClick={logout}>
                Log out
              </button>
            </>
          ) : (
            <>
              <NavLink to="/login">Login</NavLink>
              <NavLink to="/signup" className="nav-cta">
                Sign up
              </NavLink>
            </>
          )}
        </nav>
      </header>
      <main className="app-main">{children}</main>
      <footer className="app-footer">
        <span>Mentorship for real project work, not ready-made projects.</span>
      </footer>
    </div>
  )
}

function HomePage() {
  return (
    <section className="hero-section">
      <div className="hero-copy">
        <p className="hero-eyebrow">Academic projects, done right</p>
        <h1>Make your project your own</h1>
        <p className="hero-lead">
          mentor.com helps you plan, track and complete your academic project with mentor
          support, Q&amp;A and phase-wise guidance—all in one calm workspace.
        </p>
        <div className="hero-actions">
          <Link to="/signup" className="primary-btn">
            Get started as student
          </Link>
          <Link to="/login" className="secondary-btn">
            Already have an account?
          </Link>
        </div>
        <div className="hero-stats">
          <div className="hero-stat">
            <span className="hero-stat-num">3</span>
            <span className="hero-stat-label">Phases tracked</span>
          </div>
          <div className="hero-stat">
            <span className="hero-stat-num">∞</span>
            <span className="hero-stat-label">Questions &amp; answers</span>
          </div>
          <div className="hero-stat">
            <span className="hero-stat-num">1</span>
            <span className="hero-stat-label">Place for your work</span>
          </div>
        </div>
      </div>
      <div className="hero-aside">
        <div className="hero-visual" aria-hidden="true">
          <div className="hero-visual-header">
            <span>Project timeline</span>
            <div className="hero-visual-dots">
              <span />
              <span />
              <span />
            </div>
          </div>
          <div className="hero-visual-grid">
            <div className="hero-timeline">
              <div className="hero-timeline-row">
                <span>Synopsis</span>
                <span className="hero-timeline-pill">In review</span>
              </div>
              <div className="hero-timeline-row">
                <span>Implementation</span>
                <span className="hero-timeline-pill">Active</span>
              </div>
              <div className="hero-timeline-row">
                <span>Report &amp; viva</span>
                <span className="hero-timeline-pill">Up next</span>
              </div>
            </div>
            <div className="hero-sidebar">
              <div className="hero-stat-card">
                <div className="hero-stat-label">This week</div>
                <div className="hero-stat-value">12 tasks</div>
              </div>
              <div className="hero-stat-card">
                <div className="hero-stat-label">Mentor replies</div>
                <div className="hero-stat-value">4 new</div>
              </div>
            </div>
          </div>
        </div>
        <div className="hero-grid">
          <div className="card card-feature">
            <div className="card-icon" aria-hidden="true">
              ◎
            </div>
            <h3>Track your phases</h3>
            <p>Synopsis, report and viva status in one simple dashboard.</p>
          </div>
          <div className="card card-feature">
            <div className="card-icon" aria-hidden="true">
              ✦
            </div>
            <h3>Ask your doubts</h3>
            <p>Post questions and get answers from mentors and peers.</p>
          </div>
          <div className="card card-feature">
            <div className="card-icon" aria-hidden="true">
              ◇
            </div>
            <h3>Showcase your work</h3>
            <p>Publish your project and get recognition from the community.</p>
          </div>
        </div>
      </div>
    </section>
  )
}

function LoginPage() {
  const navigate = useNavigate()
  const { login, user } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (user) navigate('/dashboard', { replace: true })
  }, [user, navigate])

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await login(email.trim(), password)
      navigate('/dashboard', { replace: true })
    } catch (err) {
      const msg = err.response?.data?.message || 'Could not sign in. Try again.'
      setError(msg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="auth-section">
      <h2>Welcome back</h2>
      <p className="auth-sub">Sign in to continue your project journey.</p>
      <form className="auth-form" onSubmit={handleSubmit}>
        {error ? (
          <div className="form-alert" role="alert">
            {error}
          </div>
        ) : null}
        <label>
          Email
          <input
            type="email"
            name="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
        </label>
        <label>
          Password
          <input
            type="password"
            name="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
          />
        </label>
        <button type="submit" className="primary-btn full-width" disabled={loading}>
          {loading ? 'Signing in…' : 'Login'}
        </button>
        <p className="auth-switch">
          No account? <Link to="/signup">Create one</Link>
        </p>
      </form>
    </section>
  )
}

function SignupPage() {
  const navigate = useNavigate()
  const { register, user } = useAuth()
  const [role, setRole] = useState('student')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [college, setCollege] = useState('')
  const [course, setCourse] = useState('')
  const [semester, setSemester] = useState('')
  const [rollNo, setRollNo] = useState('')
  const [expertise, setExpertise] = useState('')
  const [designation, setDesignation] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (user) navigate('/dashboard', { replace: true })
  }, [user, navigate])

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }
    // Same rule the server checks (synopsis 9.2: strong password rules)
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      setError('Password must be at least 8 characters and include a letter and a number.')
      return
    }
    const profile =
      role === 'student'
        ? { course: course.trim(), semester: semester.trim(), roll_no: rollNo.trim() }
        : { expertise: expertise.trim(), designation: designation.trim() }
    setLoading(true)
    try {
      await register({
        name: name.trim(),
        email: email.trim(),
        password,
        role,
        college_name: college.trim() || undefined,
        ...profile,
      })
      navigate('/dashboard', { replace: true })
    } catch (err) {
      const msg = err.response?.data?.message || 'Could not create account. Try again.'
      setError(msg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="auth-section">
      <h2>Create your account</h2>
      <p className="auth-sub">Join as a student to track your project, or as a mentor to guide students.</p>
      <form className="auth-form" onSubmit={handleSubmit}>
        {error ? (
          <div className="form-alert" role="alert">
            {error}
          </div>
        ) : null}
        <fieldset className="role-toggle">
          <legend>I am a</legend>
          {['student', 'mentor'].map((option) => (
            <label key={option} className="role-option">
              <input
                type="radio"
                name="role"
                value={option}
                checked={role === option}
                onChange={() => setRole(option)}
              />
              {option === 'student' ? 'Student' : 'Mentor'}
            </label>
          ))}
        </fieldset>
        <label>
          Full name
          <input
            type="text"
            name="name"
            autoComplete="name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your name"
          />
        </label>
        <label>
          Email
          <input
            type="email"
            name="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
        </label>
        <label>
          College <span className="optional">optional</span>
          <input
            type="text"
            name="college"
            value={college}
            onChange={(e) => setCollege(e.target.value)}
            placeholder="Your college name"
          />
        </label>
        {role === 'student' ? (
          <>
            <div className="form-row">
              <label>
                Course <span className="optional">optional</span>
                <input
                  type="text"
                  name="course"
                  value={course}
                  onChange={(e) => setCourse(e.target.value)}
                  placeholder="MCA / BCA / B.Tech"
                />
              </label>
              <label>
                Semester <span className="optional">optional</span>
                <input
                  type="text"
                  name="semester"
                  value={semester}
                  onChange={(e) => setSemester(e.target.value)}
                  placeholder="e.g. 4"
                />
              </label>
            </div>
            <label>
              Roll number <span className="optional">optional</span>
              <input
                type="text"
                name="roll_no"
                value={rollNo}
                onChange={(e) => setRollNo(e.target.value)}
                placeholder="Your college roll number"
              />
            </label>
          </>
        ) : (
          <>
            <label>
              Expertise <span className="optional">optional</span>
              <input
                type="text"
                name="expertise"
                value={expertise}
                onChange={(e) => setExpertise(e.target.value)}
                placeholder="e.g. Web Development, Databases"
              />
            </label>
            <label>
              Designation <span className="optional">optional</span>
              <input
                type="text"
                name="designation"
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                placeholder="e.g. Assistant Professor"
              />
            </label>
          </>
        )}
        <label>
          Password
          <input
            type="password"
            name="password"
            autoComplete="new-password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="8+ characters, with a letter and a number"
          />
        </label>
        <label>
          Re-enter password
          <input
            type="password"
            name="confirmPassword"
            autoComplete="new-password"
            required
            minLength={8}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Same as above"
          />
        </label>
        <button type="submit" className="primary-btn full-width" disabled={loading}>
          {loading ? 'Creating account…' : 'Create account'}
        </button>
        <p className="auth-switch">
          Already registered? <Link to="/login">Sign in</Link>
        </p>
      </form>
    </section>
  )
}

function DashboardPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [projects, setProjects] = useState([])
  const [loading, setLoading] = useState(true)
  const [fetchError, setFetchError] = useState('')

  useEffect(() => {
    if (!user) navigate('/login', { replace: true })
  }, [user, navigate])

  useEffect(() => {
    if (!user) return
    let cancelled = false
    ;(async () => {
      setLoading(true)
      setFetchError('')
      try {
        const { data } = await api.get('/projects')
        if (!cancelled) setProjects(Array.isArray(data) ? data : [])
      } catch {
        if (!cancelled) setFetchError('Could not load projects. Is the API running?')
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [user])

  if (!user) return null

  return (
    <section className="dashboard-section">
      <div className="dashboard-header">
        <div>
          <p className="dashboard-eyebrow">{ROLE_LABELS[user.role] || 'Student'} dashboard</p>
          <h2>Hi, {user.name?.split(' ')[0] || 'there'}</h2>
          <p className="dashboard-sub">Your project progress and recent activity.</p>
        </div>
        {user.college_name ? (
          <div className="dashboard-badge">
            <span className="dashboard-badge-label">College</span>
            <span className="dashboard-badge-value">{user.college_name}</span>
          </div>
        ) : null}
      </div>

      {user.role === 'student' ? (
        <>
          <h3 className="section-title">Phases</h3>
          <div className="progress-grid">
            <div className="progress-card">
              <div className="progress-ring" data-status="pending" />
              <h3>Synopsis</h3>
              <p>Status: Not submitted</p>
            </div>
            <div className="progress-card">
              <div className="progress-ring" data-status="pending" />
              <h3>Project report</h3>
              <p>Status: Not submitted</p>
            </div>
            <div className="progress-card">
              <div className="progress-ring" data-status="scheduled" />
              <h3>Viva</h3>
              <p>Status: Not scheduled</p>
            </div>
          </div>
        </>
      ) : null}

      <h3 className="section-title">Projects from the feed</h3>
      {loading ? (
        <div className="project-skeleton-list" aria-busy="true">
          <div className="project-skeleton" />
          <div className="project-skeleton" />
        </div>
      ) : fetchError ? (
        <div className="form-alert" role="alert">
          {fetchError}
        </div>
      ) : projects.length === 0 ? (
        <div className="empty-state">
          <p>No projects listed yet. When your mentor adds work to the feed, it will show up here.</p>
        </div>
      ) : (
        <ul className="project-list">
          {projects.map((p) => (
            <li key={p.project_id} className="project-card">
              <div className="project-card-top">
                <span className="project-cat">{p.domain || 'Project'}</span>
                <span className="project-id">#{p.project_id}</span>
              </div>
              <h4 className="project-title">{p.title}</h4>
              {p.description ? <p className="project-desc">{p.description}</p> : null}
            </li>
          ))}
        </ul>
      )}

      <h3 className="section-title">Recent Q&amp;A</h3>
      <div className="empty-state subtle">
        <p>Q&amp;A threads will appear here once the feature is connected.</p>
      </div>
    </section>
  )
}

function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/dashboard" element={<DashboardPage />} />
      </Routes>
    </Layout>
  )
}

export default App
