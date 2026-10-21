import { useEffect, useState } from 'react'
import { api } from '../api'
import { useAuth } from '../auth'
import { formatDate } from '../constants'

// Reports from synopsis section 8.5. Each has a column list: [heading, how to show a row's value]
const REPORTS = {
  'student-progress': {
    title: 'Student Progress Report',
    description: 'Project stage, percentage completed, current stage and the latest mentor remarks.',
    columns: [
      ['Student', (r) => `${r.student_name}${r.roll_no ? ` (${r.roll_no})` : ''}`],
      ['Project', (r) => r.title],
      ['Mentor', (r) => r.mentor_name || 'Not assigned'],
      ['Status', (r) => r.status],
      ['Progress', (r) => `${r.progress_percent}%`],
      ['Current stage', (r) => r.current_stage || 'Completed'],
      ['Latest remarks', (r) => r.latest_remarks || '—'],
    ],
  },
  'mentor-review': {
    title: 'Mentor Review Report',
    description: 'Projects each mentor guides, stages approved, reviews waiting and revisions requested.',
    columns: [
      ['Mentor', (r) => r.mentor_name],
      ['Designation', (r) => r.designation || '—'],
      ['Projects', (r) => r.assigned_projects],
      ['Completed', (r) => r.completed_projects],
      ['Stages approved', (r) => r.stages_approved],
      ['Waiting review', (r) => r.waiting_review],
      ['Revisions open', (r) => r.revisions_open],
    ],
  },
  'qa-activity': {
    title: 'Q&A Activity Report',
    description: 'Questions posted, answers received and unresolved doubts.',
    columns: [
      ['Question', (r) => r.title],
      ['Asked by', (r) => r.asked_by],
      ['Posted', (r) => formatDate(r.created_at)],
      ['Answers', (r) => r.answer_count],
      ['Status', (r) => (r.answer_count ? 'Answered' : 'Unresolved')],
    ],
  },
  repository: {
    title: 'Project Repository Report',
    description: 'Completed projects grouped by domain and technology.',
    columns: [
      ['Domain', (r) => r.domain || 'Other'],
      ['Project', (r) => r.title],
      ['Student', (r) => r.student_name],
      ['Mentor', (r) => r.mentor_name || '—'],
    ],
  },
}

function Totals({ reportKey, data }) {
  if (reportKey === 'qa-activity' && data.totals) {
    return (
      <p className="report-totals">
        {data.totals.questions} questions · {data.totals.answered} answered · {data.totals.unresolved} unresolved
      </p>
    )
  }
  if (reportKey === 'repository' && data.byDomain) {
    return (
      <p className="report-totals">
        {Object.entries(data.byDomain)
          .map(([domain, count]) => `${domain}: ${count}`)
          .join(' · ')}
      </p>
    )
  }
  return <p className="report-totals">{(data.rows || []).length} rows</p>
}

export default function ReportsPage() {
  const { user } = useAuth()
  const [reportKey, setReportKey] = useState('student-progress')
  const [data, setData] = useState(undefined)
  const [error, setError] = useState('')
  const report = REPORTS[reportKey]

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const res = await api.get(`/reports/${reportKey}`)
        if (!cancelled) {
          setData({ ...res.data, key: reportKey })
          setError('')
        }
      } catch {
        if (!cancelled) setError('Could not load the report. Is the API running?')
      }
    })()
    return () => {
      cancelled = true
    }
  }, [reportKey])

  const loaded = data && data.key === reportKey

  return (
    <section className="dashboard-section report-page">
      <div className="dashboard-header no-print">
        <div>
          <p className="dashboard-eyebrow">Reports</p>
          <h2>Project reports</h2>
          <p className="dashboard-sub">
            {user.role === 'mentor' ? 'Reports for the students you guide.' : 'Reports across the whole platform.'}
          </p>
        </div>
        <button type="button" className="secondary-btn" onClick={() => window.print()} disabled={!loaded}>
          Print / Save as PDF
        </button>
      </div>

      <div className="filter-tabs no-print" role="tablist" aria-label="Choose a report">
        {Object.entries(REPORTS).map(([key, r]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={reportKey === key}
            className="filter-tab"
            onClick={() => setReportKey(key)}
          >
            {r.title.replace(' Report', '')}
          </button>
        ))}
      </div>

      <div className="tracker-card report-card">
        <div>
          <h3 className="tracker-title">{report.title}</h3>
          <p className="tracker-sub">
            {report.description} Generated {formatDate(new Date())}.
          </p>
        </div>
        {error ? (
          <div className="form-alert" role="alert">
            {error}
          </div>
        ) : !loaded ? (
          <div className="project-skeleton" aria-busy="true" />
        ) : (
          <>
            <Totals reportKey={reportKey} data={data} />
            {(data.rows || []).length === 0 ? (
              <div className="empty-state">
                <p>Nothing to report yet.</p>
              </div>
            ) : (
              <div className="table-wrap">
                <table className="assign-table report-table">
                  <thead>
                    <tr>
                      {report.columns.map(([heading]) => (
                        <th key={heading}>{heading}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {data.rows.map((row, i) => (
                      <tr key={row.project_id || row.mentor_id || row.question_id || i}>
                        {report.columns.map(([heading, value]) => (
                          <td key={heading}>{value(row)}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  )
}
