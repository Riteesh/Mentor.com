import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from './App.jsx'
import { AuthProvider } from './AuthContext.jsx'

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>,
  )
}

describe('App', () => {
  it('shows the mentor.com home page', () => {
    renderAt('/')
    expect(screen.getByRole('link', { name: 'mentor.com' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /make your project your own/i })).toBeInTheDocument()
  })

  it('stops sign up when the passwords do not match', () => {
    renderAt('/signup')
    fireEvent.change(screen.getByLabelText(/full name/i), { target: { value: 'Test Student' } })
    fireEvent.change(screen.getByLabelText(/^email/i), { target: { value: 'test@example.com' } })
    fireEvent.change(screen.getByLabelText(/^password/i), { target: { value: 'secret123' } })
    fireEvent.change(screen.getByLabelText(/re-enter password/i), { target: { value: 'secret456' } })
    fireEvent.submit(screen.getByRole('button', { name: /create account/i }).closest('form'))
    expect(screen.getByRole('alert')).toHaveTextContent('Passwords do not match.')
  })

  it('sends visitors who are not logged in from the dashboard to login', () => {
    renderAt('/dashboard')
    expect(screen.getByRole('heading', { name: /welcome back/i })).toBeInTheDocument()
  })
})
