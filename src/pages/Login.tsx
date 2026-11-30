import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { Logo } from '@/components/Logo'
import { Spinner } from '@/components/States'
import { Button, Input } from '@/components/ui'
import { hasPlatformAccess } from '@/lib/access'
import { api, friendlyMessage } from '@/lib/api'
import { signIn } from '@/lib/session'
import type { Me, User } from '@/lib/types'

/** Ke mana setelah masuk: `?next=`, dasbor bila mengelola penyelenggara, selain itu beranda. */
async function afterSignIn(next: string | null) {
  // Hanya path internal: tolak `//domain`, `/\domain`, dan skema lain (open redirect).
  if (next && /^\/(?![/\\])/.test(next)) return next
  const me = await api<Me>('/auth/me').catch(() => null)
  if (me?.organizers.length) return '/app'
  if (hasPlatformAccess(me ?? undefined)) return '/admin'
  // Runner: beranda. Ingin jadi penyelenggara → buka /app untuk mendaftar.
  return '/'
}

export default function Login({ mode = 'login' }: { mode?: 'login' | 'register' }) {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const isRegister = mode === 'register'
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!email.includes('@')) return setError('Masukkan alamat email yang valid.')
    if (isRegister && fullName.trim().length < 3) return setError('Nama lengkap minimal 3 karakter.')
    if (password.length < (isRegister ? 8 : 1)) return setError(isRegister ? 'Kata sandi minimal 8 karakter.' : 'Masukkan kata sandi.')
    setError(undefined)
    setBusy(true)
    try {
      const res = await api<{ token: string; user: User }>(isRegister ? '/auth/register' : '/auth/login', {
        method: 'POST',
        auth: false,
        body: isRegister ? { fullName: fullName.trim(), email, password } : { email, password },
      })
      signIn(res)
      navigate(await afterSignIn(params.get('next')), { replace: true })
    } catch (err) {
      setError(friendlyMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <div className="flex flex-col px-6 py-8 sm:px-12">
        <Logo />
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-12">
          <h1 className="text-3xl font-extrabold tracking-tight">{isRegister ? 'Buat akun' : 'Selamat datang kembali'}</h1>
          <p className="mt-2 text-muted">{isRegister ? 'Satu akun untuk mendaftar event dan mengelola event Anda sendiri.' : 'Masuk sebagai pelari atau penyelenggara event.'}</p>

          <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-4" noValidate>
            {isRegister && <Input label="Nama lengkap" autoComplete="name" placeholder="Nama sesuai KTP" value={fullName} onChange={(e) => setFullName(e.target.value)} />}
            <Input
              label="Email"
              type="email"
              autoComplete="email"
              placeholder="nama@contoh.id"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Input
              label="Kata sandi"
              type="password"
              autoComplete={isRegister ? 'new-password' : 'current-password'}
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={error}
            />
            <Button type="submit" size="lg" className="mt-2 w-full" disabled={busy}>
              {busy && <Spinner />} {isRegister ? 'Buat akun' : 'Masuk'}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-muted">
            {isRegister ? 'Sudah punya akun? ' : 'Belum punya akun? '}
            <Link to={isRegister ? '/masuk' : '/daftar'} className="font-semibold text-brand-600 underline-offset-4 hover:underline">
              {isRegister ? 'Masuk' : 'Daftar gratis'}
            </Link>
          </p>
          <p className="mt-2 text-center text-xs text-muted">Mendaftar event lari tidak wajib punya akun.</p>
        </div>
      </div>

      <div className="relative hidden overflow-hidden bg-gradient-to-br from-brand-600 to-brand-900 lg:block">
        <svg className="absolute inset-0 size-full" viewBox="0 0 600 800" preserveAspectRatio="none" aria-hidden>
          <path d="M0 520 C 200 380, 380 300, 600 260 L 600 330 C 380 360, 200 440, 0 600 Z" fill="white" opacity=".08" />
          <path d="M0 610 C 200 460, 380 380, 600 345 L 600 360 C 380 400, 200 480, 0 640 Z" fill="var(--color-accent-500)" />
        </svg>
        <div className="speed-lines absolute top-24 right-12 h-5 w-40" />
        <div className="absolute right-12 bottom-14 left-12 text-white">
          <p className="display max-w-md text-5xl leading-tight">
            Every Event <span className="text-accent-400">Starts Here.</span>
          </p>
          <p className="mt-4 max-w-sm text-white/70">
            Satu akun untuk mendaftar event lari dan mengelola event Anda sendiri.
          </p>
        </div>
      </div>
    </div>
  )
}
