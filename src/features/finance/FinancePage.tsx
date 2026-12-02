import {
  Building,
  CheckCircle2,
  Download,
  Plus,
  Receipt,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { DataTable, type TableColumn } from '../../components/ui/DataTable'
import { Modal } from '../../components/ui/Modal'
import { PageHeader } from '../../components/ui/PageHeader'
import { RegionBadge, StatusBadge } from '../../components/ui/StatusBadge'
import { useAppState } from '../../state/appStore'
import { useToast } from '../../state/toastStore'
import type {
  ExpenseCategory,
  ExpenseRecord,
  Invoice,
  InvoiceStatus,
  RegionCode,
  Supplier,
} from '../../types/domain'
import { calculateInvoiceAmounts, roundCurrency } from '../../utils/calculations'
import { buildCsvContent, downloadCsv } from '../../utils/csv'
import { filterByWorkspace } from '../../utils/dashboardMetrics'
import { addDaysISO, formatCAD, formatDateCA, getTodayISO } from '../../utils/formatters'

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Materials',
  'Equipment Rental',
  'Subcontractor',
  'Fuel & Fleet',
  'Office & Admin',
  'Permits & Fees',
]

export function FinancePage() {
  const {
    state,
    defaultRegionForCreate,
    createInvoice,
    updateInvoice,
    convertQuotationToInvoice,
    createExpense,
    createSupplier,
  } = useAppState()
  const { notify } = useToast()

  const [tab, setTab] = useState<'invoices' | 'expenses' | 'suppliers'>('invoices')
  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false)
  const [expenseModalOpen, setExpenseModalOpen] = useState(false)
  const [supplierModalOpen, setSupplierModalOpen] = useState(false)

  // New Invoice form
  const [invClientId, setInvClientId] = useState('')
  const [invProjectTitle, setInvProjectTitle] = useState('')
  const [invSubtotal, setInvSubtotal] = useState(1500)
  const [invNotes, setInvNotes] = useState('')

  // New Expense form
  const [expRegion, setExpRegion] = useState<RegionCode>(defaultRegionForCreate)
  const [expVendor, setExpVendor] = useState('')
  const [expCategory, setExpCategory] = useState<ExpenseCategory>('Materials')
  const [expDescription, setExpDescription] = useState('')
  const [expAmount, setExpAmount] = useState(250)

  // New Supplier form
  const [supRegion, setSupRegion] = useState<RegionCode>(defaultRegionForCreate)
  const [supName, setSupName] = useState('')
  const [supCategory, setSupCategory] = useState('')
  const [supContact, setSupContact] = useState('')
  const [supPhone, setSupPhone] = useState('')
  const [supEmail, setSupEmail] = useState('')
  const [supCity, setSupCity] = useState('')

  const visibleInvoices = useMemo(
    () => filterByWorkspace(state.invoices, state.activeWorkspace),
    [state.activeWorkspace, state.invoices],
  )
  const visibleExpenses = useMemo(
    () => filterByWorkspace(state.expenses, state.activeWorkspace),
    [state.activeWorkspace, state.expenses],
  )
  const visibleSuppliers = useMemo(
    () => filterByWorkspace(state.suppliers, state.activeWorkspace),
    [state.activeWorkspace, state.suppliers],
  )

  const acceptedQuotes = useMemo(
    () =>
      filterByWorkspace(state.quotations, state.activeWorkspace).filter(
        (q) => q.status === 'Accepted',
      ),
    [state.activeWorkspace, state.quotations],
  )

  const arSummary = useMemo(() => {
    const totalBilled = roundCurrency(
      visibleInvoices.filter((i) => i.status !== 'Draft').reduce((s, i) => s + i.totalAmount, 0),
    )
    const totalCollected = roundCurrency(
      visibleInvoices.reduce((s, i) => s + i.amountPaid, 0),
    )
    const totalOutstanding = roundCurrency(
      visibleInvoices
        .filter((i) => ['Issued', 'Partially paid', 'Overdue'].includes(i.status))
        .reduce((s, i) => s + Math.max(0, i.totalAmount - i.amountPaid), 0),
    )
    const overdueAmount = roundCurrency(
      visibleInvoices
        .filter((i) => i.status === 'Overdue')
        .reduce((s, i) => s + Math.max(0, i.totalAmount - i.amountPaid), 0),
    )
    return { totalBilled, totalCollected, totalOutstanding, overdueAmount }
  }, [visibleInvoices])

  const expenseBreakdown = useMemo(() => {
    const map = new Map<string, number>()
    for (const exp of visibleExpenses) {
      map.set(exp.category, roundCurrency((map.get(exp.category) ?? 0) + exp.amount))
    }
    return Array.from(map.entries()).map(([category, amount]) => ({ category, amount }))
  }, [visibleExpenses])

  const getClientName = (id: string) =>
    state.clients.find((c) => c.id === id)?.name ?? id

  function handleExportInvoicesCsv() {
    const csv = buildCsvContent(
      [
        'Invoice ID',
        'Region',
        'Client',
        'Quotation Ref',
        'Project Title',
        'Issued',
        'Due Date',
        'Subtotal (CAD)',
        'Tax Name',
        'Tax Amount (CAD)',
        'Total (CAD)',
        'Paid (CAD)',
        'Status',
      ],
      visibleInvoices.map((i) => [
        i.id,
        i.region,
        getClientName(i.clientId),
        i.quotationId ?? '',
        i.projectTitle,
        i.dateIssued,
        i.dueDate,
        i.subtotal.toFixed(2),
        i.taxName,
        i.taxAmount.toFixed(2),
        i.totalAmount.toFixed(2),
        i.amountPaid.toFixed(2),
        i.status,
      ]),
    )
    downloadCsv(`spg-illustrative-invoices-${state.activeWorkspace.toLowerCase()}.csv`, csv)
    notify('Invoices exported to CSV', 'Ready for QuickBooks / spreadsheet review.', 'success')
  }

  function handleExportExpensesCsv() {
    const csv = buildCsvContent(
      ['Expense ID', 'Region', 'Date', 'Vendor', 'Category', 'Description', 'Amount', 'Tax', 'Status'],
      visibleExpenses.map((e) => [
        e.id,
        e.region,
        e.date,
        e.vendor,
        e.category,
        e.description,
        e.amount.toFixed(2),
        e.taxAmount.toFixed(2),
        e.status,
      ]),
    )
    downloadCsv(`spg-illustrative-expenses-${state.activeWorkspace.toLowerCase()}.csv`, csv)
    notify('Expenses exported to CSV', 'Ready for QuickBooks / spreadsheet review.', 'success')
  }

  function handleCreateInvoice(e: React.FormEvent) {
    e.preventDefault()
    const client = state.clients.find((c) => c.id === invClientId)
    if (!client || !invProjectTitle.trim()) return
    const cfg = state.regionalSettings[client.region]
    const amounts = calculateInvoiceAmounts(invSubtotal, cfg.taxRate)
    const today = getTodayISO()
    const created = createInvoice({
      region: client.region,
      clientId: client.id,
      projectTitle: invProjectTitle.trim(),
      dateIssued: today,
      dueDate: addDaysISO(today, 14),
      subtotal: amounts.subtotal,
      taxName: cfg.taxName,
      taxRate: cfg.taxRate,
      taxAmount: amounts.taxAmount,
      totalAmount: amounts.totalAmount,
      amountPaid: 0,
      status: 'Draft',
      notes: invNotes.trim() || 'Illustrative manual draft invoice.',
    })
    setInvoiceModalOpen(false)
    notify('Illustrative draft invoice created', created.id, 'success')
  }

  function handleCreateExpense(e: React.FormEvent) {
    e.preventDefault()
    if (!expVendor.trim() || !expDescription.trim()) return
    const taxRate = state.regionalSettings[expRegion].taxRate
    const cleanAmt = roundCurrency(Math.max(0, expAmount))
    createExpense({
      region: expRegion,
      date: getTodayISO(),
      vendor: expVendor.trim(),
      category: expCategory,
      description: expDescription.trim(),
      amount: cleanAmt,
      taxAmount: roundCurrency(cleanAmt * taxRate),
      status: 'Recorded',
    })
    setExpenseModalOpen(false)
    setExpVendor('')
    setExpDescription('')
    notify('Expense recorded', expVendor.trim(), 'success')
  }

  function handleCreateSupplier(e: React.FormEvent) {
    e.preventDefault()
    if (!supName.trim()) return
    createSupplier({
      region: supRegion,
      name: supName.trim(),
      category: supCategory.trim() || 'General Supply',
      contactName: supContact.trim() || 'Account Desk',
      phone: supPhone.trim(),
      email: supEmail.trim(),
      accountRef: `ACC-${supRegion}-${Math.floor(1000 + Math.random() * 8999)}`,
      city: supCity.trim() || (supRegion === 'OTT' ? 'Ottawa, ON' : 'Winnipeg, MB'),
      notes: '',
    })
    setSupplierModalOpen(false)
    setSupName('')
    notify('Supplier record added', supName.trim(), 'success')
  }

  const invoiceColumns: TableColumn<Invoice>[] = [
    {
      key: 'id',
      header: 'Invoice Ref',
      render: (inv) => (
        <div className="flex items-center gap-1.5">
          <RegionBadge region={inv.region} />
          <span className="font-mono-num text-xs font-bold">{inv.id}</span>
        </div>
      ),
    },
    {
      key: 'client',
      header: 'Client / Description',
      render: (inv) => (
        <div>
          <div className="font-semibold text-[var(--spg-text-primary)]">
            {getClientName(inv.clientId)}
          </div>
          <div className="text-xs text-[var(--spg-text-secondary)]">{inv.projectTitle}</div>
        </div>
      ),
    },
    {
      key: 'due',
      header: 'Due Date',
      render: (inv) => <span className="font-mono-num text-xs">{formatDateCA(inv.dueDate)}</span>,
    },
    {
      key: 'total',
      header: 'Total (CAD)',
      align: 'right',
      render: (inv) => <span className="font-mono-num font-semibold">{formatCAD(inv.totalAmount)}</span>,
    },
    {
      key: 'balance',
      header: 'Balance Due',
      align: 'right',
      render: (inv) => (
        <span className="font-mono-num">
          {formatCAD(Math.max(0, inv.totalAmount - inv.amountPaid))}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (inv) => <StatusBadge status={inv.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (inv) => (
        <div className="flex items-center gap-1.5">
          {inv.status === 'Draft' && (
            <button
              type="button"
              onClick={() => {
                updateInvoice(inv.id, { status: 'Issued' })
                notify('Invoice marked Issued (Illustrative)', inv.id, 'info')
              }}
              className="px-2 py-1 text-[11px] font-medium border border-[var(--spg-border)] rounded-[4px] bg-white hover:bg-[#F8F9FA]"
            >
              Mark Issued
            </button>
          )}
          {inv.status !== 'Paid' && (
            <button
              type="button"
              onClick={() => {
                updateInvoice(inv.id, {
                  status: 'Paid' as InvoiceStatus,
                  amountPaid: inv.totalAmount,
                })
                notify('Simulated payment recorded', `${inv.id} marked Paid.`, 'success')
              }}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium bg-[#DCFCE7] text-[#15803D] border border-[#BBF7D0] rounded-[4px]"
            >
              <CheckCircle2 className="w-3 h-3" />
              Mark Paid
            </button>
          )}
        </div>
      ),
    },
  ]

  const expenseColumns: TableColumn<ExpenseRecord>[] = [
    {
      key: 'id',
      header: 'Ref',
      render: (e) => (
        <div className="flex items-center gap-1.5">
          <RegionBadge region={e.region} />
          <span className="font-mono-num text-xs font-semibold">{e.id}</span>
        </div>
      ),
    },
    {
      key: 'date',
      header: 'Date',
      render: (e) => <span className="font-mono-num text-xs">{formatDateCA(e.date)}</span>,
    },
    {
      key: 'vendor',
      header: 'Vendor & Description',
      render: (e) => (
        <div>
          <div className="font-semibold">{e.vendor}</div>
          <div className="text-xs text-[var(--spg-text-secondary)]">{e.description}</div>
        </div>
      ),
    },
    {
      key: 'cat',
      header: 'Category',
      render: (e) => <span className="text-xs">{e.category}</span>,
    },
    {
      key: 'amount',
      header: 'Pre-Tax',
      align: 'right',
      render: (e) => <span className="font-mono-num">{formatCAD(e.amount)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (e) => <StatusBadge status={e.status} />,
    },
  ]

  const supplierColumns: TableColumn<Supplier>[] = [
    {
      key: 'id',
      header: 'Account',
      render: (s) => (
        <div>
          <div className="flex items-center gap-1.5">
            <RegionBadge region={s.region} />
            <span className="font-mono-num text-xs font-semibold">{s.id}</span>
          </div>
          <div className="text-[11px] font-mono-num text-[var(--spg-text-secondary)]">
            {s.accountRef}
          </div>
        </div>
      ),
    },
    {
      key: 'name',
      header: 'Supplier',
      render: (s) => (
        <div>
          <div className="font-semibold">{s.name}</div>
          <div className="text-xs text-[var(--spg-text-secondary)]">{s.category}</div>
        </div>
      ),
    },
    {
      key: 'contact',
      header: 'Contact',
      render: (s) => (
        <div className="text-xs">
          <div>{s.contactName}</div>
          <div className="font-mono-num text-[var(--spg-text-secondary)]">{s.phone}</div>
        </div>
      ),
    },
    {
      key: 'city',
      header: 'Location',
      render: (s) => <span className="text-xs">{s.city}</span>,
    },
  ]

  return (
    <div>
      <PageHeader
        title="Financial Overview (Conceptual)"
        subtitle="Illustrative invoice register, accounts receivable summary, expense tracking, and QuickBooks CSV export support."
        actions={
          <div className="flex flex-wrap gap-2">
            {tab === 'invoices' && (
              <>
                <button
                  type="button"
                  onClick={handleExportInvoicesCsv}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-[var(--spg-border)] bg-white rounded-[4px]"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export Invoices CSV
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const defaultClient =
                      filterByWorkspace(state.clients, state.activeWorkspace)[0] ?? state.clients[0]
                    setInvClientId(defaultClient?.id ?? '')
                    setInvProjectTitle('')
                    setInvNotes('')
                    setInvoiceModalOpen(true)
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-[var(--spg-primary)] text-white rounded-[4px]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  New Draft Invoice
                </button>
              </>
            )}
            {tab === 'expenses' && (
              <>
                <button
                  type="button"
                  onClick={handleExportExpensesCsv}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-[var(--spg-border)] bg-white rounded-[4px]"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export Expenses CSV
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setExpRegion(defaultRegionForCreate)
                    setExpenseModalOpen(true)
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-[var(--spg-primary)] text-white rounded-[4px]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Record Expense
                </button>
              </>
            )}
            {tab === 'suppliers' && (
              <button
                type="button"
                onClick={() => {
                  setSupRegion(defaultRegionForCreate)
                  setSupplierModalOpen(true)
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-[var(--spg-primary)] text-white rounded-[4px]"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Supplier
              </button>
            )}
          </div>
        }
      />

      <div className="mb-4 p-3 rounded-[6px] bg-[#F8F9FA] border border-[var(--spg-border)] text-xs text-[var(--spg-text-secondary)]">
        <strong>Accounting Boundary Notice:</strong> Financial records are conceptual administrative logs designed to complement—not replace—QuickBooks or dedicated bookkeeping systems. Use CSV exports for accounting review.
      </div>

      {/* A/R KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <div className="bg-[var(--spg-surface)] border border-[var(--spg-border)] rounded-[6px] p-3.5">
          <div className="text-xs text-[var(--spg-text-secondary)]">Issued Invoices Total</div>
          <div className="text-xl font-bold font-mono-num mt-1">{formatCAD(arSummary.totalBilled)}</div>
        </div>
        <div className="bg-[var(--spg-surface)] border border-[var(--spg-border)] rounded-[6px] p-3.5">
          <div className="text-xs text-[var(--spg-text-secondary)]">Collected (Illustrative)</div>
          <div className="text-xl font-bold font-mono-num text-[var(--spg-success)] mt-1">
            {formatCAD(arSummary.totalCollected)}
          </div>
        </div>
        <div className="bg-[var(--spg-surface)] border border-[var(--spg-border)] rounded-[6px] p-3.5">
          <div className="text-xs text-[var(--spg-text-secondary)]">Outstanding A/R Balance</div>
          <div className="text-xl font-bold font-mono-num text-[var(--spg-accent-text)] mt-1">
            {formatCAD(arSummary.totalOutstanding)}
          </div>
        </div>
        <div className="bg-[var(--spg-surface)] border border-[var(--spg-border)] rounded-[6px] p-3.5">
          <div className="text-xs text-[var(--spg-text-secondary)]">Overdue Balance</div>
          <div className="text-xl font-bold font-mono-num text-[var(--spg-error)] mt-1">
            {formatCAD(arSummary.overdueAmount)}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 mb-4 border-b border-[var(--spg-border)]">
        <button
          type="button"
          onClick={() => setTab('invoices')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border-b-2 ${
            tab === 'invoices'
              ? 'border-[var(--spg-primary)] text-[var(--spg-primary)]'
              : 'border-transparent text-[var(--spg-text-secondary)]'
          }`}
        >
          <Receipt className="w-3.5 h-3.5" />
          Invoice Register ({visibleInvoices.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('expenses')}
          className={`px-3.5 py-2 text-xs font-semibold border-b-2 ${
            tab === 'expenses'
              ? 'border-[var(--spg-primary)] text-[var(--spg-primary)]'
              : 'border-transparent text-[var(--spg-text-secondary)]'
          }`}
        >
          Expense Register ({visibleExpenses.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('suppliers')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border-b-2 ${
            tab === 'suppliers'
              ? 'border-[var(--spg-primary)] text-[var(--spg-primary)]'
              : 'border-transparent text-[var(--spg-text-secondary)]'
          }`}
        >
          <Building className="w-3.5 h-3.5" />
          Supplier Directory ({visibleSuppliers.length})
        </button>
      </div>

      {tab === 'invoices' && (
        <div className="space-y-4">
          {acceptedQuotes.length > 0 && (
            <div className="bg-[var(--spg-surface)] border border-[var(--spg-border)] rounded-[6px] p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span>
                <strong>Quick Generate:</strong> Create an illustrative draft invoice directly from an accepted quotation:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {acceptedQuotes.map((q) => (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => {
                      const inv = convertQuotationToInvoice(q.id)
                      if (inv) {
                        notify('Draft invoice generated', `${inv.id} from ${q.id}`, 'success')
                      }
                    }}
                    className="px-2.5 py-1 font-mono-num font-semibold bg-[#F8F9FA] hover:bg-[#E2E8F0] border border-[var(--spg-border)] rounded-[4px]"
                  >
                    + From {q.id}
                  </button>
                ))}
              </div>
            </div>
          )}
          <DataTable columns={invoiceColumns} rows={visibleInvoices} getRowKey={(i) => i.id} />
        </div>
      )}

      {tab === 'expenses' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-8">
            <DataTable columns={expenseColumns} rows={visibleExpenses} getRowKey={(e) => e.id} />
          </div>
          <div className="lg:col-span-4 bg-[var(--spg-surface)] border border-[var(--spg-border)] rounded-[6px] p-4">
            <h2 className="text-sm font-semibold mb-3">Expense Category Breakdown</h2>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height={224} minWidth={0} minHeight={200}>
                <BarChart data={expenseBreakdown} layout="vertical" margin={{ left: 10, right: 12 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 10, fill: '#64748B' }} />
                  <YAxis
                    type="category"
                    dataKey="category"
                    width={100}
                    tick={{ fontSize: 10, fill: '#374151' }}
                  />
                  <Tooltip />
                  <Bar dataKey="amount" fill="#374151" radius={[0, 3, 3, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {tab === 'suppliers' && (
        <DataTable columns={supplierColumns} rows={visibleSuppliers} getRowKey={(s) => s.id} />
      )}

      {/* New Invoice Modal */}
      <Modal open={invoiceModalOpen} title="New Illustrative Draft Invoice" onClose={() => setInvoiceModalOpen(false)} maxWidthClass="max-w-md">
        <form onSubmit={handleCreateInvoice} className="space-y-3">
          <div>
            <label className="block text-xs font-medium mb-1">Client *</label>
            <select
              value={invClientId}
              onChange={(e) => setInvClientId(e.target.value)}
              className="w-full px-2.5 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px] bg-white"
            >
              {state.clients.map((c) => (
                <option key={c.id} value={c.id}>
                  [{c.region}] {c.id} — {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Billing Description *</label>
            <input
              type="text"
              value={invProjectTitle}
              onChange={(e) => setInvProjectTitle(e.target.value)}
              placeholder="e.g. Deposit Billing — Basement Finishing"
              className="w-full px-2.5 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px]"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Pre-Tax Subtotal (CAD)</label>
            <input
              type="number"
              min={0}
              step="0.01"
              value={invSubtotal}
              onChange={(e) => setInvSubtotal(Number(e.target.value))}
              className="w-full px-2.5 py-1.5 text-sm font-mono-num border border-[var(--spg-border)] rounded-[4px]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Notes</label>
            <input
              type="text"
              value={invNotes}
              onChange={(e) => setInvNotes(e.target.value)}
              className="w-full px-2.5 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px]"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--spg-border)]">
            <button type="button" onClick={() => setInvoiceModalOpen(false)} className="px-3 py-1.5 text-xs border border-[var(--spg-border)] rounded-[4px]">Cancel</button>
            <button type="submit" className="px-4 py-1.5 text-xs font-semibold bg-[var(--spg-primary)] text-white rounded-[4px]">Create Draft</button>
          </div>
        </form>
      </Modal>

      {/* New Expense Modal */}
      <Modal open={expenseModalOpen} title="Record Illustrative Expense" onClose={() => setExpenseModalOpen(false)} maxWidthClass="max-w-md">
        <form onSubmit={handleCreateExpense} className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-medium mb-1">Region</label>
              <select value={expRegion} onChange={(e) => setExpRegion(e.target.value as RegionCode)} className="w-full px-2 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px] bg-white">
                <option value="OTT">Ottawa</option>
                <option value="WPG">Winnipeg</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Category</label>
              <select value={expCategory} onChange={(e) => setExpCategory(e.target.value as ExpenseCategory)} className="w-full px-2 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px] bg-white">
                {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Vendor *</label>
            <input type="text" value={expVendor} onChange={(e) => setExpVendor(e.target.value)} required className="w-full px-2.5 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px]" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Description *</label>
            <input type="text" value={expDescription} onChange={(e) => setExpDescription(e.target.value)} required className="w-full px-2.5 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px]" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Pre-Tax Amount (CAD)</label>
            <input type="number" min={0} step="0.01" value={expAmount} onChange={(e) => setExpAmount(Number(e.target.value))} className="w-full px-2.5 py-1.5 text-sm font-mono-num border border-[var(--spg-border)] rounded-[4px]" />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--spg-border)]">
            <button type="button" onClick={() => setExpenseModalOpen(false)} className="px-3 py-1.5 text-xs border border-[var(--spg-border)] rounded-[4px]">Cancel</button>
            <button type="submit" className="px-4 py-1.5 text-xs font-semibold bg-[var(--spg-primary)] text-white rounded-[4px]">Save Expense</button>
          </div>
        </form>
      </Modal>

      {/* New Supplier Modal */}
      <Modal open={supplierModalOpen} title="Add Regional Supplier" onClose={() => setSupplierModalOpen(false)} maxWidthClass="max-w-md">
        <form onSubmit={handleCreateSupplier} className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-medium mb-1">Region</label>
              <select value={supRegion} onChange={(e) => setSupRegion(e.target.value as RegionCode)} className="w-full px-2 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px] bg-white">
                <option value="OTT">Ottawa</option>
                <option value="WPG">Winnipeg</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">City</label>
              <input type="text" value={supCity} onChange={(e) => setSupCity(e.target.value)} placeholder="Ottawa, ON" className="w-full px-2 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px]" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Supplier Name *</label>
            <input type="text" value={supName} onChange={(e) => setSupName(e.target.value)} required className="w-full px-2.5 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px]" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Category</label>
            <input type="text" value={supCategory} onChange={(e) => setSupCategory(e.target.value)} placeholder="Lumber, Drywall, PPE..." className="w-full px-2.5 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px]" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-medium mb-1">Contact Name</label>
              <input type="text" value={supContact} onChange={(e) => setSupContact(e.target.value)} className="w-full px-2 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px]" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Phone</label>
              <input type="text" value={supPhone} onChange={(e) => setSupPhone(e.target.value)} className="w-full px-2 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px]" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Email</label>
            <input type="email" value={supEmail} onChange={(e) => setSupEmail(e.target.value)} className="w-full px-2.5 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px]" />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--spg-border)]">
            <button type="button" onClick={() => setSupplierModalOpen(false)} className="px-3 py-1.5 text-xs border border-[var(--spg-border)] rounded-[4px]">Cancel</button>
            <button type="submit" className="px-4 py-1.5 text-xs font-semibold bg-[var(--spg-primary)] text-white rounded-[4px]">Add Supplier</button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

