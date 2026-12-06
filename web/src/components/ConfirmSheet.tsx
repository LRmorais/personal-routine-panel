import { Sheet, SheetCancel } from './Sheet'

/** Confirmation dialog (replaces window.confirm) for destructive actions. */
export function ConfirmSheet({
  icon = '🗑️',
  title,
  message,
  confirmLabel,
  onCancel,
  onConfirm,
}: {
  icon?: string
  title: string
  message: string
  confirmLabel: string
  onCancel: () => void
  onConfirm: () => void
}) {
  return (
    <Sheet
      icon={icon}
      title={title}
      onClose={onCancel}
      footer={
        <>
          <SheetCancel onClick={onCancel} />
          <button
            onClick={onConfirm}
            className="flex-[2] rounded-xl bg-gradient-to-br from-red-500 to-rose-700 py-3 text-sm font-bold text-white shadow-[0_6px_18px_-6px_rgb(239_68_68/0.7)] active:brightness-90"
          >
            {confirmLabel}
          </button>
        </>
      }
    >
      <p className="text-sm leading-relaxed text-slate-300">{message}</p>
    </Sheet>
  )
}
