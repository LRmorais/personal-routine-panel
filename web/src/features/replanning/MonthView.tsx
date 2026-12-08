import { collection, onSnapshot, query, where } from 'firebase/firestore'
import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../../auth/AuthGate'
import { Sheet } from '../../components/Sheet'
import { db } from '../../firebase'
import {
  addDays,
  addMonths,
  endOfMonth,
  endOfWeek,
  formatDayLabel,
  formatMonthLabel,
  startOfMonth,
  startOfWeek,
  todayDateString,
} from '../../lib/dates'
import { fireConfetti } from '../../lib/confetti'
import { useTasks, type TaskStatus } from './useTasks'

type DayTask = { title: string; status: TaskStatus; priority: boolean; order: number }
type DaySummary = {
  pending: number
  inProgress: number
  done: number
  notDone: number
  priority: boolean
  tasks: DayTask[]
}

const STATUS_RANK: Record<TaskStatus, number> = { in_progress: 0, pending: 1, not_done: 2, done: 3 }
const STATUS_BAR: Record<TaskStatus, string> = {
  in_progress: 'bg-amber-400',
  pending: 'bg-blue-400',
  not_done: 'bg-red-400',
  done: 'bg-emerald-400',
}
/** Priority first, then in progress, pending, not done, done. */
function rankTask(t: DayTask) {
  return (t.priority && t.status !== 'done' ? -1 : STATUS_RANK[t.status]) * 1e6 + t.order
}

const MAX_TITLES = 3
const WEEKDAYS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom']

/** Live per-day counts for every day shown in the month grid. */
function useMonthSummary(from: string, to: string) {
  const { user } = useAuth()
  const [summary, setSummary] = useState<Record<string, DaySummary>>({})

  useEffect(() => {
    // Single-field range query: no composite index needed.
    const q = query(
      collection(db, 'users', user.uid, 'tasks'),
      where('planDate', '>=', from),
      where('planDate', '<=', to),
    )
    return onSnapshot(
      q,
      (snapshot) => {
        const next: Record<string, DaySummary> = {}
        for (const d of snapshot.docs) {
          const { planDate, status, priority, title, order } = d.data() as {
            planDate: string
            status: TaskStatus
            priority?: boolean
            title?: string
            order?: number
          }
          const e = (next[planDate] ??= {
            pending: 0,
            inProgress: 0,
            done: 0,
            notDone: 0,
            priority: false,
            tasks: [],
          })
          e.tasks.push({ title: title ?? '', status, priority: !!priority, order: order ?? 0 })
          if (status === 'done') e.done += 1
          else if (status === 'in_progress') e.inProgress += 1
          else if (status === 'not_done') e.notDone += 1
          else e.pending += 1
          if (priority && status !== 'done') e.priority = true
        }
        for (const e of Object.values(next)) e.tasks.sort((a, b) => rankTask(a) - rankTask(b))
        setSummary(next)
      },
      (err) => console.error('useMonthSummary onSnapshot error', err),
    )
  }, [user.uid, from, to])

  return summary
}

