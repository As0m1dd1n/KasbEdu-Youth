import { apiFetch } from './client'
import type { ImportBatch, Paginated } from './types'

export function importStudents(file: File) {
  const form = new FormData()
  form.append('file', file)
  return apiFetch<{ batch: ImportBatch; credentials: { external_id: string; login: string; password: string }[] }>(
    '/admin/import/students/',
    { method: 'POST', body: form },
  )
}

export const getImportBatches = () => apiFetch<Paginated<ImportBatch> | ImportBatch[]>('/admin/import/batches/')
