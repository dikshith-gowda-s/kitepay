import axios from 'axios'

const api = axios.create({ baseURL: '/api' })

// Attach the JWT to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('kitepay_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// Token expired? Send the user back to login
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401 && !err.config.url.startsWith('/auth')) {
      localStorage.removeItem('kitepay_token')
      window.location.href = '/login'
    }
    return Promise.reject(err)
  }
)

export const errorMessage = (err) =>
  err.response?.data?.error || 'Something went wrong. Please try again.'

export const inr = (n) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(n ?? 0)

export default api