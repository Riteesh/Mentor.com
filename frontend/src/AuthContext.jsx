import { useCallback, useEffect, useMemo, useState } from 'react'
import { api, TOKEN_KEY } from './api'
import { AuthContext } from './auth'

const STORAGE_KEY = 'mentor_user'

function clearSession() {
  localStorage.removeItem(STORAGE_KEY)
  localStorage.removeItem(TOKEN_KEY)
}

function saveSession({ token, user }) {
  localStorage.setItem(TOKEN_KEY, token)
  localStorage.setItem(STORAGE_KEY, JSON.stringify(user))
}

// The saved user only counts if a token was saved with it
function readSavedUser() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY))
    return saved && localStorage.getItem(TOKEN_KEY) ? saved : null
  } catch {
    return null
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readSavedUser)

  useEffect(() => {
    if (!localStorage.getItem(TOKEN_KEY)) {
      clearSession()
      return
    }
    // Check the saved token is still valid; log out only if the server rejects it
    api
      .get('/auth/me')
      .then(({ data }) => {
        setUser(data.user)
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data.user))
      })
      .catch((err) => {
        if (err.response?.status === 401) {
          clearSession()
          setUser(null)
        }
      })
  }, [])

  const login = useCallback(async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password })
    saveSession(data)
    setUser(data.user)
    return data.user
  }, [])

  // Sign up returns a token too, so the new user is logged in straight away
  const register = useCallback(async (body) => {
    const { data } = await api.post('/auth/register', body)
    saveSession(data)
    setUser(data.user)
    return data.user
  }, [])

  const logout = useCallback(() => {
    clearSession()
    setUser(null)
  }, [])

  const value = useMemo(() => ({ user, login, register, logout }), [user, login, register, logout])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
