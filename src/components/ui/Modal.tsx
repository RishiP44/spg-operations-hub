import { X } from 'lucide-react'
import type { ReactNode } from 'react'

interface ModalProps {
  open: boolean
  title: string
  subtitle?: string
  onClose: () => void
  children: ReactNode
  maxWidthClass?: string
}

export function Modal({
  open,
  title,
  subtitle,
  onClose,
  children,
  maxWidthClass = 'max-w-2xl',
}: ModalProps) {
  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-3 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div
        className={`bg-[var(--spg-surface)] border border-[var(--spg-border)] rounded-[6px] w-full ${maxWidthClass} max-h-[92vh] flex flex-col`}
      >
        <div className="flex items-start justify-between px-5 py-3.5 border-b border-[var(--spg-border)] bg-[#F8F9FA]">
          <div>
            <h2 className="text-base font-semibold text-[var(--spg-text-primary)]">{title}</h2>
            {subtitle && (
              <p className="text-xs text-[var(--spg-text-secondary)] mt-0.5">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1 text-[var(--spg-text-secondary)] hover:text-[var(--spg-text-primary)] rounded-[4px]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto">{children}</div>
      </div>
    </div>
  )
}

interface ConfirmDialogProps {
  open: boolean
  title: string
  message: string
  confirmLabel?: string
  danger?: boolean
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  danger = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <Modal open={open} title={title} onClose={onCancel} maxWidthClass="max-w-md">
      <p className="text-sm text-[var(--spg-text-secondary)] leading-relaxed">{message}</p>
      <div className="flex items-center justify-end gap-2 mt-5 pt-3 border-t border-[var(--spg-border)]">
        <button
          type="button"
          onClick={onCancel}
          className="px-3.5 py-1.5 text-sm font-medium border border-[var(--spg-border)] rounded-[4px] bg-white hover:bg-[#F8F9FA] text-[var(--spg-text-primary)]"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className={`px-3.5 py-1.5 text-sm font-medium rounded-[4px] text-white ${
            danger
              ? 'bg-[var(--spg-error)] hover:bg-[#991B1B]'
              : 'bg-[var(--spg-primary)] hover:bg-[var(--spg-primary-hover)]'
          }`}
        >
          {confirmLabel}
        </button>
      </div>
    </Modal>
  )
}

