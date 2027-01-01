import { createFileRoute, Link, useNavigate, useRouter, useSearch } from '@tanstack/react-router'
import { useState, useMemo, type FormEvent } from 'react'
import { ArrowLeft } from 'lucide-react'

import { listCategories, createCategory, type Category } from '#/server/categories'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import { Label } from '#/components/ui/label'
import { cn } from '#/lib/utils'

export const Route = createFileRoute('/categories/new')({
  loader: async () => await listCategories(),
  component: NewCategoryPage,
})

type CatType = 'income' | 'expense' | 'transfer'

const TYPES: { value: CatType; label: string }[] = [
  { value: 'income', label: 'Pemasukan' },
  { value: 'expense', label: 'Pengeluaran' },
  { value: 'transfer', label: 'Transfer' },
]

const selectClass = cn(
  'flex h-12 w-full rounded-md border border-input bg-transparent px-3 py-2 text-base shadow-sm transition-colors',
  'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring',
  'disabled:cursor-not-allowed disabled:opacity-50'
)

function NewCategoryPage() {
  const allCategories = Route.useLoaderData() as Category[]
  const search = useSearch({ strict: false }) as { parentId?: string; type?: string }
  const navigate = useNavigate()
  const router = useRouter()

  const initialType: CatType = search.type && TYPES.some((t) => t.value === search.type)
    ? (search.type as CatType)
    : 'expense'

  const [type, setType] = useState<CatType>(initialType)
  const [name, setName] = useState('')
  const [parentId, setParentId] = useState<string>(search.parentId ?? '')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const parents = useMemo(
    () => allCategories.filter((c) => c.parentId === null && c.code === null && c.type === type),
    [allCategories, type]
  )

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      await createCategory({
        data: {
          name: name.trim(),
          type,
          parentId: parentId || null,
        },
      })
      await router.invalidate()
      navigate({ to: '/categories' })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan kategori.')
      setLoading(false)
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 pt-4 pb-24 md:max-w-2xl">
      <header className="flex items-center gap-3 mb-6">
        <Button asChild variant="ghost" size="icon" className="h-10 w-10 -ml-2">
          <Link to="/categories">
            <ArrowLeft className="size-5" />
          </Link>
        </Button>
        <h1 className="text-xl font-bold tracking-tight">Kategori Baru</h1>
      </header>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="space-y-2">
          <Label>Tipe Transaksi</Label>
          <div className="grid grid-cols-3 gap-2">
            {TYPES.map((t) => (
              <button
                key={t.value}
                type="button"
                disabled={loading}
                onClick={() => { setType(t.value); setParentId('') }}
                className={cn(
                  'h-11 rounded-md border text-sm font-medium transition-colors',
                  type === t.value
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-input bg-background hover:bg-accent'
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="parentId">Kategori Induk (opsional)</Label>
          <select
            id="parentId"
            value={parentId}
            onChange={(e) => setParentId(e.target.value)}
            disabled={loading}
            className={selectClass}
          >
            <option value="">— Tidak ada (top-level) —</option>
            {parents.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <p className="text-xs text-muted-foreground">
            Subkategori wajib sama tipe dengan induk.
          </p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="name">Nama Kategori</Label>
          <Input
            id="name"
            type="text"
            placeholder="contoh: Gaji"
            required
            maxLength={100}
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={loading}
            autoComplete="off"
          />
        </div>

        {error ? (
          <p className="text-sm text-destructive">{error}</p>
        ) : null}

        <div className="flex gap-3 pt-2">
          <Button asChild variant="outline" className="flex-1 h-12" disabled={loading}>
            <Link to="/categories">Batal</Link>
          </Button>
          <Button type="submit" className="flex-1 h-12" disabled={loading}>
            {loading ? 'Menyimpan...' : 'Simpan'}
          </Button>
        </div>
      </form>
    </div>
  )
}
