import {
  Building2,
  ClipboardCheck,
  DollarSign,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  HardHat,
  LayoutDashboard,
  MapPin,
  Menu,
  Package,
  RotateCcw,
  Settings,
  Users,
  X,
} from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import { useAppState } from '../../state/appStore'
import { useToast } from '../../state/toastStore'
import type { WorkspaceFilter } from '../../types/domain'
import { ConfirmDialog } from '../ui/Modal'

const NAV_ITEMS = [
  { to: '/', label: 'Operations Dashboard', icon: LayoutDashboard, end: true },
  { to: '/clients', label: 'Clients & Inquiries', icon: Users },
  { to: '/site-visits', label: 'Site Visits (Field)', icon: MapPin },
  { to: '/quotations', label: 'Quotations & Review', icon: FileSpreadsheet },
  { to: '/handover', label: 'Project Handover', icon: HardHat },
  { to: '/tasks', label: 'Admin Tasks', icon: ClipboardCheck },
  { to: '/finance', label: 'Financial Overview', icon: DollarSign },
  { to: '/documents', label: 'Document Register', icon: FolderOpen },
  { to: '/inventory', label: 'Office Inventory', icon: Package },
  { to: '/settings', label: 'Regional Config', icon: Settings },
]

const WORKSPACE_OPTIONS: { value: WorkspaceFilter; label: string; short: string }[] = [
  { value: 'OTT', label: 'Ottawa — Regional Operations', short: 'Ottawa (ON)' },
  { value: 'WPG', label: 'Winnipeg — Headquarters', short: 'Winnipeg (MB)' },
  { value: 'ALL', label: 'All Operations (Consolidated)', short: 'All Regions' },
]

