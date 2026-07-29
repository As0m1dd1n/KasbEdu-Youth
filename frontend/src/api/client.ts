const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1'

let accessToken: string | null = null
let onUnauthorized: (() => void) | null = null

export function setAccessToken(token: string | null) {
  accessToken = token
}

export function getAccessToken() {
  return accessToken
}

export function setUnauthorizedHandler(handler: () => void) {
  onUnauthorized = handler
}

export class ApiError extends Error {
  status: number
  data: unknown
  constructor(status: number, data: unknown) {
    super(typeof data === 'object' && data && 'detail' in data ? String((data as { detail: unknown }).detail) : 'API xatosi')
    this.status = status
    this.data = data
  }
}

function getCookie(name: string): string | null {
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`))
  return match ? decodeURIComponent(match[1]) : null
}

let refreshPromise: Promise<boolean> | null = null

async function refreshAccessToken(): Promise<boolean> {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const res = await fetch(`${API_BASE}/auth/refresh/`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'X-CSRFToken': getCookie('csrftoken') || '' },
        })
        if (!res.ok) return false
        const data = await res.json()
        setAccessToken(data.access)
        return true
      } catch {
        return false
      } finally {
        refreshPromise = null
      }
    })()
  }
  return refreshPromise
}

interface RequestOptions extends RequestInit {
  idempotencyKey?: string
}

export async function apiFetch<T = unknown>(path: string, options: RequestOptions = {}, _retried = false): Promise<T> {
  const isFormData = options.body instanceof FormData
  const headers = new Headers(options.headers)
  if (!isFormData) headers.set('Content-Type', 'application/json')
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`)
  const method = (options.method || 'GET').toUpperCase()
  if (method !== 'GET') {
    const csrf = getCookie('csrftoken')
    if (csrf) headers.set('X-CSRFToken', csrf)
  }
  if (options.idempotencyKey) headers.set('Idempotency-Key', options.idempotencyKey)

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers, credentials: 'include' })

  if (res.status === 401 && !_retried && path !== '/auth/login/') {
    const refreshed = await refreshAccessToken()
    if (refreshed) return apiFetch<T>(path, options, true)
    onUnauthorized?.()
  }

  if (res.status === 204) return undefined as T

  const contentType = res.headers.get('content-type') || ''
  const data = contentType.includes('application/json') ? await res.json().catch(() => null) : await res.blob()

  if (!res.ok) throw new ApiError(res.status, data)
  return data as T
}

export async function downloadFile(path: string, filename: string): Promise<void> {
  const blob = await apiFetch<Blob>(path)
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

/** Opens a document inline (browser's native PDF viewer) instead of forcing
 * a download — a blob URL ignores the server's `Content-Disposition:
 * attachment` header entirely, so no backend change is needed for this. */
export async function viewFile(path: string): Promise<void> {
  const blob = await apiFetch<Blob>(path)
  const url = URL.createObjectURL(blob)
  window.open(url, '_blank', 'noopener')
  // The new tab needs the blob URL to stay valid — revoke well after it's
  // had time to load, rather than immediately.
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

export { API_BASE }
