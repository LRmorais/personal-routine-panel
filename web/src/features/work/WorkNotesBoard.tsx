import { useState } from 'react'
import { ConfirmSheet } from '../../components/ConfirmSheet'
import { Sheet, SheetCancel, SheetConfirm } from '../../components/Sheet'
import { useWorkNotes, type NoteColor, type WorkNote } from './useWorkNotes'

const COLORS: Record<NoteColor, { card: string; dot: string }> = {
  yellow: { card: 'border-amber-400/30 bg-amber-400/10', dot: 'bg-amber-400' },
  violet: { card: 'border-violet-400/30 bg-violet-400/10', dot: 'bg-violet-400' },
  green: { card: 'border-emerald-400/30 bg-emerald-400/10', dot: 'bg-emerald-400' },
  rose: { card: 'border-rose-400/30 bg-rose-400/10', dot: 'bg-rose-400' },
  sky: { card: 'border-sky-400/30 bg-sky-400/10', dot: 'bg-sky-400' },
}

function NoteSheet({
  note,
  onClose,
  onSave,
  onDelete,
}: {
  note: WorkNote | null
  onClose: () => void
  onSave: (text: string, color: NoteColor, pinned: boolean) => void
  onDelete?: () => void
}) {
  const [text, setText] = useState(note?.text ?? '')
  const [color, setColor] = useState<NoteColor>(note?.color ?? 'yellow')
  const [pinned, setPinned] = useState(note?.pinned ?? false)

  return (
    <Sheet
      icon="📝"
      title={note ? 'Editar anotação' : 'Nova anotação'}
      subtitle="Algo para não esquecer — não é uma tarefa."
      onClose={onClose}
      footer={
        <>
          {onDelete ? (
            <button
              onClick={onDelete}
              className="flex-1 rounded-xl bg-red-500/15 py-3 text-sm font-semibold text-red-300 active:bg-red-500/25"
            >
              Excluir
            </button>
          ) : (
            <SheetCancel onClick={onClose} />
          )}
          <SheetConfirm disabled={!text.trim()} onClick={() => onSave(text, color, pinned)}>
            Salvar
          </SheetConfirm>
        </>
      }
    >
      <textarea
        autoFocus
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={5}
        placeholder="Ex.: senha do wifi do cliente, ligar para o João até sexta…"
        className="w-full resize-none rounded-xl border border-slate-700 bg-slate-800/70 px-3 py-2.5 text-sm text-slate-100 placeholder:text-slate-500"
      />
      <div className="mt-3 flex items-center justify-between">
        <div className="flex gap-2">
          {(Object.keys(COLORS) as NoteColor[]).map((c) => (
            <button
              key={c}
              onClick={() => setColor(c)}
              aria-label={c}
              className={`h-7 w-7 rounded-full ${COLORS[c].dot} ${
                color === c ? 'ring-2 ring-white ring-offset-2 ring-offset-slate-900' : 'opacity-60'
              }`}
            />
          ))}
        </div>
        <button
          onClick={() => setPinned((p) => !p)}
          className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
            pinned ? 'bg-blue-500/25 text-blue-200' : 'bg-slate-800 text-slate-400'
          }`}
        >
          📌 {pinned ? 'Fixada' : 'Fixar'}
        </button>
      </div>
    </Sheet>
  )
}

/** Board of transient notes shown at the top of the Work tab. */
export function WorkNotesBoard() {
  const { notes, loading, addNote, updateNote, deleteNote } = useWorkNotes()
  const [editing, setEditing] = useState<WorkNote | 'new' | null>(null)
  const [deleting, setDeleting] = useState<WorkNote | null>(null)
  const [open, setOpen] = useState(true)

  return (
    <section className="mb-5">
      <div className="flex items-center justify-between">
        <button onClick={() => setOpen((o) => !o)} className="flex items-center gap-2 text-left">
          <span className="text-xs uppercase tracking-wide text-slate-500">📝 Anotações</span>
          {notes.length > 0 && (
            <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] text-slate-400">{notes.length}</span>
          )}
          <span className="text-xs text-slate-600">{open ? '▾' : '▸'}</span>
        </button>
        <button
          onClick={() => setEditing('new')}
          className="rounded-full bg-blue-500/20 px-3 py-1 text-xs font-semibold text-blue-200 active:bg-blue-500/30"
        >
          + Nota
        </button>
      </div>

      {open && !loading && notes.length === 0 && (
        <button
          onClick={() => setEditing('new')}
          className="mt-2 w-full rounded-2xl border border-dashed border-slate-700 px-4 py-4 text-sm text-slate-500 active:bg-slate-800/40"
        >
          Anote aqui o que não pode esquecer (não são tarefas).
        </button>
      )}

      {open && notes.length > 0 && (
        <div className="mt-2 columns-2 gap-2 [&>*]:mb-2">
          {notes.map((n) => (
            <button
              key={n.id}
              onClick={() => setEditing(n)}
              className={`block w-full break-inside-avoid rounded-2xl border p-3 text-left ${COLORS[n.color]?.card ?? COLORS.yellow.card} active:brightness-90`}
            >
              {n.pinned && <span className="float-right ml-1 text-xs">📌</span>}
              <p className="line-clamp-8 whitespace-pre-wrap break-words text-sm leading-snug text-slate-100">
                {n.text}
              </p>
            </button>
          ))}
        </div>
      )}

      {editing && (
        <NoteSheet
          note={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSave={(text, color, pinned) => {
            if (editing === 'new') void addNote(text, color, pinned)
            else void updateNote(editing.id, { text: text.trim(), color, pinned })
            setEditing(null)
          }}
          onDelete={editing === 'new' ? undefined : () => setDeleting(editing)}
        />
      )}
      {deleting && (
        <ConfirmSheet
          title="Excluir anotação?"
          message="Essa anotação será removida definitivamente."
          confirmLabel="Excluir"
          onCancel={() => setDeleting(null)}
          onConfirm={() => {
            void deleteNote(deleting.id)
            setDeleting(null)
            setEditing(null)
          }}
        />
      )}
    </section>
  )
}
