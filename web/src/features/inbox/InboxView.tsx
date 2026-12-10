import { useState, type FormEvent } from 'react'
import { ActionSheet } from '../../components/ActionSheet'
import { ConfirmSheet } from '../../components/ConfirmSheet'
import { DateSheet, dateShortcuts } from '../../components/DateSheet'
import { ErrorBanner } from '../../components/ErrorBanner'
import { DragHandle, SortableList } from '../../components/SortableList'
import { fireConfettiFrom } from '../../lib/confetti'
import { formatDateTime, todayDateString } from '../../lib/dates'
import { useTasks } from '../replanning/useTasks'
import { useInboxItems, type InboxItem } from './useInboxItems'

function SchedulePicker({
  itemText,
  onPick,
  onCancel,
}: {
  itemText: string
  onPick: (date: string) => void
  onCancel: () => void
}) {
  const today = todayDateString()
  return (
    <DateSheet
      icon="📅"
      title="Agendar para quando?"
      subtitle={itemText}
      initialDate={today}
      shortcuts={dateShortcuts(today, true)}
      min={today}
      confirmLabel="Agendar"
      onCancel={onCancel}
      onConfirm={onPick}
    />
  )
}

function formatCreatedAt(item: InboxItem) {
  return item.createdAt ? formatDateTime(item.createdAt.toDate()) : ''
}

