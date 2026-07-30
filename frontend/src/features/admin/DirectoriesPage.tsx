import { useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Award, BadgeCheck, GraduationCap, Layers, Network, Plus, Power } from 'lucide-react'
import { Button, Card, Input, Modal, Select, StatCard, Tree, useToast, type TreeNode } from '../../components/ui'
import {
  adminCreateCertificate,
  adminCreateDirection,
  adminCreateField,
  adminCreateLevel,
  adminCreateResult,
  adminListDirections,
  adminListLevels,
  adminListResults,
  adminUpdateCertificate,
  adminUpdateDirection,
  adminUpdateField,
  adminUpdateLevel,
  adminUpdateResult,
} from '../../api/directories'
import type { Certificate, Direction, DirectoryField, Level, Result } from '../../api/types'

type FormKind = 'direction' | 'field' | 'level' | 'result' | 'certificate'

interface FormState {
  kind: FormKind
  id?: number
  name: string
  directionId?: number
  fieldId?: number
  isActive: boolean
}

export default function DirectoriesPage() {
  const queryClient = useQueryClient()
  const toast = useToast()
  const [form, setForm] = useState<FormState | null>(null)

  const directionsQuery = useQuery({ queryKey: ['adminDirections'], queryFn: adminListDirections })
  const levelsQuery = useQuery({ queryKey: ['adminLevels'], queryFn: adminListLevels })
  const resultsQuery = useQuery({ queryKey: ['adminResults'], queryFn: adminListResults })

  function invalidate() {
    queryClient.invalidateQueries({ queryKey: ['adminDirections'] })
    queryClient.invalidateQueries({ queryKey: ['adminLevels'] })
    queryClient.invalidateQueries({ queryKey: ['adminResults'] })
    queryClient.invalidateQueries({ queryKey: ['directions'] })
    queryClient.invalidateQueries({ queryKey: ['levels'] })
    queryClient.invalidateQueries({ queryKey: ['results'] })
  }

  const saveMutation = useMutation({
    mutationFn: async (f: FormState) => {
      if (f.kind === 'direction') {
        return f.id ? adminUpdateDirection(f.id, { name_uz: f.name, is_active: f.isActive }) : adminCreateDirection({ name_uz: f.name })
      }
      if (f.kind === 'field') {
        return f.id
          ? adminUpdateField(f.id, { name_uz: f.name, is_active: f.isActive })
          : adminCreateField(f.directionId!, { name_uz: f.name })
      }
      if (f.kind === 'level') {
        return f.id ? adminUpdateLevel(f.id, { name_uz: f.name, is_active: f.isActive }) : adminCreateLevel({ name_uz: f.name })
      }
      if (f.kind === 'certificate') {
        return f.id
          ? adminUpdateCertificate(f.id, { name_uz: f.name, is_active: f.isActive })
          : adminCreateCertificate(f.fieldId!, { name_uz: f.name })
      }
      return f.id ? adminUpdateResult(f.id, { name_uz: f.name, is_active: f.isActive }) : adminCreateResult({ name_uz: f.name })
    },
    onSuccess: () => {
      invalidate()
      setForm(null)
      toast.show('Saqlandi')
    },
    onError: () => toast.show('Xatolik yuz berdi', 'error'),
  })

  const toggleActive = useMutation({
    mutationFn: async ({ kind, id, isActive }: { kind: FormKind; id: number; isActive: boolean }) => {
      const updaters = {
        direction: adminUpdateDirection,
        field: adminUpdateField,
        level: adminUpdateLevel,
        result: adminUpdateResult,
        certificate: adminUpdateCertificate,
      }
      return updaters[kind](id, { is_active: isActive })
    },
    onSuccess: () => invalidate(),
  })

  const directions = directionsQuery.data ?? []

  const treeNodes: TreeNode[] = directions.map((direction: Direction) => ({
    id: direction.id,
    dimmed: !direction.is_active,
    label: direction.name_uz,
    meta: (
      <>
        <IconButton
          onClick={() =>
            setForm({ kind: 'field', directionId: direction.id, name: '', isActive: true })
          }
          title="Soha qo'shish"
        >
          <Plus className="h-3.5 w-3.5" />
        </IconButton>
        <IconButton
          onClick={() => setForm({ kind: 'direction', id: direction.id, name: direction.name_uz, isActive: direction.is_active })}
          title="Tahrirlash"
        >
          Tahrirlash
        </IconButton>
        <IconButton
          onClick={() => toggleActive.mutate({ kind: 'direction', id: direction.id, isActive: !direction.is_active })}
          title={direction.is_active ? 'Faolsizlantirish' : 'Faollashtirish'}
        >
          <Power className="h-3.5 w-3.5" />
        </IconButton>
      </>
    ),
    children: direction.fields.map((field: DirectoryField) => ({
      id: `field-${field.id}`,
      dimmed: !field.is_active,
      label: field.name_uz,
      meta: (
        <>
          <IconButton onClick={() => setForm({ kind: 'certificate', fieldId: field.id, name: '', isActive: true })} title="Sertifikat qo'shish">
            <Plus className="h-3.5 w-3.5" />
          </IconButton>
          <IconButton onClick={() => setForm({ kind: 'field', id: field.id, name: field.name_uz, isActive: field.is_active })} title="Tahrirlash">
            Tahrirlash
          </IconButton>
          <IconButton
            onClick={() => toggleActive.mutate({ kind: 'field', id: field.id, isActive: !field.is_active })}
            title={field.is_active ? 'Faolsizlantirish' : 'Faollashtirish'}
          >
            <Power className="h-3.5 w-3.5" />
          </IconButton>
        </>
      ),
      children: field.certificates.map((certificate: Certificate) => ({
        id: `certificate-${certificate.id}`,
        dimmed: !certificate.is_active,
        label: certificate.name_uz,
        meta: (
          <>
            <IconButton
              onClick={() => setForm({ kind: 'certificate', id: certificate.id, name: certificate.name_uz, isActive: certificate.is_active })}
              title="Tahrirlash"
            >
              Tahrirlash
            </IconButton>
            <IconButton
              onClick={() => toggleActive.mutate({ kind: 'certificate', id: certificate.id, isActive: !certificate.is_active })}
              title={certificate.is_active ? 'Faolsizlantirish' : 'Faollashtirish'}
            >
              <Power className="h-3.5 w-3.5" />
            </IconButton>
          </>
        ),
      })),
    })),
  }))

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-navy">Yo'nalishlar va sohalar</h1>
          <p className="text-sm text-slate-500">Direktoriyalar hech qachon o'chirilmaydi — faqat faolsizlantiriladi.</p>
        </div>
        <Button className="flex items-center gap-1.5" onClick={() => setForm({ kind: 'direction', name: '', isActive: true })}>
          <Plus className="h-4 w-4" /> Yo'nalish
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <StatCard label="Yo'nalishlar" value={directions.filter((d) => d.is_active).length} icon={<Network className="h-5 w-5" />} />
        <StatCard
          label="Sohalar"
          value={directions.reduce((sum, d) => sum + d.fields.filter((f) => f.is_active).length, 0)}
          icon={<Layers className="h-5 w-5" />}
          tone="blue"
        />
        <StatCard
          label="Sertifikatlar"
          value={directions.reduce(
            (sum, d) => sum + d.fields.reduce((fsum, f) => fsum + f.certificates.filter((c) => c.is_active).length, 0),
            0,
          )}
          icon={<BadgeCheck className="h-5 w-5" />}
          tone="blue"
        />
        <StatCard
          label="Darajalar"
          value={(levelsQuery.data ?? []).filter((l) => l.is_active).length}
          icon={<GraduationCap className="h-5 w-5" />}
          tone="green"
        />
        <StatCard
          label="Natijalar"
          value={(resultsQuery.data ?? []).filter((r) => r.is_active).length}
          icon={<Award className="h-5 w-5" />}
          tone="yellow"
        />
      </div>

      <Card>
        <Tree nodes={treeNodes} />
      </Card>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <FlatListCard
          title="Darajalar"
          items={levelsQuery.data ?? []}
          onAdd={() => setForm({ kind: 'level', name: '', isActive: true })}
          onEdit={(item: Level) => setForm({ kind: 'level', id: item.id, name: item.name_uz, isActive: item.is_active })}
          onToggle={(item: Level) => toggleActive.mutate({ kind: 'level', id: item.id, isActive: !item.is_active })}
        />
        <FlatListCard
          title="Natijalar"
          items={resultsQuery.data ?? []}
          onAdd={() => setForm({ kind: 'result', name: '', isActive: true })}
          onEdit={(item: Result) => setForm({ kind: 'result', id: item.id, name: item.name_uz, isActive: item.is_active })}
          onToggle={(item: Result) => toggleActive.mutate({ kind: 'result', id: item.id, isActive: !item.is_active })}
        />
      </div>

      <Modal open={!!form} onClose={() => setForm(null)} title={form?.id ? 'Tahrirlash' : "Qo'shish"}>
        {form && (
          <div className="flex flex-col gap-3">
            <Input label="Nomi (uz)" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoFocus />
            {form.id && (
              <Select
                label="Holati"
                options={['Faol', 'Faol emas']}
                value={form.isActive ? 'Faol' : 'Faol emas'}
                onChange={(e) => setForm({ ...form, isActive: e.target.value === 'Faol' })}
              />
            )}
            <Button onClick={() => saveMutation.mutate(form)} disabled={!form.name.trim() || saveMutation.isPending}>
              Saqlash
            </Button>
          </div>
        )}
      </Modal>
    </div>
  )
}

