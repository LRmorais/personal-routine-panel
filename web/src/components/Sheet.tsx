import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

/**
 * Bottom-sheet modal shared by every dialog in the app: dimmed backdrop, grabber,
 * header (icon + title + subtitle), scrollable body and an optional footer.
 * Rendered in a portal so it never inherits transforms from sortable rows.
 */
export function Sheet({
  title,
  subtitle,
  icon,
  onClose,
  children,
  footer,
}: {
  title: string
  subtitle?: string
  icon?: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="animate-sheet flex max-h-[88dvh] w-full max-w-md flex-col rounded-t-3xl border border-slate-700/60 bg-slate-900 shadow-[0_-20px_60px_-20px_rgb(139_92_246/0.45)] sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-slate-700 sm:hidden" />

        <div className="flex items-start gap-3 px-5 pb-3 pt-4">
          {icon && (
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-blue-500/15 text-xl">
              {icon}
            </span>
          )}
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-bold leading-tight text-slate-50">{title}</h2>
            {subtitle && <p className="mt-0.5 line-clamp-2 break-words text-sm text-slate-400">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            aria-label="Fechar"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-800 text-slate-400 active:bg-slate-700"
          >
            ✕
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-4">{children}</div>

        {footer && (
          <div className="flex gap-2 border-t border-slate-800 px-5 pb-[calc(env(safe-area-inset-bottom)+1rem)] pt-3">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}

export function SheetCancel({ onClick, label = 'Cancelar' }: { onClick: () => void; label?: string }) {
  return (
    <button
      onClick={onClick}
      className="flex-1 rounded-xl bg-slate-800 py-3 text-sm font-semibold text-slate-300 active:bg-slate-700"
    >
      {label}
    </button>
  )
}

export function SheetConfirm({
  onClick,
  disabled,
  children,
  tone = 'primary',
}: {
  onClick: () => void
  disabled?: boolean
  children: ReactNode
  tone?: 'primary' | 'warn'
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`flex-[2] rounded-xl py-3 text-sm font-bold text-white disabled:opacity-40 ${
        tone === 'warn'
          ? 'bg-gradient-to-br from-amber-500 to-orange-600 shadow-[0_6px_18px_-6px_rgb(249_115_22/0.7)] active:brightness-90'
          : 'btn-primary'
      }`}
    >
      {children}
    </button>
  )
}
