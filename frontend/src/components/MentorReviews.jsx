import { useEffect, useState } from 'react'
import { api } from '../api'
import { statusKey } from '../constants'

function ReviewForm({ project, stage, onReviewed }) {
  const [remarks, setRemarks] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState('')

  async function send(decision) {
    setError('')
    setSaving(decision)
    try {
      const { data } = await api.post(`/projects/${project.project_id}/stages/${stage}/review`, {
        decision,
        remarks: remarks.trim() || undefined,
      })
      onReviewed(data.project)
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save the review. Try again.')
    } finally {
      setSaving('')
    }
  }

  return (
    <div className="review-form">
      <p className="review-title">
        <strong>{stage}</strong> was submitted and is waiting for your review.
      </p>
      {error ? (
        <div className="form-alert" role="alert">
          {error}
        </div>
      ) : null}
      <label className="review-label">
        Remarks for the student
        <textarea
          rows={2}
          value={remarks}
          onChange={(e) => setRemarks(e.target.value)}
          placeholder="Required when asking for changes"
        />
      </label>
      <div className="review-actions">
        <button type="button" className="primary-btn" disabled={!!saving} onClick={() => send('approve')}>
          {saving === 'approve' ? 'Approving…' : 'Approve'}
        </button>
        <button type="button" className="secondary-btn" disabled={!!saving} onClick={() => send('revision')}>
          {saving === 'revision' ? 'Sending…' : 'Ask for changes'}
        </button>
      </div>
    </div>
  )
}

// onProjectsChange lets the dashboard show counts such as reviews waiting
export default function MentorReviews({ onProjectsChange }) {
  // undefined = still loading
  const [projects, setProjects] = useState(undefined)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const { data } = await api.get('/projects/assigned')
        if (!cancelled) setProjects(data.projects)
      } catch {
        if (!cancelled) setError('Could not load your students. Is the API running?')
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (projects !== undefined && onProjectsChange) onProjectsChange(projects)
  }, [projects, onProjectsChange])

  // After a review, swap in the updated project (keeping the student details from the list)
  function replaceProject(updated) {
    setProjects((list) =>
      list.map((p) => (p.project_id === updated.project_id ? { ...p, ...updated } : p)),
    )
  }

  if (error) {
    return (
      <div className="form-alert" role="alert">
        {error}
      </div>
    )
  }
  if (projects === undefined) return <div className="project-skeleton" aria-busy="true" />
  if (!projects.length) {
    return (
      <div className="empty-state">
        <p>No students are assigned to you yet. The admin assigns mentors to projects.</p>
      </div>
    )
  }

  // Projects waiting for a review come first
  const sorted = [...projects].sort(
    (a, b) =>
      Number(b.stages.some((s) => s.status === 'Submitted')) -
      Number(a.stages.some((s) => s.status === 'Submitted')),
  )

  return (
    <ul className="review-list">
      {sorted.map((p) => {
        const waiting = p.stages.find((s) => s.status === 'Submitted')
        return (
          <li key={p.project_id} className="tracker-card">
            <div className="tracker-head">
              <div>
                <span className="project-cat">{p.domain || 'Project'}</span>
                <h3 className="tracker-title">{p.title}</h3>
                <p className="tracker-sub">
                  {p.student_name}
                  {p.roll_no ? ` (${p.roll_no})` : ''} · Status: <strong>{p.status}</strong>
                </p>
              </div>
              <div className="tracker-percent">{p.progress_percent}%</div>
            </div>
            <div className="stage-pills">
              {p.stages.map((s) => (
                <span key={s.stage} className="stage-pill" data-status={statusKey(s.status)}>
                  {s.stage}: {s.status}
                </span>
              ))}
            </div>
            {waiting ? (
              <ReviewForm project={p} stage={waiting.stage} onReviewed={replaceProject} />
            ) : null}
          </li>
        )
      })}
    </ul>
  )
}
