import { Construction } from 'lucide-react'
import { Card } from '@/components/ui'

export default function Placeholder({ title }: { title: string }) {
  return (
    <div className="mx-auto max-w-6xl">
      <h1 className="display text-3xl">{title}</h1>
      <Card className="mt-8 flex flex-col items-center py-16 text-center">
        <div className="grid size-14 place-items-center rounded-2xl bg-brand-50">
          <Construction className="size-6 text-brand-600" />
        </div>
        <p className="mt-5 text-lg font-bold">Halaman sedang dirancang</p>
        <p className="mt-1 max-w-sm text-sm text-muted">
          Tambahkan konten untuk “{title}” di src/pages.
        </p>
      </Card>
    </div>
  )
}
