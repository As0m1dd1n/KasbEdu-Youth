import { motion } from 'framer-motion'
import { Card } from '../../components/ui'
import { formatPhone } from '../../lib/formatters'
import type { Me } from '../../api/types'

export function ProfilTab({ user }: { user: Me }) {
  const profile = user.student_profile
  if (!profile) return null

  const fields: [string, string][] = [
    ['F.I.O', user.full_name],
    ['Viloyat', profile.region],
    ['Tuman', profile.district],
    ['Mahalla', profile.mahalla || '—'],
    ['Texnikum nomi', profile.texnikum],
    ['Kursi', `${profile.course}-kurs`],
    ['Mutaxassislik', profile.specialty || '—'],
    ['Telefon', formatPhone(profile.phone)],
  ]

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
      <Card className="max-w-xl">
        <h2 className="mb-4 text-lg font-bold text-navy">Profil</h2>
        <dl className="flex flex-col divide-y divide-slate-100">
          {fields.map(([label, value]) => (
            <div key={label} className="flex flex-col gap-0.5 py-2.5 sm:flex-row sm:justify-between sm:gap-4">
              <dt className="text-sm text-slate-500">{label}</dt>
              <dd className="text-sm font-medium text-slate-800">{value}</dd>
            </div>
          ))}
        </dl>
      </Card>
    </motion.div>
  )
}
