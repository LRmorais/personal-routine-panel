import { collection, onSnapshot, query, where } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { useAuth } from '../../auth/AuthGate'
import { Sheet } from '../../components/Sheet'
import { db } from '../../firebase'
import { capitalizeFirst } from '../../lib/text'

/** Every group name already used by any task, alphabetically. */
function useGroupNames() {
  const { user } = useAuth()
  const [names, setNames] = useState<string[]>([])

  useEffect(() => {
    const q = query(collection(db, 'users', user.uid, 'tasks'), where('group', '>', ''))
    return onSnapshot(
      q,
      (snapshot) => {
        const unique = new Set(snapshot.docs.map((d) => d.data().group as string))
        setNames(Array.from(unique).sort((a, b) => a.localeCompare(b, 'pt-BR')))
      },
      (err) => console.error('useGroupNames onSnapshot error', err),
    )
  }, [user.uid])

  return names
}

export function GroupSheet({
  current,
  subtitle,
  onClose,
  onPick,
}: {
  current: string | null
  subtitle?: string
  onClose: () => void
  onPick: (group: string | null) => void
}) {
  const names = useGroupNames()
  const [newName, setNewName] = useState('')

  const create = (e: React.FormEvent) => {
    e.preventDefault()
    const clean = capitalizeFirst(newName)
    if (!clean) return
    // Reuse an existing group that differs only in letter case.
    onPick(names.find((n) => n.toLowerCase() === clean.toLowerCase()) ?? clean)
  }

  const option = (value: string | null, label: string) => (
    <button
      key={label}
      onClick={() => onPick(value)}
      aria-pressed={current === value}
      className={`flex w-full items-center justify-between rounded-2xl border px-3.5 py-3 text-left text-sm font-medium active:scale-[0.98] ${
        current === value
          ? 'border-blue-400 bg-blue-500/20 text-blue-100'
          : 'border-slate-800 bg-slate-800/50 text-slate-200'
      }`}
    >
      <span className="min-w-0 break-words">{label}</span>
      {current === value && <span>✓</span>}
    </button>
  )

  return (
    <Sheet icon="📁" title="Grupo" subtitle={subtitle} onClose={onClose}>
      <div className="flex flex-col gap-1.5">
        {option(null, 'Sem grupo')}
        {names.map((n) => option(n, n))}
      </div>
      <form onSubmit={create} className="mt-3 flex gap-2">
        <input
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="Novo grupo (ex.: Casa)"
          maxLength={40}
          className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-800/70 px-3 py-2.5 text-sm text-slate-100 placeholder:text-slate-500"
        />
        <button
          type="submit"
          disabled={!newName.trim()}
          className="btn-primary shrink-0 rounded-xl px-4 text-sm font-semibold text-white disabled:opacity-40"
        >
          Criar
        </button>
      </form>
    </Sheet>
  )
}

const STORAGE_KEY = 'ritmo.collapsedGroups'

function readCollapsed(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]') as string[])
  } catch {
    return new Set()
  }
}

/** Groups start open; the ones the user closes are remembered on this device. */
export function useCollapsedGroups() {
  const [collapsed, setCollapsed] = useState(readCollapsed)

  const setGroupCollapsed = (name: string, value: boolean) =>
    setCollapsed(() => {
      // Re-read so several day columns (week view) don't overwrite each other.
      const next = readCollapsed()
      if (value) next.add(name)
      else next.delete(name)
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(next)))
      } catch {
        // Storage unavailable: the state still works for this session.
      }
      return next
    })

  return { collapsed, setGroupCollapsed }
}
