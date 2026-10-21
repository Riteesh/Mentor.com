import { Navigate } from 'react-router-dom'
import { useAuth } from '../auth'

// Shows the page only to logged-in users (and, if roles are given, only to those roles)
export default function RequireAuth({ roles, children }) {
  const { user } = useAuth()
  if (!user) return <Navigate to="/login" replace />
  if (roles && !roles.includes(user.role)) return <Navigate to="/dashboard" replace />
  return children
}
