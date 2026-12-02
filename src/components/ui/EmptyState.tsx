import type { ReactNode } from 'react'

interface EmptyStateProps {
  icon?: ReactNode
  title: string
  description: string
  action?: ReactNode
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="bg-[var(--spg-surface)] border border-dashed border-[var(--spg-border-strong)] rounded-[6px] p-8 text-center">
      {icon && (
        <div className="mx-auto w-10 h-10 rounded-[6px] bg-[#F1F5F9] text-[var(--spg-secondary)] flex items-center justify-center mb-3">
          {icon}
        </div>
      )}
      <h3 className="text-sm font-semibold text-[var(--spg-text-primary)]">{title}</h3>
      <p className="text-xs text-[var(--spg-text-secondary)] mt-1 max-w-md mx-auto">
        {description}
      </p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

