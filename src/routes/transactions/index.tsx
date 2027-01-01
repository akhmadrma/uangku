import { createFileRoute, Link, useRouter } from '@tanstack/react-router'
import { useState } from 'react'
import { Plus, ArrowDownLeft, ArrowUpRight, ArrowLeftRight } from 'lucide-react'

import { listTransactions, deleteTransaction, type Transaction } from '#/server/transactions'
import { Button } from '#/components/ui/button'
import { Card } from '#/components/ui/card'

export const Route = createFileRoute('/transactions/')({
  loader: async () => await listTransactions(),
  component: TransactionsPage,
})

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(amount)
}

const TYPE_META = {
  income: { icon: ArrowDownLeft, label: 'Masuk', color: 'text-emerald-600', sign: '+' },
  expense: { icon: ArrowUpRight, label: 'Keluar', color: 'text-rose-600', sign: '-' },
  transfer: { icon: ArrowLeftRight, label: 'Transfer', color: 'text-blue-600', sign: '' },
} as const

function TransactionsPage() {
  const transactions = Route.useLoaderData() as Transaction[]
  const router = useRouter()
  const [deleting, setDeleting] = useState<string | null>(null)

  async function handleDelete(id: string) {
    if (!window.confirm('Hapus transaksi ini?')) return
    setDeleting(id)
    try {
      await deleteTransaction({ data: { id } })
      await router.invalidate()
    } catch {
      window.alert('Gagal menghapus transaksi.')
    } finally {
      setDeleting(null)
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 pt-4 pb-24 md:max-w-2xl">
      <header className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-bold tracking-tight">Transaksi</h1>
        <Button asChild size="icon" className="h-10 w-10">
          <Link to="/transactions/new">
            <Plus className="size-5" />
          </Link>
        </Button>
      </header>

      {transactions.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <p className="text-muted-foreground mb-4">Belum ada transaksi.</p>
          <Button asChild>
            <Link to="/transactions/new">
              <Plus className="size-4" />
              Tambah Transaksi
            </Link>
          </Button>
        </div>
      ) : (
        <div className="space-y-2">
          {transactions.map((tx) => {
            const meta = TYPE_META[tx.type]
            const Icon = meta.icon
            return (
              <Card key={tx.id} className="p-3">
                <div className="flex items-center gap-3">
                  <Link
                    to="/transactions/$transactionId/edit"
                    params={{ transactionId: tx.id }}
                    className="flex flex-1 items-center gap-3 -m-2 p-2 rounded-lg active:bg-accent transition-colors"
                  >
                    <div className={`flex size-9 shrink-0 items-center justify-center rounded-full bg-muted ${meta.color}`}>
                      <Icon className="size-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-medium truncate">
                          {tx.type === 'transfer'
                            ? `${tx.walletName} → ${tx.destinationWalletName}`
                            : tx.categoryName}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground truncate">
                        {tx.type === 'transfer' ? 'Transfer' : tx.walletName}
                        {tx.note ? ` · ${tx.note}` : ''}
                      </p>
                      {tx.feeAmount ? (
                        <p className="text-xs text-muted-foreground">
                          + biaya {formatRupiah(tx.feeAmount)}
                        </p>
                      ) : null}
                    </div>
                    <div className="text-right shrink-0">
                      <p className={`font-semibold tabular-nums ${meta.color}`}>
                        {meta.sign}{formatRupiah(tx.amount)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(tx.occurredOn).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                        })}
                      </p>
                    </div>
                  </Link>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-destructive hover:text-destructive ml-1 shrink-0"
                    disabled={deleting === tx.id}
                    onClick={() => handleDelete(tx.id)}
                  >
                    {deleting === tx.id ? '...' : 'Hapus'}
                  </Button>
                </div>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
