import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { fileUrl, formatDate } from '../constants'

// Loads a list from the API once (or when `path` changes); undefined while loading, null on error
function useList(path, key) {
  const [items, setItems] = useState(undefined)
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const { data } = await api.get(path)
        if (!cancelled) setItems(data[key] || [])
      } catch {
        if (!cancelled) setItems(null)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [path, key])
  return items
}

function ListState({ items, empty, children }) {
  if (items === undefined) return <div className="project-skeleton small" aria-busy="true" />
  if (items === null) return <p className="meta">Could not load this section.</p>
  if (!items.length) return <div className="empty-state subtle">{empty}</div>
  return children
}

export function StatCards({ stats }) {
  return (
    <ul className="stat-grid">
      {stats.map(([label, value, hint]) => (
        <li key={label} className="stat-card">
          <span className="stat-value">{value ?? '–'}</span>
          <span className="stat-label">{label}</span>
          {hint ? <span className="stat-hint">{hint}</span> : null}
        </li>
      ))}
    </ul>
  )
}

export function StageResources({ stage }) {
  const items = useList(stage ? `/resources?stage=${encodeURIComponent(stage)}` : '/resources', 'resources')
  return (
    <div className="widget">
      <ListState items={items} empty={<p>No resources for this stage yet.</p>}>
        <ul className="widget-list">
          {(items || []).slice(0, 4).map((r) => (
            <li key={r.resource_id}>
              {r.url ? (
                <a href={fileUrl(r.url)} target="_blank" rel="noopener noreferrer">
                  {r.title}
                </a>
              ) : (
                r.title
              )}
              <span className="tag">{r.resource_type}</span>
            </li>
          ))}
        </ul>
      </ListState>
      <Link to="/resources" className="widget-more">
        All resources →
      </Link>
    </div>
  )
}

export function RecentQuestions({ unansweredOnly = false }) {
  const items = useList(unansweredOnly ? '/questions?unanswered=1&limit=5' : '/questions?limit=4', 'questions')
  return (
    <div className="widget">
      <ListState items={items} empty={<p>{unansweredOnly ? 'Every question has an answer.' : 'No questions yet.'}</p>}>
        <ul className="widget-list">
          {(items || []).map((q) => (
            <li key={q.question_id}>
              <Link to={`/qa/${q.question_id}`}>{q.title}</Link>
              <span className="meta">
                {q.asked_by} ·{' '}
                {q.answer_count ? `${q.answer_count} answer${q.answer_count === 1 ? '' : 's'}` : 'unanswered'}
              </span>
            </li>
          ))}
        </ul>
      </ListState>
      <Link to="/qa" className="widget-more">
        Go to Q&amp;A →
      </Link>
    </div>
  )
}

export function BestProjects() {
  const items = useList('/projects/showcase', 'projects')
  return (
    <div className="widget">
      <ListState items={items} empty={<p>No completed projects yet.</p>}>
        <ul className="showcase-grid">
          {(items || []).slice(0, 3).map((p) => (
            <li key={p.project_id} className="project-card">
              <span className="project-cat">{p.domain || 'Project'}</span>
              <h4 className="project-title">{p.title}</h4>
              <p className="meta">{p.student_name}</p>
            </li>
          ))}
        </ul>
      </ListState>
      <Link to="/repository" className="widget-more">
        See all completed projects →
      </Link>
    </div>
  )
}

export function MyNotifications() {
  const items = useList('/notifications', 'notifications')
  return (
    <div className="widget">
      <ListState items={items} empty={<p>No notifications yet.</p>}>
        <ul className="widget-list">
          {(items || []).slice(0, 4).map((n) => (
            <li key={n.notification_id} data-unread={!n.is_read || undefined}>
              <span>{n.message}</span>
              <span className="meta">{formatDate(n.created_at)}</span>
            </li>
          ))}
        </ul>
      </ListState>
    </div>
  )
}
