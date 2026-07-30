import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from 'react'
import { motion } from 'framer-motion'

// --- Button ---------------------------------------------------------------

// framer-motion's own event props (onDrag, onAnimationStart, ...) collide
// with the native HTML ones of the same name — drop the native versions.
type NativeButtonProps = Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  'onDrag' | 'onDragStart' | 'onDragEnd' | 'onAnimationStart' | 'onAnimationEnd'
>

interface ButtonProps extends NativeButtonProps {
  variant?: 'primary' | 'secondary' | 'ghost'
}

const BUTTON_VARIANTS: Record<NonNullable<ButtonProps['variant']>, string> = {
  primary: 'bg-navy text-white hover:bg-blue',
  secondary: 'bg-blue text-white hover:opacity-90',
  ghost: 'bg-transparent text-navy border border-navy hover:bg-navy hover:text-white',
}

export function Button({ variant = 'primary', className = '', disabled, ...props }: ButtonProps) {
  return (
    <motion.button
      whileHover={disabled ? undefined : { scale: 1.02 }}
      whileTap={disabled ? undefined : { scale: 0.97 }}
      transition={{ duration: 0.15 }}
      disabled={disabled}
      className={`rounded-lg px-5 py-2.5 font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${BUTTON_VARIANTS[variant]} ${className}`}
      {...props}
    />
  )
}

// --- Card ------------------------------------------------------------------

export function Card({ className = '', ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`rounded-xl border border-brand-200/60 bg-white p-5 shadow-sm shadow-brand-950/[0.03] ${className}`}
      {...props}
    />
  )
}

// --- Badge -------------------------------------------------------------------

export type BadgeTone = 'green' | 'yellow' | 'red' | 'orange' | 'blue' | 'slate'

const BADGE_TONES: Record<BadgeTone, string> = {
  green: 'bg-green-100 text-green-800',
  yellow: 'bg-yellow-100 text-yellow-800',
  red: 'bg-red-100 text-red-800',
  orange: 'bg-orange-100 text-orange-800',
  blue: 'bg-brand-100 text-brand-800',
  slate: 'bg-slate-100 text-slate-700',
}

export function Badge({ tone = 'slate', children }: { tone?: BadgeTone; children: ReactNode }) {
  return (
    <span className={`rounded-full px-3 py-1 text-xs font-medium whitespace-nowrap ${BADGE_TONES[tone]}`}>
      {children}
    </span>
  )
}

// --- Spinner -----------------------------------------------------------------

export function Spinner({ className = 'h-6 w-6' }: { className?: string }) {
  return <div className={`animate-spin rounded-full border-2 border-navy border-t-transparent ${className}`} />
}

export function PageSpinner() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center">
      <Spinner />
    </div>
  )
}

// --- EmptyState --------------------------------------------------------------

interface EmptyStateProps {
  icon?: ReactNode
  title: string
  description?: string
  action?: ReactNode
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-brand-200 py-16 text-center">
      {icon && <div className="mb-2 text-brand-300">{icon}</div>}
      <p className="font-medium text-slate-600">{title}</p>
      {description && <p className="max-w-sm text-sm text-slate-400">{description}</p>}
      {action}
    </div>
  )
}

// --- StatCard ------------------------------------------------------------------

interface StatCardProps {
  label: string
  value: ReactNode
  icon?: ReactNode
  tone?: 'navy' | 'blue' | 'green' | 'yellow' | 'red'
  /** Only pass this when there's a real prior-period number to compare
   * against — never a decorative/fabricated trend. */
  delta?: { percent: number; caption: string }
}

const STAT_TONES: Record<NonNullable<StatCardProps['tone']>, string> = {
  navy: 'bg-navy/10 text-navy',
  blue: 'bg-blue/10 text-blue',
  green: 'bg-green-100 text-green-700',
  yellow: 'bg-yellow-100 text-yellow-700',
  red: 'bg-red-100 text-red-700',
}

export function StatCard({ label, value, icon, tone = 'navy', delta }: StatCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="flex items-center gap-4 rounded-xl border border-brand-200/60 bg-white p-4 shadow-sm shadow-brand-950/[0.03]"
    >
      {icon && <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${STAT_TONES[tone]}`}>{icon}</div>}
      <div>
        <div className="flex items-baseline gap-2">
          <span className="text-2xl font-bold text-slate-800">{value}</span>
          {delta && (
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${
                delta.percent >= 0 ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
              }`}
            >
              {delta.percent >= 0 ? '+' : ''}
              {delta.percent}%<span className="font-normal text-slate-400">{delta.caption}</span>
            </span>
          )}
        </div>
        <div className="text-xs text-slate-400">{label}</div>
      </div>
    </motion.div>
  )
}
