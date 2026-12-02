import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'
import { useToast } from '../../state/toastStore'

export function ToastContainer() {
  const { toasts, dismiss } = useToast()

  if (toasts.length === 0) return null

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full px-4 sm:px-0 no-print">
      {toasts.map((toast) => {
        const icon =
          toast.variant === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-[var(--spg-success)] shrink-0 mt-0.5" />
          ) : toast.variant === 'error' || toast.variant === 'warning' ? (
            <AlertCircle className="w-4 h-4 text-[var(--spg-warning)] shrink-0 mt-0.5" />
          ) : (
            <Info className="w-4 h-4 text-[var(--spg-info)] shrink-0 mt-0.5" />
          )

        return (
          <div
            key={toast.id}
            className="bg-[var(--spg-surface)] border border-[var(--spg-border-strong)] rounded-[6px] p-3 shadow-sm flex items-start gap-2.5"
          >
            {icon}
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-[var(--spg-text-primary)]">{toast.title}</p>
              {toast.detail && (
                <p className="text-xs text-[var(--spg-text-secondary)] mt-0.5">{toast.detail}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismiss(toast.id)}
              className="text-[var(--spg-text-muted)] hover:text-[var(--spg-text-primary)]"
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )
      })}
    </div>
  )
}

