import { ArrowLeft, Compass } from 'lucide-react'
import { Button } from '../components/ui'

export function NotFoundPage({ onGoHome }: { onGoHome: () => void }) {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#171717] bg-[#171717] text-[#D7FF75] shadow-[2px_2px_0px_#6755E8]">
        <Compass className="h-6 w-6" />
      </div>
      <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#6755E8]">404</p>
      <h1 className="font-display mt-1 text-3xl font-extrabold text-[#171717]">Page not found</h1>
      <p className="mt-2 text-sm text-[#777777]">
        The route you opened doesn&apos;t exist in your WebMind workspace.
      </p>
      <Button variant="brutal" className="mt-6" onClick={onGoHome}>
        <ArrowLeft className="h-4 w-4 text-[#D7FF75]" />
        Back to Overview
      </Button>
    </div>
  )
}
