import axios from 'axios'

const api = axios.create({ baseURL: '/api', withCredentials: true, timeout: 30000 })

// If several requests expire together, refresh the cookie just once.
let refresh
api.interceptors.response.use(
  response => response,
  async error => {
    const request = error.config
    const expired = error.response?.data?.message === 'Unauthorized'
    const changedRole = error.response?.data?.message === 'Sorry, you do not have access'
    if ((!expired && !changedRole) || request.retried) throw error
    request.retried = true
    try {
      if (!refresh) refresh = api.post('/auth/refresh').finally(() => { refresh = null })
      await refresh
    } catch (problem) {
      if (problem.response?.status === 401) window.dispatchEvent(new Event('signed-out'))
      throw problem
    }
    return api(request)
  }
)

export function message(error) {
  return error.response?.data?.message || error.message || 'Please try again.'
}

export default api
