import { useEffect, useState } from 'react'
import { api } from '../api'
import { useAuth } from '../auth'
import { RESOURCE_TYPES, STAGES, fileUrl, formatDate } from '../constants'

function AddResourceForm({ onAdded, onCancel }) {
  const [title, setTitle] = useState('')
  const [type, setType] = useState('article')
  const [stage, setStage] = useState('')
  const [url, setUrl] = useState('')
  const [file, setFile] = useState(null)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setSaving(true)
    try {
      let body
      if (file) {
        // Files are sent as multipart form data; links as plain JSON
        body = new FormData()
        body.append('title', title.trim())
        body.append('resource_type', type)
        if (stage) body.append('stage', stage)
        body.append('file', file)
      } else {
        body = { title: title.trim(), resource_type: type, stage: stage || undefined, url: url.trim() }
      }
      const { data } = await api.post('/resources', body)
      onAdded(data.resource)
    } catch (err) {
      setError(err.response?.data?.message || 'Could not add the resource. Try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="tracker-card auth-form" onSubmit={handleSubmit}>
      <h3 className="tracker-title">Add a resource</h3>
      {error ? (
        <div className="form-alert" role="alert">
          {error}
        </div>
      ) : null}
      <label>
        Title
        <input type="text" required minLength={3} value={title} onChange={(e) => setTitle(e.target.value)} />
      </label>
      <div className="form-row">
        <label>
          Type
          <select value={type} onChange={(e) => setType(e.target.value)}>
            {RESOURCE_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <label>
          Project stage <span className="optional">optional</span>
          <select value={stage} onChange={(e) => setStage(e.target.value)}>
            <option value="">Any stage</option>
            {STAGES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label>
        Link
        <input
          type="url"
          value={url}
          disabled={Boolean(file)}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://…"
        />
      </label>
      <label>
        Or upload a file <span className="optional">PDF, Word, PowerPoint, ZIP or TXT, up to 10 MB</span>
        <input
          type="file"
          accept=".pdf,.doc,.docx,.ppt,.pptx,.zip,.txt"
          onChange={(e) => setFile(e.target.files[0] || null)}
        />
      </label>
      <div className="review-actions">
        <button type="submit" className="primary-btn" disabled={saving}>
          {saving ? 'Saving…' : 'Add resource'}
        </button>
        <button type="button" className="secondary-btn" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  )
}

export default function ResourcesPage() {
  const { user } = useAuth()
  const [stage, setStage] = useState('')
  const [type, setType] = useState('')
  const [resources, setResources] = useState(undefined)
  const [error, setError] = useState('')
  const [adding, setAdding] = useState(false)
  const [reload, setReload] = useState(0)
  const canManage = user.role === 'mentor' || user.role === 'admin'

  useEffect(() => {
    let cancelled = false
    const params = new URLSearchParams()
    if (stage) params.set('stage', stage)
    if (type) params.set('type', type)
    ;(async () => {
      try {
        const { data } = await api.get(`/resources?${params}`)
        if (!cancelled) {
          setResources(data.resources || [])
          setError('')
        }
      } catch {
        if (!cancelled) setError('Could not load resources. Is the API running?')
      }
    })()
    return () => {
      cancelled = true
    }
  }, [stage, type, reload])

  async function remove(resource) {
    if (!window.confirm(`Remove "${resource.title}"?`)) return
    try {
      await api.delete(`/resources/${resource.resource_id}`)
      setResources((list) => list.filter((r) => r.resource_id !== resource.resource_id))
    } catch (err) {
      setError(err.response?.data?.message || 'Could not remove the resource.')
    }
  }

  return (
    <section className="dashboard-section">
      <div className="dashboard-header">
        <div>
          <p className="dashboard-eyebrow">Learning resources</p>
          <h2>Guides for every stage</h2>
          <p className="dashboard-sub">Articles, videos, documents and sample projects, organised by project stage.</p>
        </div>
        {canManage && !adding ? (
          <button type="button" className="primary-btn" onClick={() => setAdding(true)}>
            Add resource
          </button>
        ) : null}
      </div>

      {adding ? (
        <AddResourceForm
          onAdded={() => {
            setAdding(false)
            setReload((n) => n + 1)
          }}
          onCancel={() => setAdding(false)}
        />
      ) : null}

      <div className="filters">
        <label className="inline-label">
          Stage
          <select value={stage} onChange={(e) => setStage(e.target.value)}>
            <option value="">All stages</option>
            {STAGES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <label className="inline-label">
          Type
          <select value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">All types</option>
            {RESOURCE_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>
      </div>

      {error ? (
        <div className="form-alert" role="alert">
          {error}
        </div>
      ) : null}
      {resources === undefined ? (
        <div className="project-skeleton" aria-busy="true" />
      ) : resources.length === 0 ? (
        <div className="empty-state">
          <p>No resources match these filters yet.</p>
        </div>
      ) : (
        <ul className="project-list">
          {resources.map((r) => (
            <li key={r.resource_id} className="project-card resource-item">
              <div className="project-card-top">
                <span className="tag">{r.resource_type}</span>
                {r.stage ? <span className="tag tag-stage">{r.stage}</span> : null}
              </div>
              <h4 className="project-title">
                {r.url ? (
                  <a href={fileUrl(r.url)} target="_blank" rel="noopener noreferrer">
                    {r.title}
                  </a>
                ) : (
                  r.title
                )}
              </h4>
              <p className="meta">
                Added by {r.uploaded_by_name || 'a mentor'} · {formatDate(r.created_at)}
                {r.url && r.url.startsWith('/uploads/') ? ' · uploaded file' : ''}
              </p>
              {user.role === 'admin' || r.uploaded_by === user.user_id ? (
                <button type="button" className="link-btn danger" onClick={() => remove(r)}>
                  Remove
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
