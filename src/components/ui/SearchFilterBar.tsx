import { Search } from 'lucide-react'
import type { ReactNode } from 'react'

interface SearchFilterBarProps {
  search: string
  onSearchChange: (value: string) => void
  searchPlaceholder?: string
  filters?: ReactNode
  rightSlot?: ReactNode
}

export function SearchFilterBar({
  search,
  onSearchChange,
  searchPlaceholder = 'Search records...',
  filters,
  rightSlot,
}: SearchFilterBarProps) {
  return (
    <div className="bg-[var(--spg-surface)] border border-[var(--spg-border)] rounded-[6px] p-3 mb-4 flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[var(--spg-text-secondary)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            className="w-full pl-9 pr-3 py-1.5 text-sm bg-white border border-[var(--spg-border)] rounded-[4px] text-[var(--spg-text-primary)] placeholder:text-[var(--spg-text-muted)] focus:outline-none focus:border-[var(--spg-primary)]"
          />
        </div>
        {filters && <div className="flex items-center gap-2 flex-wrap">{filters}</div>}
      </div>
      {rightSlot && <div className="flex items-center gap-2 flex-wrap">{rightSlot}</div>}
    </div>
  )
}

