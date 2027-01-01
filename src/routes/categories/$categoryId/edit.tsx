import { createFileRoute, Link, useNavigate, useRouter } from '@tanstack/react-router'
import { useState, type FormEvent } from 'react'
import { ArrowLeft, Archive } from 'lucide-react'

import { getCategory, listCategories, updateCategory, archiveCategory, type Category } from '#/server/categories'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import { Label } from '#/components/ui/label'

export const Route = createFileRoute('/categories/$categoryId/edit')({
  loader: async ({ params }) => {
    const [category, allCategories] = await Promise.all([
      getCategory({ data: { id: params.categoryId } }),
      listCategories(),
    ])
    return { category, allCategories }
  },
  component: EditCategoryPage,
})

function EditCategoryPage() {
  const { category, allCategories } = Route.useLoaderData() as {
    category: Category
    allCategories: Category[]
  }
  const navigate = useNavigate()
  const router = useRouter()

  const isSystem = category.code !== null
  const parents = allCategories.filter(
    (c) => c.parentId === null && c.code === null && c.id !== category.id && c.type === category.type
  )

  const [name, setName] = useState(category.name)
  const [parentId, setParentId] = useState<string>(category.parentId ?? '')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [archiving, setArchiving] = useState(false)

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      await updateCategory({
        data: {
          id: category.id,
          name: name.trim(),
          type: category.type,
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

  async function handleArchive() {
    if (!window.confirm('Arsipkan kategori ini? Riwayat transaksi tetap utuh.')) return
    setArchiving(true)
    try {
      await archiveCategory({ data: { id: category.id } })
      await router.invalidate()
      navigate({ to: '/categories' })
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Gagal mengarsipkan.')
      setArchiving(false)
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
        <h1 className="text-xl font-bold tracking-tight">Edit Kategori</h1>
      </header>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="space-y-2">
          <Label>Tipe Transaksi</Label>
          <div className="flex h-12 items-center rounded-md border border-input bg-muted/50 px-3 text-base text-muted-foreground">
            {category.type === 'income' ? 'Pemasukan' : category.type === 'expense' ? 'Pengeluaran' : 'Transfer'}
          </div>
          <p className="text-xs text-muted-foreground">Tipe tidak dapat diubah.</p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="parentId">Kategori Induk (opsional)</Label>
          <select
            id="parentId"
            value={parentId}
            onChange={(e) => setParentId(e.target.value)}
            disabled={loading || archiving || isSystem}
            className="flex h-12 w-full rounded-md border border-input bg-transparent px-3 py-2 text-base shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
          >
            <option value="">— Tidak ada (top-level) —</option>
            {parents.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="name">Nama Kategori</Label>
          <Input
            id="name"
            type="text"
            required
            maxLength={100}
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={loading || archiving || isSystem}
            autoComplete="off"
          />
          {isSystem ? (
            <p className="text-xs text-muted-foreground">
              Kategori sistem tidak dapat diubah atau diarsipkan.
            </p>
          ) : null}
        </div>

        {error ? (
          <p className="text-sm text-destructive">{error}</p>
        ) : null}

        {!isSystem ? (
          <div className="flex gap-3 pt-2">
            <Button asChild variant="outline" className="flex-1 h-12" disabled={loading || archiving}>
              <Link to="/categories">Batal</Link>
            </Button>
            <Button type="submit" className="flex-1 h-12" disabled={loading || archiving}>
              {loading ? 'Menyimpan...' : 'Simpan'}
            </Button>
          </div>
        ) : (
          <Button asChild variant="outline" className="w-full h-12">
            <Link to="/categories">Kembali</Link>
          </Button>
        )}
      </form>

      {!isSystem ? (
        <div className="mt-8 pt-6 border-t">
          <Button
            variant="ghost"
            className="w-full h-12 text-muted-foreground hover:text-foreground"
            disabled={loading || archiving}
            onClick={handleArchive}
          >
            <Archive className="size-4" />
            {archiving ? 'Mengarsipkan...' : 'Arsipkan Kategori'}
          </Button>
        </div>
      ) : null}
    </div>
  )
}
