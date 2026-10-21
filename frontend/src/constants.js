// Shared values used across pages

export const STAGES = ['Topic', 'Synopsis', 'Development', 'Report', 'Viva']

export const ROLE_LABELS = { student: 'Student', mentor: 'Mentor', admin: 'Admin' }

export const RESOURCE_TYPES = ['article', 'video', 'document', 'project']

// The stage being worked on: the first one that is not yet approved (null when all are approved)
export function currentStage(stages = []) {
  return STAGES.find((name) => stages.find((s) => s.stage === name)?.status !== 'Approved') || null
}

// "Dr. Kavita Rao" -> "Kavita": the first word that is not a title, for greetings
const TITLES = ['dr', 'prof', 'mr', 'mrs', 'ms']
export function firstName(name = '') {
  const parts = name.split(' ').filter(Boolean)
  return parts.find((p) => !TITLES.includes(p.replace('.', '').toLowerCase())) || parts[0] || 'there'
}

// "In Progress" -> "in-progress", used to colour status badges
export function statusKey(status) {
  return String(status).toLowerCase().replace(' ', '-')
}

export function formatDate(value) {
  if (!value) return ''
  return new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}

// Uploaded files are served by the backend, which is on a different address once deployed
const API_ORIGIN = (import.meta.env.VITE_API_URL || '').replace(/\/api\/?$/, '')

export function fileUrl(url) {
  return url && url.startsWith('/uploads/') ? `${API_ORIGIN}${url}` : url
}
