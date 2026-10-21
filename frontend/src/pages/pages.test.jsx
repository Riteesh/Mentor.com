import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { AuthProvider } from '../AuthContext.jsx'
import { api, TOKEN_KEY } from '../api.js'
import App from '../App.jsx'
import QuestionsPage from './QuestionsPage.jsx'
import QuestionPage from './QuestionPage.jsx'
import ResourcesPage from './ResourcesPage.jsx'
import ReportsPage from './ReportsPage.jsx'
import NotificationBell from '../components/NotificationBell.jsx'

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

const people = {
  student: { user_id: 4, name: 'Aarav Sharma', role: 'student' },
  mentor: { user_id: 2, name: 'Dr. Kavita Rao', role: 'mentor' },
  admin: { user_id: 1, name: 'Platform Admin', role: 'admin' },
}

// Renders a page as a logged-in user; /auth/me confirms the saved session
function renderAs(role, element, path = '/', routePath = '/') {
  localStorage.setItem(TOKEN_KEY, 'test-token')
  localStorage.setItem('mentor_user', JSON.stringify(people[role]))
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <Routes>
          <Route path={routePath} element={element} />
          <Route path="*" element={<p>Other page</p>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  )
}

afterEach(() => {
  api.defaults.adapter = realAdapter
})

