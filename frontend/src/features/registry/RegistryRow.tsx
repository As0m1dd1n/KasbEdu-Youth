import { useEffect, useRef, useState } from 'react'
import { AlertTriangle, Check, Pencil, RotateCcw } from 'lucide-react'
import { Badge, Button, Select } from '../../components/ui'
import { ApiError } from '../../api/client'
import { saveRegistryAchievement } from '../../api/registry'
import { deleteDraft, getDraft, saveDraft } from '../../lib/offlineQueue'
import { formatDateTime } from '../../lib/formatters'
import { ROW_STATE_TONE } from '../../lib/status'
import type { Direction, GiftedRecord, GiftedRecordAchievement, Level, Result } from '../../api/types'

interface RegistryRowProps {
  record: GiftedRecord
  directions: Direction[]
  levels: Level[]
  results: Result[]
  canEdit: boolean
}

/** One registry row can now hold several achievements (rule 3) — this
 * renders one <tr> per achievement, with the student-identity columns
 * (F.I.O/Texnikum/Kurs) row-spanned across all of them. `record` is shared
 * state so saving one achievement (which also bumps the row's version)
 * keeps every sibling achievement's optimistic-lock check current. */
export function RegistryRow({ record: initialRecord, directions, levels, results, canEdit }: RegistryRowProps) {
  const [record, setRecord] = useState(initialRecord)

  return (
    <>
      {record.achievements.map((achievement, i) => (
        <AchievementLine
          key={achievement.id}
          record={record}
          achievement={achievement}
          isFirst={i === 0}
          rowSpan={record.achievements.length}
          directions={directions}
          levels={levels}
          results={results}
          canEdit={canEdit}
          onRecordUpdate={setRecord}
        />
      ))}
    </>
  )
}

type SaveStatus = 'idle' | 'dirty' | 'saving' | 'saved' | 'conflict'

interface Draft {
  direction: number
  field: number
  level: number
  result: number
  note: string
}

function draftFrom(a: GiftedRecordAchievement): Draft {
  return { direction: a.direction, field: a.field, level: a.level, result: a.result, note: a.note }
}

interface AchievementLineProps {
  record: GiftedRecord
  achievement: GiftedRecordAchievement
  isFirst: boolean
  rowSpan: number
  directions: Direction[]
  levels: Level[]
  results: Result[]
  canEdit: boolean
  onRecordUpdate: (record: GiftedRecord) => void
}

