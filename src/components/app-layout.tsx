import { Link, useRouterState } from '@tanstack/react-router'
import { Wallet, Receipt, PieChart, LayoutDashboard } from 'lucide-react'

import { cn } from '#/lib/utils'

const NAV_ITEMS = [
  { label: 'Transaksi', icon: Receipt, to: '/transactions', soon: true },
  { label: 'Dompet', icon: Wallet, to: '/wallets', soon: false },
  { label: 'Budget', icon: PieChart, to: '/budgets', soon: true },
] as const

const SIDEBAR_ITEMS = [
  ...NAV_ITEMS,
  { label: 'Analitik', icon: LayoutDashboard, to: '/analytics', soon: true },
] as const

function SoonBadge() {
  return (
    <span className="ml-auto rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
      soon
    </span>
  )
}

function BottomBar() {
  const pathname = useRouterState({ select: (s) => s.location.pathname })

  return (
    <nav className="fixed bottom-0 inset-x-0 z-50 border-t bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80 md:hidden">
      <div className="mx-auto flex max-w-md items-stretch justify-around">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon
          const active = pathname.startsWith(item.to)
          return (
            <Link
              key={item.to}
              to={item.to}
              className={cn(
                'flex flex-1 flex-col items-center gap-1 py-2.5 text-[11px] font-medium transition-colors',
                active ? 'text-foreground' : 'text-muted-foreground'
              )}
            >
              <Icon className="size-5" />
              <span>{item.label}</span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}

function Sidebar() {
  const pathname = useRouterState({ select: (s) => s.location.pathname })

  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 border-r bg-background md:flex md:flex-col">
      <div className="flex h-16 items-center border-b px-6">
        <span className="text-lg font-bold tracking-tight">Uangku</span>
      </div>
      <nav className="flex-1 space-y-1 p-3">
        {SIDEBAR_ITEMS.map((item) => {
          const Icon = item.icon
          const active = pathname.startsWith(item.to)
          return (
            <Link
              key={item.to}
              to={item.to}
              className={cn(
                'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                active
                  ? 'bg-accent text-accent-foreground'
                  : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
              )}
            >
              <Icon className="size-4" />
              <span>{item.label}</span>
              {item.soon ? <SoonBadge /> : null}
            </Link>
          )
        })}
      </nav>
    </aside>
  )
}

export function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Sidebar />
      <div className="min-h-svh md:pl-60">
        <main className="min-h-svh pb-16 md:pb-0">{children}</main>
      </div>
      <BottomBar />
    </>
  )
}
