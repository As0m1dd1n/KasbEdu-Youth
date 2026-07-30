import { apiFetch } from './client'
import type { GiftedRecord, Paginated } from './types'

export function getRegistryRecords(year?: number) {
  const qs = year ? `?year=${year}` : ''
  return apiFetch<Paginated<GiftedRecord>>(`/registry/records/${qs}`)
}

export interface RegistrySavePayload {
  version: number
  direction?: number
  field?: number
  level?: number
  result?: number
  note?: string
}

export const saveRegistryAchievement = (
  recordId: number,
  achievementId: number,
  data: RegistrySavePayload,
  idempotencyKey: string,
) =>
  apiFetch<GiftedRecord>(`/registry/records/${recordId}/achievements/${achievementId}/`, {
    method: 'PATCH',
    body: JSON.stringify(data),
    idempotencyKey,
  })

export const lockRegistry = (year?: number) =>
  apiFetch<{ locked: number }>('/registry/lock/', { method: 'POST', body: JSON.stringify({ year }) })
export const unlockRegistry = (year?: number) =>
  apiFetch<{ unlocked: number }>('/registry/unlock/', { method: 'POST', body: JSON.stringify({ year }) })
