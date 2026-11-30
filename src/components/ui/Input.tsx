import { useId, useState, type InputHTMLAttributes, type ReactNode } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { cn } from '@/lib/cn'

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string
  /** Label dengan markup (mis. tanda wajib). */
  labelNode?: ReactNode
  hint?: string
  error?: string
}

export function Input({ label, labelNode, hint, error, className, id, type, ...props }: InputProps) {
  const autoId = useId()
  const inputId = id ?? autoId
  const isPassword = type === 'password'
  const [showPassword, setShowPassword] = useState(false)
  const inputType = isPassword && showPassword ? 'text' : type

  return (
    <div className="flex flex-col gap-1.5">
      {(labelNode ?? label) && (
        <label htmlFor={inputId} className="text-sm font-semibold">
          {labelNode ?? label}
        </label>
      )}
      <div className="relative">
        <input
          id={inputId}
          type={inputType}
          aria-invalid={!!error}
          className={cn(
            'h-11 w-full rounded-xl bg-surface px-3.5 text-sm ring-1 ring-line transition placeholder:text-muted/70',
            'focus:outline-none focus:ring-2 focus:ring-brand-600',
            error && 'ring-danger focus:ring-danger',
            isPassword && 'pr-11',
            className,
          )}
          {...props}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            disabled={props.disabled}
            aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
            aria-pressed={showPassword}
            aria-controls={inputId}
            title={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
            className={cn(
              'absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r-xl text-muted transition',
              'hover:text-ink focus-visible:text-brand-600 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50',
            )}
          >
            {showPassword ? <EyeOff className="size-4.5" aria-hidden /> : <Eye className="size-4.5" aria-hidden />}
          </button>
        )}
      </div>
      {(error || hint) && (
        <p className={cn('text-xs', error ? 'text-danger' : 'text-muted')}>{error ?? hint}</p>
      )}
    </div>
  )
}
