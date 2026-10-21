import { useEffect, useState } from 'react'
import { api } from '../api'
import { fileUrl } from '../constants'

export default function RepositoryPage() {
  const [domain, setDomain] = useState('')
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [data, setData] = useState(undefined)
  const [samples, setSamples] = useState([])
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    const params = new URLSearchParams()
    if (domain) params.set('domain', domain)
    if (query) params.set('search', query)
    ;(async () => {
      try {
        const res = await api.get(`/projects/showcase?${params}`)
        if (!cancelled) {
          setData({ projects: res.data.projects || [], domains: res.data.domains || [] })
          setError('')
        }
      } catch {
        if (!cancelled) setError('Could not load the repository. Is the API running?')
      }
    })()
    return () => {
      cancelled = true
    }
  }, [domain, query])

  // Sample project documents uploaded by mentors (resources of type "project")
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const res = await api.get('/resources?type=project')
        if (!cancelled) setSamples(res.data.resources || [])
      } catch {
        // The showcase still works without the sample documents
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <section className="dashboard-section">
      <div className="dashboard-header">
        <div>
          <p className="dashboard-eyebrow">Project repository</p>
          <h2>Best completed projects</h2>
          <p className="dashboard-sub">
            Projects that finished all five stages. Use them as references for scope, design and reports, not as
            ready-made projects.
          </p>
        </div>
      </div>

      <div className="filters">
        <label className="inline-label">
          Domain
          <select value={domain} onChange={(e) => setDomain(e.target.value)}>
            <option value="">All domains</option>
            {(data?.domains || []).map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </label>
        <form
          className="search-form"
          role="search"
          onSubmit={(e) => {
            e.preventDefault()
            setQuery(search.trim())
          }}
        >
          <input
            type="search"
            aria-label="Search projects"
            placeholder="Search by title or technology"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <button type="submit" className="secondary-btn">
            Search
          </button>
        </form>
      </div>

      {error ? (
        <div className="form-alert" role="alert">
          {error}
        </div>
      ) : data === undefined ? (
        <div className="project-skeleton" aria-busy="true" />
      ) : data.projects.length === 0 ? (
        <div className="empty-state">
          <p>No completed projects match yet.</p>
        </div>
      ) : (
        <ul className="showcase-grid">
          {data.projects.map((p) => (
            <li key={p.project_id} className="project-card">
              <span className="project-cat">{p.domain || 'Project'}</span>
              <h4 className="project-title">{p.title}</h4>
              {p.description ? <p className="project-desc">{p.description}</p> : null}
              <p className="meta">
                {p.student_name}
                {p.course ? ` (${p.course})` : ''}
                {p.mentor_name ? ` · Mentor: ${p.mentor_name}` : ''}
              </p>
            </li>
          ))}
        </ul>
      )}

      {samples.length ? (
        <>
          <h3 className="section-title">Sample project documents</h3>
          <ul className="project-list">
            {samples.map((r) => (
              <li key={r.resource_id} className="project-card">
                <h4 className="project-title">
                  {r.url ? (
                    <a href={fileUrl(r.url)} target="_blank" rel="noopener noreferrer">
                      {r.title}
                    </a>
                  ) : (
                    r.title
                  )}
                </h4>
                <p className="meta">Added by {r.uploaded_by_name || 'a mentor'}</p>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </section>
  )
}
