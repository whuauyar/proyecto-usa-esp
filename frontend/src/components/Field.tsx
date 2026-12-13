import type { ReactNode } from 'react'

export default function Field({
  label,
  error,
  help,
  children,
  className = '',
}: {
  label: string
  error?: string
  help?: string
  children: ReactNode
  className?: string
}) {
  return (
    <label className={`block ${className}`}>
      <span className="label">{label}</span>
      {children}
      {error ? (
        <span className="mt-1 block text-xs text-red-600">{error}</span>
      ) : help ? (
        <span className="mt-1 block text-xs text-slate-500">{help}</span>
      ) : null}
    </label>
  )
}
