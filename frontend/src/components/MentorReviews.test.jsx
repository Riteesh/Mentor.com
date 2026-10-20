import { afterEach, describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import MentorReviews from './MentorReviews.jsx'
import AssignMentors from './AssignMentors.jsx'
import { api } from '../api.js'

const realAdapter = api.defaults.adapter

function fakeServer(answer) {
  const calls = []
  api.defaults.adapter = async (config) => {
    calls.push(config)
    return { data: await answer(config), status: 200, statusText: 'OK', headers: {}, config }
  }
  return calls
}

const stages = (synopsisStatus) => [
  { stage: 'Topic', status: 'Approved', remarks: null },
  { stage: 'Synopsis', status: synopsisStatus, remarks: null },
  { stage: 'Development', status: synopsisStatus === 'Approved' ? 'In Progress' : 'Pending', remarks: null },
  { stage: 'Report', status: 'Pending', remarks: null },
  { stage: 'Viva', status: 'Pending', remarks: null },
]

const diyaProject = (synopsisStatus, extra = {}) => ({
  project_id: 2,
  title: 'Hospital Appointment Booking Portal',
  domain: 'Web Development',
  status: 'Synopsis Submitted',
  progress_percent: 20,
  student_name: 'Diya Patel',
  roll_no: 'MCA2024002',
  mentor_id: 1,
  stages: stages(synopsisStatus),
  ...extra,
})

afterEach(() => {
  api.defaults.adapter = realAdapter
})

describe('MentorReviews', () => {
  it('lets the mentor approve a submitted stage', async () => {
    const calls = fakeServer((config) => {
      if (config.method === 'post') {
        return { project: diyaProject('Approved', { status: 'Project Development', progress_percent: 40 }) }
      }
      return { projects: [diyaProject('Submitted')] }
    })
    render(<MentorReviews />)

    expect(await screen.findByText(/diya patel/i)).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText(/remarks for the student/i), { target: { value: 'Well done' } })
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }))

    expect(await screen.findByText('40%')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument()
    expect(calls[1].url).toBe('/projects/2/stages/Synopsis/review')
    expect(JSON.parse(calls[1].data)).toEqual({ decision: 'approve', remarks: 'Well done' })
  })

  it("shows the server's message when changes are requested without remarks", async () => {
    fakeServer((config) => {
      if (config.method === 'post') {
        throw Object.assign(new Error('bad'), {
          response: { status: 400, data: { message: 'Please tell the student what to change' } },
        })
      }
      return { projects: [diyaProject('Submitted')] }
    })
    render(<MentorReviews />)
    fireEvent.click(await screen.findByRole('button', { name: /ask for changes/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/what to change/i)
  })

  it('explains when no students are assigned', async () => {
    fakeServer(() => ({ projects: [] }))
    render(<MentorReviews />)
    expect(await screen.findByText(/no students are assigned/i)).toBeInTheDocument()
  })
})

describe('AssignMentors', () => {
  it('lets the admin assign a mentor to a project', async () => {
    const calls = fakeServer((config) => {
      if (config.url === '/mentors') return { mentors: [{ mentor_id: 1, name: 'Dr. Kavita Rao' }] }
      if (config.method === 'patch') return { project: { project_id: 4, mentor_id: 1, mentor_name: 'Dr. Kavita Rao' } }
      return {
        projects: [{ project_id: 4, title: 'Smart Attendance', student_name: 'Sneha Iyer', mentor_id: null, stages: [] }],
      }
    })
    render(<AssignMentors />)

    fireEvent.change(await screen.findByLabelText(/mentor for smart attendance/i), { target: { value: '1' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByRole('status')).toHaveTextContent(/dr\. kavita rao is now the mentor/i)
    const patch = calls.find((c) => c.method === 'patch')
    expect(patch.url).toBe('/projects/4/mentor')
    expect(JSON.parse(patch.data)).toEqual({ mentor_id: 1 })
  })
})
