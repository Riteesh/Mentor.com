import { afterEach, describe, expect, it } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from './App.jsx'
import { AuthProvider } from './AuthContext.jsx'
import { api, TOKEN_KEY } from './api.js'

const realAdapter = api.defaults.adapter

const aarav = { user_id: 4, name: 'Aarav Sharma', email: 'aarav@example.com', role: 'student' }

// Replaces the network with a function that answers each request, so no server is needed
function fakeServer(answer) {
  const calls = []
  api.defaults.adapter = async (config) => {
    calls.push(config)
    const data = await answer(config)
    return { data, status: 200, statusText: 'OK', headers: {}, config }
  }
  return calls
}

function httpError(status, message) {
  return Object.assign(new Error(message), { response: { status, data: { message } } })
}

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>,
  )
}

function submitLogin(email, password) {
  fireEvent.change(screen.getByLabelText(/email/i), { target: { value: email } })
  fireEvent.change(screen.getByLabelText(/password/i), { target: { value: password } })
  fireEvent.submit(screen.getByRole('button', { name: /login/i }).closest('form'))
}

afterEach(() => {
  api.defaults.adapter = realAdapter
})

describe('Login token', () => {
  it('sends the saved token with every API request', async () => {
    localStorage.setItem(TOKEN_KEY, 'abc123')
    const calls = fakeServer(() => [])
    await api.get('/projects')
    expect(calls[0].headers.Authorization).toBe('Bearer abc123')
  })

  it('saves the token after a successful login and opens the dashboard', async () => {
    fakeServer((config) => {
      if (config.url === '/auth/login') return { token: 'tok-xyz', user: aarav }
      return []
    })
    renderAt('/login')
    submitLogin('aarav@example.com', 'Demo@1234')
    expect(await screen.findByRole('heading', { name: /hi, aarav/i })).toBeInTheDocument()
    expect(localStorage.getItem(TOKEN_KEY)).toBe('tok-xyz')
  })

  it('shows the server message when the password is wrong', async () => {
    fakeServer(() => {
      throw httpError(401, 'Invalid credentials')
    })
    renderAt('/login')
    submitLogin('aarav@example.com', 'wrong-password')
    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid credentials')
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull()
  })

  it('logs out when the server rejects a saved token', async () => {
    localStorage.setItem(TOKEN_KEY, 'expired-token')
    localStorage.setItem('mentor_user', JSON.stringify(aarav))
    fakeServer((config) => {
      if (config.url === '/auth/me') throw httpError(401, 'Your session has expired. Please log in again.')
      return []
    })
    renderAt('/dashboard')
    expect(await screen.findByRole('heading', { name: /welcome back/i })).toBeInTheDocument()
    await waitFor(() => expect(localStorage.getItem(TOKEN_KEY)).toBeNull())
  })
})
