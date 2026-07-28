import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'

const FIELD_BORDER = 'focus:border-blue focus:ring-2 focus:ring-blue/30'

// --- Input -------------------------------------------------------------------

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string
  error?: string
  icon?: ReactNode
}

export function Input({ label, error, icon, id, className = '', ...props }: InputProps) {
  return (
    <div className="flex flex-col gap-1">
      {label && (
        <label htmlFor={id} className="text-sm font-medium text-navy">
          {label}
        </label>
      )}
      <div className="relative">
        {icon && <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">{icon}</span>}
        <input
          id={id}
          className={`w-full rounded-lg border px-3 py-2 outline-none ${FIELD_BORDER} ${icon ? 'pl-9' : ''} ${
            error ? 'border-red-500' : 'border-slate-300'
          } ${className}`}
          {...props}
        />
      </div>
      {error && <span className="text-sm text-red-600">{error}</span>}
    </div>
  )
}

// --- Select ------------------------------------------------------------------

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string
  error?: string
  options: string[]
  placeholder?: string
}

export function Select({ label, error, options, placeholder = 'Tanlang', id, className = '', ...props }: SelectProps) {
  return (
    <div className="flex flex-col gap-1">
      {label && (
        <label htmlFor={id} className="text-sm font-medium text-navy">
          {label}
        </label>
      )}
      <select
        id={id}
        className={`rounded-lg border bg-white px-3 py-2 outline-none disabled:cursor-not-allowed disabled:bg-slate-100 ${FIELD_BORDER} ${
          error ? 'border-red-500' : 'border-slate-300'
        } ${className}`}
        {...props}
      >
        <option value="">{placeholder}</option>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
      {error && <span className="text-sm text-red-600">{error}</span>}
    </div>
  )
}

// --- Textarea ------------------------------------------------------------------

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string
  error?: string
}

export function Textarea({ label, error, id, className = '', ...props }: TextareaProps) {
  return (
    <div className="flex flex-col gap-1">
      {label && (
        <label htmlFor={id} className="text-sm font-medium text-navy">
          {label}
        </label>
      )}
      <textarea
        id={id}
        className={`rounded-lg border px-3 py-2 outline-none ${FIELD_BORDER} ${error ? 'border-red-500' : 'border-slate-300'} ${className}`}
        {...props}
      />
      {error && <span className="text-sm text-red-600">{error}</span>}
    </div>
  )
}

// --- FileUpload ------------------------------------------------------------------

interface FileUploadProps {
  label?: string
  accept?: string
  required?: boolean
  error?: string
  file: File | null
  onChange: (file: File | null) => void
}

export function FileUpload({ label, accept, required, error, file, onChange }: FileUploadProps) {
  const id = useId()

  return (
    <div className="flex flex-col gap-1">
      {label && (
        <label htmlFor={id} className="text-sm font-medium text-navy">
          {label}
          {required && <span className="text-red-600"> *</span>}
        </label>
      )}
      <label
        htmlFor={id}
        className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-dashed px-3 py-2 text-sm hover:border-blue ${
          error ? 'border-red-500' : 'border-slate-300'
        }`}
      >
        <span className={file ? 'text-slate-800' : 'text-slate-400'}>{file ? file.name : 'Faylni tanlang (PDF)'}</span>
        <span className="shrink-0 rounded-md bg-navy px-3 py-1 text-xs text-white">Tanlash</span>
      </label>
      <input id={id} type="file" accept={accept} className="hidden" onChange={(e) => onChange(e.target.files?.[0] ?? null)} />
      {error && <span className="text-sm text-red-600">{error}</span>}
    </div>
  )
}
