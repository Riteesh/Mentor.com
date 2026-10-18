import { useEffect, useState } from 'react'
import { api } from '../api'

const STAGES = ['Topic', 'Synopsis', 'Development', 'Report', 'Viva']

const STAGE_HINTS = {
  Topic: 'Choose and describe your project topic',
  Synopsis: 'Prepare the synopsis for approval',
  Development: 'Build and test the project',
  Report: 'Write the project report',
  Viva: 'Prepare for the viva-voce',
}

// The stage being worked on: the first one that is not yet approved
function currentStage(stages) {
  return STAGES.find((name) => stages.find((s) => s.stage === name)?.status !== 'Approved') || null
}

function statusKey(status) {
  return status.toLowerCase().replace(' ', '-')
}

function CreateProjectForm({ onCreated }) {
  const [title, setTitle] = useState('')
  const [domain, setDomain] = useState('')
  const [description, setDescription] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setSaving(true)
    try {
      const { data } = await api.post('/projects', {
        title: title.trim(),
        domain: domain.trim() || undefined,
        description: description.trim() || undefined,
      })
      onCreated(data.project)
    } catch (err) {
      setError(err.response?.data?.message || 'Could not create the project. Try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="tracker-card">
      <h3 className="tracker-title">Start your project</h3>
      <p className="tracker-sub">Add your project details. You will then move through the 5 stages, from Topic to Viva.</p>
      <form className="auth-form" onSubmit={handleSubmit}>
        {error ? (
          <div className="form-alert" role="alert">
            {error}
          </div>
        ) : null}
        <label>
          Project title
          <input
            type="text"
            name="title"
            required
            minLength={3}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Online Library Management System"
          />
        </label>
        <label>
          Domain <span className="optional">optional</span>
          <input
            type="text"
            name="domain"
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            placeholder="e.g. Web Development"
          />
        </label>
        <label>
          Short description <span className="optional">optional</span>
          <textarea
            name="description"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What will your project do?"
          />
        </label>
        <button type="submit" className="primary-btn" disabled={saving}>
          {saving ? 'Creating…' : 'Create project'}
        </button>
      </form>
    </div>
  )
}

export default function ProjectTracker() {
  // undefined = still loading, null = no project yet
  const [project, setProject] = useState(undefined)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState('')

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const { data } = await api.get('/projects/mine')
        if (!cancelled) setProject(data.project)
      } catch {
        if (!cancelled) setError('Could not load your project. Is the API running?')
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  async function submitStage(stage) {
    setError('')
    setSubmitting(stage)
    try {
      const { data } = await api.post(`/projects/${project.project_id}/stages/${stage}/submit`)
      setProject(data.project)
    } catch (err) {
      setError(err.response?.data?.message || 'Could not submit the stage. Try again.')
    } finally {
      setSubmitting('')
    }
  }

  if (error && project === undefined) {
    return (
      <div className="form-alert" role="alert">
        {error}
      </div>
    )
  }
  if (project === undefined) {
    return <div className="project-skeleton" aria-busy="true" />
  }
  if (project === null) {
    return <CreateProjectForm onCreated={setProject} />
  }

  const active = currentStage(project.stages)

  return (
    <div className="tracker-card">
      <div className="tracker-head">
        <div>
          <span className="project-cat">{project.domain || 'Project'}</span>
          <h3 className="tracker-title">{project.title}</h3>
          <p className="tracker-sub">
            Mentor: {project.mentor_name || 'not assigned yet'} · Status: <strong>{project.status}</strong>
          </p>
        </div>
        <div className="tracker-percent" aria-label={`${project.progress_percent}% complete`}>
          {project.progress_percent}%
        </div>
      </div>
      <div className="progress-bar" role="progressbar" aria-valuenow={project.progress_percent} aria-valuemin={0} aria-valuemax={100}>
        <span style={{ width: `${project.progress_percent}%` }} />
      </div>

      {error ? (
        <div className="form-alert" role="alert">
          {error}
        </div>
      ) : null}

      <ol className="stage-grid">
        {project.stages.map((s) => {
          const canSubmit = s.stage === active && (s.status === 'In Progress' || s.status === 'Revision')
          return (
            <li key={s.stage} className="progress-card" data-current={s.stage === active || undefined}>
              <div className="stage-top">
                <div className="progress-ring" data-status={statusKey(s.status)} />
                <span className="stage-status">{s.status}</span>
              </div>
              <h3>{s.stage}</h3>
              <p>{STAGE_HINTS[s.stage]}</p>
              {s.remarks ? <p className="stage-remarks">Mentor: “{s.remarks}”</p> : null}
              {canSubmit ? (
                <button
                  type="button"
                  className="primary-btn stage-btn"
                  disabled={submitting === s.stage}
                  onClick={() => submitStage(s.stage)}
                >
                  {submitting === s.stage ? 'Submitting…' : s.status === 'Revision' ? 'Resubmit' : 'Submit for review'}
                </button>
              ) : null}
            </li>
          )
        })}
      </ol>
    </div>
  )
}
