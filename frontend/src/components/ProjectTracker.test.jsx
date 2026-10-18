import { afterEach, describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import ProjectTracker from './ProjectTracker.jsx'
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

function makeProject(topicStatus, extra = {}) {
  return {
    project_id: 7,
    title: 'Online Library Management System',
    domain: 'Web Development',
    status: 'Topic Selection',
    progress_percent: 0,
    mentor_name: null,
    stages: [
      { stage: 'Topic', status: topicStatus, remarks: null },
      { stage: 'Synopsis', status: 'Pending', remarks: null },
      { stage: 'Development', status: 'Pending', remarks: null },
      { stage: 'Report', status: 'Pending', remarks: null },
      { stage: 'Viva', status: 'Pending', remarks: null },
    ],
    ...extra,
  }
}

afterEach(() => {
  api.defaults.adapter = realAdapter
})

describe('ProjectTracker', () => {
  it('asks a new student to create their project, then shows the 5 stages', async () => {
    const calls = fakeServer((config) => {
      if (config.method === 'post') return { project: makeProject('In Progress') }
      return { project: null }
    })
    render(<ProjectTracker />)

    fireEvent.change(await screen.findByLabelText(/project title/i), {
      target: { value: 'Online Library Management System' },
    })
    fireEvent.submit(screen.getByRole('button', { name: /create project/i }).closest('form'))

    expect(await screen.findByRole('heading', { name: 'Online Library Management System' })).toBeInTheDocument()
    expect(screen.getAllByRole('listitem')).toHaveLength(5)
    expect(JSON.parse(calls[1].data)).toMatchObject({ title: 'Online Library Management System' })
  })

  it('offers Submit only on the current stage and updates it after submitting', async () => {
    const calls = fakeServer((config) => {
      if (config.method === 'post') return { project: makeProject('Submitted') }
      return { project: makeProject('In Progress') }
    })
    render(<ProjectTracker />)

    const button = await screen.findByRole('button', { name: /submit for review/i })
    expect(screen.getAllByRole('button', { name: /submit/i })).toHaveLength(1)
    fireEvent.click(button)

    expect(await screen.findByText('Submitted')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /submit for review/i })).not.toBeInTheDocument()
    expect(calls[1].url).toBe('/projects/7/stages/Topic/submit')
  })

  it("shows the mentor's remarks and a Resubmit button after a revision request", async () => {
    fakeServer(() => ({
      project: makeProject('Revision', {
        status: 'On Hold / Revision',
        mentor_name: 'Dr. Kavita Rao',
      }),
    }))
    render(<ProjectTracker />)
    expect(await screen.findByRole('button', { name: /resubmit/i })).toBeInTheDocument()
    expect(screen.getByText(/dr\. kavita rao/i)).toBeInTheDocument()
  })
})