function DaySheet({
  date,
  onClose,
  onOpenDay,
}: {
  date: string
  onClose: () => void
  onOpenDay: (date: string) => void
}) {
  const { tasks, loading, completeTask, addTask } = useTasks(date)
  const [title, setTitle] = useState('')

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    void addTask(title)
    setTitle('')
  }

  return (
    <Sheet
      icon="📅"
      title={formatDayLabel(date)}
      subtitle={loading ? 'Carregando…' : `${tasks.length} tarefa${tasks.length === 1 ? '' : 's'}`}
      onClose={onClose}
      footer={
        <button
          onClick={() => onOpenDay(date)}
          className="btn-primary w-full rounded-xl py-3 text-sm font-semibold text-white"
        >
          Abrir dia
        </button>
      }
    >
      <form onSubmit={submit} className="flex gap-2">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Nova tarefa neste dia"
          className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-800/70 px-3 py-2.5 text-sm text-slate-100 placeholder:text-slate-500"
        />
        <button
          type="submit"
          disabled={!title.trim()}
          className="btn-primary rounded-xl px-4 text-sm font-semibold text-white disabled:opacity-40"
        >
          +
        </button>
      </form>

      {!loading && tasks.length === 0 && (
        <p className="mt-4 text-center text-sm text-slate-500">Nada planejado para este dia.</p>
      )}
      <ul className="mt-3 flex flex-col gap-1.5">
        {tasks.map((t) => {
          const done = t.status === 'done'
          return (
            <li
              key={t.id}
              className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-800/40 px-3 py-2.5"
            >
              <button
                disabled={done}
                onClick={() => {
                  void completeTask(t.id)
                  fireConfetti()
                }}
                aria-label="Concluir"
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs ${
                  done ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-slate-600 text-transparent'
                }`}
              >
                ✓
              </button>
              <span
                className={`min-w-0 flex-1 break-words text-sm ${
                  done ? 'text-slate-500 line-through' : 'text-slate-100'
                }`}
              >
                {t.priority && !done && '🔥 '}
                {t.title}
              </span>
              {t.status === 'in_progress' && (
                <span className="rounded-full bg-blue-500/20 px-2 py-0.5 text-[10px] text-blue-300">andamento</span>
              )}
              {t.status === 'not_done' && (
                <span className="rounded-full bg-red-500/20 px-2 py-0.5 text-[10px] text-red-300">não feita</span>
              )}
            </li>
          )
        })}
      </ul>
    </Sheet>
  )
}

export function MonthView({
  monthStart,
  onChangeMonth,
  onOpenDay,
}: {
  monthStart: string
  onChangeMonth: (monthStart: string) => void
  onOpenDay: (date: string) => void
}) {
  const today = todayDateString()
  const [selected, setSelected] = useState<string | null>(null)

  const gridStart = startOfWeek(monthStart)
  const gridEnd = endOfWeek(endOfMonth(monthStart))
  const days = useMemo(() => {
    const out: string[] = []
    for (let d = gridStart; d <= gridEnd; d = addDays(d, 1)) out.push(d)
    return out
  }, [gridStart, gridEnd])

  const summary = useMonthSummary(gridStart, gridEnd)
  const monthPrefix = monthStart.slice(0, 7)

  const totals = useMemo(() => {
    let done = 0
    let total = 0
    for (const [date, s] of Object.entries(summary)) {
      if (!date.startsWith(monthPrefix)) continue
      done += s.done
      total += s.done + s.pending + s.inProgress + s.notDone
    }
    return { done, total }
  }, [summary, monthPrefix])

  return (
    <div className="mt-3 flex flex-1 flex-col overflow-y-auto overflow-x-hidden pb-4">
      <div className="flex items-center justify-center gap-4">
        <button
          onClick={() => onChangeMonth(addMonths(monthStart, -1))}
          aria-label="Mês anterior"
          className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-800/70 text-lg text-slate-300 active:bg-slate-700"
        >
          ‹
        </button>
        <button
          onClick={() => onChangeMonth(startOfMonth(today))}
          className="min-w-36 text-center text-base font-bold capitalize text-slate-50 active:text-blue-400"
        >
          {formatMonthLabel(monthStart)}
        </button>
        <button
          onClick={() => onChangeMonth(addMonths(monthStart, 1))}
          aria-label="Próximo mês"
          className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-800/70 text-lg text-slate-300 active:bg-slate-700"
        >
          ›
        </button>
      </div>

      <p className="mt-1 text-center text-xs text-slate-400">
        <b className="text-slate-100">{totals.done}</b> de <b className="text-slate-100">{totals.total}</b> tarefas
        concluídas no mês
      </p>

      <div className="mt-3 grid grid-cols-7 gap-1 text-center text-[10px] uppercase text-slate-500">
        {WEEKDAYS.map((w) => (
          <span key={w}>{w}</span>
        ))}
      </div>

      <div className="mt-1 grid grid-cols-7 gap-1">
        {days.map((date) => {
          const s = summary[date]
          const inMonth = date.startsWith(monthPrefix)
          const isToday = date === today
          const open = s ? s.pending + s.inProgress : 0
          const total = s ? open + s.done + s.notDone : 0
          const allDone = total > 0 && open === 0 && s!.notDone === 0
          const overdue = date < today && open > 0
          return (
            <button
              key={date}
              onClick={() => setSelected(date)}
              className={`relative flex h-[5.75rem] min-w-0 flex-col items-stretch overflow-hidden rounded-lg border p-1 ${
                isToday
                  ? 'border-blue-400 bg-blue-500/15'
                  : overdue
                    ? 'border-red-500/40 bg-red-500/5'
                    : 'border-slate-800 bg-slate-900/50'
              } ${inMonth ? '' : 'opacity-35'} active:bg-slate-800`}
            >
              <div className="flex w-full items-center justify-between">
                <span className={`text-xs font-bold ${isToday ? 'text-blue-300' : 'text-slate-200'}`}>
                  {Number(date.slice(8))}
                </span>
                {allDone ? (
                  <span className="text-[10px] text-emerald-400">✓</span>
                ) : s?.priority ? (
                  <span className="text-[9px]">🔥</span>
                ) : null}
              </div>
              <div className="mt-0.5 flex w-full min-w-0 flex-1 flex-col gap-[2px] overflow-hidden">
                {s?.tasks.slice(0, MAX_TITLES).map((t, i) => (
                  <span
                    key={i}
                    className={`flex min-w-0 items-center gap-[3px] rounded-[4px] bg-slate-800/80 px-[3px] py-[1px] text-left text-[9px] leading-tight ${
                      t.status === 'done' ? 'text-slate-500 line-through' : 'text-slate-200'
                    }`}
                  >
                    <i className={`h-full w-[2px] shrink-0 self-stretch rounded-full ${STATUS_BAR[t.status]}`} />
                    <span className="min-w-0 flex-1 truncate">{t.title}</span>
                  </span>
                ))}
                {total > MAX_TITLES && (
                  <span className="text-left text-[9px] font-medium text-blue-300">+{total - MAX_TITLES}</span>
                )}
              </div>
            </button>
          )
        })}
      </div>

      <div className="mt-3 flex flex-wrap justify-center gap-x-3 gap-y-1 text-[10px] text-slate-500">
        <span><i className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-blue-400" />pendente</span>
        <span><i className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-amber-400" />em andamento</span>
        <span><i className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-emerald-400" />concluída</span>
        <span><i className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-red-400" />não feita</span>
        <span>🔥 prioridade</span>
      </div>

      {selected && (
        <DaySheet
          date={selected}
          onClose={() => setSelected(null)}
          onOpenDay={(d) => {
            setSelected(null)
            onOpenDay(d)
          }}
        />
      )}
    </div>
  )
}
