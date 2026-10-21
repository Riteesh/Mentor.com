import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../api'
import { useAuth } from '../auth'
import { formatDate } from '../constants'

const FILTERS = [
  { key: 'all', label: 'All questions' },
  { key: 'unanswered', label: 'Unanswered' },
  { key: 'mine', label: 'My questions', studentOnly: true },
]

function AskForm({ onCancel }) {
  const navigate = useNavigate()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setSaving(true)
    try {
      const { data } = await api.post('/questions', { title: title.trim(), description: description.trim() })
      navigate(`/qa/${data.question.question_id}`)
    } catch (err) {
      setError(err.response?.data?.message || 'Could not post your question. Try again.')
      setSaving(false)
    }
  }

  return (
    <form className="tracker-card auth-form" onSubmit={handleSubmit}>
      <h3 className="tracker-title">Ask a question</h3>
      {error ? (
        <div className="form-alert" role="alert">
          {error}
        </div>
      ) : null}
      <label>
        Question title
        <input
          type="text"
          required
          minLength={5}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. How do I connect React to my Express API?"
        />
      </label>
      <label>
        Details
        <textarea
          rows={4}
          required
          minLength={10}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Explain what you tried and where you are stuck"
        />
      </label>
      <div className="review-actions">
        <button type="submit" className="primary-btn" disabled={saving}>
          {saving ? 'Posting…' : 'Post question'}
        </button>
        <button type="button" className="secondary-btn" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  )
}

export default function QuestionsPage() {
  const { user } = useAuth()
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [questions, setQuestions] = useState(undefined)
  const [error, setError] = useState('')
  const [asking, setAsking] = useState(false)

  useEffect(() => {
    let cancelled = false
    const params = new URLSearchParams()
    if (query) params.set('search', query)
    if (filter === 'unanswered') params.set('unanswered', '1')
    if (filter === 'mine') params.set('mine', '1')
    ;(async () => {
      try {
        const { data } = await api.get(`/questions?${params}`)
        if (!cancelled) {
          setQuestions(data.questions || [])
          setError('')
        }
      } catch {
        if (!cancelled) setError('Could not load questions. Is the API running?')
      }
    })()
    return () => {
      cancelled = true
    }
  }, [filter, query])

  return (
    <section className="dashboard-section">
      <div className="dashboard-header">
        <div>
          <p className="dashboard-eyebrow">Q&amp;A forum</p>
          <h2>Questions &amp; answers</h2>
          <p className="dashboard-sub">Ask project doubts and learn from answers given by mentors and other students.</p>
        </div>
        {user.role === 'student' && !asking ? (
          <button type="button" className="primary-btn" onClick={() => setAsking(true)}>
            Ask a question
          </button>
        ) : null}
      </div>

      {asking ? <AskForm onCancel={() => setAsking(false)} /> : null}

      <div className="filters">
        <div className="filter-tabs" role="tablist" aria-label="Filter questions">
          {FILTERS.filter((f) => !f.studentOnly || user.role === 'student').map((f) => (
            <button
              key={f.key}
              type="button"
              role="tab"
              aria-selected={filter === f.key}
              className="filter-tab"
              onClick={() => setFilter(f.key)}
            >
              {f.label}
            </button>
          ))}
        </div>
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
            aria-label="Search questions"
            placeholder="Search questions"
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
      ) : questions === undefined ? (
        <div className="project-skeleton" aria-busy="true" />
      ) : questions.length === 0 ? (
        <div className="empty-state">
          <p>No questions found.</p>
        </div>
      ) : (
        <ul className="project-list">
          {questions.map((q) => (
            <li key={q.question_id} className="project-card">
              <div className="project-card-top">
                <span className="project-cat">{q.asked_by}</span>
                <span className="answer-count" data-none={q.answer_count === 0 || undefined}>
                  {q.answer_count === 0 ? 'Unanswered' : `${q.answer_count} answer${q.answer_count === 1 ? '' : 's'}`}
                </span>
              </div>
              <h4 className="project-title">
                <Link to={`/qa/${q.question_id}`}>{q.title}</Link>
              </h4>
              <p className="project-desc">{q.description}</p>
              <p className="meta">{formatDate(q.created_at)}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
