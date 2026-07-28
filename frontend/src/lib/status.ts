import type { BadgeTone } from '../components/ui'
import type { ApplicationStatus } from '../api/types'

export const APPLICATION_STATUS_TONE: Record<ApplicationStatus, BadgeTone> = {
  DRAFT: 'slate',
  SUBMITTED: 'blue',
  IN_REVIEW: 'yellow',
  APPROVED: 'green',
  RETURNED: 'orange',
  REJECTED: 'red',
}

export const ROW_STATE_TONE: Record<'DRAFT' | 'SAVED' | 'LOCKED', BadgeTone> = {
  DRAFT: 'yellow',
  SAVED: 'green',
  LOCKED: 'slate',
}
