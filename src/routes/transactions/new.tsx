import { createFileRoute, Link, useNavigate, useRouter } from '@tanstack/react-router'
import { useState, useMemo, type FormEvent } from 'react'
import { ArrowLeft } from 'lucide-react'

import { listWallets, type Wallet } from '#/server/wallets'
import { listCategories, type Category } from '#/server/categories'
import { createTransaction } from '#/server/transactions'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import { Label } from '#/components/ui/label'
import { cn } from '#/lib/utils'

export const Route = createFileRoute('/transactions/new')({
  loader: async () => {
    const [wallets, categories] = await Promise.all([
      listWallets(),
      listCategories(),
    ])
    return { wallets, categories }
  },
  component: NewTransactionPage,
})

type TxType = 'income' | 'expense' | 'transfer'

const TYPES: { value: TxType; label: string }[] = [
  { value: 'income', label: 'Masuk' },
  { value: 'expense', label: 'Keluar' },
  { value: 'transfer', label: 'Transfer' },
]

const selectClass = cn(
  'flex h-12 w-full rounded-md border border-input bg-transparent px-3 py-2 text-base shadow-sm transition-colors',
  'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring',
  'disabled:cursor-not-allowed disabled:opacity-50'
)

function NewTransactionPage() {
  const { wallets, categories } = Route.useLoaderData() as {
    wallets: Wallet[]
    categories: Category[]
  }
  const navigate = useNavigate()
  const router = useRouter()

  const [type, setType] = useState<TxType>('expense')
  const [walletId, setWalletId] = useState('')
  const [destinationWalletId, setDestinationWalletId] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [amount, setAmount] = useState('')
  const [feeAmount, setFeeAmount] = useState('')
  const [occurredOn, setOccurredOn] = useState(new Date().toISOString().slice(0, 10))
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const parentCategories = useMemo(
    () => categories.filter((c) => c.parentId === null && c.code === null && c.type === type),
    [categories, type]
  )
  const childCategories = useMemo(
    () => categories.filter((c) => c.parentId !== null && c.code === null && c.type === type),
    [categories, type]
  )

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

      if (type === 'transfer') {
        await createTransaction({
          data: {
            ...base,
            type: 'transfer' as const,
            walletId,
            destinationWalletId,
            categoryId,
            feeAmount: feeAmount ? parseInt(feeAmount, 10) : undefined,
          },
        })
      } else {
        await createTransaction({
          data: {
            ...base,
            type,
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

  return (
    <div className="mx-auto max-w-md px-4 pt-4 pb-24 md:max-w-2xl">
      <header className="flex items-center gap-3 mb-6">
        <Button asChild variant="ghost" size="icon" className="h-10 w-10 -ml-2">
          <Link to="/transactions">
            <ArrowLeft className="size-5" />
          </Link>
        </Button>
        <h1 className="text-xl font-bold tracking-tight">Transaksi Baru</h1>
      </header>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="grid grid-cols-3 gap-2">
          {TYPES.map((t) => (
            <button
              key={t.value}
              type="button"
              disabled={loading}
              onClick={() => { setType(t.value); setCategoryId('') }}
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

        <div className="space-y-2">
          <Label htmlFor="walletId">
            {type === 'transfer' ? 'Dari Dompet' : 'Dompet'}
          </Label>
          <select
            id="walletId"
            value={walletId}
            onChange={(e) => setWalletId(e.target.value)}
            disabled={loading}
            required
            className={selectClass}
          >
            <option value="">— Pilih dompet —</option>
            {wallets.map((w) => (
              <option key={w.id} value={w.id}>{w.name}</option>
            ))}
          </select>
        </div>

        {type === 'transfer' ? (
          <div className="space-y-2">
            <Label htmlFor="destinationWalletId">Ke Dompet</Label>
            <select
              id="destinationWalletId"
              value={destinationWalletId}
              onChange={(e) => setDestinationWalletId(e.target.value)}
              disabled={loading}
              required
              className={selectClass}
            >
              <option value="">— Pilih dompet —</option>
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
            disabled={loading}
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
            {type === 'transfer' ? 'Jumlah Transfer (Rp)' : 'Jumlah (Rp)'}
          </Label>
          <Input
            id="amount"
            type="number"
            inputMode="numeric"
            min={1}
            required
            placeholder="0"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            disabled={loading}
          />
        </div>

        {type === 'transfer' ? (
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
              disabled={loading}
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
            disabled={loading}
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
            disabled={loading}
            autoComplete="off"
          />
        </div>

        {error ? (
          <p className="text-sm text-destructive">{error}</p>
        ) : null}

        <div className="flex gap-3 pt-2">
          <Button asChild variant="outline" className="flex-1 h-12" disabled={loading}>
            <Link to="/transactions">Batal</Link>
          </Button>
          <Button type="submit" className="flex-1 h-12" disabled={loading}>
            {loading ? 'Menyimpan...' : 'Simpan'}
          </Button>
        </div>
      </form>
    </div>
  )
}