export function AppShell({ children }: { children: ReactNode }) {
  const { state, setWorkspace, resetDemoData } = useAppState()
  const { notify } = useToast()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [confirmResetOpen, setConfirmResetOpen] = useState(false)

  const pendingApprovals = state.quotations.filter(
    (q) =>
      q.status === 'Internal review' &&
      (state.activeWorkspace === 'ALL' || q.region === state.activeWorkspace),
  ).length

  const activeWorkspaceLabel =
    WORKSPACE_OPTIONS.find((w) => w.value === state.activeWorkspace)?.label ??
    'Ottawa — Regional Operations'

  const handleReset = () => {
    resetDemoData()
    setConfirmResetOpen(false)
    notify(
      'Demonstration data restored',
      'All fictional client, visit, quotation, and financial records reset to baseline.',
      'success',
    )
  }

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#20262C] text-white select-none">
      {/* Typographic brand header — no fabricated logo */}
      <div className="px-4 py-4 border-b border-white/10">
        <div className="flex items-center gap-2">
          <div className="w-1.5 h-8 bg-[#D97706] rounded-[2px] shrink-0" />
          <div className="min-w-0">
            <div className="text-[11px] font-mono-num uppercase tracking-[0.14em] text-[#D97706] font-semibold">
              SPG Construction Group
            </div>
            <div className="text-base font-bold tracking-tight text-white leading-tight">
              SPG Operations
            </div>
            <div className="text-[11px] text-slate-400 truncate">
              Construction &amp; Regional Operations
            </div>
          </div>
        </div>
      </div>

      {/* Workspace indicator */}
      <div className="px-4 py-3 border-b border-white/10 bg-black/15">
        <label
          htmlFor="sidebar-workspace"
          className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5"
        >
          Active Workspace
        </label>
        <div className="relative">
          <Building2 className="w-3.5 h-3.5 text-[#D97706] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <select
            id="sidebar-workspace"
            value={state.activeWorkspace}
            onChange={(e) => setWorkspace(e.target.value as WorkspaceFilter)}
            className="w-full pl-8 pr-2 py-1.5 text-xs font-medium bg-[#2C343C] border border-white/15 rounded-[4px] text-white focus:outline-none focus:border-[#D97706]"
          >
            {WORKSPACE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-0.5" aria-label="Primary">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setMobileMenuOpen(false)}
              className={({ isActive }) =>
                `flex items-center justify-between px-3 py-2 rounded-[4px] text-[13px] font-medium transition-colors ${
                  isActive
                    ? 'bg-[#D97706] text-white'
                    : 'text-slate-300 hover:bg-white/8 hover:text-white'
                }`
              }
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {item.to === '/quotations' && pendingApprovals > 0 && (
                <span className="ml-2 px-1.5 py-0.5 text-[10px] font-mono-num font-bold rounded-[3px] bg-white/15 text-white">
                  {pendingApprovals}
                </span>
              )}
            </NavLink>
          )
        })}
      </nav>

      {/* Footer tools */}
      <div className="p-3 border-t border-white/10 space-y-2 bg-black/15">
        <button
          type="button"
          onClick={() => setConfirmResetOpen(true)}
          className="w-full flex items-center justify-center gap-2 px-3 py-1.5 text-xs font-medium bg-[#2C343C] hover:bg-[#374151] text-slate-200 border border-white/15 rounded-[4px] transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset Demo Data
        </button>
        <p className="text-[10px] leading-snug text-slate-400">
          Conceptual prototype. Fictional local data only. Not affiliated with SPG Construction Group.
        </p>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen flex bg-[var(--spg-bg)] text-[var(--spg-text-primary)]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen no-print">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation menu"
              className="absolute right-3 top-3.5 text-slate-300 hover:text-white p-1"
            >
              <X className="w-5 h-5" />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 bg-[var(--spg-surface)] border-b border-[var(--spg-border)] no-print">
          <div className="px-4 sm:px-6 h-13 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation menu"
                className="lg:hidden p-1.5 -ml-1.5 rounded-[4px] border border-[var(--spg-border)] text-[var(--spg-text-primary)] hover:bg-[#F8F9FA]"
              >
                <Menu className="w-4 h-4" />
              </button>
              <div className="flex items-center gap-2 min-w-0">
                <span className="lg:hidden text-sm font-bold text-[var(--spg-primary)] truncate">
                  SPG Operations
                </span>
                <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-[var(--spg-text-secondary)]">
                  <span className="w-2 h-2 rounded-full bg-[#D97706]" />
                  <span>{activeWorkspaceLabel}</span>
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1 bg-[#FEF3C7] border border-[#FDE68A] rounded-[4px] text-[11px] font-medium text-[#92400E]">
                <FileText className="w-3.5 h-3.5 shrink-0" />
                <span>Independent Conceptual Prototype — Fictional Data</span>
              </div>

              {/* Mobile/Tablet compact workspace switcher */}
              <select
                aria-label="Workspace selector"
                value={state.activeWorkspace}
                onChange={(e) => setWorkspace(e.target.value as WorkspaceFilter)}
                className="lg:hidden px-2 py-1 text-xs font-medium bg-white border border-[var(--spg-border)] rounded-[4px]"
              >
                {WORKSPACE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.short}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 px-4 sm:px-6 py-5 max-w-[1440px] w-full mx-auto">
          {children}
        </main>

        {/* Discreet required disclaimer footer */}
        <footer className="mt-auto px-4 sm:px-6 py-3 border-t border-[var(--spg-border)] bg-[var(--spg-surface)] text-[11px] text-[var(--spg-text-secondary)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 no-print">
          <span>
            Independent conceptual prototype prepared to illustrate potential administrative workflow improvements. All records are fictional. Not affiliated with or endorsed by SPG Construction Group.
          </span>
          <span className="font-mono-num shrink-0 text-[var(--spg-text-muted)]">
            Local Storage Persistence • Zero Backend
          </span>
        </footer>
      </div>

      <ConfirmDialog
        open={confirmResetOpen}
        title="Reset Demonstration Data"
        message="Restore all clients, site visits, quotations, project handovers, invoices, tasks, documents, and inventory items back to the original demonstration dataset? Local changes will be cleared."
        confirmLabel="Restore Defaults"
        danger
        onConfirm={handleReset}
        onCancel={() => setConfirmResetOpen(false)}
      />
    </div>
  )
}

