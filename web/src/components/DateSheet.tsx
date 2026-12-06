import { useState } from 'react'
import { addDays, formatDayLabel, weekdayNumber } from '../lib/dates'
import { Sheet, SheetCancel, SheetConfirm } from './Sheet'

export type DateShortcut = { label: string; date: string }

function nextMonday(fromDate: string) {
  const weekday = weekdayNumber(fromDate)
  return addDays(fromDate, weekday === 0 ? 1 : 8 - weekday)
}

/** Quick picks relative to `base`: tomorrow, +2 days, next Monday, +1 week (plus "Hoje" when asked). */
export function dateShortcuts(base: string, includeToday = false): DateShortcut[] {
  return [
    ...(includeToday ? [{ label: 'Hoje', date: base }] : []),
    { label: 'Amanhã', date: addDays(base, 1) },
    { label: 'Em 2 dias', date: addDays(base, 2) },
    { label: 'Próx. segunda', date: nextMonday(base) },
    { label: 'Em 1 semana', date: addDays(base, 7) },
  ].slice(0, 4)
}

/** Bottom sheet to pick a day: quick shortcuts plus a native date input. */
export function DateSheet({
  icon,
  title,
  subtitle,
  initialDate,
  shortcuts,
  min,
  confirmLabel,
  onCancel,
  onConfirm,
}: {
  icon?: string
  title: string
  subtitle?: string
  initialDate: string
  shortcuts: DateShortcut[]
  min?: string
  confirmLabel: string
  onCancel: () => void
  onConfirm: (date: string) => void
}) {
  const [date, setDate] = useState(initialDate)

  return (
    <Sheet
      icon={icon}
      title={title}
      subtitle={subtitle}
      onClose={onCancel}
      footer={
        <>
          <SheetCancel onClick={onCancel} />
          <SheetConfirm disabled={!date} onClick={() => onConfirm(date)}>
            {confirmLabel}
          </SheetConfirm>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-2">
        {shortcuts.map((shortcut) => (
          <button
            key={shortcut.label}
            onClick={() => setDate(shortcut.date)}
            aria-pressed={date === shortcut.date}
            className={`rounded-2xl border px-3 py-2.5 text-left transition active:scale-[0.97] ${
              date === shortcut.date ? 'border-blue-400 bg-blue-500/15' : 'border-slate-700 bg-slate-800/60'
            }`}
          >
            <p className="text-sm font-semibold text-slate-100">{shortcut.label}</p>
            <p className="text-xs text-slate-400">{formatDayLabel(shortcut.date)}</p>
          </button>
        ))}
      </div>
      <label className="mt-3 block text-xs font-medium uppercase tracking-wider text-slate-400">
        Ou escolha uma data
        <input
          type="date"
          value={date}
          min={min}
          onChange={(e) => setDate(e.target.value)}
          className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-3 text-base normal-case tracking-normal text-slate-100"
        />
      </label>
    </Sheet>
  )
}
