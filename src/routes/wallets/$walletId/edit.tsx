import { createFileRoute, Link, useNavigate, useRouter } from '@tanstack/react-router'
import { useState, type FormEvent } from 'react'
import { ArrowLeft } from 'lucide-react'

import { getWallet, updateWallet, deleteWallet } from '#/server/wallets'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import { Label } from '#/components/ui/label'

export const Route = createFileRoute('/wallets/$walletId/edit')({
  loader: async ({ params }) => await getWallet({ data: { id: params.walletId } }),
  component: EditWalletPage,
})

const WALLET_TYPES = [
  { value: 'card', label: 'Kartu Debit' },
  { value: 'credit', label: 'Kartu Kredit' },
  { value: 'e_money', label: 'E-Money' },
] as const

function EditWalletPage() {
  const wallet = Route.useLoaderData()
  const navigate = useNavigate()
  const router = useRouter()
  const [name, setName] = useState(wallet.name)
  const [type, setType] = useState(wallet.type)
  const [initialBalance, setInitialBalance] = useState(String(wallet.initialBalance))
  const [initialBalanceDate, setInitialBalanceDate] = useState(wallet.initialBalanceDate ?? '')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [deleting, setDeleting] = useState(false)

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      await updateWallet({
        data: {
          id: wallet.id,
          name: name.trim(),
          type: type as 'card' | 'credit' | 'e_money',
          initialBalance: initialBalance ? parseInt(initialBalance, 10) : 0,
          initialBalanceDate: initialBalanceDate || undefined,
        },
      })
      await router.invalidate()
      navigate({ to: '/wallets' })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan dompet.')
      setLoading(false)
    }
  }

  async function handleDelete() {
    if (!window.confirm('Hapus dompet ini? Semua transaksi terkait juga akan dihapus.')) return
    setDeleting(true)
    try {
      await deleteWallet({ data: { id: wallet.id } })
      await router.invalidate()
      navigate({ to: '/wallets' })
    } catch {
      window.alert('Gagal menghapus dompet.')
      setDeleting(false)
    }
  }

  return (
    <div className="min-h-svh bg-background">
      <div className="mx-auto max-w-md px-4 pt-4 pb-24">
        <header className="flex items-center gap-3 mb-6">
          <Button asChild variant="ghost" size="icon" className="h-10 w-10 -ml-2">
            <Link to="/wallets">
              <ArrowLeft className="size-5" />
            </Link>
          </Button>
          <h1 className="text-xl font-bold tracking-tight">Edit Dompet</h1>
        </header>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="name">Nama Dompet</Label>
            <Input
              id="name"
              type="text"
              required
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={loading || deleting}
              autoComplete="off"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="type">Tipe Dompet</Label>
            <select
              id="type"
              value={type}
              onChange={(e) => setType(e.target.value)}
              disabled={loading || deleting}
              className="flex h-12 w-full rounded-md border border-input bg-transparent px-3 py-2 text-base shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
            >
              {WALLET_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="initialBalance">Saldo Awal (Rp)</Label>
            <Input
              id="initialBalance"
              type="number"
              inputMode="numeric"
              min={0}
              value={initialBalance}
              onChange={(e) => setInitialBalance(e.target.value)}
              disabled={loading || deleting}
            />
            <p className="text-xs text-muted-foreground">
              Untuk kartu kredit, masukkan total utang saat ini.
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="initialBalanceDate">Tanggal Saldo Awal</Label>
            <Input
              id="initialBalanceDate"
              type="date"
              value={initialBalanceDate}
              onChange={(e) => setInitialBalanceDate(e.target.value)}
              disabled={loading || deleting}
            />
          </div>

          {error ? (
            <p className="text-sm text-destructive">{error}</p>
          ) : null}

          <div className="flex gap-3 pt-2">
            <Button asChild variant="outline" className="flex-1 h-12" disabled={loading || deleting}>
              <Link to="/wallets">Batal</Link>
            </Button>
            <Button type="submit" className="flex-1 h-12" disabled={loading || deleting}>
              {loading ? 'Menyimpan...' : 'Simpan'}
            </Button>
          </div>
        </form>

        <div className="mt-8 pt-6 border-t">
          <Button
            variant="ghost"
            className="w-full h-12 text-destructive hover:text-destructive hover:bg-destructive/10"
            disabled={loading || deleting}
            onClick={handleDelete}
          >
            {deleting ? 'Menghapus...' : 'Hapus Dompet'}
          </Button>
        </div>
      </div>
    </div>
  )
}
