import { apiFetch } from './client'
import type { AuditLogEntry, Paginated } from './types'

export const getAuditLog = () => apiFetch<Paginated<AuditLogEntry>>('/admin/audit/')
