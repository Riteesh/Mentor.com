import axios from 'axios'

export const TOKEN_KEY = 'mentor_token'

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
})

// Sends the saved login token with every request, so protected routes know who is calling
api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY)
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})
