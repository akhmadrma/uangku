import { createFileRoute, Link, useRouter } from '@tanstack/react-router'
import { useState } from 'react'
import { Plus, ArrowLeft, Wallet as WalletIcon } from 'lucide-react'

import { listWallets, deleteWallet, type Wallet } from '#/server/wallets'
import { Button } from '#/components/ui/button'
import { Card } from '#/components/ui/card'

export const Route = createFileRoute('/wallets/')({
  loader: async () => await listWallets(),
  component: WalletListPage,
})

const TYPE_LABELS: Record<string, string> = {
  card: 'Kartu Debit',
  credit: 'Kartu Kredit',
  e_money: 'E-Money',
}

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(amount)
}

function WalletListPage() {
  const wallets = Route.useLoaderData() as Wallet[]
  const router = useRouter()
  const [deleting, setDeleting] = useState<string | null>(null)

  async function handleDelete(id: string) {
    if (!window.confirm('Hapus dompet ini? Semua transaksi terkait juga akan dihapus.')) return
    setDeleting(id)
    try {
      await deleteWallet({ data: { id } })
      router.invalidate()
    } catch {
      window.alert('Gagal menghapus dompet.')
    } finally {
      setDeleting(null)
    }
  }

  return (
    <div className="min-h-svh bg-background">
      <div className="mx-auto max-w-md px-4 pt-4 pb-24">
        <header className="flex items-center justify-between mb-6">
          <h1 className="text-xl font-bold tracking-tight">Dompet</h1>
          <Button asChild size="icon" className="h-10 w-10">
            <Link to="/wallets/new">
              <Plus className="size-5" />
            </Link>
          </Button>
        </header>

        {wallets.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <WalletIcon className="size-12 text-muted-foreground mb-4" />
            <p className="text-muted-foreground mb-4">Belum ada dompet.</p>
            <Button asChild>
              <Link to="/wallets/new">
                <Plus className="size-4" />
                Tambah Dompet
              </Link>
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            {wallets.map((wallet) => (
              <Card key={wallet.id} className="p-4">
                <div className="flex items-center justify-between">
                  <Link
                    to="/wallets/$walletId/edit"
                    params={{ walletId: wallet.id }}
                    className="flex-1 -m-2 p-2 rounded-lg active:bg-accent transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex-1">
                        <p className="font-medium">{wallet.name}</p>
                        <p className="text-sm text-muted-foreground">
                          {TYPE_LABELS[wallet.type] ?? wallet.type}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold tabular-nums">
                          {formatRupiah(wallet.initialBalance)}
                        </p>
                        {wallet.initialBalanceDate ? (
                          <p className="text-xs text-muted-foreground">
                            {new Date(wallet.initialBalanceDate).toLocaleDateString('id-ID', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </p>
                        ) : null}
                      </div>
                    </div>
                  </Link>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-destructive hover:text-destructive ml-2"
                    disabled={deleting === wallet.id}
                    onClick={() => handleDelete(wallet.id)}
                  >
                    {deleting === wallet.id ? '...' : 'Hapus'}
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
