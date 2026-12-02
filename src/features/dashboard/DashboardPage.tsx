import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  DollarSign,
  FileCheck2,
  FilePlus2,
  FileSpreadsheet,
  MapPin,
  Package,
  Plus,
  UserPlus,
} from 'lucide-react'
import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { PageHeader } from '../../components/ui/PageHeader'
import { RegionBadge, StatusBadge } from '../../components/ui/StatusBadge'
import { useAppState } from '../../state/appStore'
import { useToast } from '../../state/toastStore'
import { calculateQuotationTotals } from '../../utils/calculations'
import { computeDashboardMetrics, filterByWorkspace } from '../../utils/dashboardMetrics'
import { formatCAD, formatCADCompact, formatDateCA, getTodayISO } from '../../utils/formatters'

export function DashboardPage() {
  const { state, setWorkspace, toggleTaskCompletion } = useAppState()
  const { notify } = useToast()
  const navigate = useNavigate()
  const today = getTodayISO()

  const metrics = useMemo(() => computeDashboardMetrics(state, today), [state, today])

  const upcomingVisits = useMemo(
    () =>
      filterByWorkspace(state.siteVisits, state.activeWorkspace)
        .filter((v) => v.status === 'Scheduled' || v.status === 'Rescheduled')
        .sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate))
        .slice(0, 5),
    [state.activeWorkspace, state.siteVisits],
  )

  const priorityTasks = useMemo(
    () =>
      filterByWorkspace(state.tasks, state.activeWorkspace)
        .filter((t) => t.status !== 'Completed')
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
        .slice(0, 6),
    [state.activeWorkspace, state.tasks],
  )

  const recentActivity = useMemo(
    () => filterByWorkspace(state.activityLog, state.activeWorkspace).slice(0, 7),
    [state.activeWorkspace, state.activityLog],
  )

  const reviewQueueQuotes = useMemo(
    () =>
      filterByWorkspace(state.quotations, state.activeWorkspace).filter(
        (q) => q.status === 'Internal review',
      ),
    [state.activeWorkspace, state.quotations],
  )

  const getClientName = (clientId: string) =>
    state.clients.find((c) => c.id === clientId)?.name ?? clientId

  const workspaceLabel =
    state.activeWorkspace === 'ALL'
      ? 'All Operations (Winnipeg HQ & Ottawa Regional)'
      : state.regionalSettings[state.activeWorkspace].label

  return (
    <div>
      <PageHeader
        title="Operations Dashboard"
        subtitle={`Centralized administrative overview for ${workspaceLabel}. All figures derive live from local records.`}
        badge={
          <span className="text-xs font-mono-num px-2 py-0.5 bg-[#F1F5F9] border border-[var(--spg-border)] rounded-[4px] text-[var(--spg-secondary)]">
            {state.activeWorkspace === 'ALL' ? 'CONSOLIDATED' : `${state.activeWorkspace} WORKSPACE`}
          </span>
        }
        actions={
          <>
            <button
              type="button"
              onClick={() => navigate('/clients?new=1')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white border border-[var(--spg-border)] hover:bg-[#F8F9FA] text-[var(--spg-text-primary)] rounded-[4px]"
            >
              <UserPlus className="w-3.5 h-3.5 text-[var(--spg-secondary)]" />
              Add Client
            </button>
            <button
              type="button"
              onClick={() => navigate('/site-visits?new=1')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white border border-[var(--spg-border)] hover:bg-[#F8F9FA] text-[var(--spg-text-primary)] rounded-[4px]"
            >
              <MapPin className="w-3.5 h-3.5 text-[var(--spg-secondary)]" />
              Schedule Visit
            </button>
            <button
              type="button"
              onClick={() => navigate('/quotations?new=1')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[var(--spg-primary)] hover:bg-[var(--spg-primary-hover)] text-white rounded-[4px]"
            >
              <Plus className="w-3.5 h-3.5" />
              New Quotation
            </button>
          </>
        }
      />

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
        <Link
          to="/clients"
          className="bg-[var(--spg-surface)] border border-[var(--spg-border)] hover:border-[var(--spg-border-strong)] rounded-[6px] p-3.5 transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-medium text-[var(--spg-text-secondary)]">
            <span>Active Client Inquiries</span>
            <ClipboardList className="w-4 h-4 text-[var(--spg-secondary)]" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono-num text-[var(--spg-text-primary)]">
            {metrics.activeInquiriesCount}
          </div>
          <div className="mt-1 text-[11px] text-[var(--spg-text-secondary)]">
            Inquiry through quote stage
          </div>
        </Link>

        <Link
          to="/site-visits"
          className="bg-[var(--spg-surface)] border border-[var(--spg-border)] hover:border-[var(--spg-border-strong)] rounded-[6px] p-3.5 transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-medium text-[var(--spg-text-secondary)]">
            <span>Upcoming Site Visits</span>
            <CalendarClock className="w-4 h-4 text-[var(--spg-secondary)]" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono-num text-[var(--spg-text-primary)]">
            {metrics.upcomingVisitsCount}
          </div>
          <div className="mt-1 text-[11px] text-[var(--spg-text-secondary)]">
            Scheduled from {formatDateCA(today)}
          </div>
        </Link>

        <Link
          to="/quotations?status=Draft"
          className="bg-[var(--spg-surface)] border border-[var(--spg-border)] hover:border-[var(--spg-border-strong)] rounded-[6px] p-3.5 transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-medium text-[var(--spg-text-secondary)]">
            <span>Quotes in Preparation</span>
            <FilePlus2 className="w-4 h-4 text-[var(--spg-secondary)]" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono-num text-[var(--spg-text-primary)]">
            {metrics.quotationsInPreparationCount}
          </div>
          <div className="mt-1 text-[11px] text-[var(--spg-text-secondary)]">
            Draft estimates in progress
          </div>
        </Link>

        <Link
          to="/quotations?tab=review"
          className="bg-[var(--spg-surface)] border border-[var(--spg-border)] hover:border-[var(--spg-accent)] rounded-[6px] p-3.5 transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-medium text-[var(--spg-text-secondary)]">
            <span>Awaiting HQ Approval</span>
            <FileCheck2 className="w-4 h-4 text-[var(--spg-accent)]" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono-num text-[var(--spg-accent-text)]">
            {metrics.quotationsAwaitingApprovalCount}
          </div>
          <div className="mt-1 text-[11px] text-[var(--spg-text-secondary)]">
            Simulated review queue
          </div>
        </Link>

        <Link
          to="/quotations?status=Awaiting+response"
          className="bg-[var(--spg-surface)] border border-[var(--spg-border)] hover:border-[var(--spg-border-strong)] rounded-[6px] p-3.5 transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-medium text-[var(--spg-text-secondary)]">
            <span>Awaiting Customer Reply</span>
            <FileSpreadsheet className="w-4 h-4 text-[var(--spg-info)]" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono-num text-[var(--spg-text-primary)]">
            {metrics.quotationsAwaitingResponseCount}
          </div>
          <div className="mt-1 text-[11px] font-mono-num text-[var(--spg-text-secondary)]">
            Open pipeline: {formatCADCompact(metrics.openPipelineValue)}
          </div>
        </Link>

        <Link
          to="/quotations?status=Accepted"
          className="bg-[var(--spg-surface)] border border-[var(--spg-border)] hover:border-[var(--spg-border-strong)] rounded-[6px] p-3.5 transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-medium text-[var(--spg-text-secondary)]">
            <span>Accepted Quotations</span>
            <CheckCircle2 className="w-4 h-4 text-[var(--spg-success)]" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono-num text-[var(--spg-success)]">
            {metrics.acceptedQuotationsCount}
          </div>
          <div className="mt-1 text-[11px] font-mono-num text-[var(--spg-text-secondary)]">
            Value (pre-tax): {formatCADCompact(metrics.acceptedRevenueSubtotal)}
          </div>
        </Link>

        <Link
          to="/finance"
          className="bg-[var(--spg-surface)] border border-[var(--spg-border)] hover:border-[var(--spg-border-strong)] rounded-[6px] p-3.5 transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-medium text-[var(--spg-text-secondary)]">
            <span>Outstanding Invoices</span>
            <DollarSign className="w-4 h-4 text-[var(--spg-secondary)]" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono-num text-[var(--spg-text-primary)]">
            {metrics.outstandingInvoicesCount}
          </div>
          <div className="mt-1 text-[11px] font-mono-num text-[var(--spg-text-secondary)]">
            Receivable: {formatCAD(metrics.outstandingReceivablesTotal)}
          </div>
        </Link>

        <Link
          to="/tasks"
          className="bg-[var(--spg-surface)] border border-[var(--spg-border)] hover:border-[var(--spg-border-strong)] rounded-[6px] p-3.5 transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-medium text-[var(--spg-text-secondary)]">
            <span>Tasks Requiring Attention</span>
            <AlertTriangle
              className={`w-4 h-4 ${
                metrics.overdueTasksCount > 0
                  ? 'text-[var(--spg-error)]'
                  : 'text-[var(--spg-secondary)]'
              }`}
            />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono-num text-[var(--spg-text-primary)]">
            {metrics.openTasksCount}
          </div>
          <div className="mt-1 text-[11px] text-[var(--spg-text-secondary)]">
            {metrics.overdueTasksCount > 0 ? (
              <span className="text-[var(--spg-error)] font-semibold">
                {metrics.overdueTasksCount} overdue
              </span>
            ) : (
              'No overdue items'
            )}
            {metrics.lowStockInventoryCount > 0 && (
              <span> • {metrics.lowStockInventoryCount} low stock</span>
            )}
          </div>
        </Link>
      </div>

      {/* HQ-to-Region Review Alert Banner if items waiting */}
      {reviewQueueQuotes.length > 0 && (
        <div className="mb-5 bg-[#FEF3C7]/60 border border-[#FDE68A] rounded-[6px] p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <FileCheck2 className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-semibold text-[#92400E]">
                Simulated HQ Management Review Queue ({reviewQueueQuotes.length} pending)
              </p>
              <p className="text-xs text-[#78350F] mt-0.5">
                {reviewQueueQuotes.map((q) => `${q.id} (${getClientName(q.clientId)})`).join(' • ')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('/quotations?tab=review')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#20262C] text-white rounded-[4px] hover:bg-[#2C343C] shrink-0 self-start sm:self-auto"
          >
            Open Review Queue
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Charts Row: Monthly Quotation Activity + Pipeline Stages */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 mb-5">
        <div className="lg:col-span-7 bg-[var(--spg-surface)] border border-[var(--spg-border)] rounded-[6px] p-4">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-semibold text-[var(--spg-text-primary)]">
                Monthly Quotation Activity
              </h2>
              <p className="text-xs text-[var(--spg-text-secondary)]">
                Volume by issue month and lifecycle group (derived from quotation register)
              </p>
            </div>
          </div>
          <div className="h-60 w-full">
            {metrics.monthlyQuotationActivity.length > 0 ? (
              <ResponsiveContainer width="100%" height={240} minWidth={0} minHeight={220}>
                <BarChart
                  data={metrics.monthlyQuotationActivity}
                  margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="month"
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={{ stroke: '#D5D9DE' }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#D5D9DE',
                      borderRadius: '4px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar
                    dataKey="draftAndReview"
                    name="Draft / Review / Approved"
                    stackId="a"
                    fill="#374151"
                    radius={[0, 0, 0, 0]}
                  />
                  <Bar
                    dataKey="sentAndAwaiting"
                    name="Sent / Awaiting Reply"
                    stackId="a"
                    fill="#D97706"
                    radius={[0, 0, 0, 0]}
                  />
                  <Bar
                    dataKey="accepted"
                    name="Accepted"
                    stackId="a"
                    fill="#15803D"
                    radius={[3, 3, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-[var(--spg-text-secondary)]">
                No quotations in active workspace filter.
              </div>
            )}
          </div>
        </div>

        {/* Quotation Pipeline Breakdown */}
        <div className="lg:col-span-5 bg-[var(--spg-surface)] border border-[var(--spg-border)] rounded-[6px] p-4">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-semibold text-[var(--spg-text-primary)]">
                Quotation Pipeline Breakdown
              </h2>
              <p className="text-xs text-[var(--spg-text-secondary)]">
                Pre-tax estimated value by status
              </p>
            </div>
            <Link
              to="/quotations"
              className="text-xs font-medium text-[var(--spg-accent-text)] hover:underline"
            >
              View all
            </Link>
          </div>
          <div className="divide-y divide-[var(--spg-border)]">
            {metrics.pipelineByStatus
              .filter((row) => row.count > 0 || ['Draft', 'Internal review', 'Accepted'].includes(row.status))
              .map((row) => (
                <div key={row.status} className="py-2 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <StatusBadge status={row.status} />
                    <span className="font-mono-num text-[var(--spg-text-secondary)]">
                      ({row.count})
                    </span>
                  </div>
                  <span className="font-mono-num font-semibold text-[var(--spg-text-primary)]">
                    {formatCAD(row.value)}
                  </span>
                </div>
              ))}
          </div>
        </div>
      </div>

      {/* Operational Lists: Upcoming Appointments, Priority Tasks, Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-5">
        {/* Upcoming Visits */}
        <div className="bg-[var(--spg-surface)] border border-[var(--spg-border)] rounded-[6px] p-4 flex flex-col">
          <div className="flex items-center justify-between mb-3 pb-2 border-b border-[var(--spg-border)]">
            <h2 className="text-sm font-semibold text-[var(--spg-text-primary)]">
              Upcoming Site Visits
            </h2>
            <Link
              to="/site-visits"
              className="text-xs font-medium text-[var(--spg-accent-text)] hover:underline"
            >
              Schedule
            </Link>
          </div>
          {upcomingVisits.length === 0 ? (
            <p className="text-xs text-[var(--spg-text-secondary)] py-4">
              No upcoming visits scheduled.
            </p>
          ) : (
            <div className="space-y-2.5 flex-1">
              {upcomingVisits.map((visit) => (
                <Link
                  key={visit.id}
                  to={`/site-visits?visit=${visit.id}`}
                  className="block p-2.5 rounded-[4px] border border-[var(--spg-border)] hover:border-[var(--spg-border-strong)] bg-[#F9FAFB]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono-num font-semibold text-[var(--spg-primary)]">
                      {visit.id}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <RegionBadge region={visit.region} />
                      <StatusBadge status={visit.status} />
                    </div>
                  </div>
                  <div className="text-xs font-semibold text-[var(--spg-text-primary)] mt-1">
                    {getClientName(visit.clientId)}
                  </div>
                  <div className="text-[11px] text-[var(--spg-text-secondary)] mt-0.5 truncate">
                    {visit.propertyAddress}
                  </div>
                  <div className="text-[11px] font-mono-num text-[var(--spg-text-secondary)] mt-1">
                    {formatDateCA(visit.scheduledDate)} at {visit.scheduledTime}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Priority Tasks */}
        <div className="bg-[var(--spg-surface)] border border-[var(--spg-border)] rounded-[6px] p-4 flex flex-col">
          <div className="flex items-center justify-between mb-3 pb-2 border-b border-[var(--spg-border)]">
            <h2 className="text-sm font-semibold text-[var(--spg-text-primary)]">
              Priority Admin Tasks
            </h2>
            <Link
              to="/tasks"
              className="text-xs font-medium text-[var(--spg-accent-text)] hover:underline"
            >
              All tasks
            </Link>
          </div>
          {priorityTasks.length === 0 ? (
            <p className="text-xs text-[var(--spg-text-secondary)] py-4">
              All administrative tasks are completed.
            </p>
          ) : (
            <div className="space-y-2 flex-1">
              {priorityTasks.map((task) => {
                const isOverdue = task.dueDate < today
                return (
                  <div
                    key={task.id}
                    className="p-2.5 rounded-[4px] border border-[var(--spg-border)] flex items-start gap-2.5"
                  >
                    <input
                      type="checkbox"
                      checked={task.status === 'Completed'}
                      onChange={() => {
                        toggleTaskCompletion(task.id)
                        notify('Task updated', task.title, 'success')
                      }}
                      aria-label={`Mark ${task.title} complete`}
                      className="mt-0.5 w-4 h-4 accent-[#20262C] cursor-pointer"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1.5 flex-wrap">
                        <span className="text-xs font-medium text-[var(--spg-text-primary)] leading-snug">
                          {task.title}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 mt-1 flex-wrap">
                        <StatusBadge status={task.priority} />
                        <span
                          className={`text-[11px] font-mono-num ${
                            isOverdue
                              ? 'text-[var(--spg-error)] font-semibold'
                              : 'text-[var(--spg-text-secondary)]'
                          }`}
                        >
                          Due {formatDateCA(task.dueDate)}
                          {isOverdue ? ' (Overdue)' : ''}
                        </span>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Recent Activity */}
        <div className="bg-[var(--spg-surface)] border border-[var(--spg-border)] rounded-[6px] p-4 flex flex-col">
          <div className="flex items-center justify-between mb-3 pb-2 border-b border-[var(--spg-border)]">
            <h2 className="text-sm font-semibold text-[var(--spg-text-primary)]">
              Recent Activity Log
            </h2>
            <span className="text-[11px] text-[var(--spg-text-muted)]">Local session</span>
          </div>
          <div className="space-y-2.5 flex-1">
            {recentActivity.map((act) => (
              <div
                key={act.id}
                className="text-xs pb-2 border-b border-dashed border-[var(--spg-border)] last:border-b-0 last:pb-0"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <RegionBadge region={act.region} />
                    <span className="font-semibold text-[var(--spg-secondary)]">{act.module}</span>
                  </div>
                  <span className="font-mono-num text-[10px] text-[var(--spg-text-muted)]">
                    {act.timestamp}
                  </span>
                </div>
                <p className="text-[var(--spg-text-primary)] mt-1 leading-snug">{act.summary}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Consolidated HQ-to-Region Visibility Table */}
      <div className="bg-[var(--spg-surface)] border border-[var(--spg-border)] rounded-[6px] p-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-[var(--spg-primary)]" />
            <div>
              <h2 className="text-sm font-semibold text-[var(--spg-text-primary)]">
                Consolidated Multi-Regional Visibility (Proposed HQ View)
              </h2>
              <p className="text-xs text-[var(--spg-text-secondary)]">
                Illustrative cross-office comparison enabling Winnipeg HQ oversight of Ottawa expansion without manual status spreadsheets.
              </p>
            </div>
          </div>
          {state.activeWorkspace !== 'ALL' && (
            <button
              type="button"
              onClick={() => setWorkspace('ALL')}
              className="px-2.5 py-1 text-xs font-medium border border-[var(--spg-border)] rounded-[4px] bg-white hover:bg-[#F8F9FA] self-start sm:self-auto"
            >
              Switch to All Operations
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F8F9FA] border-y border-[var(--spg-border)] text-[var(--spg-text-secondary)] uppercase tracking-wider text-[11px]">
                <th className="py-2 px-3">Office / Region</th>
                <th className="py-2 px-3 text-right">Active Clients</th>
                <th className="py-2 px-3 text-right">Scheduled Visits</th>
                <th className="py-2 px-3 text-right">HQ Review Queue</th>
                <th className="py-2 px-3 text-right">Open Pipeline</th>
                <th className="py-2 px-3 text-right">Accepted Value</th>
                <th className="py-2 px-3 text-right">Active Handovers</th>
                <th className="py-2 px-3 text-right">Outstanding A/R</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--spg-border)]">
              {metrics.regionalComparison.map((row) => (
                <tr key={row.region} className="hover:bg-[#F9FAFB]">
                  <td className="py-2.5 px-3 font-medium">
                    <div className="flex items-center gap-2">
                      <RegionBadge region={row.region} />
                      <span>{row.label}</span>
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono-num">{row.activeClients}</td>
                  <td className="py-2.5 px-3 text-right font-mono-num">{row.scheduledVisits}</td>
                  <td className="py-2.5 px-3 text-right font-mono-num font-semibold text-[var(--spg-accent-text)]">
                    {row.pendingApprovals}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono-num">
                    {formatCAD(row.openPipelineValue)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono-num font-semibold text-[var(--spg-success)]">
                    {formatCAD(row.acceptedValue)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono-num">{row.activeHandovers}</td>
                  <td className="py-2.5 px-3 text-right font-mono-num">
                    {formatCAD(row.outstandingReceivables)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Quick secondary indicator strip */}
        <div className="mt-3 pt-3 border-t border-[var(--spg-border)] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--spg-text-secondary)]">
          <span>
            Active Handovers: <strong className="font-mono-num text-[var(--spg-text-primary)]">{metrics.activeHandoversCount}</strong>
            {' • '}
            Sample Quotations shown: <strong className="font-mono-num text-[var(--spg-text-primary)]">{filterByWorkspace(state.quotations, state.activeWorkspace).map((q) => `${q.id} (${formatCADCompact(calculateQuotationTotals(q).total)})`).slice(0, 2).join(', ') || 'None'}</strong>
          </span>
          <Link to="/inventory" className="inline-flex items-center gap-1 hover:underline text-[var(--spg-text-primary)]">
            <Package className="w-3.5 h-3.5" />
            <span>Office Inventory Alerts: {metrics.lowStockInventoryCount}</span>
          </Link>
        </div>
      </div>
    </div>
  )
}

