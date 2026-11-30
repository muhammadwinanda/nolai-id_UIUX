import type { FormField } from '@/lib/types'

export type AnswerValue = string | boolean | string[]

const PRESETS: Partial<Record<FormField['type'], { value: string; label: string }[]>> = {
  gender: [
    { value: 'male', label: 'Laki-laki' },
    { value: 'female', label: 'Perempuan' },
  ],
  blood_type: ['A', 'B', 'AB', 'O'].map((v) => ({ value: v, label: v })).concat({ value: 'unknown', label: 'Tidak tahu' }),
  jersey_size: ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL'].map((v) => ({ value: v, label: v })),
}

export const optionsOf = (f: FormField) => (f.options?.length ? f.options : (PRESETS[f.type] ?? []))

/** Nilai awal kosong untuk satu kolom. */
export const emptyValue = (f: FormField): AnswerValue => (f.type === 'checkbox' ? [] : f.type === 'boolean' ? false : '')

/** Kolom yang berlaku untuk kategori terpilih (kolom khusus kategori tertentu disembunyikan). */
export const fieldsFor = (fields: FormField[], categoryId?: string) =>
  fields.filter((f) => !f.categoryIds?.length || (categoryId != null && f.categoryIds.includes(categoryId)))