export function InboxView() {
  const {
    items,
    resolvedItems,
    loading,
    error,
    addItem,
    resolveItem,
    discardItem,
    clearResolvedItems,
    markConvertedToTask,
    moveItem,
  } = useInboxItems()
  const { addTask } = useTasks()
  const [text, setText] = useState('')
  const [confirmingClear, setConfirmingClear] = useState(false)
  const [schedulingId, setSchedulingId] = useState<string | null>(null)
  const [menuItemId, setMenuItemId] = useState<string | null>(null)
  const [sortMode, setSortMode] = useState<'manual' | 'date'>('manual')
  const menuItem = items.find((i) => i.id === menuItemId) ?? null
  const resolvedMenuItem = resolvedItems.find((i) => i.id === menuItemId) ?? null

  const displayItems =
    sortMode === 'date'
      ? [...items].sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0))
      : items

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    addItem(text)
    setText('')
  }

  const scheduleAsTask = async (item: InboxItem, planDate: string) => {
    const taskRef = await addTask(item.text, item.id, planDate)
    if (taskRef) await markConvertedToTask(item.id, taskRef.id)
  }

  return (
    <div className="flex h-full flex-col p-4">
      <h2 className="text-2xl font-extrabold tracking-tight text-slate-50">Captura rápida</h2>
      <p className="mt-1 text-sm text-slate-400">Anote agora, decida depois.</p>

      <form onSubmit={onSubmit} className="mt-4 flex gap-2">
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="O que você precisa lembrar?"
          className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2.5 text-slate-100 placeholder:text-slate-500"
        />
        <button
          type="submit"
          disabled={!text.trim()}
          className="rounded-lg btn-primary px-4 py-2.5 font-medium text-white active:bg-blue-700 disabled:opacity-50"
        >
          Adicionar
        </button>
      </form>

      <ErrorBanner message={error} />

      {items.length > 1 && (
        <div className="mt-4 flex justify-center gap-1 rounded-xl border border-slate-800 bg-slate-900 p-1">
          <button
            onClick={() => setSortMode('manual')}
            className={`flex-1 rounded-md py-1.5 text-sm font-medium ${
              sortMode === 'manual' ? 'btn-primary text-white' : 'text-slate-400'
            }`}
          >
            Minha ordem
          </button>
          <button
            onClick={() => setSortMode('date')}
            className={`flex-1 rounded-md py-1.5 text-sm font-medium ${
              sortMode === 'date' ? 'btn-primary text-white' : 'text-slate-400'
            }`}
          >
            Data e hora
          </button>
        </div>
      )}

      <div className="mt-4 flex flex-1 flex-col gap-2 overflow-y-auto">
        {loading && <p className="text-sm text-slate-500">Carregando...</p>}
        {!loading && items.length === 0 && (
          <p className="text-sm text-slate-500">Nada pendente por aqui.</p>
        )}

        <SortableList
          items={displayItems}
          onReorder={moveItem}
          rowClassName="flex flex-col gap-2 card px-3 py-2.5"
        >
          {(item, dragHandleProps) => (
            <>
              <div className="flex items-center gap-3">
                <button
                  onClick={(e) => {
                    fireConfettiFrom(e.currentTarget, 18)
                    resolveItem(item.id)
                  }}
                  aria-label="Resolver"
                  className="h-7 w-7 shrink-0 rounded-full border-2 border-slate-500 transition active:scale-90 active:border-green-400"
                />
                <div className="flex-1">
                  <p className="text-slate-100">{item.text}</p>
                  <p className="text-xs text-slate-600">{formatCreatedAt(item)}</p>
                </div>
                {sortMode === 'manual' && <DragHandle dragHandleProps={dragHandleProps} />}
                <button
                  onClick={() => setMenuItemId(item.id)}
                  aria-label="Mais ações"
                  className="shrink-0 px-1 text-lg leading-none text-slate-500 active:text-slate-300"
                >
                  ⋯
                </button>
              </div>
              {schedulingId === item.id && (
                <SchedulePicker
                  itemText={item.text}
                  onPick={(date) => {
                    scheduleAsTask(item, date)
                    setSchedulingId(null)
                  }}
                  onCancel={() => setSchedulingId(null)}
                />
              )}
            </>
          )}
        </SortableList>

        {resolvedItems.length > 0 && (
          <>
            <div className="mt-4 flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Resolvidos · {resolvedItems.length}
              </p>
              <button
                onClick={() => setConfirmingClear(true)}
                className="rounded-full bg-slate-800 px-3 py-1 text-xs font-semibold text-slate-300 active:bg-slate-700"
              >
                🧹 Limpar
              </button>
            </div>
            {resolvedItems.map((item) => (
              <div
                key={item.id}
                className="flex animate-pop items-center gap-2.5 rounded-2xl border border-green-800/60 bg-green-950/30 px-3 py-2.5"
              >
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-green-600 text-xs text-white">
                  ✓
                </span>
                <div className="flex-1">
                  <p className="text-slate-400 line-through decoration-green-700">{item.text}</p>
                  <p className="text-xs text-slate-600">capturado em {formatCreatedAt(item)}</p>
                </div>
                <button
                  onClick={() => setMenuItemId(item.id)}
                  aria-label="Mais ações"
                  className="shrink-0 px-1 text-lg leading-none text-slate-500 active:text-slate-300"
                >
                  ⋯
                </button>
              </div>
            ))}
          </>
        )}
      </div>

      {confirmingClear && (
        <ConfirmSheet
          icon="🧹"
          title="Limpar resolvidos?"
          message="Todos os itens resolvidos da captura rápida serão excluídos definitivamente. Os pendentes continuam aqui."
          confirmLabel="Limpar"
          onCancel={() => setConfirmingClear(false)}
          onConfirm={() => {
            setConfirmingClear(false)
            clearResolvedItems().catch((err) => console.error('clearResolvedItems error', err))
          }}
        />
      )}

      {menuItem && (
        <ActionSheet
          title={menuItem.text}
          onClose={() => setMenuItemId(null)}
          actions={[
            { label: 'Agendar', onClick: () => setSchedulingId(menuItem.id) },
            { label: 'Enviar para tarefas de hoje', onClick: () => scheduleAsTask(menuItem, todayDateString()) },
            { label: 'Descartar', onClick: () => discardItem(menuItem.id), danger: true },
          ]}
        />
      )}

      {resolvedMenuItem && (
        <ActionSheet
          title={resolvedMenuItem.text}
          onClose={() => setMenuItemId(null)}
          actions={[{ label: 'Excluir', onClick: () => discardItem(resolvedMenuItem.id), danger: true }]}
        />
      )}
    </div>
  )
}
