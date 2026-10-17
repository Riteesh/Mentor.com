import { afterEach, describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from './App.jsx'
import { AuthProvider } from './AuthContext.jsx'
import { api, TOKEN_KEY } from './api.js'

const realAdapter = api.defaults.adapter

// Answers API requests without a real server and records what was sent
function fakeServer(answer) {
  const calls = []
  api.defaults.adapter = async (config) => {
    calls.push(config)
    return { data: await answer(config), status: 200, statusText: 'OK', headers: {}, config }
  }
  return calls
}

function renderSignup() {
  return render(
    <MemoryRouter initialEntries={['/signup']}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>,
  )
}

function fill(label, value) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
}

function submit() {
  fireEvent.submit(screen.getByRole('button', { name: /create account/i }).closest('form'))
}

afterEach(() => {
  api.defaults.adapter = realAdapter
})

describe('Sign up', () => {
  it('shows student fields by default and mentor fields after choosing Mentor', () => {
    renderSignup()
    expect(screen.getByLabelText(/roll number/i)).toBeInTheDocument()
    fireEvent.click(screen.getByLabelText('Mentor'))
    expect(screen.getByLabelText(/expertise/i)).toBeInTheDocument()
    expect(screen.queryByLabelText(/roll number/i)).not.toBeInTheDocument()
  })

  it('blocks a weak password before calling the server', () => {
    const calls = fakeServer(() => ({}))
    renderSignup()
    fill(/full name/i, 'Neha Gupta')
    fill(/^email/i, 'neha@example.com')
    fill(/^password/i, 'password')
    fill(/re-enter password/i, 'password')
    submit()
    expect(screen.getByRole('alert')).toHaveTextContent(/at least 8 characters/i)
    expect(calls).toHaveLength(0)
  })

  it('creates a student account, saves the token and opens the dashboard', async () => {
    const calls = fakeServer((config) => {
      if (config.url === '/auth/register') {
        return {
          token: 'new-token',
          user: { user_id: 9, name: 'Neha Gupta', email: 'neha@example.com', role: 'student' },
        }
      }
      return []
    })
    renderSignup()
    fill(/full name/i, 'Neha Gupta')
    fill(/^email/i, 'neha@example.com')
    fill(/course/i, 'MCA')
    fill(/roll number/i, 'MCA2025010')
    fill(/^password/i, 'secret123')
    fill(/re-enter password/i, 'secret123')
    submit()

    expect(await screen.findByRole('heading', { name: /hi, neha/i })).toBeInTheDocument()
    expect(screen.getByText(/student dashboard/i)).toBeInTheDocument()
    expect(localStorage.getItem(TOKEN_KEY)).toBe('new-token')
    const sent = JSON.parse(calls[0].data)
    expect(sent).toMatchObject({ role: 'student', course: 'MCA', roll_no: 'MCA2025010' })
  })
})