function IconButton({ children, onClick, title }: { children: ReactNode; onClick: () => void; title: string }) {
  return (
    <button
      onClick={(e) => {
        e.stopPropagation()
        onClick()
      }}
      title={title}
      className="rounded p-1 text-xs text-slate-400 hover:bg-slate-200 hover:text-navy"
    >
      {children}
    </button>
  )
}

function FlatListCard<T extends { id: number; name_uz: string; is_active: boolean }>({
  title,
  items,
  onAdd,
  onEdit,
  onToggle,
}: {
  title: string
  items: T[]
  onAdd: () => void
  onEdit: (item: T) => void
  onToggle: (item: T) => void
}) {
  return (
    <Card>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-bold text-navy">{title}</h2>
        <Button variant="ghost" className="flex items-center gap-1 px-2 py-1 text-xs" onClick={onAdd}>
          <Plus className="h-3.5 w-3.5" /> Qo'shish
        </Button>
      </div>
      <ul className="flex flex-col divide-y divide-slate-100">
        {items.length === 0 && (
          <li className="flex items-center gap-2 py-4 text-sm text-slate-400">
            <Network className="h-4 w-4" /> Hozircha mavjud emas
          </li>
        )}
        {items.map((item) => (
          <li key={item.id} className={`flex items-center justify-between py-2 text-sm ${!item.is_active ? 'opacity-50' : ''}`}>
            <span>{item.name_uz}</span>
            <div className="flex gap-1">
              <IconButton onClick={() => onEdit(item)} title="Tahrirlash">
                Tahrirlash
              </IconButton>
              <IconButton onClick={() => onToggle(item)} title="Holatni almashtirish">
                <Power className="h-3.5 w-3.5" />
              </IconButton>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  )
}
