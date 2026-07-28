import { useEffect, useRef, useState } from 'react'
import { AlertTriangle, Check, Pencil, RotateCcw } from 'lucide-react'
import { Badge, Button, Select } from '../../components/ui'
import { ApiError } from '../../api/client'
import { saveRegistryRow } from '../../api/registry'
import { deleteDraft, getDraft, saveDraft } from '../../lib/offlineQueue'
import { formatDateTime } from '../../lib/formatters'
import { ROW_STATE_TONE } from '../../lib/status'
import type { Direction, GiftedRecord, Level, Result } from '../../api/types'

interface RegistryRowProps {
  record: GiftedRecord
  directions: Direction[]
  levels: Level[]
  results: Result[]
  canEdit: boolean
}

type SaveStatus = 'idle' | 'dirty' | 'saving' | 'saved' | 'conflict'

interface Draft {
  direction: number
  field: number
  level: number
  result: number
  note: string
}

function draftFrom(record: GiftedRecord): Draft {
  return { direction: record.direction, field: record.field, level: record.level, result: record.result, note: record.note }
}

export function RegistryRow({ record: initialRecord, directions, levels, results, canEdit }: RegistryRowProps) {
  const [record, setRecord] = useState(initialRecord)
  const [mode, setMode] = useState<'view' | 'edit'>(initialRecord.row_state === 'DRAFT' ? 'edit' : 'view')
  const [draft, setDraft] = useState<Draft>(draftFrom(initialRecord))
  const [status, setStatus] = useState<SaveStatus>('idle')
  const [conflictRecord, setConflictRecord] = useState<GiftedRecord | null>(null)
  const restoredRef = useRef(false)

  useEffect(() => {
    if (restoredRef.current) return
    restoredRef.current = true
    getDraft(record.id).then((saved) => {
      if (saved) {
        setDraft({ direction: saved.direction ?? record.direction, field: saved.field ?? record.field, level: saved.level ?? record.level, result: saved.result ?? record.result, note: saved.note ?? record.note })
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
    saveDraft({ recordId: record.id, version: record.version, ...next, savedAt: Date.now() })
  }

  async function handleSave() {
    setStatus('saving')
    try {
      const idempotencyKey = `${record.id}-${record.version}-${Date.now()}`
      const saved = await saveRegistryRow(
        record.id,
        { version: record.version, direction: draft.direction, field: draft.field, level: draft.level, result: draft.result, note: draft.note },
        idempotencyKey,
      )
      setRecord(saved)
      setDraft(draftFrom(saved))
      setStatus('saved')
      setMode('view')
      setConflictRecord(null)
      await deleteDraft(record.id)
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
    setRecord(conflictRecord)
    setDraft(draftFrom(conflictRecord))
    setStatus('idle')
    setConflictRecord(null)
    deleteDraft(record.id)
  }

  const readOnly = record.row_state === 'LOCKED' || !canEdit || mode === 'view'

  return (
    <tr className="border-b border-slate-100 align-top transition-colors last:border-0 hover:bg-slate-50">
      <td className="py-3 pr-4 font-medium text-slate-800">{record.snapshot_fio}</td>
      <td className="py-3 pr-4 text-slate-500">{record.snapshot_texnikum}</td>
      <td className="py-3 pr-4 text-slate-500">{record.snapshot_course}</td>
      <td className="min-w-[160px] py-3 pr-4">
        {readOnly ? (
          record.direction_name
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
          record.field_name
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
          record.level_name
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
          record.result_name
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
        {status === 'saved' && record.saved_at && (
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
              <Button
                className="flex items-center gap-1 px-3 py-1.5 text-xs"
                onClick={handleSave}
                disabled={status === 'saving'}
              >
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
