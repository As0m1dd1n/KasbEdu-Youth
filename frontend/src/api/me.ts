import { apiFetch } from './client'
import type { Me } from './types'

export function getMe() {
  return apiFetch<Me>('/me/')
}
