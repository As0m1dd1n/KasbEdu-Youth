import { apiFetch } from './client'
import type { Achievement, Application, Paginated, ReviewQueueItem } from './types'

// --- Student-facing ---

export const getMyApplication = () => apiFetch<Application>('/me/application/')
export const submitMyApplication = () => apiFetch<Application>('/me/application/submit/', { method: 'POST' })
// Every anketa the student has ever submitted — a new one starting after an
// earlier approval (rule 3) must not make the earlier one's achievements vanish.
export const getMyApplicationHistory = () => apiFetch<Application[]>('/me/applications/')

export interface AchievementInput {
  direction: number
  field: number
  level: number
  result: number
  title?: string
  event_year?: number
  note?: string
  is_primary?: boolean
}

export const createAchievement = (data: AchievementInput) =>
  apiFetch<Achievement>('/me/application/achievements/', { method: 'POST', body: JSON.stringify(data) })
export const updateAchievement = (id: number, data: Partial<AchievementInput>) =>
  apiFetch<Achievement>(`/me/application/achievements/${id}/`, { method: 'PATCH', body: JSON.stringify(data) })
export const deleteAchievement = (id: number) =>
  apiFetch<void>(`/me/application/achievements/${id}/`, { method: 'DELETE' })

export function uploadAchievementDocument(achievementId: number, file: File) {
  const form = new FormData()
  form.append('file', file)
  return apiFetch<{ id: number; original_name: string; size_bytes: number; uploaded_at: string }>(
    `/me/application/achievements/${achievementId}/documents/`,
    { method: 'POST', body: form },
  )
}

export const deleteDocument = (id: number) => apiFetch<void>(`/documents/${id}/`, { method: 'DELETE' })
export const documentDownloadUrl = (id: number) => `/documents/${id}/download/`

// --- Review (staff) ---

export interface ReviewQueueFilters {
  status?: string
  q?: string
  page?: number
}

export function getReviewQueue(filters: ReviewQueueFilters = {}) {
  const params = new URLSearchParams()
  if (filters.status) params.set('status', filters.status)
  if (filters.q) params.set('q', filters.q)
  if (filters.page) params.set('page', String(filters.page))
  const qs = params.toString()
  return apiFetch<Paginated<ReviewQueueItem>>(`/review/applications/${qs ? `?${qs}` : ''}`)
}

export const getReviewApplication = (id: number) => apiFetch<Application>(`/review/applications/${id}/`)
export const takeApplication = (id: number) => apiFetch<Application>(`/review/applications/${id}/take/`, { method: 'POST' })
export const approveApplication = (id: number, comment = '') =>
  apiFetch<Application>(`/review/applications/${id}/approve/`, { method: 'POST', body: JSON.stringify({ comment }) })
export const rejectApplication = (id: number, comment: string) =>
  apiFetch<Application>(`/review/applications/${id}/reject/`, { method: 'POST', body: JSON.stringify({ comment }) })
export const returnApplication = (id: number, comment: string) =>
  apiFetch<Application>(`/review/applications/${id}/return/`, { method: 'POST', body: JSON.stringify({ comment }) })
export const reverseApproval = (id: number) =>
  apiFetch<Application>(`/review/applications/${id}/reverse/`, { method: 'POST' })

export const setAchievementReviewNote = (achievementId: number, reviewNote: string) =>
  apiFetch<Achievement>(`/review/achievements/${achievementId}/note/`, {
    method: 'PATCH',
    body: JSON.stringify({ review_note: reviewNote }),
  })

export function staffUploadDocument(achievementId: number, file: File) {
  const form = new FormData()
  form.append('file', file)
  return apiFetch<{ id: number; original_name: string; size_bytes: number; uploaded_at: string }>(
    `/review/achievements/${achievementId}/documents/`,
    { method: 'POST', body: form },
  )
}
