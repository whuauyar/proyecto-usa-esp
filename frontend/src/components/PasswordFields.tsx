import { useTranslation } from 'react-i18next'
import Field from './Field'
import PasswordInput from './PasswordInput'

export const PASSWORD_MIN = 10

/** Puntuación simple 0-4: longitud y variedad de caracteres */
export function passwordScore(password: string, email = '') {
  if (!password) return 0
  if (password.length < PASSWORD_MIN) return 1
  const lower = password.toLowerCase()
  if (email && (lower === email.toLowerCase() || lower === email.toLowerCase().split('@')[0])) return 1
  let kinds = 0
  if (/[a-z]/.test(password)) kinds++
  if (/[A-Z]/.test(password)) kinds++
  if (/\d/.test(password)) kinds++
  if (/[^A-Za-z0-9]/.test(password)) kinds++
  let score = kinds >= 3 ? 3 : 2
  if (password.length >= 14 && kinds >= 3) score = 4
  return score
}

const COLORS = ['bg-slate-200', 'bg-red-500', 'bg-amber-500', 'bg-lime-500', 'bg-green-600']

export function PasswordStrength({ password, email }: { password: string; email?: string }) {
  const { t } = useTranslation()
  const score = passwordScore(password, email)
  return (
    <div className="mt-1.5" aria-live="polite">
      <div className="flex gap-1">
        {[1, 2, 3, 4].map((i) => (
          <span key={i} className={`h-1.5 flex-1 rounded-full ${i <= score ? COLORS[score] : 'bg-slate-200'}`} />
        ))}
      </div>
      <p className="mt-1 text-xs text-slate-500">
        {password ? t(`password.strength.${score}`) : t('password.hint', { min: PASSWORD_MIN })}
      </p>
    </div>
  )
}

/**
 * Contraseña nueva + confirmación, con medidor. Los nombres de los campos coinciden
 * con los de la API (password, passwordConfirmation) para mostrar sus errores.
 */
export default function PasswordFields({
  password,
  confirmation,
  onPassword,
  onConfirmation,
  errors = {},
  email,
  label,
}: {
  password: string
  confirmation: string
  onPassword: (value: string) => void
  onConfirmation: (value: string) => void
  errors?: Record<string, string>
  email?: string
  label?: string
}) {
  const { t } = useTranslation()
  const mismatch = confirmation.length > 0 && confirmation !== password
  return (
    <>
      <div>
        <Field label={label ?? t('password.new')} error={errors.password}>
          <PasswordInput
            className="input"
            autoComplete="new-password"
            value={password}
            onChange={(e) => onPassword(e.target.value)}
          />
        </Field>
        <PasswordStrength password={password} email={email} />
      </div>
      <Field
        label={t('password.confirm')}
        error={errors.passwordConfirmation ?? (mismatch ? t('validation.confirmed') : undefined)}
      >
        <PasswordInput
          className="input"
          autoComplete="new-password"
          value={confirmation}
          onChange={(e) => onConfirmation(e.target.value)}
        />
      </Field>
    </>
  )
}

/** Contraseña generada: se muestra una sola vez, con botón para copiarla */
export function GeneratedPassword({ value, onDone }: { value: string; onDone: () => void }) {
  const { t } = useTranslation()
  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-600">{t('password.generatedHelp')}</p>
      <div className="flex items-center gap-2">
        <code className="flex-1 select-all rounded-lg bg-slate-100 px-3 py-2 font-mono text-base">{value}</code>
        <button
          type="button"
          className="btn-secondary px-3 py-1.5"
          onClick={() => navigator.clipboard?.writeText(value)}
        >
          {t('password.copy')}
        </button>
      </div>
      <div className="flex justify-end">
        <button type="button" className="btn-primary" onClick={onDone}>
          {t('password.copiedDone')}
        </button>
      </div>
    </div>
  )
}
