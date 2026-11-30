import { useId } from 'react'
import { Check } from 'lucide-react'
import { Input } from '@/components/ui'
import { cn } from '@/lib/cn'
import type { FormField } from '@/lib/types'
import { optionsOf, type AnswerValue } from './form-fields'

const label = (f: FormField) => (
  <>
    {f.label}
    {f.required && f.type !== 'boolean' && <span className="text-danger"> *</span>}
  </>
)

const controlCls = 'rounded-xl bg-surface px-3.5 text-sm ring-1 ring-line transition placeholder:text-muted/70 focus:outline-none focus:ring-2 focus:ring-brand-600'

/**
 * Satu kolom formulir pendaftaran — dirender dari definisi builder penyelenggara
 * (`form.fields` di GET /events/:slug).
 */
export function FormFieldInput({ field: f, value, error, onChange }: { field: FormField; value: AnswerValue; error?: string; onChange: (v: AnswerValue) => void }) {
  const id = useId()
  const hint = error ?? f.helpText ?? undefined
  const hintEl = hint && <p className={cn('text-xs', error ? 'text-danger' : 'text-muted')}>{hint}</p>
  const v = f.validation ?? {}

  switch (f.type) {
    case 'heading':
      return <p className="col-span-full mt-2 border-t border-line pt-4 text-sm font-extrabold tracking-wide text-ink uppercase">{f.label}</p>

    case 'boolean':
      return (
        <div className="col-span-full flex flex-col gap-1">
          <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-paper p-3 text-sm ring-1 ring-line has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-600">
            <input type="checkbox" checked={value === true} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" aria-invalid={!!error} />
            <span className={cn('mt-0.5 grid size-5 shrink-0 place-items-center rounded-md ring-1', value === true ? 'bg-brand-600 text-white ring-brand-600' : 'bg-surface ring-line')}>
              {value === true && <Check className="size-3.5" strokeWidth={3} />}
            </span>
            <span>
              {f.label}
              {f.required && <span className="text-danger"> *</span>}
            </span>
          </label>
          {hintEl}
        </div>
      )

    case 'gender':
    case 'blood_type':
    case 'jersey_size':
    case 'radio': {
      const opts = optionsOf(f)
      return (
        <fieldset className={cn('flex flex-col gap-1.5', (f.type === 'radio' || opts.length > 4) && 'col-span-full')}>
          <legend className="mb-1.5 text-sm font-semibold">{label(f)}</legend>
          <div className="flex flex-wrap gap-2">
            {opts.map((o) => (
              <label
                key={o.value}
                className={cn(
                  'grid h-10 min-w-11 cursor-pointer place-items-center rounded-lg px-3 text-sm font-bold ring-1 transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-600',
                  value === o.value ? 'bg-ink text-white ring-ink' : 'bg-surface ring-line hover:ring-brand-200',
                  error && value !== o.value && 'ring-danger/50',
                )}
              >
                <input type="radio" name={id} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} className="sr-only" />
                {o.label}
              </label>
            ))}
          </div>
          {hintEl}
        </fieldset>
      )
    }

    case 'checkbox': {
      const arr = Array.isArray(value) ? value : []
      return (
        <fieldset className="col-span-full flex flex-col gap-1.5">
          <legend className="mb-1.5 text-sm font-semibold">{label(f)}</legend>
          <div className="flex flex-wrap gap-2">
            {optionsOf(f).map((o) => {
              const on = arr.includes(o.value)
              return (
                <label key={o.value} className={cn('flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold ring-1 has-[:focus-visible]:ring-2', on ? 'bg-brand-50 text-brand-700 ring-brand-200' : 'ring-line hover:ring-brand-200')}>
                  <input type="checkbox" checked={on} onChange={() => onChange(on ? arr.filter((x) => x !== o.value) : [...arr, o.value])} className="size-4 accent-brand-600" />
                  {o.label}
                </label>
              )
            })}
          </div>
          {hintEl}
        </fieldset>
      )
    }

    case 'select':
      return (
        <div className="flex flex-col gap-1.5">
          <label htmlFor={id} className="text-sm font-semibold">
            {label(f)}
          </label>
          <select id={id} value={String(value)} onChange={(e) => onChange(e.target.value)} aria-invalid={!!error} className={cn(controlCls, 'h-11', error && 'ring-danger')}>
            <option value="">{f.placeholder ?? 'Pilih…'}</option>
            {optionsOf(f).map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          {hintEl}
        </div>
      )

    case 'textarea':
      return (
        <div className="col-span-full flex flex-col gap-1.5">
          <label htmlFor={id} className="text-sm font-semibold">
            {label(f)}
          </label>
          <textarea
            id={id}
            rows={3}
            value={String(value)}
            maxLength={v.maxLength ?? 2000}
            placeholder={f.placeholder ?? undefined}
            onChange={(e) => onChange(e.target.value)}
            aria-invalid={!!error}
            className={cn(controlCls, 'py-2.5', error && 'ring-danger')}
          />
          {hintEl}
        </div>
      )

    default: {
      const props: React.InputHTMLAttributes<HTMLInputElement> = {
        email: { type: 'email', autoComplete: 'email', inputMode: 'email' as const },
        phone: { type: 'tel', autoComplete: 'tel', inputMode: 'tel' as const, placeholder: '08xxxxxxxxxx' },
        nik: { inputMode: 'numeric' as const, maxLength: 16, placeholder: '16 digit NIK' },
        number: { type: 'number', min: v.min, max: v.max, inputMode: 'numeric' as const },
        date: { type: 'date' },
        file: { type: 'url', placeholder: 'https://… (tautan Google Drive, dll.)' },
        text: { maxLength: v.maxLength ?? 255, autoComplete: f.key === 'full_name' ? 'name' : undefined },
      }[f.type as string] ?? {}
      return (
        <Input
          {...props}
          placeholder={f.placeholder ?? props.placeholder}
          value={String(value)}
          onChange={(e) => onChange(e.target.value)}
          error={error}
          hint={f.helpText ?? undefined}
          labelNode={label(f)}
        />
      )
    }
  }
}
