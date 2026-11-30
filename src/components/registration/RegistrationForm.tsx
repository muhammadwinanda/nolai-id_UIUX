import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { Plus, Tag, Timer, Trash2, X } from 'lucide-react'
import { Button, Card } from '@/components/ui'
import { Alert, Spinner } from '@/components/States'
import { FormFieldInput } from '@/components/FormFieldInput'
import { emptyValue, fieldsFor, type AnswerValue } from '@/components/form-fields'
import { api, ApiError, friendlyMessage } from '@/lib/api'
import { cn } from '@/lib/cn'
import { rupiah, sisaWaktu } from '@/lib/format'
import { saveOrder } from '@/lib/session'
import type { EventDetail, Quote, RegisterResult } from '@/lib/types'

interface Runner {
  categoryId: string
  answers: Record<string, AnswerValue>
}

type FieldErrors = Record<number, Record<string, string>>

const draftKey = (slug: string) => `nolai.draft.${slug}`

/** Galat yang membuat pelari harus antre ulang. */
const QUEUE_CODES = ['QUEUE_REQUIRED', 'QUEUE_PASS_EXPIRED', 'QUEUE_PASS_USED']

function useCountdown(until: string | null) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!until) return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [until])
  return until ? Math.max((new Date(until).getTime() - now) / 1000, 0) : null
}

/**
 * Formulir pendaftaran white-label: kolom mengikuti builder penyelenggara, harga dihitung
 * server (POST /quote), lalu POST /register → halaman pembayaran gateway.
 */
