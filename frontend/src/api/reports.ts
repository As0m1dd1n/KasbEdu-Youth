import { apiFetch } from './client'
import type { DirectoryStats, ReportDynamics, ReportLevels, ReportMatrix, ReportSummary } from './types'

export const getSummary = (year: number) => apiFetch<ReportSummary>(`/reports/summary/?year=${year}`)
export const getMatrix = (year: number) => apiFetch<ReportMatrix>(`/reports/matrix/?year=${year}`)
export const getLevels = (year: number) => apiFetch<ReportLevels>(`/reports/levels/?year=${year}`)
export const getDynamics = (years: number[]) =>
  apiFetch<ReportDynamics>(`/reports/dynamics/?years=${years.join(',')}`)
export const getDirectoryStats = () => apiFetch<DirectoryStats>('/reports/directory-stats/')

export const createExport = (type: 'summary' | 'matrix' | 'levels', year: number) =>
  apiFetch<{ id: number; status: string }>('/reports/export/', {
    method: 'POST',
    body: JSON.stringify({ type, year }),
  })

export const getExportStatus = (id: number) => apiFetch<{ id: number; status: string }>(`/reports/export/${id}/`)

export const exportDownloadUrl = (id: number) => `/reports/export/${id}/download/`
