import { createFileRoute, Link, useNavigate, useRouter } from '@tanstack/react-router'
import { useState, type FormEvent } from 'react'
import { ArrowLeft } from 'lucide-react'

import { listWallets, type Wallet } from '#/server/wallets'
import { listCategories, type Category } from '#/server/categories'
import { getTransaction, updateTransaction, deleteTransaction, type Transaction } from '#/server/transactions'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import { Label } from '#/components/ui/label'
import { cn } from '#/lib/utils'

export const Route = createFileRoute('/transactions/$transactionId/edit')({
  loader: async ({ params }) => {
    const [tx, wallets, categories] = await Promise.all([
      getTransaction({ data: { id: params.transactionId } }),
      listWallets(),
      listCategories(),
    ])
    return { tx, wallets, categories }
  },
  component: EditTransactionPage,
})

const selectClass = cn(
  'flex h-12 w-full rounded-md border border-input bg-transparent px-3 py-2 text-base shadow-sm transition-colors',
  'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring',
  'disabled:cursor-not-allowed disabled:opacity-50'
)

function EditTransactionPage() {
  const { tx, wallets, categories } = Route.useLoaderData() as {
    tx: Transaction
    wallets: Wallet[]
    categories: Category[]
  }
  const navigate = useNavigate()
  const router = useRouter()

  const parentCategories = categories.filter(
    (c) => c.parentId === null && c.code === null && c.type === tx.type
  )
  const childCategories = categories.filter(
    (c) => c.parentId !== null && c.code === null && c.type === tx.type
  )

  const [walletId, setWalletId] = useState(tx.walletId)
  const [destinationWalletId, setDestinationWalletId] = useState(tx.destinationWalletId ?? '')
  const [categoryId, setCategoryId] = useState(tx.categoryId ?? '')
  const [amount, setAmount] = useState(String(tx.amount))
  const [feeAmount, setFeeAmount] = useState(tx.feeAmount ? String(tx.feeAmount) : '')
  const [occurredOn, setOccurredOn] = useState(tx.occurredOn)
  const [note, setNote] = useState(tx.note ?? '')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const isTransfer = tx.type === 'transfer'
  const isIncome = tx.type === 'income'

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const base = {
        amount: parseInt(amount, 10),
        occurredOn,
        note: note || undefined,
      }

      if (isTransfer) {
        await updateTransaction({
          data: {
            ...base,
            type: 'transfer' as const,
            id: tx.id,
            walletId,
            destinationWalletId,
            categoryId,
            feeAmount: feeAmount ? parseInt(feeAmount, 10) : undefined,
          },
        })
      } else {
        await updateTransaction({
          data: {
            ...base,
            type: tx.type as 'income' | 'expense',
            id: tx.id,
            walletId,
            categoryId,
            destinationWalletId: null,
            feeAmount: null,
          },
        })
      }
      await router.invalidate()
      navigate({ to: '/transactions' })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan transaksi.')
      setLoading(false)
    }
  }

  async function handleDelete() {
    if (!window.confirm('Hapus transaksi ini?')) return
    setDeleting(true)
    try {
      await deleteTransaction({ data: { id: tx.id } })
      await router.invalidate()
      navigate({ to: '/transactions' })
    } catch {
      window.alert('Gagal menghapus transaksi.')
      setDeleting(false)
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 pt-4 pb-24 md:max-w-2xl">
      <header className="flex items-center gap-3 mb-6">
        <Button asChild variant="ghost" size="icon" className="h-10 w-10 -ml-2">
          <Link to="/transactions">
            <ArrowLeft className="size-5" />
          </Link>
        </Button>
        <h1 className="text-xl font-bold tracking-tight">Edit Transaksi</h1>
      </header>

      <div className="mb-5">
        <span className="inline-block rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
          {isTransfer ? 'Transfer' : isIncome ? 'Pemasukan' : 'Pengeluaran'}
        </span>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="space-y-2">
          <Label htmlFor="walletId">
            {isTransfer ? 'Dari Dompet' : 'Dompet'}
          </Label>
          <select
            id="walletId"
            value={walletId}
            onChange={(e) => setWalletId(e.target.value)}
            disabled={loading || deleting}
            required
            className={selectClass}
          >
            {wallets.map((w) => (
              <option key={w.id} value={w.id}>{w.name}</option>
            ))}
          </select>
        </div>

        {isTransfer ? (
          <div className="space-y-2">
            <Label htmlFor="destinationWalletId">Ke Dompet</Label>
            <select
              id="destinationWalletId"
              value={destinationWalletId}
              onChange={(e) => setDestinationWalletId(e.target.value)}
              disabled={loading || deleting}
              required
              className={selectClass}
            >
              {wallets
                .filter((w) => w.id !== walletId)
                .map((w) => (
                  <option key={w.id} value={w.id}>{w.name}</option>
                ))}
            </select>
          </div>
        ) : null}

        <div className="space-y-2">
          <Label htmlFor="categoryId">Kategori</Label>
          <select
            id="categoryId"
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            disabled={loading || deleting}
            required
            className={selectClass}
          >
            <option value="">— Pilih kategori —</option>
            {parentCategories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
            {childCategories.length > 0 ? (
              <optgroup label="Subkategori">
                {childCategories.map((c) => {
                  const parent = categories.find((p) => p.id === c.parentId)
                  return (
                    <option key={c.id} value={c.id}>
                      {parent?.name} → {c.name}
                    </option>
                  )
                })}
              </optgroup>
            ) : null}
          </select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="amount">
            {isTransfer ? 'Jumlah Transfer (Rp)' : 'Jumlah (Rp)'}
          </Label>
          <Input
            id="amount"
            type="number"
            inputMode="numeric"
            min={1}
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            disabled={loading || deleting}
          />
        </div>

        {isTransfer ? (
          <div className="space-y-2">
            <Label htmlFor="feeAmount">Biaya Transfer (Rp) — opsional</Label>
            <Input
              id="feeAmount"
              type="number"
              inputMode="numeric"
              min={0}
              placeholder="0"
              value={feeAmount}
              onChange={(e) => setFeeAmount(e.target.value)}
              disabled={loading || deleting}
            />
          </div>
        ) : null}

        <div className="space-y-2">
          <Label htmlFor="occurredOn">Tanggal</Label>
          <Input
            id="occurredOn"
            type="date"
            required
            value={occurredOn}
            onChange={(e) => setOccurredOn(e.target.value)}
            disabled={loading || deleting}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="note">Catatan — opsional</Label>
          <Input
            id="note"
            type="text"
            maxLength={500}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            disabled={loading || deleting}
            autoComplete="off"
          />
        </div>

        {error ? (
          <p className="text-sm text-destructive">{error}</p>
        ) : null}

        <div className="flex gap-3 pt-2">
          <Button asChild variant="outline" className="flex-1 h-12" disabled={loading || deleting}>
            <Link to="/transactions">Batal</Link>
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
          {deleting ? 'Menghapus...' : 'Hapus Transaksi'}
        </Button>
      </div>
    </div>
  )
}
