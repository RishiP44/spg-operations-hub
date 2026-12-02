import type {
  AdminTask,
  Client,
  InventoryItem,
  Invoice,
  OperationsState,
  ProjectHandover,
  Quotation,
  QuotationStatus,
  RegionCode,
  SiteVisit,
  WorkspaceFilter,
} from '../types/domain'
import { calculateQuotationTotals, roundCurrency } from './calculations'
import { getTodayISO } from './formatters'

export function filterByWorkspace<T extends { region: RegionCode }>(
  items: T[],
  workspace: WorkspaceFilter,
): T[] {
  if (workspace === 'ALL') return items
  return items.filter((item) => item.region === workspace)
}

export interface MonthlyActivityPoint {
  month: string
  monthKey: string
  draftAndReview: number
  sentAndAwaiting: number
  accepted: number
  quotedValue: number
}

export interface RegionalComparisonRow {
  region: RegionCode
  label: string
  activeClients: number
  scheduledVisits: number
  pendingApprovals: number
  openPipelineValue: number
  acceptedValue: number
  activeHandovers: number
  outstandingReceivables: number
}

export interface DashboardMetrics {
  activeInquiriesCount: number
  upcomingVisitsCount: number
  quotationsInPreparationCount: number
  quotationsAwaitingApprovalCount: number
  quotationsAwaitingResponseCount: number
  acceptedQuotationsCount: number
  openPipelineValue: number
  acceptedRevenueSubtotal: number
  outstandingInvoicesCount: number
  overdueInvoicesCount: number
  outstandingReceivablesTotal: number
  openTasksCount: number
  overdueTasksCount: number
  lowStockInventoryCount: number
  activeHandoversCount: number
  monthlyQuotationActivity: MonthlyActivityPoint[]
  pipelineByStatus: { status: QuotationStatus; count: number; value: number }[]
  regionalComparison: RegionalComparisonRow[]
}

const ACTIVE_CLIENT_STATUSES = new Set([
  'New inquiry',
  'Contacted',
  'Site visit scheduled',
  'Quotation in preparation',
  'Quotation submitted',
])

