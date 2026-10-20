import { useEffect, useState } from 'react'
import { api } from '../api'

export default function AssignMentors() {
  const [projects, setProjects] = useState(undefined)
  const [mentors, setMentors] = useState([])
  const [choice, setChoice] = useState({})
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const [projectRes, mentorRes] = await Promise.all([api.get('/projects/all'), api.get('/mentors')])
        if (!cancelled) {
          setProjects(projectRes.data.projects)
          setMentors(mentorRes.data.mentors)
        }
      } catch {
        if (!cancelled) setError('Could not load projects. Is the API running?')
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  // The mentor picked in the dropdown, falling back to the one already assigned
  function selectedFor(project) {
    return choice[project.project_id] ?? (project.mentor_id ? String(project.mentor_id) : '')
  }

  async function assign(project) {
    const mentorId = selectedFor(project)
    if (!mentorId) return
    setError('')
    setMessage('')
    try {
      const { data } = await api.patch(`/projects/${project.project_id}/mentor`, { mentor_id: Number(mentorId) })
      setProjects((list) =>
        list.map((p) => (p.project_id === project.project_id ? { ...p, ...data.project } : p)),
      )
      setMessage(`${data.project.mentor_name} is now the mentor for "${project.title}".`)
    } catch (err) {
      setError(err.response?.data?.message || 'Could not assign the mentor. Try again.')
    }
  }

  if (projects === undefined && !error) return <div className="project-skeleton" aria-busy="true" />

  return (
    <div className="tracker-card">
      <h3 className="tracker-title">Assign mentors</h3>
      <p className="tracker-sub">Every project needs a mentor before its stages can be reviewed.</p>
      {error ? (
        <div className="form-alert" role="alert">
          {error}
        </div>
      ) : null}
      {message ? (
        <div className="form-success" role="status">
          {message}
        </div>
      ) : null}
      <table className="assign-table">
        <thead>
          <tr>
            <th>Project</th>
            <th>Student</th>
            <th>Mentor</th>
            <th aria-label="Action" />
          </tr>
        </thead>
        <tbody>
          {(projects || []).map((p) => {
            const selected = selectedFor(p)
            const unchanged = selected === String(p.mentor_id ?? '')
            return (
              <tr key={p.project_id} data-unassigned={!p.mentor_id || undefined}>
                <td>{p.title}</td>
                <td>{p.student_name}</td>
                <td>
                  <select
                    aria-label={`Mentor for ${p.title}`}
                    value={selected}
                    onChange={(e) => setChoice((c) => ({ ...c, [p.project_id]: e.target.value }))}
                  >
                    <option value="">Not assigned</option>
                    {mentors.map((m) => (
                      <option key={m.mentor_id} value={m.mentor_id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </td>
                <td>
                  <button
                    type="button"
                    className="secondary-btn"
                    disabled={!selected || unchanged}
                    onClick={() => assign(p)}
                  >
                    Save
                  </button>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
