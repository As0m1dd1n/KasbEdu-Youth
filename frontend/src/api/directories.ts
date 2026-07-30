import { apiFetch } from './client'
import type { Certificate, Direction, DirectoryField, Level, Result } from './types'

export const getDirections = () => apiFetch<Direction[]>('/directories/directions/')
export const getLevels = () => apiFetch<Level[]>('/directories/levels/')
export const getResults = () => apiFetch<Result[]>('/directories/results/')

// --- Admin (SUPERADMIN) directory tree management ---

export interface DirectoryEntryInput {
  name_uz: string
  name_ru?: string
  sort_order?: number
  is_active?: boolean
}

export const adminListDirections = () => apiFetch<Direction[]>('/admin/directories/directions/')
export const adminCreateDirection = (data: DirectoryEntryInput) =>
  apiFetch<Direction>('/admin/directories/directions/', { method: 'POST', body: JSON.stringify(data) })
export const adminUpdateDirection = (id: number, data: Partial<DirectoryEntryInput>) =>
  apiFetch<Direction>(`/admin/directories/directions/${id}/`, { method: 'PATCH', body: JSON.stringify(data) })
export const adminDeleteDirection = (id: number) =>
  apiFetch<void>(`/admin/directories/directions/${id}/`, { method: 'DELETE' })

export const adminCreateField = (direction: number, data: DirectoryEntryInput) =>
  apiFetch<DirectoryField>('/admin/directories/fields/', { method: 'POST', body: JSON.stringify({ ...data, direction }) })
export const adminUpdateField = (id: number, data: Partial<DirectoryEntryInput>) =>
  apiFetch<DirectoryField>(`/admin/directories/fields/${id}/`, { method: 'PATCH', body: JSON.stringify(data) })
export const adminDeleteField = (id: number) =>
  apiFetch<void>(`/admin/directories/fields/${id}/`, { method: 'DELETE' })

export const adminCreateCertificate = (field: number, data: DirectoryEntryInput) =>
  apiFetch<Certificate>('/admin/directories/certificates/', { method: 'POST', body: JSON.stringify({ ...data, field }) })
export const adminUpdateCertificate = (id: number, data: Partial<DirectoryEntryInput>) =>
  apiFetch<Certificate>(`/admin/directories/certificates/${id}/`, { method: 'PATCH', body: JSON.stringify(data) })
export const adminDeleteCertificate = (id: number) =>
  apiFetch<void>(`/admin/directories/certificates/${id}/`, { method: 'DELETE' })

export const adminListLevels = () => apiFetch<Level[]>('/admin/directories/levels/')
export const adminCreateLevel = (data: DirectoryEntryInput) =>
  apiFetch<Level>('/admin/directories/levels/', { method: 'POST', body: JSON.stringify(data) })
export const adminUpdateLevel = (id: number, data: Partial<DirectoryEntryInput>) =>
  apiFetch<Level>(`/admin/directories/levels/${id}/`, { method: 'PATCH', body: JSON.stringify(data) })
export const adminDeleteLevel = (id: number) => apiFetch<void>(`/admin/directories/levels/${id}/`, { method: 'DELETE' })

export const adminListResults = () => apiFetch<Result[]>('/admin/directories/results/')
export const adminCreateResult = (data: DirectoryEntryInput) =>
  apiFetch<Result>('/admin/directories/results/', { method: 'POST', body: JSON.stringify(data) })
export const adminUpdateResult = (id: number, data: Partial<DirectoryEntryInput>) =>
  apiFetch<Result>(`/admin/directories/results/${id}/`, { method: 'PATCH', body: JSON.stringify(data) })
export const adminDeleteResult = (id: number) => apiFetch<void>(`/admin/directories/results/${id}/`, { method: 'DELETE' })
