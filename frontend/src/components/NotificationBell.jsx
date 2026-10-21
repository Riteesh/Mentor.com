import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '../api'
import { formatDate } from '../constants'

const REFRESH_EVERY_MS = 60000

export default function NotificationBell() {
  const [notifications, setNotifications] = useState([])
  const [unread, setUnread] = useState(0)
  const [open, setOpen] = useState(false)
  const panelRef = useRef(null)

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/notifications')
      setNotifications(data.notifications || [])
      setUnread(Number(data.unread) || 0)
    } catch {
      // A failed refresh just keeps the old list; the bell is not worth an error message
    }
  }, [])

  // Load now, then refresh every minute so new alerts appear without reloading the page
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const { data } = await api.get('/notifications')
        if (!cancelled) {
          setNotifications(data.notifications || [])
          setUnread(Number(data.unread) || 0)
        }
      } catch {
        // Keep the bell quiet if the first load fails; the next refresh will try again
      }
    })()
    const timer = setInterval(load, REFRESH_EVERY_MS)
    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [load])

  // Close the panel when clicking anywhere else
  useEffect(() => {
    if (!open) return undefined
    function onClick(e) {
      if (panelRef.current && !panelRef.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [open])

  async function markRead(n) {
    if (n.is_read) return
    setNotifications((list) => list.map((x) => (x.notification_id === n.notification_id ? { ...x, is_read: true } : x)))
    setUnread((u) => Math.max(0, u - 1))
    try {
      await api.post(`/notifications/${n.notification_id}/read`)
    } catch {
      load()
    }
  }

  async function markAllRead() {
    setNotifications((list) => list.map((x) => ({ ...x, is_read: true })))
    setUnread(0)
    try {
      await api.post('/notifications/read-all')
    } catch {
      load()
    }
  }

  return (
    <div className="bell" ref={panelRef}>
      <button
        type="button"
        className="nav-btn-ghost bell-btn"
        aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <span aria-hidden="true">🔔</span>
        {unread ? <span className="bell-count">{unread}</span> : null}
      </button>
      {open ? (
        <div className="bell-panel" role="dialog" aria-label="Notifications">
          <div className="bell-head">
            <strong>Notifications</strong>
            {unread ? (
              <button type="button" className="link-btn" onClick={markAllRead}>
                Mark all as read
              </button>
            ) : null}
          </div>
          {notifications.length === 0 ? (
            <p className="bell-empty">No notifications yet.</p>
          ) : (
            <ul className="bell-list">
              {notifications.map((n) => (
                <li key={n.notification_id} data-unread={!n.is_read || undefined}>
                  <button type="button" onClick={() => markRead(n)}>
                    <span className="bell-message">{n.message}</span>
                    <span className="bell-date">{formatDate(n.created_at)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  )
}