function AchievementLine({
  record,
  achievement: initialAchievement,
  isFirst,
  rowSpan,
  directions,
  levels,
  results,
  canEdit,
  onRecordUpdate,
}: AchievementLineProps) {
  const [achievement, setAchievement] = useState(initialAchievement)
  const [mode, setMode] = useState<'view' | 'edit'>('view')
  const [draft, setDraft] = useState<Draft>(draftFrom(initialAchievement))
  const [status, setStatus] = useState<SaveStatus>('idle')
  const [conflictRecord, setConflictRecord] = useState<GiftedRecord | null>(null)
  const restoredRef = useRef(false)

  useEffect(() => {
    if (restoredRef.current) return
    restoredRef.current = true
    getDraft(achievement.id).then((saved) => {
      if (saved) {
        setDraft({
          direction: saved.direction ?? achievement.direction,
          field: saved.field ?? achievement.field,
          level: saved.level ?? achievement.level,
          result: saved.result ?? achievement.result,
          note: saved.note ?? achievement.note,
        })
        setMode('edit')
        setStatus('dirty')
      }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const spheres = directions.find((d) => d.id === draft.direction)?.fields ?? []

  function updateDraft(patch: Partial<Draft>) {
    const next = { ...draft, ...patch }
    setDraft(next)
    setStatus('dirty')
    saveDraft({ achievementId: achievement.id, recordId: record.id, version: record.version, ...next, savedAt: Date.now() })
  }

  async function handleSave() {
    setStatus('saving')
    try {
      const idempotencyKey = `${achievement.id}-${record.version}-${Date.now()}`
      const savedRecord = await saveRegistryAchievement(record.id, achievement.id, { version: record.version, ...draft }, idempotencyKey)
      const savedAchievement = savedRecord.achievements.find((a) => a.id === achievement.id) ?? achievement
      onRecordUpdate(savedRecord)
      setAchievement(savedAchievement)
      setDraft(draftFrom(savedAchievement))
      setStatus('saved')
      setMode('view')
      setConflictRecord(null)
      await deleteDraft(achievement.id)
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        const serverRecord = (err.data as { record: GiftedRecord }).record
        setConflictRecord(serverRecord)
        setStatus('conflict')
      } else {
        setStatus('dirty')
      }
    }
  }

  useEffect(() => {
    function onOnline() {
      if (status === 'dirty') handleSave()
    }
    window.addEventListener('online', onOnline)
    return () => window.removeEventListener('online', onOnline)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, draft])

  function acceptServerVersion() {
    if (!conflictRecord) return
    const serverAchievement = conflictRecord.achievements.find((a) => a.id === achievement.id) ?? achievement
    onRecordUpdate(conflictRecord)
    setAchievement(serverAchievement)
    setDraft(draftFrom(serverAchievement))
    setStatus('idle')
    setConflictRecord(null)
    deleteDraft(achievement.id)
  }

  const readOnly = record.row_state === 'LOCKED' || !canEdit || mode === 'view'

  return (
    <tr className="border-b border-slate-100 align-top transition-colors last:border-0 hover:bg-slate-50">
      {isFirst && (
        <>
          <td rowSpan={rowSpan} className="py-3 pr-4 font-medium text-slate-800">
            {record.snapshot_fio}
          </td>
          <td rowSpan={rowSpan} className="py-3 pr-4 text-slate-500">
            {record.snapshot_texnikum}
          </td>
          <td rowSpan={rowSpan} className="py-3 pr-4 text-slate-500">
            {record.snapshot_course}
          </td>
        </>
      )}
      <td className="min-w-[160px] py-3 pr-4">
        {readOnly ? (
          achievement.direction_name
        ) : (
          <Select
            options={directions.map((d) => d.name_uz)}
            value={directions.find((d) => d.id === draft.direction)?.name_uz ?? ''}
            onChange={(e) => {
              const d = directions.find((x) => x.name_uz === e.target.value)
              if (d) updateDraft({ direction: d.id, field: d.fields[0]?.id ?? draft.field })
            }}
            className="py-1.5 text-sm"
          />
        )}
      </td>
      <td className="min-w-[160px] py-3 pr-4">
        {readOnly ? (
          achievement.field_name
        ) : (
          <Select
            options={spheres.map((f) => f.name_uz)}
            value={spheres.find((f) => f.id === draft.field)?.name_uz ?? ''}
            onChange={(e) => {
              const f = spheres.find((x) => x.name_uz === e.target.value)
              if (f) updateDraft({ field: f.id })
            }}
            className="py-1.5 text-sm"
          />
        )}
      </td>
      <td className="min-w-[140px] py-3 pr-4">
        {readOnly ? (
          achievement.level_name
        ) : (
          <Select
            options={levels.map((l) => l.name_uz)}
            value={levels.find((l) => l.id === draft.level)?.name_uz ?? ''}
            onChange={(e) => {
              const l = levels.find((x) => x.name_uz === e.target.value)
              if (l) updateDraft({ level: l.id })
            }}
            className="py-1.5 text-sm"
          />
        )}
      </td>
      <td className="min-w-[140px] py-3 pr-4">
        {readOnly ? (
          achievement.result_name
        ) : (
          <Select
            options={results.map((r) => r.name_uz)}
            value={results.find((r) => r.id === draft.result)?.name_uz ?? ''}
            onChange={(e) => {
              const r = results.find((x) => x.name_uz === e.target.value)
              if (r) updateDraft({ result: r.id })
            }}
            className="py-1.5 text-sm"
          />
        )}
      </td>
      <td className="py-3 pr-4">
        <RowStatusBadge record={record} status={status} />
        {status === 'conflict' && conflictRecord && (
          <div className="mt-1 flex items-center gap-1 text-xs text-red-600">
            <AlertTriangle className="h-3 w-3" />
            <button onClick={acceptServerVersion} className="underline">
              Serverdagi holatni ko'rish
            </button>
          </div>
        )}
        {status === 'saved' && achievement && record.saved_at && (
          <div className="mt-0.5 text-xs text-slate-400">{formatDateTime(record.saved_at)}</div>
        )}
      </td>
      <td className="py-3 pr-4">
        {canEdit && record.row_state !== 'LOCKED' && (
          <>
            {mode === 'view' ? (
              <Button variant="ghost" className="flex items-center gap-1 px-3 py-1.5 text-xs" onClick={() => setMode('edit')}>
                <Pencil className="h-3.5 w-3.5" /> O'zgartirish
              </Button>
            ) : (
              <Button className="flex items-center gap-1 px-3 py-1.5 text-xs" onClick={handleSave} disabled={status === 'saving'}>
                {status === 'saving' ? <RotateCcw className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                Saqlash
              </Button>
            )}
          </>
        )}
      </td>
    </tr>
  )
}

function RowStatusBadge({ record, status }: { record: GiftedRecord; status: SaveStatus }) {
  if (status === 'dirty') return <Badge tone="yellow">Saqlanmagan</Badge>
  if (status === 'saving') return <Badge tone="blue">Saqlanmoqda...</Badge>
  if (status === 'conflict') return <Badge tone="red">Ziddiyat</Badge>
  return <Badge tone={ROW_STATE_TONE[record.row_state]}>{record.row_state_display}</Badge>
}
