import { FolderKanban, FolderOpen, Pencil, Plus, Trash2, Check, X } from 'lucide-react'
import { useState } from 'react'
import { Button, EmptyState, ErrorBanner } from '../components/ui'
import type { Collection, CollectionDetail, Source } from '../types'
import { formatShortDate, getDomain } from '../utils/format'

interface CollectionsPageProps {
  collections: Collection[]
  sources: Source[]
  activeCollection: CollectionDetail | null
  error: string | null
  newName: string
  newDesc: string
  onNewNameChange: (v: string) => void
  onNewDescChange: (v: string) => void
  onCreate: () => void
  onOpen: (id: number) => void
  onDelete: (id: number) => void
  onUpdate: (id: number, name: string, description: string) => Promise<void>
  onToggleSource: (collectionId: number, sourceId: number, inside: boolean) => Promise<void>
}

export function CollectionsPage({
  collections,
  sources,
  activeCollection,
  error,
  newName,
  newDesc,
  onNewNameChange,
  onNewDescChange,
  onCreate,
  onOpen,
  onDelete,
  onUpdate,
  onToggleSource,
}: CollectionsPageProps) {
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editName, setEditName] = useState('')
  const [editDesc, setEditDesc] = useState('')

  const startEdit = (col: Collection) => {
    setEditingId(col.id)
    setEditName(col.name)
    setEditDesc(col.description || '')
  }

  const saveEdit = async (id: number) => {
    if (!editName.trim()) return
    await onUpdate(id, editName.trim(), editDesc.trim())
    setEditingId(null)
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-8">
      <header className="border-b border-[#E4E4DE] pb-5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#6755E8]">
          Curation
        </p>
        <h1 className="font-display mt-1 text-3xl font-extrabold text-[#171717]">Collections</h1>
        <p className="mt-1 text-xs text-[#777777]">
          Group related webpages into focused research spaces.
        </p>
      </header>

      {error && <ErrorBanner message={error} />}

      {/* Create Collection */}
      <div className="rounded-2xl border border-[#171717] bg-white p-4 shadow-brutal-sm">
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <input
            type="text"
            value={newName}
            onChange={(e) => onNewNameChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && newName.trim()) onCreate()
            }}
            placeholder="Collection name (e.g. AI Research)"
            className="flex-1 rounded-xl border border-[#E4E4DE] bg-[#F6F6F2] px-3.5 py-2.5 text-sm text-[#171717] placeholder-[#888880] focus:border-[#6755E8] focus:bg-white focus:outline-none"
          />
          <input
            type="text"
            value={newDesc}
            onChange={(e) => onNewDescChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && newName.trim()) onCreate()
            }}
            placeholder="Short description (optional)"
            className="flex-1 rounded-xl border border-[#E4E4DE] bg-[#F6F6F2] px-3.5 py-2.5 text-sm text-[#171717] placeholder-[#888880] focus:border-[#6755E8] focus:bg-white focus:outline-none"
          />
          <Button variant="brutal" onClick={onCreate} disabled={!newName.trim()}>
            <Plus className="h-4 w-4 text-[#D7FF75]" />
            Create
          </Button>
        </div>
      </div>

      {/* Collection Cards */}
      {collections.length === 0 ? (
        <EmptyState
          icon={<FolderKanban className="h-5 w-5" />}
          title="No collections yet"
          description="Create your first collection above to organize saved webpages by project, topic, or reading list."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {collections.map((col) => {
            const isSelected = activeCollection?.id === col.id
            const isEditing = editingId === col.id
            return (
              <div
                key={col.id}
                className={`flex flex-col justify-between rounded-2xl border p-5 transition ${
                  isSelected
                    ? 'border-[#171717] bg-[#E8E2FF]/50 shadow-brutal-sm'
                    : 'border-[#E4E4DE] bg-white hover:border-[#171717]'
                }`}
              >
                {isEditing ? (
                  <div className="space-y-2">
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="w-full rounded-lg border border-[#171717] bg-white px-2.5 py-1.5 text-sm font-semibold focus:outline-none"
                    />
                    <input
                      type="text"
                      value={editDesc}
                      onChange={(e) => setEditDesc(e.target.value)}
                      placeholder="Description"
                      className="w-full rounded-lg border border-[#E4E4DE] bg-white px-2.5 py-1.5 text-xs focus:outline-none"
                    />
                    <div className="flex gap-1.5 pt-1">
                      <Button variant="primary" size="sm" onClick={() => void saveEdit(col.id)}>
                        <Check className="h-3.5 w-3.5" /> Save
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => setEditingId(null)}>
                        <X className="h-3.5 w-3.5" /> Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E4E4DE] bg-[#F6F6F2] text-[#171717]">
                          <FolderOpen className="h-4 w-4" />
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => startEdit(col)}
                            title="Edit collection"
                            className="rounded-lg p-1.5 text-[#777777] transition hover:bg-white hover:text-[#171717]"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => onDelete(col.id)}
                            title="Delete collection"
                            className="rounded-lg p-1.5 text-[#777777] transition hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <button
                        onClick={() => onOpen(col.id)}
                        className="font-display mt-3 block text-left text-base font-bold text-[#171717] transition hover:text-[#6755E8]"
                      >
                        {col.name}
                      </button>
                      <p className="mt-1 text-xs leading-relaxed text-[#666660]">
                        {col.description || 'No description added.'}
                      </p>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-[#EFEFE8] pt-3">
                      <span className="text-[11px] font-medium text-[#777777]">
                        {col.source_count} {col.source_count === 1 ? 'source' : 'sources'} ·{' '}
                        {formatShortDate(col.created_at)}
                      </span>
                      <button
                        onClick={() => onOpen(col.id)}
                        className="text-xs font-semibold text-[#6755E8] hover:underline"
                      >
                        {isSelected ? 'Managing' : 'Manage'}
                      </button>
                    </div>
                  </>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Active Collection Source Manager */}
      {activeCollection && (
        <section className="overflow-hidden rounded-2xl border border-[#E4E4DE] bg-white">
          <div className="flex items-center justify-between border-b border-[#E4E4DE] bg-[#FBFBF9] px-6 py-4">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#6755E8]">
                Active Collection
              </p>
              <h2 className="font-display text-lg font-bold text-[#171717]">
                {activeCollection.name}
              </h2>
            </div>
            <span className="rounded-full bg-[#D7FF75] px-3 py-1 text-xs font-bold text-[#171717]">
              {activeCollection.source_count} included
            </span>
          </div>

          {sources.length === 0 ? (
            <p className="px-6 py-8 text-center text-xs text-[#777777]">
              No saved sources available to add yet.
            </p>
          ) : (
            <div className="divide-y divide-[#EFEFE8]">
              {sources.map((src) => {
                const inside = activeCollection.sources.some((s) => s.id === src.id)
                return (
                  <div
                    key={src.id}
                    className="flex items-center justify-between gap-4 px-6 py-3 transition hover:bg-[#F6F6F2]/70"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#171717]">{src.title}</p>
                      <p className="text-[11px] text-[#777777]">{getDomain(src.url)}</p>
                    </div>
                    <Button
                      variant={inside ? 'danger' : 'secondary'}
                      size="sm"
                      onClick={() => void onToggleSource(activeCollection.id, src.id, inside)}
                    >
                      {inside ? 'Remove' : 'Add'}
                    </Button>
                  </div>
                )
              })}
            </div>
          )}
        </section>
      )}
    </div>
  )
}
