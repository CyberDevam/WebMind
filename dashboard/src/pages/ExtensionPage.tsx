import { useState } from 'react'
import {
  ArrowRight,
  Check,
  Globe,
  Copy,
  Download,
  FolderArchive,
  LogIn,
  Puzzle,
  Terminal,
  ToggleRight,
} from 'lucide-react'
import { API_BASE_URL } from '../services/api'

const STEPS = [
  {
    num: '01',
    title: 'Download ZIP',
    desc: 'Click the button above to save webmind-extension.zip.',
    icon: Download,
  },
  {
    num: '02',
    title: 'Unzip Folder',
    desc: 'Extract the ZIP to a permanent folder on your computer.',
    icon: FolderArchive,
  },
  {
    num: '03',
    title: 'Open Extensions',
    desc: 'Go to chrome://extensions in your Chrome browser.',
    icon: Globe,
  },
  {
    num: '04',
    title: 'Developer Mode',
    desc: 'Turn on the Developer mode toggle in the top-right corner.',
    icon: ToggleRight,
  },
  {
    num: '05',
    title: 'Load Unpacked',
    desc: 'Click Load unpacked and select the extracted folder.',
    icon: Puzzle,
  },
  {
    num: '06',
    title: 'Sign In & Capture',
    desc: 'Open the WebMind side panel and sign in with your account.',
    icon: LogIn,
  },
]

export function ExtensionPage() {
  const [copied, setCopied] = useState(false)
  const envContent = `VITE_API_BASE_URL=${API_BASE_URL}\n`

  const handleCopyEnv = async () => {
    try {
      await navigator.clipboard.writeText(envContent)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      // Ignore clipboard errors.
    }
  }

  const handleDownloadEnv = () => {
    const blob = new Blob([envContent], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = '.env'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-10">
      {/* Header */}
      <header className="flex flex-col justify-between gap-4 border-b border-[#E4E4DE] pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#6755E8]">
            Browser Companion
          </p>
          <h1 className="font-display mt-1 text-3xl font-extrabold text-[#171717]">
            Get the Chrome Extension
          </h1>
          <p className="mt-1 max-w-xl text-xs leading-relaxed text-[#777777]">
            Capture webpages, highlight passages, summarize articles, and chat with any tab—synced
            straight to your WebMind dashboard.
          </p>
        </div>

        <a
          href="/downloads/webmind-extension.zip"
          download="webmind-extension.zip"
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-[#171717] bg-[#D7FF75] px-5 py-3 text-sm font-bold text-[#171717] shadow-brutal-sm transition hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-none"
        >
          <Download className="h-4 w-4" />
          Download Extension (.zip)
        </a>
      </header>

      {/* Visual Step-by-Step Diagram */}
      <section className="rounded-2xl border border-[#E4E4DE] bg-white p-6">
        <div className="mb-5">
          <h2 className="font-display text-lg font-bold text-[#171717]">
            How to install in 60 seconds
          </h2>
          <p className="text-xs text-[#777777]">
            Follow this visual flow after downloading the extension package.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {STEPS.map((step, idx) => {
            const Icon = step.icon
            return (
              <div
                key={step.num}
                className="relative flex flex-col justify-between rounded-2xl border border-[#E4E4DE] bg-[#F6F6F2] p-4 transition hover:border-[#171717]"
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#171717] bg-[#171717] text-[#D7FF75]">
                    <Icon className="h-4 w-4" />
                  </div>
                  <span className="font-mono text-xs font-bold text-[#6755E8]">{step.num}</span>
                </div>
                <div className="mt-4">
                  <h3 className="font-display text-sm font-bold text-[#171717]">{step.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#666660]">{step.desc}</p>
                </div>
                {idx < STEPS.length - 1 && (
                  <ArrowRight className="mt-3 hidden h-3.5 w-3.5 self-end text-[#999990] lg:block" />
                )}
              </div>
            )
          })}
        </div>
      </section>

      {/* Backend .env Configuration */}
      <section className="rounded-2xl border border-[#171717] bg-[#171717] p-6 text-white shadow-brutal-sm">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#D7FF75] text-[#171717]">
              <Terminal className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-white">
                Extension Environment File (`.env`)
              </h2>
              <p className="text-[11px] text-[#A8A8A0]">
                Backend API endpoint used when building the extension from source.
              </p>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void handleCopyEnv()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#3A3A44] bg-[#23232A] px-3 py-1.5 text-xs font-medium text-white transition hover:border-[#D7FF75]"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-[#D7FF75]" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
            <button
              type="button"
              onClick={handleDownloadEnv}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#6755E8] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#5745D6]"
            >
              <Download className="h-3.5 w-3.5" />
              Download .env
            </button>
          </div>
        </div>

        <pre className="mt-4 overflow-x-auto rounded-xl border border-[#33333B] bg-[#111113] p-4 font-mono text-xs text-[#D7FF75]">
          {envContent.trim()}
        </pre>
      </section>
    </div>
  )
}
