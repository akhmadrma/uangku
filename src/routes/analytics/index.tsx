import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/analytics/')({
  component: AnalyticsSoon,
})

function AnalyticsSoon() {
  return (
    <div className="mx-auto max-w-md px-4 pt-20 pb-24 text-center md:max-w-2xl">
      <p className="text-muted-foreground">Analitik — segera hadir.</p>
    </div>
  )
}
