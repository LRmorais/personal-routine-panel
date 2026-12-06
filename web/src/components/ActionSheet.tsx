import { Sheet } from './Sheet'

export type SheetAction = {
  label: string
  onClick: () => void
  danger?: boolean
  /** Emoji shown before the label. Falls back to a guess from the label. */
  icon?: string
}

const ICON_RULES: [RegExp, string][] = [
  [/prioridade/i, '🔥'],
  [/editar|renomear/i, '✏️'],
  [/iniciar/i, '▶️'],
  [/pausar/i, '⏸️'],
  [/duplicar/i, '📑'],
  [/adiar/i, '⏭️'],
  [/não feita/i, '🚫'],
  [/dura[cç][aã]o/i, '⏱️'],
  [/hoje/i, '🎯'],
  [/agendar/i, '📅'],
  [/arquivar/i, '📦'],
  [/reativar/i, '♻️'],
  [/sair/i, '🚪'],
  [/excluir|descartar/i, '🗑️'],
]

function iconFor(action: SheetAction) {
  if (action.icon) return action.icon
  return ICON_RULES.find(([rule]) => rule.test(action.label))?.[1] ?? '•'
}

/** Labels may already start with an emoji (e.g. "🔥 Marcar como prioridade"): don't show it twice. */
function stripLeadingEmoji(label: string) {
  return label.replace(/^\p{Extended_Pictographic}️?\s*/u, '')
}

export function ActionSheet({
  title,
  actions,
  onClose,
}: {
  title: string
  actions: SheetAction[]
  onClose: () => void
}) {
  const normal = actions.filter((a) => !a.danger)
  const danger = actions.filter((a) => a.danger)

  const renderAction = (action: SheetAction) => (
    <button
      key={action.label}
      onClick={() => {
        action.onClick()
        onClose()
      }}
      className={`flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left text-[15px] font-medium active:scale-[0.98] ${
        action.danger
          ? 'text-red-300 active:bg-red-950/50'
          : 'text-slate-100 active:bg-slate-800'
      }`}
    >
      <span
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-base ${
          action.danger ? 'bg-red-500/15' : 'bg-slate-800'
        }`}
      >
        {iconFor(action)}
      </span>
      {stripLeadingEmoji(action.label)}
    </button>
  )

  return (
    <Sheet title={title} onClose={onClose}>
      <div className="flex flex-col gap-0.5">{normal.map(renderAction)}</div>
      {danger.length > 0 && (
        <div className="mt-2 flex flex-col gap-0.5 border-t border-slate-800 pt-2">{danger.map(renderAction)}</div>
      )}
    </Sheet>
  )
}
