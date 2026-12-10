import { useState, type FormEvent, type ReactNode } from 'react'
import { ActionSheet } from '../../components/ActionSheet'
import { ErrorBanner } from '../../components/ErrorBanner'
import { DateSheet, dateShortcuts } from '../../components/DateSheet'
import { Sheet, SheetCancel, SheetConfirm } from '../../components/Sheet'
import { DragHandle, SortableList } from '../../components/SortableList'
import { fireConfettiFrom } from '../../lib/confetti'
import {
  addDays,
  dayNumberLabel,
  formatDayLabel,
  shortWeekdayLabel,
  todayDateString,
  tomorrowDateString,
  weekdayNumber,
} from '../../lib/dates'
import { GroupSheet, useCollapsedGroups } from './taskGroups'
import { REPLAN_REASONS, useReplanHistory, useTasks, type ReplanReason, type TaskItem } from './useTasks'

const REASON_EMOJI: Record<ReplanReason, string> = {
  ran_out_of_time: '⏰',
  procrastinated: '🐌',
  deprioritized: '⬇️',
  blocked_by_other: '🚧',
  other: '💬',
}

function PushTaskPanel({
  task,
  onCancel,
  onConfirm,
}: {
  task: TaskItem
  onCancel: () => void
  onConfirm: (reason: ReplanReason, note: string) => void
}) {
  const [reason, setReason] = useState<ReplanReason | null>(null)
  const [note, setNote] = useState('')

  return (
    <Sheet
      icon="⏭️"
      title="Adiar para amanhã"
      subtitle={`Por que "${task.title}" não fechou hoje?`}
      onClose={onCancel}
      footer={
        <>
          <SheetCancel onClick={onCancel} />
          <SheetConfirm tone="warn" disabled={!reason} onClick={() => reason && onConfirm(reason, note)}>
            Adiar para amanhã
          </SheetConfirm>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-2">
        {REPLAN_REASONS.map((r) => (
          <button
            key={r.value}
            onClick={() => setReason(r.value)}
            aria-pressed={reason === r.value}
            className={`flex items-center gap-2 rounded-2xl border px-3 py-3 text-left text-sm font-medium transition active:scale-[0.97] ${
              reason === r.value
                ? 'border-amber-400 bg-amber-500/15 text-amber-100'
                : 'border-slate-700 bg-slate-800/60 text-slate-300'
            }`}
          >
            <span className="text-lg">{REASON_EMOJI[r.value]}</span>
            {r.label}
          </button>
        ))}
      </div>
      <input
        type="text"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Quer anotar algo? (opcional)"
        className="mt-3 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-3 text-sm text-slate-100 placeholder:text-slate-500"
      />
    </Sheet>
  )
}

function DuplicateTaskPanel({
  task,
  onCancel,
  onConfirm,
}: {
  task: TaskItem
  onCancel: () => void
  onConfirm: (toDate: string) => void
}) {
  return (
    <DateSheet
      icon="📑"
      title="Duplicar para outro dia"
      subtitle={task.title}
      initialDate={tomorrowDateString(task.planDate)}
      shortcuts={dateShortcuts(task.planDate)}
      confirmLabel="Duplicar"
      onCancel={onCancel}
      onConfirm={onConfirm}
    />
  )
}

function BulkDuplicatePanel({
  count,
  onCancel,
  onConfirm,
}: {
  count: number
  onCancel: () => void
  onConfirm: (toDate: string) => void
}) {
  return (
    <DateSheet
      icon="📑"
      title="Duplicar selecionadas"
      subtitle={`${count} tarefa${count === 1 ? '' : 's'} selecionada${count === 1 ? '' : 's'}`}
      initialDate={tomorrowDateString()}
      shortcuts={dateShortcuts(todayDateString())}
      confirmLabel={`Duplicar ${count}`}
      onCancel={onCancel}
      onConfirm={onConfirm}
    />
  )
}

const DURATION_PRESETS = [0.25, 0.5, 1, 1.5, 2, 3, 4]

function DurationPanel({
  task,
  onCancel,
  onConfirm,
}: {
  task: TaskItem
  onCancel: () => void
  onConfirm: (hours: number | null) => void
}) {
  const [hours, setHours] = useState(task.durationHours != null ? String(task.durationHours) : '')

  return (
    <Sheet
      icon="⏱️"
      title="Quanto tempo levou?"
      subtitle={task.title}
      onClose={onCancel}
      footer={
        <>
          <SheetCancel onClick={onCancel} />
          <SheetConfirm onClick={() => onConfirm(hours.trim() === '' ? null : Number(hours))}>Salvar</SheetConfirm>
        </>
      }
    >
      <div className="flex items-center justify-center gap-2 rounded-2xl bg-slate-950 py-4">
        <input
          type="number"
          inputMode="decimal"
          min={0}
          step={0.25}
          value={hours}
          onChange={(e) => setHours(e.target.value)}
          autoFocus
          placeholder="0"
          className="w-28 border-0 bg-transparent text-center text-4xl font-extrabold text-slate-50 placeholder:text-slate-700"
        />
        <span className="text-lg font-semibold text-slate-500">horas</span>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {DURATION_PRESETS.map((preset) => (
          <button
            key={preset}
            onClick={() => setHours(String(preset))}
            aria-pressed={Number(hours) === preset}
            className={`rounded-full border px-3.5 py-1.5 text-sm font-medium active:scale-95 ${
              Number(hours) === preset
                ? 'border-blue-400 bg-blue-500/20 text-blue-100'
                : 'border-slate-700 bg-slate-800/60 text-slate-300'
            }`}
          >
            {preset}h
          </button>
        ))}
      </div>
    </Sheet>
  )
}

function GroupHeader({
  label,
  count,
  selectionMode,
  allSelected,
  onToggleAll,
}: {
  label: string
  count: number
  selectionMode: boolean
  allSelected: boolean
  onToggleAll: () => void
}) {
  return (
    <div className="flex items-center justify-between">
      <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
        {label} · {count}
      </p>
      {selectionMode && (
        <button onClick={onToggleAll} className="flex items-center gap-1.5">
          <span className="text-xs text-slate-400">{allSelected ? 'Desmarcar' : 'Marcar todas'}</span>
          <span
            aria-label={`Selecionar todas (${label})`}
            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border-2 text-xs text-white ${
              allSelected ? 'border-purple-500 bg-purple-500' : 'border-slate-600'
            }`}
          >
            {allSelected && '✓'}
          </span>
        </button>
      )}
    </div>
  )
}

const PICKER_DAYS = 14

function MultiDayPicker({
  startDate,
  selected,
  onToggle,
  onSelect,
}: {
  startDate: string
  selected: Set<string>
  onToggle: (date: string) => void
  onSelect: (dates: string[]) => void
}) {
  const days = Array.from({ length: PICKER_DAYS }, (_, i) => addDays(startDate, i))
  const weekdays = days.filter((d) => {
    const n = weekdayNumber(d)
    return n >= 1 && n <= 5
  })

  return (
    <div className="mt-2 rounded-xl border border-blue-500/40 bg-blue-950/30 p-3">
      <p className="text-xs font-medium text-slate-300">Em quais dias criar essa tarefa?</p>
      <div className="mt-2 grid grid-cols-7 gap-1.5">
        {days.map((d) => {
          const on = selected.has(d)
          const weekend = weekdayNumber(d) === 0 || weekdayNumber(d) === 6
          return (
            <button
              key={d}
              type="button"
              onClick={() => onToggle(d)}
              aria-pressed={on}
              className={`flex flex-col items-center rounded-lg py-1.5 text-[10px] font-semibold transition active:scale-95 ${
                on
                  ? 'btn-primary text-white'
                  : weekend
                    ? 'bg-slate-800/60 text-slate-500'
                    : 'bg-slate-800 text-slate-300'
              }`}
            >
              <span>{shortWeekdayLabel(d).slice(0, 3)}</span>
              <span className="text-sm leading-tight">{dayNumberLabel(d)}</span>
            </button>
          )
        })}
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => onSelect(weekdays)}
          className="rounded-full bg-slate-800 px-2.5 py-1 text-xs text-slate-300 active:bg-slate-700"
        >
          Dias úteis
        </button>
        <button
          type="button"
          onClick={() => onSelect(days)}
          className="rounded-full bg-slate-800 px-2.5 py-1 text-xs text-slate-300 active:bg-slate-700"
        >
          Todos
        </button>
        <button
          type="button"
          onClick={() => onSelect([startDate])}
          className="rounded-full bg-slate-800 px-2.5 py-1 text-xs text-slate-300 active:bg-slate-700"
        >
          Só {formatDayLabel(startDate).toLowerCase()}
        </button>
      </div>
    </div>
  )
}

function ClosedTaskRow({
  task,
  variant,
  selectionMode,
  selected,
  onToggleSelect,
  onOpenMenu,
}: {
  task: TaskItem
  variant: 'done' | 'not_done'
  selectionMode: boolean
  selected: boolean
  onToggleSelect: () => void
  onOpenMenu: () => void
}) {
  const isDone = variant === 'done'
  return (
    <div
      onClick={selectionMode ? onToggleSelect : undefined}
      className={`flex items-center gap-2.5 rounded-2xl border px-3.5 py-3 ${selectionMode ? 'cursor-pointer' : ''} ${
        isDone
          ? 'animate-pop border-green-800/60 bg-green-950/30'
          : 'border-red-900/60 bg-red-950/10'
      }`}
    >
      {selectionMode ? (
        <span
          aria-label="Selecionar"
          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border-2 text-xs text-white ${
            selected ? 'border-purple-500 bg-purple-500' : 'border-slate-600'
          }`}
        >
          {selected && '✓'}
        </span>
      ) : (
        <span
          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs text-white ${
            isDone ? 'bg-green-500' : 'bg-red-900'
          }`}
        >
          {isDone ? '✓' : '✕'}
        </span>
      )}
      <span
        className={`min-w-0 flex-1 truncate line-through ${
          isDone ? 'text-slate-400 decoration-green-700' : 'text-slate-500 decoration-red-800'
        }`}
      >
        {task.title}
        {task.durationHours != null && (
          <span className="ml-2 text-xs no-underline text-slate-600">⏱ {task.durationHours}h</span>
        )}
      </span>
      {!selectionMode && (
        <button
          onClick={onOpenMenu}
          aria-label="Mais ações"
          className="shrink-0 px-1 text-lg leading-none text-slate-500 active:text-slate-300"
        >
          ⋯
        </button>
      )}
    </div>
  )
}

function EditTaskPanel({
  task,
  onCancel,
  onSave,
}: {
  task: TaskItem
  onCancel: () => void
  onSave: (title: string) => void
}) {
  const [title, setTitle] = useState(task.title)

  return (
    <div className="flex items-center gap-2 rounded-lg border border-blue-800 bg-blue-950/30 p-2">
      <input
        type="text"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        autoFocus
        className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100"
      />
      <button
        onClick={() => title.trim() && onSave(title)}
        disabled={!title.trim()}
        className="rounded-lg btn-primary px-3 py-2 text-sm font-medium text-white active:bg-blue-700 disabled:opacity-50"
      >
        Salvar
      </button>
      <button onClick={onCancel} className="text-sm text-slate-400 active:text-slate-200">
        Cancelar
      </button>
    </div>
  )
}

function reasonLabel(reason: ReplanReason) {
  return REPLAN_REASONS.find((r) => r.value === reason)?.label ?? reason
}

function TaskDetails({
  task,
  onSaveNotes,
  onSaveDuration,
}: {
  task: TaskItem
  onSaveNotes: (notes: string) => void
  onSaveDuration: (hours: number | null) => void
}) {
  const { history, loading } = useReplanHistory(task.id)
  const [notes, setNotes] = useState(task.notes ?? '')
  const [duration, setDuration] = useState(task.durationHours != null ? String(task.durationHours) : '')

  return (
    <div className="mt-2 border-t border-slate-800 pt-2">
      <textarea
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        onBlur={() => onSaveNotes(notes)}
        placeholder="Notas (opcional)"
        rows={2}
        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500"
      />
      <div className="mt-2 flex items-center gap-2">
        <label className="text-xs text-slate-500">Duração (horas)</label>
        <input
          type="number"
          inputMode="decimal"
          min={0}
          step={0.25}
          value={duration}
          onChange={(e) => setDuration(e.target.value)}
          onBlur={() => onSaveDuration(duration.trim() === '' ? null : Number(duration))}
          placeholder="Ex: 1.5"
          className="w-20 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-sm text-slate-100 placeholder:text-slate-500"
        />
      </div>
      {task.pushCount > 0 && (
        <div className="mt-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Histórico de adiamento ({task.pushCount}x)
          </p>
          {loading && <p className="text-xs text-slate-500">Carregando...</p>}
          <ul className="mt-1 flex flex-col gap-1">
            {history.map((h) => (
              <li key={h.id} className="text-xs text-slate-400">
                {h.fromDate} → {h.toDate}: {reasonLabel(h.reason)}
                {h.reasonNote && ` — "${h.reasonNote}"`}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

/**
 * The full interactive task list for a single day: add form, pending/done
 * lists with drag reorder, and the edit/push/delete menu. Used both as the
 * "Dia" tab content and as one column of the "Semana" board.
 */
export function DayColumn({
  date,
  header,
  boundedHeight = false,
}: {
  date: string
  header?: ReactNode
  boundedHeight?: boolean
}) {
  const {
    tasks,
    loading,
    error,
    addTask,
    addTaskToDates,
    completeTask,
    startTask,
    pauseTask,
    markNotDone,
    setTaskPriority,
    setTaskGroup,
    cancelTask,
    cancelTasks,
    pushTaskToTomorrow,
    duplicateTask,
    duplicateTasks,
    updateTaskNotes,
    updateTaskTitle,
    updateTaskDuration,
    movePendingTask,
  } = useTasks(date)
  const [title, setTitle] = useState('')
  const [multiDayOpen, setMultiDayOpen] = useState(false)
  const [selectedDates, setSelectedDates] = useState<Set<string>>(new Set())
  const [pushingTaskId, setPushingTaskId] = useState<string | null>(null)
  const [duplicatingTaskId, setDuplicatingTaskId] = useState<string | null>(null)
  const [durationTaskId, setDurationTaskId] = useState<string | null>(null)
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null)
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null)
  const [menuTaskId, setMenuTaskId] = useState<string | null>(null)
  const [selectionMode, setSelectionMode] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [bulkDuplicating, setBulkDuplicating] = useState(false)
  const [newTaskGroup, setNewTaskGroup] = useState<string | null>(null)
  const [pickingNewGroup, setPickingNewGroup] = useState(false)
  const [groupingTaskId, setGroupingTaskId] = useState<string | null>(null)
  const { collapsed, setGroupCollapsed } = useCollapsedGroups()
  const groupingTask = tasks.find((t) => t.id === groupingTaskId) ?? null
  const menuTask = tasks.find((t) => t.id === menuTaskId) ?? null

  const toggleMultiDay = () => {
    if (multiDayOpen) {
      setMultiDayOpen(false)
      return
    }
    setSelectedDates(new Set([date]))
    setMultiDayOpen(true)
  }

  const toggleDate = (d: string) =>
    setSelectedDates((prev) => {
      const next = new Set(prev)
      if (next.has(d)) next.delete(d)
      else next.add(d)
      return next
    })

  const useMultiDay = multiDayOpen && selectedDates.size > 0 && !(selectedDates.size === 1 && selectedDates.has(date))

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (useMultiDay) {
      addTaskToDates(title, Array.from(selectedDates), newTaskGroup)
      setMultiDayOpen(false)
    } else {
      addTask(title, null, undefined, newTaskGroup)
    }
    // Never let a freshly created task land hidden inside a closed group.
    if (newTaskGroup && title.trim()) setGroupCollapsed(newTaskGroup, false)
    setTitle('')
  }

  const onDuplicate = (task: TaskItem, toDate: string) => {
    duplicateTask(task, toDate)
    setDuplicatingTaskId(null)
  }

  const onSaveDuration = (taskId: string, hours: number | null) => {
    updateTaskDuration(taskId, hours)
    setDurationTaskId(null)
  }

  const enterSelectionMode = () => {
    setPushingTaskId(null)
    setDuplicatingTaskId(null)
    setDurationTaskId(null)
    setEditingTaskId(null)
    setExpandedTaskId(null)
    setMenuTaskId(null)
    setSelectionMode(true)
  }

  const exitSelectionMode = () => {
    setSelectionMode(false)
    setSelectedIds(new Set())
    setBulkDuplicating(false)
  }

  const toggleSelected = (id: string) =>
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  // "Marcar todas" works per section (pending / done / not done), never across them.
  const isGroupSelected = (list: TaskItem[]) => list.length > 0 && list.every((t) => selectedIds.has(t.id))
  const toggleGroup = (list: TaskItem[]) =>
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (list.every((t) => next.has(t.id))) list.forEach((t) => next.delete(t.id))
      else list.forEach((t) => next.add(t.id))
      return next
    })

  const onBulkDelete = () => {
    cancelTasks(Array.from(selectedIds))
    exitSelectionMode()
  }

  const onBulkDuplicate = (toDate: string) => {
    duplicateTasks(
      tasks.filter((t) => selectedIds.has(t.id)),
      toDate,
    )
    exitSelectionMode()
  }

  const pending = tasks.filter((t) => t.status === 'pending' || t.status === 'in_progress')
  const done = tasks.filter((t) => t.status === 'done')
  const notDone = tasks.filter((t) => t.status === 'not_done')

  // With no grouped task the day stays a single list. Otherwise: priority tasks on
  // top (never hidden inside a group), then loose tasks, then one expander per group.
  const hasGroups = pending.some((t) => t.group)
  const top = hasGroups ? pending.filter((t) => t.priority) : []
  const loose = hasGroups ? pending.filter((t) => !t.priority && !t.group) : pending
  const groupNames = Array.from(
    new Set(pending.filter((t) => !t.priority && t.group).map((t) => t.group as string)),
  )

  const renderPendingList = (list: TaskItem[]) => (
    <SortableList
      items={list}
      onReorder={(from, to) => movePendingTask(list, from, to)}
      rowClassName={(task) =>
        pushingTaskId === task.id || duplicatingTaskId === task.id || editingTaskId === task.id
          ? ''
          : task.priority && task.status === 'in_progress'
            ? 'priority-glow-active rounded-2xl border border-fuchsia-500/80 bg-gradient-to-br from-red-950/50 to-blue-950/50 px-3.5 py-3'
            : task.priority
            ? 'priority-glow rounded-2xl border border-red-500/80 bg-red-950/40 px-3.5 py-3'
            : task.status === 'in_progress'
            ? 'rounded-2xl border border-blue-500/70 bg-blue-950/40 px-3.5 py-3 shadow-[0_0_20px_-8px_rgb(139_92_246/0.8)]'
            : 'card px-3.5 py-3'
      }
    >
      {(task, dragHandleProps) =>
        pushingTaskId === task.id ? (
          <PushTaskPanel
            task={task}
            onCancel={() => setPushingTaskId(null)}
            onConfirm={(reason, note) => {
              pushTaskToTomorrow(task, reason, note)
              setPushingTaskId(null)
            }}
          />
        ) : duplicatingTaskId === task.id ? (
          <DuplicateTaskPanel
            task={task}
            onCancel={() => setDuplicatingTaskId(null)}
            onConfirm={(toDate) => onDuplicate(task, toDate)}
          />
        ) : editingTaskId === task.id ? (
          <EditTaskPanel
            task={task}
            onCancel={() => setEditingTaskId(null)}
            onSave={(newTitle) => {
              updateTaskTitle(task.id, newTitle)
              setEditingTaskId(null)
            }}
          />
        ) : (
          <>
            <div className="flex items-center gap-3">
              {selectionMode ? (
                <button
                  onClick={() => toggleSelected(task.id)}
                  aria-label="Selecionar"
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border-2 text-xs text-white ${
                    selectedIds.has(task.id) ? 'border-purple-500 bg-purple-500' : 'border-slate-600'
                  }`}
                >
                  {selectedIds.has(task.id) && '✓'}
                </button>
              ) : (
                <button
                  onClick={(e) => {
                    fireConfettiFrom(e.currentTarget, pending.length === 1 ? 70 : 24)
                    completeTask(task.id)
                  }}
                  aria-label="Concluir"
                  className={`h-7 w-7 shrink-0 rounded-full border-2 transition active:scale-90 active:border-green-400 active:bg-green-500/30 ${
                    task.status === 'in_progress' ? 'border-blue-400 bg-blue-500/30' : 'border-slate-500'
                  }`}
                />
              )}
              <button
                onClick={() =>
                  selectionMode
                    ? toggleSelected(task.id)
                    : setExpandedTaskId(expandedTaskId === task.id ? null : task.id)
                }
                className="min-w-0 flex-1 text-left text-slate-100"
              >
                {task.priority && (
                  <span className="mr-1.5 inline-block animate-flame" aria-label="Prioridade">
                    🔥
                  </span>
                )}
                <span className="break-words">{task.title}</span>
                {task.status === 'in_progress' && (
                  <span className="ml-2 text-xs text-blue-400">em andamento</span>
                )}
                {task.pushCount > 0 && (
                  <span className="ml-2 text-xs text-amber-400">adiada {task.pushCount}x</span>
                )}
                {task.durationHours != null && (
                  <span className="ml-2 text-xs text-slate-500">⏱ {task.durationHours}h</span>
                )}
              </button>
              {!selectionMode && (
                <>
                  <DragHandle dragHandleProps={dragHandleProps} />
                  <button
                    onClick={() => setMenuTaskId(task.id)}
                    aria-label="Mais ações"
                    className="shrink-0 px-1 text-lg leading-none text-slate-500 active:text-slate-300"
                  >
                    ⋯
                  </button>
                </>
              )}
            </div>
            {!selectionMode && expandedTaskId === task.id && (
              <TaskDetails
                task={task}
                onSaveNotes={(notes) => updateTaskNotes(task.id, notes)}
                onSaveDuration={(hours) => updateTaskDuration(task.id, hours)}
              />
            )}
          </>
        )
      }
    </SortableList>
  )

  return (
    <div className={boundedHeight ? 'flex h-full min-h-0 flex-col' : 'flex flex-col'}>
      {header}

      <form onSubmit={onSubmit} className="mt-3 flex gap-2">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Nova tarefa"
          className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2.5 text-slate-100 placeholder:text-slate-500"
        />
        <button
          type="button"
          onClick={toggleMultiDay}
          aria-label="Criar em vários dias"
          aria-pressed={multiDayOpen}
          className={`flex shrink-0 items-center justify-center rounded-lg border px-3 text-lg ${
            multiDayOpen
              ? 'border-blue-400 bg-blue-500/20 text-blue-200'
              : 'border-slate-700 bg-slate-900 text-slate-400 active:bg-slate-800'
          }`}
        >
          📅
        </button>
        <button
          type="submit"
          disabled={!title.trim() || (multiDayOpen && selectedDates.size === 0)}
          className="shrink-0 rounded-lg btn-primary px-4 py-2.5 font-medium text-white disabled:opacity-50"
        >
          {useMultiDay ? `Criar em ${selectedDates.size} dia${selectedDates.size === 1 ? "" : "s"}` : 'Adicionar'}
        </button>
      </form>

      <button
        type="button"
        onClick={() => setPickingNewGroup(true)}
        className={`mt-2 max-w-full self-start truncate rounded-full border px-3 py-1 text-xs font-medium ${
          newTaskGroup
            ? 'border-blue-400/60 bg-blue-500/20 text-blue-200'
            : 'border-slate-800 text-slate-500 active:bg-slate-800'
        }`}
      >
        📁 {newTaskGroup ?? 'Sem grupo'}
      </button>

      {multiDayOpen && (
        <MultiDayPicker
          startDate={date}
          selected={selectedDates}
          onToggle={toggleDate}
          onSelect={(dates) => setSelectedDates(new Set(dates))}
        />
      )}

      <ErrorBanner message={error} />

      {tasks.length > 0 && (
        <div className="mt-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>{done.length === tasks.length ? 'Tudo feito! 🎉' : 'Progresso do dia'}</span>
            <span className="text-slate-200">
              {done.length}/{tasks.length}
            </span>
          </div>
          <div className="mt-1.5 h-3 overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-violet-500 via-fuchsia-500 to-emerald-400 transition-all duration-700"
              style={{ width: `${(done.length / tasks.length) * 100}%` }}
            />
          </div>
        </div>
      )}

      {tasks.length > 0 && (
        <div className="mt-3 flex items-center gap-2">
          {selectionMode ? (
            <>
              <span className="text-xs text-slate-400">{selectedIds.size} selecionada(s)</span>
              <div className="ml-auto flex items-center gap-2">
                <button
                  onClick={() => setBulkDuplicating(true)}
                  disabled={selectedIds.size === 0}
                  className="rounded-lg bg-purple-600 px-2.5 py-1 text-xs font-medium text-white active:bg-purple-700 disabled:opacity-40"
                >
                  Duplicar
                </button>
                <button
                  onClick={onBulkDelete}
                  disabled={selectedIds.size === 0}
                  className="rounded-lg bg-red-950 px-2.5 py-1 text-xs font-medium text-red-300 active:bg-red-900 disabled:opacity-40"
                >
                  Excluir
                </button>
                <button onClick={exitSelectionMode} className="text-xs text-slate-400 active:text-slate-200">
                  Cancelar
                </button>
              </div>
            </>
          ) : (
            <button
              onClick={enterSelectionMode}
              className="ml-auto text-xs text-slate-400 active:text-slate-200"
            >
              Selecionar
            </button>
          )}
        </div>
      )}

      {bulkDuplicating && (
        <BulkDuplicatePanel
          count={selectedIds.size}
          onCancel={() => setBulkDuplicating(false)}
          onConfirm={onBulkDuplicate}
        />
      )}

      <div
        className={
          boundedHeight
            ? 'mt-4 flex flex-1 flex-col gap-2 overflow-y-auto'
            : 'mt-4 flex flex-col gap-2'
        }
      >
        {loading && <p className="text-sm text-slate-500">Carregando...</p>}
        {!loading && tasks.length === 0 && (
          <p className="text-sm text-slate-500">Nenhuma tarefa nesse dia ainda.</p>
        )}

        {selectionMode && pending.length > 0 && (
          <GroupHeader
            label="Pendentes"
            count={pending.length}
            selectionMode
            allSelected={isGroupSelected(pending)}
            onToggleAll={() => toggleGroup(pending)}
          />
        )}

        {top.length > 0 && renderPendingList(top)}
        {loose.length > 0 && renderPendingList(loose)}

        {groupNames.map((name) => {
          const list = pending.filter((t) => !t.priority && t.group === name)
          const all = tasks.filter((t) => t.group === name)
          const doneCount = all.filter((t) => t.status === 'done').length
          // Selecting needs every task visible.
          const isOpen = selectionMode || !collapsed.has(name)
          return (
            <section key={name} className="rounded-2xl border border-slate-800 bg-slate-900/50">
              <button
                onClick={() => setGroupCollapsed(name, isOpen)}
                aria-expanded={isOpen}
                className="flex w-full items-center gap-2 px-3.5 py-3 text-left"
              >
                <span className={`text-slate-500 transition-transform ${isOpen ? 'rotate-90' : ''}`}>▸</span>
                <span className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-100">{name}</span>
                {!isOpen && list.some((t) => t.status === 'in_progress') && (
                  <span className="text-xs text-blue-400">em andamento</span>
                )}
                <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs text-slate-300">
                  {doneCount}/{all.length}
                </span>
              </button>
              {isOpen && <div className="flex flex-col gap-2 px-2 pb-2">{renderPendingList(list)}</div>}
            </section>
          )
        })}

        {done.length > 0 && (
          <div className="mt-4">
            <GroupHeader
              label="Concluídas"
              count={done.length}
              selectionMode={selectionMode}
              allSelected={isGroupSelected(done)}
              onToggleAll={() => toggleGroup(done)}
            />
            <div className="mt-2 flex flex-col gap-2">
              {done.map((task) =>
                editingTaskId === task.id ? (
                  <EditTaskPanel
                    key={task.id}
                    task={task}
                    onCancel={() => setEditingTaskId(null)}
                    onSave={(newTitle) => {
                      updateTaskTitle(task.id, newTitle)
                      setEditingTaskId(null)
                    }}
                  />
                ) : duplicatingTaskId === task.id ? (
                  <DuplicateTaskPanel
                    key={task.id}
                    task={task}
                    onCancel={() => setDuplicatingTaskId(null)}
                    onConfirm={(toDate) => onDuplicate(task, toDate)}
                  />
                ) : durationTaskId === task.id ? (
                  <DurationPanel
                    key={task.id}
                    task={task}
                    onCancel={() => setDurationTaskId(null)}
                    onConfirm={(hours) => onSaveDuration(task.id, hours)}
                  />
                ) : (
                  <ClosedTaskRow
                    key={task.id}
                    task={task}
                    variant="done"
                    selectionMode={selectionMode}
                    selected={selectedIds.has(task.id)}
                    onToggleSelect={() => toggleSelected(task.id)}
                    onOpenMenu={() => setMenuTaskId(task.id)}
                  />
                ),
              )}
            </div>
          </div>
        )}

        {notDone.length > 0 && (
          <div className="mt-4">
            <GroupHeader
              label="Não concluídas"
              count={notDone.length}
              selectionMode={selectionMode}
              allSelected={isGroupSelected(notDone)}
              onToggleAll={() => toggleGroup(notDone)}
            />
            <div className="mt-2 flex flex-col gap-2">
              {notDone.map((task) =>
                editingTaskId === task.id ? (
                  <EditTaskPanel
                    key={task.id}
                    task={task}
                    onCancel={() => setEditingTaskId(null)}
                    onSave={(newTitle) => {
                      updateTaskTitle(task.id, newTitle)
                      setEditingTaskId(null)
                    }}
                  />
                ) : duplicatingTaskId === task.id ? (
                  <DuplicateTaskPanel
                    key={task.id}
                    task={task}
                    onCancel={() => setDuplicatingTaskId(null)}
                    onConfirm={(toDate) => onDuplicate(task, toDate)}
                  />
                ) : durationTaskId === task.id ? (
                  <DurationPanel
                    key={task.id}
                    task={task}
                    onCancel={() => setDurationTaskId(null)}
                    onConfirm={(hours) => onSaveDuration(task.id, hours)}
                  />
                ) : (
                  <ClosedTaskRow
                    key={task.id}
                    task={task}
                    variant="not_done"
                    selectionMode={selectionMode}
                    selected={selectedIds.has(task.id)}
                    onToggleSelect={() => toggleSelected(task.id)}
                    onOpenMenu={() => setMenuTaskId(task.id)}
                  />
                ),
              )}
            </div>
          </div>
        )}
      </div>

      {pickingNewGroup && (
        <GroupSheet
          current={newTaskGroup}
          subtitle="Para as próximas tarefas que você criar aqui."
          onClose={() => setPickingNewGroup(false)}
          onPick={(group) => {
            setNewTaskGroup(group)
            setPickingNewGroup(false)
          }}
        />
      )}
      {groupingTask && (
        <GroupSheet
          current={groupingTask.group ?? null}
          subtitle={groupingTask.title}
          onClose={() => setGroupingTaskId(null)}
          onPick={(group) => {
            setTaskGroup(groupingTask.id, group)
            if (group) setGroupCollapsed(group, false)
            setGroupingTaskId(null)
          }}
        />
      )}

      {menuTask && (
        <ActionSheet
          title={menuTask.title}
          onClose={() => setMenuTaskId(null)}
          actions={
            menuTask.status === 'done' || menuTask.status === 'not_done'
              ? [
                  { label: 'Editar', onClick: () => setEditingTaskId(menuTask.id) },
                  { label: 'Registrar duração', onClick: () => setDurationTaskId(menuTask.id) },
                  { label: 'Duplicar para outro dia', onClick: () => setDuplicatingTaskId(menuTask.id) },
                  { label: 'Excluir', onClick: () => cancelTask(menuTask.id), danger: true },
                ]
              : [
                  { label: 'Editar', onClick: () => setEditingTaskId(menuTask.id) },
                  menuTask.priority
                    ? { label: 'Remover prioridade', onClick: () => setTaskPriority(menuTask.id, false) }
                    : { label: '🔥 Marcar como prioridade', onClick: () => setTaskPriority(menuTask.id, true) },
                  menuTask.status === 'in_progress'
                    ? { label: 'Pausar', onClick: () => pauseTask(menuTask.id) }
                    : { label: 'Iniciar', onClick: () => startTask(menuTask.id) },
                  { label: 'Mover para grupo', icon: '📁', onClick: () => setGroupingTaskId(menuTask.id) },
                  { label: 'Duplicar para outro dia', onClick: () => setDuplicatingTaskId(menuTask.id) },
                  { label: 'Adiar para amanhã', onClick: () => setPushingTaskId(menuTask.id) },
                  { label: 'Marcar como não feita', onClick: () => markNotDone(menuTask.id) },
                  { label: 'Excluir', onClick: () => cancelTask(menuTask.id), danger: true },
                ]
          }
        />
      )}
    </div>
  )
}
