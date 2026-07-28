import { apiFetch } from './client'

export interface LoginResponse {
  access: string
  must_change_password: boolean
  role: string
}

export function login(loginId: string, password: string) {
  return apiFetch<LoginResponse>('/auth/login/', {
    method: 'POST',
    body: JSON.stringify({ login: loginId, password }),
  })
}

export function refresh() {
  return apiFetch<{ access: string }>('/auth/refresh/', { method: 'POST' })
}

export function logout() {
  return apiFetch<void>('/auth/logout/', { method: 'POST' })
}

export function changePassword(old_password: string, new_password: string) {
  return apiFetch<void>('/auth/change-password/', {
    method: 'POST',
    body: JSON.stringify({ old_password, new_password }),
  })
}
