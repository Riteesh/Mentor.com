import { useEffect, useState } from 'react'
import { api } from '../api'
import { ROLE_LABELS, formatDate } from '../constants'

// Admin Module: view all users and remove invalid accounts
export default function UserList() {
  const [role, setRole] = useState('')
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [users, setUsers] = useState(undefined)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    const params = new URLSearchParams()
    if (role) params.set('role', role)
    if (query) params.set('search', query)
    ;(async () => {
      try {
        const { data } = await api.get(`/users?${params}`)
        if (!cancelled) {
          setUsers(data.users || [])
          setError('')
        }
      } catch {
        if (!cancelled) setError('Could not load users. Is the API running?')
      }
    })()
    return () => {
      cancelled = true
    }
  }, [role, query])

  async function remove(u) {
    if (!window.confirm(`Remove ${u.name}? Their projects, questions and notifications will be deleted too.`)) return
    try {
      await api.delete(`/users/${u.user_id}`)
      setUsers((list) => list.filter((x) => x.user_id !== u.user_id))
    } catch (err) {
      setError(err.response?.data?.message || 'Could not remove the user.')
    }
  }

  return (
    <div className="tracker-card">
      <h3 className="tracker-title">Users</h3>
      <div className="filters">
        <label className="inline-label">
          Role
          <select value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="">Everyone</option>
            <option value="student">Students</option>
            <option value="mentor">Mentors</option>
            <option value="admin">Admins</option>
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
            aria-label="Search users"
            placeholder="Name or email"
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
      ) : null}
      {users === undefined ? (
        <div className="project-skeleton" aria-busy="true" />
      ) : (
        <div className="table-wrap">
          <table className="assign-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Details</th>
                <th>Joined</th>
                <th aria-label="Action" />
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.user_id}>
                  <td>{u.name}</td>
                  <td>{u.email}</td>
                  <td>{ROLE_LABELS[u.role]}</td>
                  <td>
                    {u.role === 'student'
                      ? [u.course, u.semester && `Sem ${u.semester}`, u.roll_no].filter(Boolean).join(' · ')
                      : u.role === 'mentor'
                        ? [u.designation, u.expertise].filter(Boolean).join(' · ')
                        : '—'}
                  </td>
                  <td>{formatDate(u.created_at)}</td>
                  <td>
                    {u.role !== 'admin' ? (
                      <button type="button" className="link-btn danger" onClick={() => remove(u)}>
                        Remove
                      </button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
