import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api'
import { ROLE_LABELS, formatDate } from '../constants'

export default function QuestionPage() {
  const { id } = useParams()
  const [question, setQuestion] = useState(undefined)
  const [error, setError] = useState('')
  const [answer, setAnswer] = useState('')
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const { data } = await api.get(`/questions/${id}`)
        if (!cancelled) setQuestion(data.question)
      } catch (err) {
        if (!cancelled) {
          setError(err.response?.status === 404 ? 'This question does not exist.' : 'Could not load the question.')
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [id])

  async function handleSubmit(e) {
    e.preventDefault()
    setFormError('')
    setSaving(true)
    try {
      const { data } = await api.post(`/questions/${id}/answers`, { answer_text: answer.trim() })
      setQuestion(data.question)
      setAnswer('')
    } catch (err) {
      setFormError(err.response?.data?.message || 'Could not post your answer. Try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="dashboard-section">
      <p className="back-link">
        <Link to="/qa">← All questions</Link>
      </p>
      {error ? (
        <div className="form-alert" role="alert">
          {error}
        </div>
      ) : question === undefined ? (
        <div className="project-skeleton" aria-busy="true" />
      ) : (
        <>
          <article className="tracker-card">
            <span className="project-cat">
              Asked by {question.asked_by} · {formatDate(question.created_at)}
            </span>
            <h2 className="tracker-title">{question.title}</h2>
            <p className="question-text">{question.description}</p>
          </article>

          <h3 className="section-title">
            {question.answers.length} answer{question.answers.length === 1 ? '' : 's'}
          </h3>
          {question.answers.length === 0 ? (
            <div className="empty-state">
              <p>No answers yet. Be the first to help.</p>
            </div>
          ) : (
            <ul className="project-list">
              {question.answers.map((a) => (
                <li key={a.answer_id} className="project-card">
                  <div className="project-card-top">
                    <span className="project-cat">
                      {a.answered_by}
                      {a.answered_by_role !== 'student' ? (
                        <span className="role-tag"> {ROLE_LABELS[a.answered_by_role]}</span>
                      ) : null}
                    </span>
                    <span className="meta">{formatDate(a.created_at)}</span>
                  </div>
                  <p className="question-text">{a.answer_text}</p>
                </li>
              ))}
            </ul>
          )}

          <form className="tracker-card auth-form" onSubmit={handleSubmit}>
            <h3 className="tracker-title">Your answer</h3>
            {formError ? (
              <div className="form-alert" role="alert">
                {formError}
              </div>
            ) : null}
            <label>
              Answer
              <textarea
                rows={4}
                required
                minLength={2}
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                placeholder="Share what worked for you"
              />
            </label>
            <button type="submit" className="primary-btn" disabled={saving}>
              {saving ? 'Posting…' : 'Post answer'}
            </button>
          </form>
        </>
      )}
    </section>
  )
}