export function computeDashboardMetrics(
  state: OperationsState,
  referenceDate = getTodayISO(),
): DashboardMetrics {
  const ws = state.activeWorkspace
  const clients: Client[] = filterByWorkspace(state.clients, ws).filter((c) => !c.archived)
  const visits: SiteVisit[] = filterByWorkspace(state.siteVisits, ws)
  const quotations: Quotation[] = filterByWorkspace(state.quotations, ws)
  const invoices: Invoice[] = filterByWorkspace(state.invoices, ws)
  const tasks: AdminTask[] = filterByWorkspace(state.tasks, ws)
  const inventory: InventoryItem[] = filterByWorkspace(state.inventory, ws)
  const handovers: ProjectHandover[] = filterByWorkspace(state.handovers, ws)

  const activeInquiriesCount = clients.filter((c) => ACTIVE_CLIENT_STATUSES.has(c.status)).length

  const upcomingVisitsCount = visits.filter(
    (v) => (v.status === 'Scheduled' || v.status === 'Rescheduled') && v.scheduledDate >= referenceDate,
  ).length

  const quotationsInPreparationCount = quotations.filter((q) => q.status === 'Draft').length
  const quotationsAwaitingApprovalCount = quotations.filter(
    (q) => q.status === 'Internal review',
  ).length
  const quotationsAwaitingResponseCount = quotations.filter(
    (q) => q.status === 'Sent — simulated' || q.status === 'Awaiting response',
  ).length
  const acceptedQuotationsCount = quotations.filter((q) => q.status === 'Accepted').length

  const openPipelineValue = roundCurrency(
    quotations
      .filter((q) =>
        ['Internal review', 'Approved', 'Sent — simulated', 'Awaiting response'].includes(q.status),
      )
      .reduce((sum, q) => sum + calculateQuotationTotals(q).subtotal, 0),
  )

  const acceptedRevenueSubtotal = roundCurrency(
    quotations
      .filter((q) => q.status === 'Accepted')
      .reduce((sum, q) => sum + calculateQuotationTotals(q).subtotal, 0),
  )

  const outstandingInvoices = invoices.filter(
    (inv) => inv.status === 'Issued' || inv.status === 'Partially paid' || inv.status === 'Overdue',
  )
  const outstandingInvoicesCount = outstandingInvoices.length
  const overdueInvoicesCount = invoices.filter((inv) => inv.status === 'Overdue').length
  const outstandingReceivablesTotal = roundCurrency(
    outstandingInvoices.reduce(
      (sum, inv) => sum + Math.max(0, inv.totalAmount - inv.amountPaid),
      0,
    ),
  )

  const openTasks = tasks.filter((t) => t.status !== 'Completed')
  const openTasksCount = openTasks.length
  const overdueTasksCount = openTasks.filter((t) => t.dueDate < referenceDate).length

  const lowStockInventoryCount = inventory.filter(
    (item) => item.currentQuantity <= item.minimumStockLevel,
  ).length

  const activeHandoversCount = handovers.filter((h) => h.handoverStatus !== 'Handed Over').length

  // Group quotations by YYYY-MM for monthly activity chart
  const monthMap = new Map<string, MonthlyActivityPoint>()
  for (const q of quotations) {
    const monthKey = q.dateIssued.slice(0, 7)
    if (!monthKey) continue
    const [y, m] = monthKey.split('-')
    const labelDate = new Date(Number(y), Number(m) - 1, 1)
    const monthLabel = labelDate.toLocaleDateString('en-CA', { month: 'short', year: '2-digit' })

    const existing = monthMap.get(monthKey) ?? {
      month: monthLabel,
      monthKey,
      draftAndReview: 0,
      sentAndAwaiting: 0,
      accepted: 0,
      quotedValue: 0,
    }

    const subtotal = calculateQuotationTotals(q).subtotal
    existing.quotedValue = roundCurrency(existing.quotedValue + subtotal)
    if (q.status === 'Draft' || q.status === 'Internal review' || q.status === 'Approved') {
      existing.draftAndReview += 1
    } else if (q.status === 'Sent — simulated' || q.status === 'Awaiting response') {
      existing.sentAndAwaiting += 1
    } else if (q.status === 'Accepted') {
      existing.accepted += 1
    }
    monthMap.set(monthKey, existing)
  }

  const monthlyQuotationActivity = Array.from(monthMap.values()).sort((a, b) =>
    a.monthKey.localeCompare(b.monthKey),
  )

  const orderedStatuses: QuotationStatus[] = [
    'Draft',
    'Internal review',
    'Approved',
    'Sent — simulated',
    'Awaiting response',
    'Accepted',
    'Declined',
    'Expired',
  ]

  const pipelineByStatus = orderedStatuses.map((status) => {
    const matching = quotations.filter((q) => q.status === status)
    return {
      status,
      count: matching.length,
      value: roundCurrency(
        matching.reduce((sum, q) => sum + calculateQuotationTotals(q).subtotal, 0),
      ),
    }
  })

  const regions: RegionCode[] = ['OTT', 'WPG']
  const regionalComparison: RegionalComparisonRow[] = regions.map((region) => {
    const rClients = state.clients.filter((c) => c.region === region && !c.archived)
    const rVisits = state.siteVisits.filter((v) => v.region === region)
    const rQuotes = state.quotations.filter((q) => q.region === region)
    const rHandovers = state.handovers.filter((h) => h.region === region)
    const rInvoices = state.invoices.filter((i) => i.region === region)

    return {
      region,
      label: state.regionalSettings[region].label,
      activeClients: rClients.filter((c) => ACTIVE_CLIENT_STATUSES.has(c.status)).length,
      scheduledVisits: rVisits.filter((v) => v.status === 'Scheduled' || v.status === 'Rescheduled')
        .length,
      pendingApprovals: rQuotes.filter((q) => q.status === 'Internal review').length,
      openPipelineValue: roundCurrency(
        rQuotes
          .filter((q) =>
            ['Internal review', 'Approved', 'Sent — simulated', 'Awaiting response'].includes(
              q.status,
            ),
          )
          .reduce((sum, q) => sum + calculateQuotationTotals(q).subtotal, 0),
      ),
      acceptedValue: roundCurrency(
        rQuotes
          .filter((q) => q.status === 'Accepted')
          .reduce((sum, q) => sum + calculateQuotationTotals(q).subtotal, 0),
      ),
      activeHandovers: rHandovers.filter((h) => h.handoverStatus !== 'Handed Over').length,
      outstandingReceivables: roundCurrency(
        rInvoices
          .filter((inv) => ['Issued', 'Partially paid', 'Overdue'].includes(inv.status))
          .reduce((sum, inv) => sum + Math.max(0, inv.totalAmount - inv.amountPaid), 0),
      ),
    }
  })

  return {
    activeInquiriesCount,
    upcomingVisitsCount,
    quotationsInPreparationCount,
    quotationsAwaitingApprovalCount,
    quotationsAwaitingResponseCount,
    acceptedQuotationsCount,
    openPipelineValue,
    acceptedRevenueSubtotal,
    outstandingInvoicesCount,
    overdueInvoicesCount,
    outstandingReceivablesTotal,
    openTasksCount,
    overdueTasksCount,
    lowStockInventoryCount,
    activeHandoversCount,
    monthlyQuotationActivity,
    pipelineByStatus,
    regionalComparison,
  }
}

