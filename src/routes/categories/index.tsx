import { createFileRoute, Link, useRouter } from '@tanstack/react-router'
import { useState, useMemo } from 'react'
import { Plus, ArrowLeft, Archive, Pencil } from 'lucide-react'

import { listCategories, archiveCategory, ensureSystemCategories, type Category } from '#/server/categories'
import { Button } from '#/components/ui/button'
import { Card } from '#/components/ui/card'

export const Route = createFileRoute('/categories/')({
  loader: async () => {
    await ensureSystemCategories()
    return await listCategories()
  },
  component: CategoriesPage,
})

const TYPE_LABELS: Record<string, string> = {
  income: 'Pemasukan',
  expense: 'Pengeluaran',
  transfer: 'Transfer',
}

const TYPE_ORDER = ['income', 'expense', 'transfer'] as const

function CategoriesPage() {
  const allCategories = Route.useLoaderData() as Category[]
  const router = useRouter()
  const [archiving, setArchiving] = useState<string | null>(null)

  const grouped = useMemo(() => {
    const byType = new Map<string, { parents: Category[]; childrenByParent: Map<string, Category[]> }>()
    for (const type of TYPE_ORDER) {
      byType.set(type, { parents: [], childrenByParent: new Map() })
    }
    for (const c of allCategories) {
      const group = byType.get(c.type)
      if (!group) continue
      if (c.parentId === null) {
        group.parents.push(c)
      } else {
        const arr = group.childrenByParent.get(c.parentId) ?? []
        arr.push(c)
        group.childrenByParent.set(c.parentId, arr)
      }
    }
    return byType
  }, [allCategories])

  async function handleArchive(id: string, isParent: boolean) {
    const msg = isParent
      ? 'Arsipkan kategori ini? Subkategori tetap aktif. Kategori tidak muncul di transaksi baru, riwayat utuh.'
      : 'Arsipkan kategori ini? Kategori tidak akan muncul di transaksi baru, riwayat tetap utuh.'
    if (!window.confirm(msg)) return
    setArchiving(id)
    try {
      await archiveCategory({ data: { id } })
      await router.invalidate()
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Gagal mengarsipkan kategori.')
    } finally {
      setArchiving(null)
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 pt-4 pb-24 md:max-w-2xl">
      <header className="flex items-center gap-3 mb-6">
        <Button asChild variant="ghost" size="icon" className="h-10 w-10 -ml-2 md:hidden">
          <Link to="/wallets">
            <ArrowLeft className="size-5" />
          </Link>
        </Button>
        <h1 className="text-xl font-bold tracking-tight">Kategori</h1>
        <Button asChild size="icon" className="h-10 w-10 ml-auto">
          <Link to="/categories/new">
            <Plus className="size-5" />
          </Link>
        </Button>
      </header>

      <div className="space-y-6">
        {TYPE_ORDER.map((type) => {
          const group = grouped.get(type)
          if (!group || group.parents.length === 0) return null
          return (
            <div key={type}>
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3 px-1">
                {TYPE_LABELS[type]}
              </h2>
              <div className="space-y-4">
                {group.parents.map((parent) => {
                  const children = group.childrenByParent.get(parent.id) ?? []
                  return (
                    <div key={parent.id}>
                      <div className="flex items-center gap-2 mb-1.5 px-1">
                        <Link
                          to="/categories/$categoryId/edit"
                          params={{ categoryId: parent.id }}
                          className="flex-1 -m-1 p-1 rounded-md active:bg-accent transition-colors"
                        >
                          <span className="font-medium">{parent.name}</span>
                        </Link>
                        {parent.code ? (
                          <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                            sistem
                          </span>
                        ) : (
                          <div className="flex items-center gap-1">
                            <Button asChild variant="ghost" size="icon" className="size-8">
                              <Link to="/categories/$categoryId/edit" params={{ categoryId: parent.id }}>
                                <Pencil className="size-3.5" />
                              </Link>
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-8 text-muted-foreground hover:text-foreground"
                              disabled={archiving === parent.id}
                              onClick={() => handleArchive(parent.id, true)}
                            >
                              <Archive className="size-3.5" />
                            </Button>
                          </div>
                        )}
                      </div>
                      <Card className="divide-y">
                        {children.length === 0 ? (
                          <div className="p-3 text-sm text-muted-foreground">Belum ada subkategori.</div>
                        ) : (
                          children.map((child) => (
                            <div key={child.id} className="flex items-center p-3">
                              <Link
                                to="/categories/$categoryId/edit"
                                params={{ categoryId: child.id }}
                                className="flex-1 -m-2 p-2 rounded-lg active:bg-accent transition-colors"
                              >
                                <span className="font-medium">{child.name}</span>
                              </Link>
                              {child.code ? null : (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="text-muted-foreground hover:text-foreground ml-2"
                                  disabled={archiving === child.id}
                                  onClick={() => handleArchive(child.id, false)}
                                >
                                  <Archive className="size-4" />
                                </Button>
                              )}
                            </div>
                          ))
                        )}
                      </Card>
                      {parent.code ? null : (
                        <Link
                          to="/categories/new"
                          search={{ parentId: parent.id, type }}
                          className="mt-1.5 inline-block px-1 text-sm text-muted-foreground active:text-foreground"
                        >
                          + tambah subkategori
                        </Link>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
