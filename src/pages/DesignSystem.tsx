import type { ReactNode } from 'react'
import { Download, Plus } from 'lucide-react'
import { BibTicket } from '@/components/BibTicket'
import { LogoFull } from '@/components/Logo'
import { Badge, Button, Card, CardDescription, CardTitle, Input } from '@/components/ui'

const colors = [
  { name: 'ink (navy)', cls: 'bg-ink', hex: '#0f1d4c' },
  { name: 'brand-600', cls: 'bg-brand-600', hex: '#1f4fd0' },
  { name: 'brand-500', cls: 'bg-brand-500', hex: '#2f62e6' },
  { name: 'brand-200', cls: 'bg-brand-200', hex: '#b9ccff' },
  { name: 'brand-50', cls: 'bg-brand-50', hex: '#eef3ff' },
  { name: 'accent-500', cls: 'bg-accent-500', hex: '#ee7a2f' },
  { name: 'accent-400', cls: 'bg-accent-400', hex: '#f5934f' },
  { name: 'accent-50', cls: 'bg-accent-50', hex: '#fff3ea' },
  { name: 'paper', cls: 'bg-paper', hex: '#f4f6fb' },
  { name: 'line', cls: 'bg-line', hex: '#e1e6f0' },
  { name: 'muted', cls: 'bg-muted', hex: '#64708a' },
  { name: 'success', cls: 'bg-success', hex: '#12976a' },
  { name: 'warning', cls: 'bg-warning', hex: '#c98300' },
  { name: 'danger', cls: 'bg-danger', hex: '#d4433a' },
]

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-12">
      <h2 className="mb-5 font-mono text-xs tracking-widest text-muted uppercase">{title}</h2>
      {children}
    </section>
  )
}

export default function DesignSystem() {
  return (
    <div className="mx-auto max-w-6xl px-5 py-12">
      <h1 className="display text-5xl">Design system</h1>
      <p className="mt-3 max-w-xl text-muted">
        Token dan komponen dasar nolai.id. Semua nilai bersumber dari{' '}
        <code className="rounded bg-ink/5 px-1.5 py-0.5 font-mono text-sm">src/index.css</code>.
      </p>

      <Section title="Logo">
        <div className="grid gap-5 md:grid-cols-[1fr_auto]">
          <Card className="grid place-items-center py-10">
            <LogoFull className="w-72" />
          </Card>
          <Card className="flex flex-col items-center justify-center gap-3 bg-brand-900 ring-0 md:w-56">
            <img src="/logo-mark.png" alt="" className="size-20" />
            <span className="display text-2xl text-white">nolai<span className="text-accent-500">.id</span></span>
            <span className="text-xs text-white/60">Versi latar gelap</span>
          </Card>
        </div>
        <p className="mt-3 text-sm text-muted">
          Logo lengkap (dengan tagline) hanya untuk latar terang. Di latar gelap gunakan simbol N + wordmark putih.
        </p>
      </Section>

      <Section title="Warna">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-7">
          {colors.map((c) => (
            <div key={c.name}>
              <div className={`h-20 rounded-xl ring-1 ring-line ${c.cls}`} />
              <p className="mt-2 text-sm font-semibold">{c.name}</p>
              <p className="font-mono text-xs text-muted">{c.hex}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Tipografi — Plus Jakarta Sans">
        <Card className="space-y-4">
          <p className="display text-5xl">Display miring 48</p>
          <p className="text-3xl font-extrabold tracking-tight">Heading 30</p>
          <p className="text-xl font-bold">Subjudul 20</p>
          <p className="text-base">Teks isi 16 — Sistem antarmuka yang konsisten dan mudah dipakai.</p>
          <p className="text-sm text-muted">Keterangan 14 — informasi pendukung.</p>
          <p className="font-mono text-sm">Mono 14 — const nolai = true</p>
        </Card>
      </Section>

      <Section title="Tombol">
        <Card className="flex flex-wrap items-center gap-3">
          <Button>Primary</Button>
          <Button variant="accent">Accent</Button>
          <Button variant="dark">Dark</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Danger</Button>
          <Button disabled>Disabled</Button>
          <Button size="sm" icon={<Plus className="size-4" />}>Kecil</Button>
          <Button size="lg" variant="secondary" icon={<Download className="size-4" />}>
            Besar
          </Button>
        </Card>
      </Section>

      <Section title="Badge">
        <Card className="flex flex-wrap gap-2">
          <Badge>Netral</Badge>
          <Badge tone="brand">10K</Badge>
          <Badge tone="accent">5K</Badge>
          <Badge tone="success">Lunas</Badge>
          <Badge tone="warning">Menunggu</Badge>
          <Badge tone="danger">Kedaluwarsa</Badge>
        </Card>
      </Section>

      <Section title="Form">
        <Card className="grid gap-5 md:grid-cols-3">
          <Input label="Nama lengkap" placeholder="Muhammad Winanda" />
          <Input label="Email" type="email" placeholder="nama@contoh.id" hint="Tidak akan dibagikan." />
          <Input label="Kata sandi" type="password" defaultValue="123" error="Minimal 6 karakter." />
        </Card>
      </Section>

      <Section title="E-ticket / BIB">
        <BibTicket number="0007" name="Nama Pelari" event="Nolai City Run 2026" category="5K" date="13 Des 2026 · 19:00" className="max-w-sm" />
      </Section>

      <Section title="Kartu">
        <div className="grid gap-5 md:grid-cols-3">
          {['Standar', 'Dengan aksi', 'Gelap'].map((t, i) => (
            <Card key={t} className={i === 2 ? 'bg-brand-900 text-white ring-0' : ''}>
              <CardTitle>{t}</CardTitle>
              <CardDescription className={i === 2 ? 'text-white/60' : ''}>
                Kartu adalah wadah utama konten di dasbor.
              </CardDescription>
              {i === 1 && (
                <Button size="sm" variant="secondary" className="mt-4">
                  Lihat detail
                </Button>
              )}
            </Card>
          ))}
        </div>
      </Section>
    </div>
  )
}
