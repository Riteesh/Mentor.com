import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { useAuth } from '../auth'
import { ROLE_LABELS, currentStage } from '../constants'
import ProjectTracker from '../components/ProjectTracker'
import MentorReviews from '../components/MentorReviews'
import AssignMentors from '../components/AssignMentors'
import UserList from '../components/UserList'
import {
  BestProjects,
  MyNotifications,
  RecentQuestions,
  StageResources,
  StatCards,
} from '../components/DashboardWidgets'

// Student Dashboard (synopsis 8.1): project status, resources for the current stage, Q&A and best projects
function StudentHome() {
  const [project, setProject] = useState(null)
  const stage = project ? currentStage(project.stages) : null

  return (
    <>
      <h3 className="section-title">My project</h3>
      <ProjectTracker onProjectChange={setProject} />
      <div className="home-grid">
        <div>
          <h3 className="section-title">{stage ? `Resources for the ${stage} stage` : 'Learning resources'}</h3>
          <StageResources stage={stage} />
        </div>
        <div>
          <h3 className="section-title">Recent Q&amp;A</h3>
          <RecentQuestions />
        </div>
      </div>
      <h3 className="section-title">Notifications</h3>
      <MyNotifications />
      <h3 className="section-title">Best projects</h3>
      <BestProjects />
    </>
  )
}

// Mentor Dashboard: assigned students, reviews waiting and unanswered questions
function MentorHome() {
  const [projects, setProjects] = useState([])
  const waiting = projects.filter((p) => p.stages.some((s) => s.status === 'Submitted')).length
  const completed = projects.filter((p) => p.status === 'Project Completed').length

  return (
    <>
      <StatCards
        stats={[
          ['Students assigned', projects.length],
          ['Reviews waiting', waiting, waiting ? 'Shown first below' : null],
          ['Projects completed', completed],
        ]}
      />
      <h3 className="section-title">My students</h3>
      <MentorReviews onProjectsChange={setProjects} />
      <div className="home-grid">
        <div>
          <h3 className="section-title">Unanswered questions</h3>
          <RecentQuestions unansweredOnly />
        </div>
        <div>
          <h3 className="section-title">Notifications</h3>
          <MyNotifications />
        </div>
      </div>
      <p className="quick-links">
        <Link to="/resources">Add a learning resource</Link> · <Link to="/reports">Open reports</Link>
      </p>
    </>
  )
}

// Admin Module: platform totals, mentor assignment and user management
function AdminHome() {
  const [summary, setSummary] = useState(null)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const { data } = await api.get('/reports/summary')
        if (!cancelled) setSummary(data)
      } catch {
        if (!cancelled) setSummary(null)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const projectTotal = summary?.projects ? Object.values(summary.projects).reduce((a, b) => a + b, 0) : undefined

  return (
    <>
      <StatCards
        stats={[
          ['Students', summary?.users?.student ?? 0],
          ['Mentors', summary?.users?.mentor ?? 0],
          ['Projects', projectTotal],
          ['Completed', summary?.projects?.['Project Completed'] ?? 0],
          ['Unanswered questions', summary?.questions?.unanswered],
          ['Resources', summary?.resources],
        ]}
      />
      <AssignMentors />
      <UserList />
      <p className="quick-links">
        <Link to="/resources">Manage resources</Link> · <Link to="/reports">Open reports</Link>
      </p>
    </>
  )
}

export default function DashboardPage() {
  const { user } = useAuth()

  return (
    <section className="dashboard-section">
      <div className="dashboard-header">
        <div>
          <p className="dashboard-eyebrow">{ROLE_LABELS[user.role] || 'Student'} dashboard</p>
          <h2>Hi, {user.name?.split(' ')[0] || 'there'}</h2>
          <p className="dashboard-sub">
            {user.role === 'student'
              ? 'Your project progress and what to do next.'
              : user.role === 'mentor'
                ? 'Your students, reviews waiting and open doubts.'
                : 'Platform overview, mentor assignment and users.'}
          </p>
        </div>
        {user.college_name ? (
          <div className="dashboard-badge">
            <span className="dashboard-badge-label">College</span>
            <span className="dashboard-badge-value">{user.college_name}</span>
          </div>
        ) : null}
      </div>
      {user.role === 'student' ? <StudentHome /> : null}
      {user.role === 'mentor' ? <MentorHome /> : null}
      {user.role === 'admin' ? <AdminHome /> : null}
    </section>
  )
}