describe('Q&A forum', () => {
  it('lists questions and lets a student post one', async () => {
    const calls = fakeServer((config) => {
      if (config.url === '/auth/me') return { user: people.student }
      if (config.method === 'post') return { question: { question_id: 9 } }
      return { questions: [{ question_id: 1, title: 'How should I structure my Express routes?', description: 'Long server.js', asked_by: 'Aarav Sharma', answer_count: 2 }] }
    })
    renderAs('student', <QuestionsPage />)

    expect(await screen.findByText('How should I structure my Express routes?')).toBeInTheDocument()
    expect(screen.getByText('2 answers')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Ask a question' }))
    fireEvent.change(screen.getByLabelText(/question title/i), { target: { value: 'How do I deploy on Render?' } })
    fireEvent.change(screen.getByLabelText(/details/i), { target: { value: 'My backend crashes on start.' } })
    fireEvent.submit(screen.getByRole('button', { name: /post question/i }).closest('form'))

    expect(await screen.findByText('Other page')).toBeInTheDocument() // moved to the new question's page
    const post = calls.find((c) => c.method === 'post')
    expect(JSON.parse(post.data)).toEqual({ title: 'How do I deploy on Render?', description: 'My backend crashes on start.' })
  })

  it('does not offer mentors the Ask button, and filters unanswered questions', async () => {
    const calls = fakeServer((config) => (config.url === '/auth/me' ? { user: people.mentor } : { questions: [] }))
    renderAs('mentor', <QuestionsPage />)
    expect(await screen.findByText('No questions found.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Ask a question' })).not.toBeInTheDocument()
    expect(screen.queryByRole('tab', { name: 'My questions' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('tab', { name: 'Unanswered' }))
    await screen.findByText('No questions found.')
    expect(calls.some((c) => c.url === '/questions?unanswered=1')).toBe(true)
  })

  it('shows a thread and adds an answer to it', async () => {
    const thread = (answers) => ({
      question: { question_id: 3, title: 'Is face recognition too complex?', description: 'Worried about time.', asked_by: 'Sneha Iyer', answers },
    })
    fakeServer((config) => {
      if (config.url === '/auth/me') return { user: people.mentor }
      if (config.method === 'post') {
        return thread([{ answer_id: 1, answer_text: 'Use a pre-trained model.', answered_by: 'Dr. Kavita Rao', answered_by_role: 'mentor' }])
      }
      return thread([])
    })
    renderAs('mentor', <QuestionPage />, '/qa/3', '/qa/:id')

    expect(await screen.findByText('No answers yet. Be the first to help.')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Answer'), { target: { value: 'Use a pre-trained model.' } })
    fireEvent.submit(screen.getByRole('button', { name: /post answer/i }).closest('form'))

    expect(await screen.findByText('Use a pre-trained model.')).toBeInTheDocument()
    expect(screen.getByText('1 answer')).toBeInTheDocument()
  })
})

describe('Resources', () => {
  const resource = { resource_id: 5, title: 'UML Diagrams Reference', resource_type: 'article', stage: 'Synopsis', url: 'https://www.uml-diagrams.org/', uploaded_by: 3, uploaded_by_name: 'Prof. Arjun Mehta' }

  it('filters by stage and hides the Add button from students', async () => {
    const calls = fakeServer((config) => (config.url === '/auth/me' ? { user: people.student } : { resources: [resource] }))
    renderAs('student', <ResourcesPage />)

    expect(await screen.findByRole('link', { name: 'UML Diagrams Reference' })).toHaveAttribute('href', 'https://www.uml-diagrams.org/')
    expect(screen.queryByRole('button', { name: 'Add resource' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Remove' })).not.toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Stage'), { target: { value: 'Synopsis' } })
    await screen.findByRole('link', { name: 'UML Diagrams Reference' })
    expect(calls.some((c) => c.url === '/resources?stage=Synopsis')).toBe(true)
  })

  it('lets a mentor add a link resource', async () => {
    const calls = fakeServer((config) => {
      if (config.url === '/auth/me') return { user: people.mentor }
      if (config.method === 'post') return { resource: { resource_id: 20 } }
      return { resources: [] }
    })
    renderAs('mentor', <ResourcesPage />)

    fireEvent.click(await screen.findByRole('button', { name: 'Add resource' }))
    const form = screen.getByRole('heading', { name: 'Add a resource' }).closest('form')
    fireEvent.change(within(form).getByLabelText('Title'), { target: { value: 'React docs' } })
    fireEvent.change(within(form).getByLabelText('Link'), { target: { value: 'https://react.dev' } })
    fireEvent.submit(form)

    await screen.findByRole('button', { name: 'Add resource' }) // form closes after saving
    const post = calls.find((c) => c.method === 'post')
    expect(JSON.parse(post.data)).toMatchObject({ title: 'React docs', resource_type: 'article', url: 'https://react.dev' })
  })
})

describe('Reports', () => {
  it('shows the student progress report and switches to Q&A activity', async () => {
    fakeServer((config) => {
      if (config.url === '/auth/me') return { user: people.admin }
      if (config.url === '/reports/qa-activity') {
        return { rows: [{ question_id: 3, title: 'Face recognition?', asked_by: 'Sneha Iyer', answer_count: 0 }], totals: { questions: 1, answered: 0, unresolved: 1 } }
      }
      return { rows: [{ project_id: 2, student_name: 'Diya Patel', title: 'Hospital Portal', status: 'Synopsis Submitted', progress_percent: 20, current_stage: 'Synopsis', latest_remarks: 'Topic approved.' }] }
    })
    vi.spyOn(window, 'print').mockImplementation(() => {})
    renderAs('admin', <ReportsPage />)

    expect(await screen.findByText('Diya Patel')).toBeInTheDocument()
    expect(screen.getByText('Topic approved.')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('tab', { name: 'Q&A Activity' }))
    expect(await screen.findByText('1 questions · 0 answered · 1 unresolved')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /print/i }))
    expect(window.print).toHaveBeenCalled()
  })

  it('keeps students out of the reports page', async () => {
    fakeServer(() => ({ user: people.student }))
    localStorage.setItem(TOKEN_KEY, 'test-token')
    localStorage.setItem('mentor_user', JSON.stringify(people.student))
    render(
      <MemoryRouter initialEntries={['/reports']}>
        <AuthProvider>
          <App />
        </AuthProvider>
      </MemoryRouter>,
    )
    expect(await screen.findByText(/student dashboard/i)).toBeInTheDocument()
  })
})

describe('NotificationBell', () => {
  it('shows the unread count and marks everything read', async () => {
    const calls = fakeServer((config) => {
      if (config.method === 'post') return { unread: 0 }
      return {
        notifications: [
          { notification_id: 1, message: 'Your Topic stage was approved by Dr. Kavita Rao.', is_read: false },
          { notification_id: 2, message: 'Welcome to mentor.com!', is_read: true },
        ],
        unread: 1,
      }
    })
    render(<NotificationBell />)

    const bell = await screen.findByRole('button', { name: 'Notifications, 1 unread' })
    fireEvent.click(bell)
    expect(screen.getByText('Your Topic stage was approved by Dr. Kavita Rao.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Mark all as read' }))

    expect(await screen.findByRole('button', { name: 'Notifications' })).toBeInTheDocument()
    expect(calls.some((c) => c.method === 'post' && c.url === '/notifications/read-all')).toBe(true)
  })
})
