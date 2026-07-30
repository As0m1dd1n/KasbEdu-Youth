export type Role =
  | 'STUDENT'
  | 'TEXNIKUM_OPERATOR'
  | 'TEXNIKUM_ADMIN'
  | 'REGION_VIEWER'
  | 'AGENCY_ADMIN'
  | 'SUPERADMIN'

export interface Me {
  login: string
  role: Role
  role_display: string
  must_change_password: boolean
  texnikum: { id: number; name: string } | null
  region: { id: number; name: string } | null
  full_name: string
  student_profile: {
    external_id: string
    region: string
    district: string
    mahalla: string
    texnikum: string
    course: number
    specialty: string
    phone: string
  } | null
}

export interface Paginated<T> {
  count: number
  next: string | null
  previous: string | null
  results: T[]
}

export interface Region {
  id: number
  name: string
  soato_code: string
}

export interface District {
  id: number
  name: string
  soato_code: string
  region: number
}

export interface Texnikum {
  id: number
  name: string
  short_name: string
  code: string
  district: number
}

export interface Certificate {
  id: number
  code: string
  name_uz: string
  name_ru: string
  sort_order: number
  is_active: boolean
  field: number
}

export interface DirectoryField {
  id: number
  code: string
  name_uz: string
  name_ru: string
  sort_order: number
  is_active: boolean
  direction: number
  certificates: Certificate[]
}

export interface Direction {
  id: number
  code: string
  name_uz: string
  name_ru: string
  sort_order: number
  is_active: boolean
  fields: DirectoryField[]
}

export interface Level {
  id: number
  code: string
  name_uz: string
  name_ru: string
  sort_order: number
  is_active: boolean
}

export interface Result {
  id: number
  code: string
  name_uz: string
  name_ru: string
  sort_order: number
  is_active: boolean
}

export interface AchievementDocument {
  id: number
  original_name: string
  size_bytes: number
  uploaded_at: string
}

export interface Achievement {
  id: number
  direction: number
  direction_name: string
  field: number
  field_name: string
  level: number
  level_name: string
  result: number
  result_name: string
  certificate: number | null
  certificate_name: string
  title: string
  event_year: number | null
  is_primary: boolean
  note: string
  review_note: string
  documents: AchievementDocument[]
}

export type ApplicationStatus = 'DRAFT' | 'SUBMITTED' | 'IN_REVIEW' | 'APPROVED' | 'RETURNED' | 'REJECTED'

export interface Application {
  id: number
  academic_year: number
  status: ApplicationStatus
  status_display: string
  submitted_at: string | null
  reviewed_at: string | null
  review_comment: string
  version: number
  achievements: Achievement[]
  student_name: string
  texnikum_name: string
  student: number
  gifted_record_id?: number
}

export interface ReviewQueueItem {
  id: number
  academic_year: number
  status: ApplicationStatus
  status_display: string
  submitted_at: string | null
  student_name: string
  texnikum_name: string
  course: number
  version: number
  documents_count: number
}

export interface GiftedRecordAchievement {
  id: number
  direction: number
  direction_name: string
  field: number
  field_name: string
  level: number
  level_name: string
  result: number
  result_name: string
  note: string
  is_primary: boolean
}

export interface GiftedRecord {
  id: number
  academic_year: number
  achievements: GiftedRecordAchievement[]
  row_state: 'DRAFT' | 'SAVED' | 'LOCKED'
  row_state_display: string
  saved_at: string | null
  version: number
  snapshot_fio: string
  snapshot_texnikum: string
  snapshot_course: number
  snapshot_mahalla: string
  snapshot_phone: string
}

export interface ImportBatch {
  id: number
  source: string
  started_at: string
  finished_at: string | null
  rows_total: number
  rows_created: number
  rows_updated: number
  rows_failed: number
  error_report: string | null
}

export interface AuditLogEntry {
  id: number
  actor_login: string | null
  action: string
  object_type: string
  object_id: string
  changes: Record<string, unknown>
  ip: string | null
  created_at: string
}

export interface ReportSummary {
  academic_year: number
  level: string
  scope_id: number | null
  total: number
  by_direction: { direction: string; count: number }[]
}

export interface ReportMatrix {
  academic_year: number
  regions: string[]
  directions: string[]
  cells: { direction: string; values: number[] }[]
}

export interface ReportLevels {
  academic_year: number
  results: string[]
  levels: { level: string; values: number[] }[]
}

export interface ReportDynamics {
  years: { academic_year: number; total: number; by_level: { level: string; count: number }[] }[]
  progression: { improved: number; same: number; declined: number }
}

export interface DirectoryStatsRegion {
  soato: string
  name: string
  students: number
}

export interface DirectoryStatsNode {
  code: string
  name: string
}

export interface DirectoryStatsField extends DirectoryStatsNode {
  direction: string
}

export interface DirectoryStatsCertificate extends DirectoryStatsNode {
  field: string
}

export interface DirectoryStatsAchievement {
  region: string
  direction: string
  field: string
  certificate: string | null
  level: string
  result: string
}

export interface DirectoryStats {
  total_students: number
  regions: DirectoryStatsRegion[]
  directions: DirectoryStatsNode[]
  fields: DirectoryStatsField[]
  certificates: DirectoryStatsCertificate[]
  levels: DirectoryStatsNode[]
  results: DirectoryStatsNode[]
  achievements: DirectoryStatsAchievement[]
}