export function RegistrationForm({
  event,
  queuePass,
  passExpiresAt,
  onQueueReset,
  onRegistered,
  onEventChanged,
}: {
  event: EventDetail
  queuePass: string | null
  passExpiresAt: string | null
  onQueueReset: () => void
  onRegistered: () => void
  onEventChanged: () => void
}) {
  const navigate = useNavigate()
  const fields = event.form?.fields ?? []
  const available = event.categories.filter((c) => c.remaining > 0 && c.currentPrice)
  const firstCat = available[0]?.id ?? event.categories[0]?.id ?? ''

  const blankRunner = (categoryId = firstCat): Runner => ({
    categoryId,
    answers: Object.fromEntries(fields.map((f) => [f.key, emptyValue(f)])),
  })

  const [runners, setRunners] = useState<Runner[]>(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(draftKey(event.slug)) ?? 'null') as Runner[] | null
      if (saved?.length) return saved.map((r) => (event.categories.some((c) => c.id === r.categoryId) ? r : { ...r, categoryId: firstCat }))
    } catch {
      // abaikan draf rusak
    }
    return [blankRunner()]
  })
  const [promoInput, setPromoInput] = useState('')
  const [promo, setPromo] = useState<string>()
  const [promoError, setPromoError] = useState<string>()
  const [quote, setQuote] = useState<Quote | null>(null)
  const [quoting, setQuoting] = useState(false)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState<{ title?: string; message: string; tone?: 'danger' | 'warning' }>()
  const [submitting, setSubmitting] = useState(false)
  const [waitUntil, setWaitUntil] = useState<string | null>(null)
  const waitLeft = useCountdown(waitUntil)
  const passLeft = useCountdown(passExpiresAt)

  // Simpan draf (kalau halaman dimuat ulang saat antre / galat jaringan)
  useEffect(() => {
    try {
      sessionStorage.setItem(draftKey(event.slug), JSON.stringify(runners))
    } catch {
      // abaikan
    }
  }, [runners, event.slug])

  // Harga resmi dari server setiap kategori/promo berubah
  const categoryIds = runners.map((r) => r.categoryId).join(',')
  useEffect(() => {
    if (!event.registrationOpen || !categoryIds || categoryIds.split(',').some((id) => !id)) return
    const ctrl = new AbortController()
    const t = setTimeout(() => {
      setQuoting(true)
      api<Quote>(`/events/${event.slug}/quote`, { method: 'POST', body: { categoryIds: categoryIds.split(','), promoCode: promo }, signal: ctrl.signal })
        .then((q) => {
          setQuote(q)
          setPromoError(undefined)
        })
        .catch((e: unknown) => {
          if ((e as Error).name === 'AbortError') return
          if (e instanceof ApiError && e.code === 'PROMO_INVALID') {
            setPromoError(e.message)
            setPromo(undefined)
          } else setQuote(null)
        })
        .finally(() => setQuoting(false))
    }, 250)
    return () => {
      clearTimeout(t)
      ctrl.abort()
    }
  }, [categoryIds, promo, event.slug, event.registrationOpen])

  const fallbackTotal = useMemo(() => {
    const sub = runners.reduce((n, r) => n + (event.categories.find((c) => c.id === r.categoryId)?.currentPrice?.price ?? 0), 0)
    return { subtotal: sub, serviceFeeTotal: sub > 0 ? event.serviceFee : 0, discountTotal: 0, total: sub > 0 ? sub + event.serviceFee : 0 }
  }, [runners, event])
  const price = quote ?? fallbackTotal

  const setAnswer = (i: number, key: string, v: AnswerValue) => {
    setRunners((rs) => rs.map((r, j) => (j === i ? { ...r, answers: { ...r.answers, [key]: v } } : r)))
    setErrors((e) => (e[i]?.[key] ? { ...e, [i]: { ...e[i], [key]: '' } } : e))
    setFormError((f) => (f?.message.startsWith('Periksa kembali') ? undefined : f))
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (submitting || (waitLeft ?? 0) > 0) return
    setSubmitting(true)
    setFormError(undefined)
    setErrors({})
    try {
      const body = {
        participants: runners.map((r) => ({
          categoryId: r.categoryId,
          answers: Object.fromEntries(fieldsFor(fields, r.categoryId).filter((f) => f.type !== 'heading').map((f) => [f.key, r.answers[f.key] ?? emptyValue(f)])),
        })),
        promoCode: promo,
      }
      const res = await api<RegisterResult>(`/events/${event.slug}/register`, {
        method: 'POST',
        body,
        headers: queuePass ? { 'X-Queue-Pass': queuePass } : undefined,
      })
      const email = String(runners[0].answers.email ?? '').trim().toLowerCase()
      saveOrder({ code: res.orderCode, email, event: event.name, at: new Date().toISOString() })
      sessionStorage.removeItem(draftKey(event.slug))
      onRegistered()
      if (res.payment?.paymentUrl) window.location.assign(res.payment.paymentUrl)
      else navigate(`/pesanan/${res.orderCode}?email=${encodeURIComponent(email)}`)
    } catch (err) {
      handleError(err)
    } finally {
      setSubmitting(false)
    }
  }

  function handleError(err: unknown) {
    if (!(err instanceof ApiError)) return setFormError({ message: friendlyMessage(err) })
    const d = err.details as { participants?: FieldErrors } | undefined
    switch (err.code) {
      case 'VALIDATION_FAILED':
        if (d?.participants) {
          setErrors(d.participants)
          setFormError({ message: 'Periksa kembali kolom yang ditandai merah.' })
          setTimeout(() => document.querySelector('[aria-invalid="true"]')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50)
        } else setFormError({ message: err.message })
        return
      case 'SOLD_OUT':
        onEventChanged()
        return setFormError({ title: 'Kuota habis', message: `${err.message}. Pilih kategori lain bila masih tersedia.` })
      case 'PRICE_CHANGED':
        onEventChanged()
        setQuote(null)
        return setFormError({ tone: 'warning', title: 'Harga berubah', message: 'Kuota harga ini baru saja habis. Harga terbaru sudah dimuat — periksa total lalu kirim lagi.' })
      case 'RATE_LIMITED':
        setWaitUntil(new Date(Date.now() + (err.retryAfter ?? 60) * 1000).toISOString())
        return setFormError({ tone: 'warning', message: friendlyMessage(err) })
      default:
        if (QUEUE_CODES.includes(err.code)) {
          onQueueReset()
          return setFormError({ tone: 'warning', title: 'Giliran Anda habis', message: err.message })
        }
        return setFormError({ message: friendlyMessage(err) })
    }
  }

  const passWarning = passLeft != null && passLeft < 120

  return (
    <Card className="p-0">
      <div className="border-b border-line p-6">
        <p className="text-sm text-muted">Formulir pendaftaran</p>
        <p className="display text-2xl">Daftar sekarang</p>
        {passLeft != null && (
          <p className={cn('mt-3 flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold', passWarning ? 'bg-danger/10 text-danger' : 'bg-success/10 text-success')}>
            <Timer className="size-4" /> Giliran Anda — selesaikan dalam {sisaWaktu(passLeft)}
          </p>
        )}
      </div>
      <form onSubmit={submit} className="flex flex-col gap-6 p-6" noValidate>
        {runners.map((r, i) => {
          const active = fieldsFor(fields, r.categoryId)
          return (
            <section key={i} className="flex flex-col gap-4" aria-label={`Peserta ${i + 1}`}>
              {runners.length > 1 && (
                <div className="flex items-center justify-between">
                  <p className="text-sm font-extrabold">Peserta {i + 1}</p>
                  <button type="button" onClick={() => setRunners((rs) => rs.filter((_, j) => j !== i))} className="flex items-center gap-1 text-xs font-semibold text-danger hover:underline">
                    <Trash2 className="size-3.5" /> Hapus
                  </button>
                </div>
              )}
              <fieldset>
                <legend className="mb-2 text-sm font-semibold">Kategori</legend>
                <div className="grid grid-cols-3 gap-2">
                  {event.categories.map((c) => {
                    const disabled = c.remaining <= 0 || !c.currentPrice
                    const on = r.categoryId === c.id
                    return (
                      <label
                        key={c.id}
                        className={cn(
                          'rounded-xl p-3 text-center ring-1 transition has-[:focus-visible]:ring-2',
                          disabled ? 'cursor-not-allowed bg-paper text-muted ring-line' : 'cursor-pointer',
                          on && !disabled ? 'bg-brand-600 text-white ring-brand-600' : !disabled && 'bg-surface ring-line hover:ring-brand-200',
                        )}
                      >
                        <input type="radio" name={`cat-${i}`} value={c.id} checked={on} disabled={disabled} onChange={() => setRunners((rs) => rs.map((x, j) => (j === i ? { ...x, categoryId: c.id } : x)))} className="sr-only" />
                        <span className="display block text-lg">{c.code}</span>
                        <span className={cn('text-xs', on && !disabled ? 'text-white/80' : 'text-muted')}>
                          {c.remaining <= 0 ? 'Habis' : c.currentPrice ? rupiah(c.currentPrice.price) : 'Belum dijual'}
                        </span>
                      </label>
                    )
                  })}
                </div>
                {errors[i]?.categoryId && <p className="mt-1 text-xs text-danger">{errors[i].categoryId}</p>}
              </fieldset>
              <div className="grid gap-4">
                {active.map((f) => (
                  <FormFieldInput key={f.key} field={f} value={r.answers[f.key] ?? emptyValue(f)} error={errors[i]?.[f.key] || undefined} onChange={(v) => setAnswer(i, f.key, v)} />
                ))}
              </div>
              {i < runners.length - 1 && <hr className="border-dashed border-line" />}
            </section>
          )
        })}

        {runners.length < event.maxParticipantsPerOrder && (
          <Button type="button" variant="secondary" onClick={() => setRunners((rs) => [...rs, blankRunner(rs[rs.length - 1]?.categoryId)])} icon={<Plus className="size-4" />}>
            Tambah peserta (maks. {event.maxParticipantsPerOrder})
          </Button>
        )}

        {/* Kode promo */}
        <div className="flex flex-col gap-1.5">
          {promo ? (
            <div className="flex items-center justify-between rounded-xl bg-success/10 px-3.5 py-2.5 text-sm font-semibold text-success">
              <span className="flex items-center gap-2">
                <Tag className="size-4" /> Promo {promo} dipakai
              </span>
              <button type="button" aria-label="Hapus promo" onClick={() => setPromo(undefined)}>
                <X className="size-4" />
              </button>
            </div>
          ) : (
            <div className="flex gap-2">
              <input
                value={promoInput}
                onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                placeholder="Kode promo (opsional)"
                aria-label="Kode promo"
                className="h-11 min-w-0 flex-1 rounded-xl bg-surface px-3.5 text-sm uppercase ring-1 ring-line placeholder:normal-case focus:ring-2 focus:ring-brand-600 focus:outline-none"
              />
              <Button type="button" variant="secondary" disabled={!promoInput.trim()} onClick={() => setPromo(promoInput.trim())}>
                Pakai
              </Button>
            </div>
          )}
          {promoError && <p className="text-xs text-danger">{promoError}</p>}
        </div>

        {/* Rincian harga (dari server) */}
        <div className="rounded-xl bg-paper p-4 text-sm">
          {quote
            ? quote.lines.map((l) => {
                const c = event.categories.find((x) => x.id === l.categoryId)
                return (
                  <div key={l.index} className="flex justify-between">
                    <span className="text-muted">
                      {c?.code} · {l.tierName}
                    </span>
                    <span>{rupiah(l.unitPrice)}</span>
                  </div>
                )
              })
            : null}
          {!quote && (
            <div className="flex justify-between">
              <span className="text-muted">Tiket ({runners.length})</span>
              <span>{rupiah(price.subtotal)}</span>
            </div>
          )}
          {price.discountTotal > 0 && (
            <div className="mt-1 flex justify-between text-success">
              <span>Diskon</span>
              <span>−{rupiah(price.discountTotal)}</span>
            </div>
          )}
          <div className="mt-1 flex justify-between">
            <span className="text-muted">Biaya layanan</span>
            <span>{rupiah(price.serviceFeeTotal)}</span>
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-line pt-3 text-base font-extrabold">
            <span>Total</span>
            <span className="flex items-center gap-2 text-brand-600">
              {quoting && <Spinner className="size-3.5 text-muted" />}
              {rupiah(price.total)}
            </span>
          </div>
        </div>

        {formError && (
          <Alert tone={formError.tone ?? 'danger'} title={formError.title}>
            {formError.message}
          </Alert>
        )}

        <Button type="submit" variant="accent" size="lg" disabled={submitting || (waitLeft ?? 0) > 0 || !available.length}>
          {submitting ? (
            <>
              <Spinner /> Memproses…
            </>
          ) : (waitLeft ?? 0) > 0 ? (
            `Coba lagi dalam ${Math.ceil(waitLeft!)} detik`
          ) : price.total === 0 && quote ? (
            'Daftar'
          ) : (
            'Lanjut ke pembayaran'
          )}
        </Button>
        <p className="text-center text-xs text-muted">
          Selesaikan pembayaran dalam {event.paymentTimeoutMinutes} menit; lewat dari itu slot dilepas untuk pendaftar lain.
        </p>
      </form>
    </Card>
  )
}
