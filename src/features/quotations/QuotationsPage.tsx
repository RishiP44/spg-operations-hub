import {
  CheckCircle2,
  Copy,
  Eye,
  FileCheck2,
  FileSpreadsheet,
  HardHat,
  History,
  Plus,
  Receipt,
  Send,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { DataTable, type TableColumn } from '../../components/ui/DataTable'
import { EmptyState } from '../../components/ui/EmptyState'
import { FinancialSummary } from '../../components/ui/FinancialSummary'
import { Modal } from '../../components/ui/Modal'
import { PageHeader } from '../../components/ui/PageHeader'
import { SearchFilterBar } from '../../components/ui/SearchFilterBar'
import { RegionBadge, StatusBadge } from '../../components/ui/StatusBadge'
import { useAppState } from '../../state/appStore'
import { useToast } from '../../state/toastStore'
import type {
  DiscountType,
  LineItemCategory,
  Quotation,
  QuotationLineItem,
  QuotationStatus,
  RegionCode,
} from '../../types/domain'
import { calculateLineTotal, calculateQuotationTotals } from '../../utils/calculations'
import { filterByWorkspace } from '../../utils/dashboardMetrics'
import { addDaysISO, formatCAD, formatDateCA, getTodayISO } from '../../utils/formatters'
import { canTransitionQuotation } from '../../utils/quotationTransitions'
import { validateQuotationForm, type ValidationErrors } from '../../utils/validation'
import { QuotationCustomerPreview } from './QuotationCustomerPreview'

const QUOTATION_STATUSES: QuotationStatus[] = [
  'Draft',
  'Internal review',
  'Approved',
  'Sent — simulated',
  'Awaiting response',
  'Accepted',
  'Declined',
  'Expired',
]

const LINE_CATEGORIES: LineItemCategory[] = [
  'Materials',
  'Labour',
  'Equipment',
  'Transportation',
  'Subcontracting',
  'Other',
]

export function QuotationsPage() {
  const {
    state,
    defaultRegionForCreate,
    createQuotation,
    updateQuotation,
    duplicateQuotation,
    changeQuotationStatus,
    convertQuotationToHandover,
    convertQuotationToInvoice,
    createTask,
  } = useAppState()
  const { notify } = useToast()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const initialBoot = useMemo(() => {
    const qParam = searchParams.get('quote')
    const isEdit = searchParams.get('edit') === '1' && Boolean(qParam)
    const isNew = searchParams.get('new') === '1'
    const prefillClientId = searchParams.get('clientId') ?? ''
    const existing = qParam ? state.quotations.find((q) => q.id === qParam) : undefined

    if (isEdit && existing) {
      return {
        mode: 'edit' as const,
        isCreatingNew: false,
        selectedQuoteId: existing.id,
        region: existing.region,
        clientId: existing.clientId,
        visitId: existing.siteVisitId ?? '',
        title: existing.projectTitle,
        address: existing.projectAddress,
        issued: existing.dateIssued,
        expiration: existing.expirationDate,
        scope: existing.scopeOfWork,
        assumptions: existing.assumptions,
        exclusions: existing.exclusions,
        timeline: existing.estimatedTimeline,
        internalNotes: existing.internalNotes,
        customerNotes: existing.customerNotes,
        lineItems: existing.lineItems.map((li) => ({ ...li })),
        markup: existing.markupPercent,
        discountType: existing.discountType,
        discountValue: existing.discountValue,
        taxName: existing.taxName,
        taxRatePct: Number((existing.taxRate * 100).toFixed(2)),
      }
    }

    if (isNew) {
      const client =
        state.clients.find((c) => c.id === prefillClientId) ??
        filterByWorkspace(state.clients, state.activeWorkspace).find((c) => !c.archived) ??
        state.clients[0]
      const reg: RegionCode = client?.region ?? defaultRegionForCreate
      const cfg = state.regionalSettings[reg]
      const today = getTodayISO()
      return {
        mode: 'edit' as const,
        isCreatingNew: true,
        selectedQuoteId: null,
        region: reg,
        clientId: client?.id ?? '',
        visitId: '',
        title: client ? `${client.requestedService} — ${client.name}` : '',
        address: client?.propertyAddress ?? '',
        issued: today,
        expiration: addDaysISO(today, cfg.defaultValidityDays),
        scope: '',
        assumptions: 'Standard weekday work hours and site access.',
        exclusions: 'Unforeseen structural, electrical, or plumbing deficiencies.',
        timeline: '2–3 weeks from mobilization',
        internalNotes: '',
        customerNotes: 'All adjacent finished surfaces protected during work.',
        lineItems: [
          {
            id: 'LI-NEW-1',
            description: 'Materials allowance',
            category: 'Materials' as LineItemCategory,
            quantity: 1,
            unit: 'lot',
            unitPrice: 0,
          },
          {
            id: 'LI-NEW-2',
            description: 'Installation & carpentry labour',
            category: 'Labour' as LineItemCategory,
            quantity: 16,
            unit: 'hrs',
            unitPrice: 78,
          },
        ],
        markup: 18,
        discountType: 'fixed' as DiscountType,
        discountValue: 0,
        taxName: cfg.taxName,
        taxRatePct: Number((cfg.taxRate * 100).toFixed(2)),
      }
    }

    return {
      mode: 'view' as const,
      isCreatingNew: false,
      selectedQuoteId: qParam,
      region: defaultRegionForCreate,
      clientId: '',
      visitId: '',
      title: '',
      address: '',
      issued: getTodayISO(),
      expiration: addDaysISO(getTodayISO(), 30),
      scope: '',
      assumptions: '',
      exclusions: '',
      timeline: '',
      internalNotes: '',
      customerNotes: '',
      lineItems: [] as QuotationLineItem[],
      markup: 18,
      discountType: 'fixed' as DiscountType,
      discountValue: 0,
      taxName: state.regionalSettings[defaultRegionForCreate].taxName,
      taxRatePct: Number((state.regionalSettings[defaultRegionForCreate].taxRate * 100).toFixed(2)),
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const [activeTab, setActiveTab] = useState<'all' | 'review'>(
    searchParams.get('tab') === 'review' ? 'review' : 'all',
  )
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>(
    searchParams.get('status') ?? 'ALL',
  )
  const [selectedQuoteId, setSelectedQuoteId] = useState<string | null>(
    initialBoot.selectedQuoteId,
  )
  const [mode, setMode] = useState<'view' | 'edit' | 'preview'>(initialBoot.mode)

  // Editor state (used both for creating new quote and editing draft quote)
  const [isCreatingNew, setIsCreatingNew] = useState(initialBoot.isCreatingNew)
  const [formRegion, setFormRegion] = useState<RegionCode>(initialBoot.region)
  const [formClientId, setFormClientId] = useState(initialBoot.clientId)
  const [formVisitId, setFormVisitId] = useState(initialBoot.visitId)
  const [formTitle, setFormTitle] = useState(initialBoot.title)
  const [formAddress, setFormAddress] = useState(initialBoot.address)
  const [formIssued, setFormIssued] = useState(initialBoot.issued)
  const [formExpiration, setFormExpiration] = useState(initialBoot.expiration)
  const [formScope, setFormScope] = useState(initialBoot.scope)
  const [formAssumptions, setFormAssumptions] = useState(initialBoot.assumptions)
  const [formExclusions, setFormExclusions] = useState(initialBoot.exclusions)
  const [formTimeline, setFormTimeline] = useState(initialBoot.timeline)
  const [formInternalNotes, setFormInternalNotes] = useState(initialBoot.internalNotes)
  const [formCustomerNotes, setFormCustomerNotes] = useState(initialBoot.customerNotes)
  const [formLineItems, setFormLineItems] = useState<QuotationLineItem[]>(
    initialBoot.lineItems,
  )
  const [formMarkup, setFormMarkup] = useState<number>(initialBoot.markup)
  const [formDiscountType, setFormDiscountType] = useState<DiscountType>(
    initialBoot.discountType,
  )
  const [formDiscountValue, setFormDiscountValue] = useState<number>(
    initialBoot.discountValue,
  )
  const [formTaxName, setFormTaxName] = useState(initialBoot.taxName)
  const [formTaxRatePct, setFormTaxRatePct] = useState<number>(initialBoot.taxRatePct)
  const [formErrors, setFormErrors] = useState<ValidationErrors>({})

  // Action modal state (Review decision / Customer response)
  const [actionModal, setActionModal] = useState<{
    type: 'approve' | 'return' | 'accept' | 'decline'
    quote: Quotation
  } | null>(null)
  const [actionActor, setActionActor] = useState('David Kowalski (Demo)')
  const [actionNote, setActionNote] = useState('')

  const selectedQuote = useMemo(
    () => state.quotations.find((q) => q.id === selectedQuoteId) ?? null,
    [selectedQuoteId, state.quotations],
  )

  function loadQuoteIntoEditor(q: Quotation) {
    setIsCreatingNew(false)
    setFormRegion(q.region)
    setFormClientId(q.clientId)
    setFormVisitId(q.siteVisitId ?? '')
    setFormTitle(q.projectTitle)
    setFormAddress(q.projectAddress)
    setFormIssued(q.dateIssued)
    setFormExpiration(q.expirationDate)
    setFormScope(q.scopeOfWork)
    setFormAssumptions(q.assumptions)
    setFormExclusions(q.exclusions)
    setFormTimeline(q.estimatedTimeline)
    setFormInternalNotes(q.internalNotes)
    setFormCustomerNotes(q.customerNotes)
    setFormLineItems(q.lineItems.map((li) => ({ ...li })))
    setFormMarkup(q.markupPercent)
    setFormDiscountType(q.discountType)
    setFormDiscountValue(q.discountValue)
    setFormTaxName(q.taxName)
    setFormTaxRatePct(Number((q.taxRate * 100).toFixed(2)))
    setFormErrors({})
  }

  function startNewQuotation(prefillClientId = '') {
    const client =
      state.clients.find((c) => c.id === prefillClientId) ??
      filterByWorkspace(state.clients, state.activeWorkspace).find((c) => !c.archived) ??
      state.clients[0]
    const reg: RegionCode = client?.region ?? defaultRegionForCreate
    const cfg = state.regionalSettings[reg]
    const today = getTodayISO()

    setSelectedQuoteId(null)
    setIsCreatingNew(true)
    setMode('edit')
    setFormRegion(reg)
    setFormClientId(client?.id ?? '')
    setFormVisitId('')
    setFormTitle(client ? `${client.requestedService} — ${client.name}` : '')
    setFormAddress(client?.propertyAddress ?? '')
    setFormIssued(today)
    setFormExpiration(addDaysISO(today, cfg.defaultValidityDays))
    setFormScope('')
    setFormAssumptions('Standard weekday work hours and site access.')
    setFormExclusions('Unforeseen structural, electrical, or plumbing deficiencies.')
    setFormTimeline('2–3 weeks from mobilization')
    setFormInternalNotes('')
    setFormCustomerNotes('All adjacent finished surfaces protected during work.')
    setFormLineItems([
      {
        id: `LI-${Date.now()}-1`,
        description: 'Materials allowance',
        category: 'Materials',
        quantity: 1,
        unit: 'lot',
        unitPrice: 0,
      },
      {
        id: `LI-${Date.now()}-2`,
        description: 'Installation & carpentry labour',
        category: 'Labour',
        quantity: 16,
        unit: 'hrs',
        unitPrice: 78,
      },
    ])
    setFormMarkup(18)
    setFormDiscountType('fixed')
    setFormDiscountValue(0)
    setFormTaxName(cfg.taxName)
    setFormTaxRatePct(Number((cfg.taxRate * 100).toFixed(2)))
    setFormErrors({})
  }

  function handleRegionChange(nextRegion: RegionCode) {
    setFormRegion(nextRegion)
    const cfg = state.regionalSettings[nextRegion]
    setFormTaxName(cfg.taxName)
    setFormTaxRatePct(Number((cfg.taxRate * 100).toFixed(2)))
    setFormExpiration(addDaysISO(formIssued, cfg.defaultValidityDays))
  }

  function handleClientSelect(nextClientId: string) {
    setFormClientId(nextClientId)
    const c = state.clients.find((item) => item.id === nextClientId)
    if (c) {
      handleRegionChange(c.region)
      setFormAddress(c.propertyAddress)
      if (!formTitle) setFormTitle(`${c.requestedService} — ${c.name}`)
    }
  }

  function addLineItem() {
    setFormLineItems((prev) => [
      ...prev,
      {
        id: `LI-${Date.now()}-${prev.length + 1}`,
        description: '',
        category: 'Materials',
        quantity: 1,
        unit: 'lot',
        unitPrice: 0,
      },
    ])
  }

  function updateLineItem(id: string, patch: Partial<QuotationLineItem>) {
    setFormLineItems((prev) => prev.map((li) => (li.id === id ? { ...li, ...patch } : li)))
  }

  function removeLineItem(id: string) {
    setFormLineItems((prev) => prev.filter((li) => li.id !== id))
  }

  function handleSaveQuotation(e: React.FormEvent) {
    e.preventDefault()
    const vErrors = validateQuotationForm({
      clientId: formClientId,
      projectTitle: formTitle,
      projectAddress: formAddress,
      dateIssued: formIssued,
      expirationDate: formExpiration,
      lineItems: formLineItems,
    })
    if (Object.keys(vErrors).length > 0) {
      setFormErrors(vErrors)
      return
    }

    const payload = {
      region: formRegion,
      clientId: formClientId,
      siteVisitId: formVisitId || undefined,
      projectTitle: formTitle.trim(),
      projectAddress: formAddress.trim(),
      dateIssued: formIssued,
      expirationDate: formExpiration,
      scopeOfWork: formScope.trim(),
      assumptions: formAssumptions.trim(),
      exclusions: formExclusions.trim(),
      estimatedTimeline: formTimeline.trim(),
      internalNotes: formInternalNotes.trim(),
      customerNotes: formCustomerNotes.trim(),
      lineItems: formLineItems.map((li) => ({
        ...li,
        description: li.description.trim(),
        unit: li.unit.trim() || 'unit',
      })),
      markupPercent: Number(formMarkup) || 0,
      discountType: formDiscountType,
      discountValue: Number(formDiscountValue) || 0,
      taxName: formTaxName.trim() || 'Sales Tax',
      taxRate: (Number(formTaxRatePct) || 0) / 100,
    }

    if (isCreatingNew) {
      const created = createQuotation({ ...payload, status: 'Draft' })
      setIsCreatingNew(false)
      setSelectedQuoteId(created.id)
      setMode('view')
      notify('Quotation created', `${created.id} saved as Draft.`, 'success')
    } else if (selectedQuote) {
      updateQuotation(selectedQuote.id, payload)
      setMode('view')
      notify('Quotation updated', `${selectedQuote.id} saved.`, 'success')
    }
  }

  const editorTotals = useMemo(
    () =>
      calculateQuotationTotals({
        lineItems: formLineItems,
        markupPercent: Number(formMarkup) || 0,
        discountType: formDiscountType,
        discountValue: Number(formDiscountValue) || 0,
        taxRate: (Number(formTaxRatePct) || 0) / 100,
      }),
    [formDiscountType, formDiscountValue, formLineItems, formMarkup, formTaxRatePct],
  )

  const filteredQuotes = useMemo(() => {
    const q = search.trim().toLowerCase()
    return filterByWorkspace(state.quotations, state.activeWorkspace).filter((quote) => {
      if (activeTab === 'review' && quote.status !== 'Internal review') return false
      if (activeTab === 'all' && statusFilter !== 'ALL' && quote.status !== statusFilter) {
        return false
      }
      if (!q) return true
      const clientName = state.clients.find((c) => c.id === quote.clientId)?.name ?? ''
      return (
        quote.id.toLowerCase().includes(q) ||
        quote.projectTitle.toLowerCase().includes(q) ||
        quote.projectAddress.toLowerCase().includes(q) ||
        clientName.toLowerCase().includes(q)
      )
    })
  }, [activeTab, search, state.activeWorkspace, state.clients, state.quotations, statusFilter])

  const reviewCount = useMemo(
    () =>
      filterByWorkspace(state.quotations, state.activeWorkspace).filter(
        (q) => q.status === 'Internal review',
      ).length,
    [state.activeWorkspace, state.quotations],
  )

  const getClient = (id: string) => state.clients.find((c) => c.id === id)

  const columns: TableColumn<Quotation>[] = [
    {
      key: 'id',
      header: 'Quote Ref',
      render: (q) => (
        <div className="flex items-center gap-1.5">
          <RegionBadge region={q.region} />
          <span className="font-mono-num text-xs font-bold text-[var(--spg-primary)]">{q.id}</span>
        </div>
      ),
    },
    {
      key: 'project',
      header: 'Project / Client',
      render: (q) => (
        <div>
          <div className="font-semibold text-[var(--spg-text-primary)]">{q.projectTitle}</div>
          <div className="text-xs text-[var(--spg-text-secondary)]">
            {getClient(q.clientId)?.name ?? q.clientId}
          </div>
        </div>
      ),
    },
    {
      key: 'dates',
      header: 'Issued / Expires',
      render: (q) => (
        <div className="text-xs font-mono-num">
          <div>{formatDateCA(q.dateIssued)}</div>
          <div className="text-[var(--spg-text-secondary)]">Exp {formatDateCA(q.expirationDate)}</div>
        </div>
      ),
    },
    {
      key: 'total',
      header: 'Est. Total (CAD)',
      align: 'right',
      render: (q) => {
        const t = calculateQuotationTotals(q)
        return (
          <div className="font-mono-num">
            <div className="font-semibold">{formatCAD(t.total)}</div>
            <div className="text-[11px] text-[var(--spg-text-secondary)]">
              Sub {formatCAD(t.subtotal)}
            </div>
          </div>
        )
      },
    },
    {
      key: 'status',
      header: 'Status',
      render: (q) => <StatusBadge status={q.status} />,
    },
  ]

  function handleConfirmActionModal(e: React.FormEvent) {
    e.preventDefault()
    if (!actionModal) return
    const { type, quote } = actionModal
    if (type === 'approve') {
      changeQuotationStatus(quote.id, 'Approved', actionActor, actionNote)
      notify('Quotation approved', `${quote.id} ready to mark Sent — simulated.`, 'success')
    } else if (type === 'return') {
      changeQuotationStatus(quote.id, 'Draft', actionActor, actionNote)
      notify('Returned to Draft', `${quote.id} unlocked for revision.`, 'info')
    } else if (type === 'accept') {
      changeQuotationStatus(quote.id, 'Accepted', 'Claire Tremblay (Demo)', actionNote)
      notify(
        'Customer acceptance recorded',
        `${quote.id} can now generate a Project Handover and Draft Invoice.`,
        'success',
      )
    } else if (type === 'decline') {
      changeQuotationStatus(quote.id, 'Declined', 'Claire Tremblay (Demo)', actionNote)
      notify('Quotation marked Declined', quote.id, 'warning')
    }
    setActionModal(null)
    setActionNote('')
  }

  function handleGenerateHandover(q: Quotation) {
    const existing = state.handovers.find((h) => h.quotationId === q.id)
    if (existing) {
      navigate(`/handover?handover=${existing.id}`)
      return
    }
    const created = convertQuotationToHandover(q.id)
    if (created) {
      notify('Project handover created', `${created.id} initialized from ${q.id}.`, 'success')
      navigate(`/handover?handover=${created.id}`)
    }
  }

  function handleGenerateInvoice(q: Quotation) {
    const created = convertQuotationToInvoice(q.id)
    if (created) {
      notify(
        'Illustrative draft invoice created',
        `${created.id} added to Financial Overview.`,
        'success',
      )
    }
  }

  function handleCreateFollowUpTask(q: Quotation) {
    const client = getClient(q.clientId)
    const t = createTask({
      region: q.region,
      title: `Follow up on quotation ${q.id} (${client?.name ?? q.clientId})`,
      description: `Check client status and next administrative steps for ${q.projectTitle}.`,
      category: 'Client follow-up',
      clientId: q.clientId,
      quotationId: q.id,
      assignedStaffId: client?.assignedStaffId ?? state.staff[0]?.id ?? '',
      priority: 'Medium',
      dueDate: addDaysISO(getTodayISO(), 3),
      status: 'Pending',
    })
    notify('Follow-up task added', t.title, 'success')
  }

  // Preview Mode Full-Width
  if (mode === 'preview' && selectedQuote) {
    return (
      <QuotationCustomerPreview
        quotation={selectedQuote}
        client={getClient(selectedQuote.clientId)}
        regionalConfig={state.regionalSettings[selectedQuote.region]}
        onClose={() => setMode('view')}
      />
    )
  }

  // Editor Mode (Create New or Edit Existing Draft)
  if (mode === 'edit' && (isCreatingNew || selectedQuote)) {
    return (
      <div>
        <PageHeader
          title={isCreatingNew ? 'Create Quotation' : `Edit Quotation ${selectedQuote?.id}`}
          subtitle="Build itemized estimate with internal markup and configurable regional tax. Internal cost figures stay separate from customer previews."
          actions={
            <button
              type="button"
              onClick={() => {
                setIsCreatingNew(false)
                setMode('view')
              }}
              className="px-3 py-1.5 text-xs font-medium border border-[var(--spg-border)] rounded-[4px] bg-white"
            >
              Cancel Editing
            </button>
          }
        />

        <form onSubmit={handleSaveQuotation} className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <div className="xl:col-span-8 space-y-4">
            {/* Project & Client Card */}
            <div className="bg-[var(--spg-surface)] border border-[var(--spg-border)] rounded-[6px] p-4 space-y-3">
              <h2 className="text-sm font-semibold text-[var(--spg-text-primary)] pb-2 border-b border-[var(--spg-border)]">
                1. Client &amp; Project Header
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Associated Client *</label>
                  <select
                    value={formClientId}
                    onChange={(e) => handleClientSelect(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px] bg-white"
                  >
                    <option value="">Select client...</option>
                    {state.clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        [{c.region}] {c.id} — {c.name}
                      </option>
                    ))}
                  </select>
                  {formErrors.clientId && (
                    <p className="text-xs text-[var(--spg-error)] mt-1">{formErrors.clientId}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1">Region &amp; Reference Prefix</label>
                  <select
                    value={formRegion}
                    disabled={!isCreatingNew}
                    onChange={(e) => handleRegionChange(e.target.value as RegionCode)}
                    className="w-full px-2.5 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px] bg-white disabled:bg-[#F8F9FA]"
                  >
                    <option value="OTT">Ottawa — Regional Operations (OTT-Q-...)</option>
                    <option value="WPG">Winnipeg — Headquarters (WPG-Q-...)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Project Title *</label>
                  <input
                    type="text"
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px]"
                  />
                  {formErrors.projectTitle && (
                    <p className="text-xs text-[var(--spg-error)] mt-1">{formErrors.projectTitle}</p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Project Address *</label>
                  <input
                    type="text"
                    value={formAddress}
                    onChange={(e) => setFormAddress(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px]"
                  />
                  {formErrors.projectAddress && (
                    <p className="text-xs text-[var(--spg-error)] mt-1">{formErrors.projectAddress}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Date Issued *</label>
                  <input
                    type="date"
                    value={formIssued}
                    onChange={(e) => setFormIssued(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Expiration Date *</label>
                  <input
                    type="date"
                    value={formExpiration}
                    onChange={(e) => setFormExpiration(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px]"
                  />
                  {formErrors.expirationDate && (
                    <p className="text-xs text-[var(--spg-error)] mt-1">
                      {formErrors.expirationDate}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Estimated Timeline</label>
                  <input
                    type="text"
                    value={formTimeline}
                    onChange={(e) => setFormTimeline(e.target.value)}
                    placeholder="e.g. 2–3 weeks"
                    className="w-full px-2.5 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px]"
                  />
                </div>
              </div>
            </div>

            {/* Editable Line-Item Table */}
            <div className="bg-[var(--spg-surface)] border border-[var(--spg-border)] rounded-[6px] p-4">
              <div className="flex items-center justify-between pb-2 mb-3 border-b border-[var(--spg-border)]">
                <h2 className="text-sm font-semibold text-[var(--spg-text-primary)]">
                  2. Direct Cost Line Items
                </h2>
                <button
                  type="button"
                  onClick={addLineItem}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-[#20262C] text-white rounded-[4px]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Line Item
                </button>
              </div>
              {formErrors.lineItems && (
                <p className="text-xs text-[var(--spg-error)] mb-2">{formErrors.lineItems}</p>
              )}

              <div className="space-y-2.5">
                {formLineItems.map((item) => (
                  <div
                    key={item.id}
                    className="grid grid-cols-12 gap-2 p-2.5 bg-[#F9FAFB] border border-[var(--spg-border)] rounded-[4px] items-end"
                  >
                    <div className="col-span-12 sm:col-span-4">
                      <label className="block text-[11px] font-medium text-[var(--spg-text-secondary)] mb-0.5">
                        Description
                      </label>
                      <input
                        type="text"
                        value={item.description}
                        onChange={(e) => updateLineItem(item.id, { description: e.target.value })}
                        placeholder="Item or labour description"
                        className="w-full px-2 py-1.5 text-xs bg-white border border-[var(--spg-border)] rounded-[4px]"
                      />
                    </div>
                    <div className="col-span-6 sm:col-span-2">
                      <label className="block text-[11px] font-medium text-[var(--spg-text-secondary)] mb-0.5">
                        Category
                      </label>
                      <select
                        value={item.category}
                        onChange={(e) =>
                          updateLineItem(item.id, {
                            category: e.target.value as LineItemCategory,
                          })
                        }
                        className="w-full px-2 py-1.5 text-xs bg-white border border-[var(--spg-border)] rounded-[4px]"
                      >
                        {LINE_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="col-span-3 sm:col-span-1">
                      <label className="block text-[11px] font-medium text-[var(--spg-text-secondary)] mb-0.5">
                        Qty
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={item.quantity}
                        onChange={(e) =>
                          updateLineItem(item.id, { quantity: Number(e.target.value) })
                        }
                        className="w-full px-2 py-1.5 text-xs font-mono-num bg-white border border-[var(--spg-border)] rounded-[4px]"
                      />
                    </div>
                    <div className="col-span-3 sm:col-span-1">
                      <label className="block text-[11px] font-medium text-[var(--spg-text-secondary)] mb-0.5">
                        Unit
                      </label>
                      <input
                        type="text"
                        value={item.unit}
                        onChange={(e) => updateLineItem(item.id, { unit: e.target.value })}
                        className="w-full px-2 py-1.5 text-xs bg-white border border-[var(--spg-border)] rounded-[4px]"
                      />
                    </div>
                    <div className="col-span-5 sm:col-span-2">
                      <label className="block text-[11px] font-medium text-[var(--spg-text-secondary)] mb-0.5">
                        Unit Cost (CAD)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={item.unitPrice}
                        onChange={(e) =>
                          updateLineItem(item.id, { unitPrice: Number(e.target.value) })
                        }
                        className="w-full px-2 py-1.5 text-xs font-mono-num bg-white border border-[var(--spg-border)] rounded-[4px]"
                      />
                    </div>
                    <div className="col-span-5 sm:col-span-1 text-right">
                      <div className="text-[10px] text-[var(--spg-text-secondary)]">Line Total</div>
                      <div className="text-xs font-mono-num font-bold py-1.5">
                        {formatCAD(calculateLineTotal(item))}
                      </div>
                    </div>
                    <div className="col-span-2 sm:col-span-1 flex justify-end">
                      <button
                        type="button"
                        onClick={() => removeLineItem(item.id)}
                        className="p-1.5 text-[var(--spg-text-secondary)] hover:text-[var(--spg-error)]"
                        title="Remove line item"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Scope & Notes */}
            <div className="bg-[var(--spg-surface)] border border-[var(--spg-border)] rounded-[6px] p-4 space-y-3">
              <h2 className="text-sm font-semibold text-[var(--spg-text-primary)] pb-2 border-b border-[var(--spg-border)]">
                3. Scope, Assumptions &amp; Notes
              </h2>
              <div>
                <label className="block text-xs font-medium mb-1">Scope of Work (Customer-Facing)</label>
                <textarea
                  rows={3}
                  value={formScope}
                  onChange={(e) => setFormScope(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Assumptions</label>
                  <textarea
                    rows={2}
                    value={formAssumptions}
                    onChange={(e) => setFormAssumptions(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Exclusions</label>
                  <textarea
                    rows={2}
                    value={formExclusions}
                    onChange={(e) => setFormExclusions(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Customer-Facing Notes
                  </label>
                  <textarea
                    rows={2}
                    value={formCustomerNotes}
                    onChange={(e) => setFormCustomerNotes(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Internal Notes (Hidden from Customer)
                  </label>
                  <textarea
                    rows={2}
                    value={formInternalNotes}
                    onChange={(e) => setFormInternalNotes(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-sm border border-[#FDE68A] bg-[#FEF3C7]/20 rounded-[4px]"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Pricing Controls & Financial Summary */}
          <div className="xl:col-span-4 space-y-4">
            <div className="bg-[var(--spg-surface)] border border-[var(--spg-border)] rounded-[6px] p-4 space-y-3">
              <h2 className="text-sm font-semibold text-[var(--spg-text-primary)] pb-2 border-b border-[var(--spg-border)]">
                Pricing, Markup &amp; Tax Config
              </h2>
              <div>
                <label className="block text-xs font-medium mb-1">
                  Internal Markup % (Applied to Direct Cost)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  value={formMarkup}
                  onChange={(e) => setFormMarkup(Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 text-sm font-mono-num border border-[var(--spg-border)] rounded-[4px]"
                />
                <p className="text-[11px] text-[var(--spg-text-secondary)] mt-1">
                  Markup is added to direct cost; effective gross margin is calculated separately below.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium mb-1">Discount Type</label>
                  <select
                    value={formDiscountType}
                    onChange={(e) => setFormDiscountType(e.target.value as DiscountType)}
                    className="w-full px-2 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px] bg-white"
                  >
                    <option value="fixed">Fixed ($ CAD)</option>
                    <option value="percent">Percent (%)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Discount Value</label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={formDiscountValue}
                    onChange={(e) => setFormDiscountValue(Number(e.target.value))}
                    className="w-full px-2 py-1.5 text-sm font-mono-num border border-[var(--spg-border)] rounded-[4px]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium mb-1">Tax Label</label>
                  <input
                    type="text"
                    value={formTaxName}
                    onChange={(e) => setFormTaxName(e.target.value)}
                    className="w-full px-2 py-1.5 text-xs border border-[var(--spg-border)] rounded-[4px]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Tax Rate (%)</label>
                  <input
                    type="number"
                    min={0}
                    step="0.1"
                    value={formTaxRatePct}
                    onChange={(e) => setFormTaxRatePct(Number(e.target.value))}
                    className="w-full px-2 py-1.5 text-sm font-mono-num border border-[var(--spg-border)] rounded-[4px]"
                  />
                </div>
              </div>
            </div>

            <FinancialSummary
              totals={editorTotals}
              markupPercent={Number(formMarkup) || 0}
              taxName={formTaxName}
              taxRate={(Number(formTaxRatePct) || 0) / 100}
              showInternalBreakdown
            />

            <div className="flex flex-col gap-2">
              <button
                type="submit"
                className="w-full py-2.5 text-sm font-semibold bg-[var(--spg-primary)] hover:bg-[var(--spg-primary-hover)] text-white rounded-[4px]"
              >
                {isCreatingNew ? 'Save Draft Quotation' : 'Save Quotation Changes'}
              </button>
            </div>
          </div>
        </form>
      </div>
    )
  }

  return (
    <div>
      <PageHeader
        title="Quotations & Management Review"
        subtitle="Prepare estimates, separate internal costs from customer-facing PDFs, and simulate HQ approval workflows."
        actions={
          <button
            type="button"
            onClick={() => startNewQuotation()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[var(--spg-primary)] hover:bg-[var(--spg-primary-hover)] text-white rounded-[4px]"
          >
            <Plus className="w-4 h-4" />
            New Quotation
          </button>
        }
      />

      {/* Tabs: Register vs Simulated HQ Management Review Queue */}
      <div className="flex items-center gap-2 mb-4 border-b border-[var(--spg-border)]">
        <button
          type="button"
          onClick={() => setActiveTab('all')}
          className={`px-3.5 py-2 text-xs font-semibold border-b-2 transition-colors ${
            activeTab === 'all'
              ? 'border-[var(--spg-primary)] text-[var(--spg-primary)]'
              : 'border-transparent text-[var(--spg-text-secondary)] hover:text-[var(--spg-text-primary)]'
          }`}
        >
          All Quotations
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('review')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border-b-2 transition-colors ${
            activeTab === 'review'
              ? 'border-[var(--spg-accent)] text-[var(--spg-accent-text)]'
              : 'border-transparent text-[var(--spg-text-secondary)] hover:text-[var(--spg-text-primary)]'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          HQ Management Review Queue
          {reviewCount > 0 && (
            <span className="px-1.5 py-0.5 text-[10px] font-mono-num rounded-[3px] bg-[var(--spg-accent-soft)] text-[var(--spg-accent-text)]">
              {reviewCount}
            </span>
          )}
        </button>
      </div>

      {activeTab === 'review' && (
        <div className="mb-4 p-3 rounded-[6px] bg-[#FEF3C7]/60 border border-[#FDE68A] text-xs text-[#78350F]">
          <strong>Conceptual Governance Workflow:</strong> This simulated review queue illustrates how regional quotations prepared in Ottawa could be reviewed and approved by Winnipeg HQ management before customer release.
        </div>
      )}

      <SearchFilterBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search quotations by reference, title, client, or address..."
        filters={
          activeTab === 'all' ? (
            <select
              aria-label="Filter quotations by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-white border border-[var(--spg-border)] rounded-[4px]"
            >
              <option value="ALL">All Statuses</option>
              {QUOTATION_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          ) : undefined
        }
        rightSlot={
          <span className="text-xs font-mono-num text-[var(--spg-text-secondary)]">
            {filteredQuotes.length} quotation{filteredQuotes.length === 1 ? '' : 's'}
          </span>
        }
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div className={selectedQuote ? 'xl:col-span-6' : 'xl:col-span-12'}>
          <DataTable
            columns={columns}
            rows={filteredQuotes}
            getRowKey={(q) => q.id}
            onRowClick={(q) => {
              setSelectedQuoteId(q.id)
              setMode('view')
            }}
            emptyState={
              <EmptyState
                icon={<FileSpreadsheet className="w-5 h-5" />}
                title={
                  activeTab === 'review'
                    ? 'No quotations awaiting HQ management review'
                    : 'No matching quotations'
                }
                description={
                  activeTab === 'review'
                    ? 'Submit a Draft quotation for review to see it appear in this queue.'
                    : 'Create a quotation from scratch or generate one from a completed site visit.'
                }
              />
            }
          />
        </div>

        {/* Quotation Detail & Lifecycle Control Panel */}
        {selectedQuote && (
          <div className="xl:col-span-6 bg-[var(--spg-surface)] border border-[var(--spg-border)] rounded-[6px] p-4 sm:p-5 space-y-4">
            {(() => {
              const client = getClient(selectedQuote.clientId)
              const totals = calculateQuotationTotals(selectedQuote)
              const linkedHandover = state.handovers.find(
                (h) => h.quotationId === selectedQuote.id,
              )

              return (
                <>
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 pb-3 border-b border-[var(--spg-border)]">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <RegionBadge region={selectedQuote.region} />
                        <span className="font-mono-num text-xs font-bold text-[var(--spg-primary)]">
                          {selectedQuote.id}
                        </span>
                        <StatusBadge status={selectedQuote.status} />
                      </div>
                      <h2 className="text-base font-bold text-[var(--spg-text-primary)] mt-1">
                        {selectedQuote.projectTitle}
                      </h2>
                      <p className="text-xs text-[var(--spg-text-secondary)]">
                        {client?.name ?? selectedQuote.clientId} • {selectedQuote.projectAddress}
                      </p>
                      {selectedQuote.siteVisitId && (
                        <button
                          type="button"
                          onClick={() => navigate(`/site-visits?visit=${selectedQuote.siteVisitId}`)}
                          className="text-[11px] font-mono-num text-[var(--spg-accent-text)] hover:underline mt-0.5"
                        >
                          Linked Site Visit: {selectedQuote.siteVisitId}
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      <button
                        type="button"
                        onClick={() => setMode('preview')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold border border-[var(--spg-border)] rounded-[4px] bg-white hover:bg-[#F8F9FA]"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Customer Preview
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const copy = duplicateQuotation(selectedQuote.id)
                          if (copy) {
                            setSelectedQuoteId(copy.id)
                            notify('Quotation duplicated', `Created draft ${copy.id}`, 'info')
                          }
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-[var(--spg-border)] rounded-[4px] bg-white hover:bg-[#F8F9FA]"
                        title="Duplicate quotation"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        Duplicate
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedQuoteId(null)}
                        className="px-2 py-1.5 text-xs text-[var(--spg-text-secondary)]"
                      >
                        Close
                      </button>
                    </div>
                  </div>

                  {/* Lifecycle Action Bar */}
                  <div className="p-3 rounded-[4px] bg-[#F8F9FA] border border-[var(--spg-border)] space-y-2">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--spg-text-secondary)]">
                      Lifecycle Actions
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {selectedQuote.status === 'Draft' && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              loadQuoteIntoEditor(selectedQuote)
                              setMode('edit')
                            }}
                            className="px-3 py-1.5 text-xs font-semibold border border-[var(--spg-border)] bg-white hover:bg-[#F1F5F9] rounded-[4px]"
                          >
                            Edit Draft &amp; Line Items
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              changeQuotationStatus(
                                selectedQuote.id,
                                'Internal review',
                                'Claire Tremblay (Demo)',
                                'Submitted to simulated HQ review queue.',
                              )
                              notify(
                                'Submitted for HQ review',
                                `${selectedQuote.id} is now in the review queue.`,
                                'success',
                              )
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[var(--spg-accent)] text-white rounded-[4px] hover:bg-[#B45309]"
                          >
                            <FileCheck2 className="w-3.5 h-3.5" />
                            Submit for HQ Review
                          </button>
                        </>
                      )}

                      {selectedQuote.status === 'Internal review' && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setActionActor('David Kowalski (Demo)')
                              setActionNote('')
                              setActionModal({ type: 'approve', quote: selectedQuote })
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[var(--spg-success)] text-white rounded-[4px]"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Simulate HQ Approval
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setActionActor('David Kowalski (Demo)')
                              setActionNote('')
                              setActionModal({ type: 'return', quote: selectedQuote })
                            }}
                            className="px-3 py-1.5 text-xs font-semibold border border-[var(--spg-border)] bg-white rounded-[4px]"
                          >
                            Return to Draft
                          </button>
                        </>
                      )}

                      {selectedQuote.status === 'Approved' && (
                        <button
                          type="button"
                          onClick={() => {
                            changeQuotationStatus(
                              selectedQuote.id,
                              'Sent — simulated',
                              'Claire Tremblay (Demo)',
                              'Marked sent for demonstration tracking (no external email transmitted).',
                            )
                            notify(
                              'Marked Sent — simulated',
                              'No external email sent; status updated for demonstration.',
                              'info',
                            )
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[var(--spg-primary)] text-white rounded-[4px]"
                        >
                          <Send className="w-3.5 h-3.5" />
                          Mark Sent (Simulated)
                        </button>
                      )}

                      {(selectedQuote.status === 'Sent — simulated' ||
                        selectedQuote.status === 'Awaiting response') && (
                        <>
                          {selectedQuote.status === 'Sent — simulated' && (
                            <button
                              type="button"
                              onClick={() => {
                                changeQuotationStatus(
                                  selectedQuote.id,
                                  'Awaiting response',
                                  'Claire Tremblay (Demo)',
                                )
                                notify('Updated to Awaiting response', selectedQuote.id, 'info')
                              }}
                              className="px-3 py-1.5 text-xs font-semibold border border-[var(--spg-border)] bg-white rounded-[4px]"
                            >
                              Move to Awaiting Response
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setActionNote('')
                              setActionModal({ type: 'accept', quote: selectedQuote })
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[var(--spg-success)] text-white rounded-[4px]"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Record Customer Accepted
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setActionNote('')
                              setActionModal({ type: 'decline', quote: selectedQuote })
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-[#FECACA] text-[var(--spg-error)] bg-[#FEE2E2]/40 rounded-[4px]"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Record Declined
                          </button>
                        </>
                      )}

                      {selectedQuote.status === 'Accepted' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleGenerateHandover(selectedQuote)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[var(--spg-primary)] text-white rounded-[4px]"
                          >
                            <HardHat className="w-3.5 h-3.5" />
                            {linkedHandover
                              ? `Open Handover (${linkedHandover.id})`
                              : 'Generate Project Handover'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleGenerateInvoice(selectedQuote)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-[var(--spg-border)] bg-white hover:bg-[#F8F9FA] rounded-[4px]"
                          >
                            <Receipt className="w-3.5 h-3.5" />
                            Generate Draft Invoice
                          </button>
                        </>
                      )}

                      {(selectedQuote.status === 'Declined' ||
                        selectedQuote.status === 'Expired') &&
                        canTransitionQuotation(selectedQuote.status, 'Draft') && (
                          <button
                            type="button"
                            onClick={() => {
                              changeQuotationStatus(
                                selectedQuote.id,
                                'Draft',
                                'Claire Tremblay (Demo)',
                                'Reopened as Draft for revision.',
                              )
                              notify('Reopened as Draft', selectedQuote.id, 'info')
                            }}
                            className="px-3 py-1.5 text-xs font-semibold border border-[var(--spg-border)] bg-white rounded-[4px]"
                          >
                            Reopen as Draft
                          </button>
                        )}

                      <button
                        type="button"
                        onClick={() => handleCreateFollowUpTask(selectedQuote)}
                        className="px-3 py-1.5 text-xs font-medium border border-[var(--spg-border)] bg-white hover:bg-[#F8F9FA] rounded-[4px]"
                      >
                        + Follow-Up Task
                      </button>
                    </div>
                  </div>

                  {/* Internal Cost Breakdown & Line Items */}
                  <FinancialSummary
                    totals={totals}
                    markupPercent={selectedQuote.markupPercent}
                    taxName={selectedQuote.taxName}
                    taxRate={selectedQuote.taxRate}
                    showInternalBreakdown
                  />

                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--spg-text-secondary)] mb-1.5">
                      Internal Line Items ({selectedQuote.lineItems.length})
                    </div>
                    <div className="border border-[var(--spg-border)] rounded-[4px] overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-[#F8F9FA] border-b border-[var(--spg-border)] text-[11px] text-[var(--spg-text-secondary)]">
                            <th className="py-1.5 px-2.5">Description</th>
                            <th className="py-1.5 px-2.5">Cat.</th>
                            <th className="py-1.5 px-2.5 text-right">Qty</th>
                            <th className="py-1.5 px-2.5 text-right">Unit Cost</th>
                            <th className="py-1.5 px-2.5 text-right">Line Cost</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--spg-border)]">
                          {selectedQuote.lineItems.map((li) => (
                            <tr key={li.id}>
                              <td className="py-1.5 px-2.5">{li.description}</td>
                              <td className="py-1.5 px-2.5 text-[var(--spg-text-secondary)]">
                                {li.category}
                              </td>
                              <td className="py-1.5 px-2.5 text-right font-mono-num">
                                {li.quantity} {li.unit}
                              </td>
                              <td className="py-1.5 px-2.5 text-right font-mono-num">
                                {formatCAD(li.unitPrice)}
                              </td>
                              <td className="py-1.5 px-2.5 text-right font-mono-num font-semibold">
                                {formatCAD(calculateLineTotal(li))}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {selectedQuote.internalNotes && (
                    <div className="p-2.5 rounded-[4px] bg-[#FEF3C7]/40 border border-[#FDE68A] text-xs">
                      <span className="font-semibold text-[#92400E]">Internal Notes: </span>
                      <span>{selectedQuote.internalNotes}</span>
                    </div>
                  )}

                  {/* Audit History */}
                  <div>
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--spg-text-secondary)] mb-1.5">
                      <History className="w-3.5 h-3.5" />
                      Quotation History
                    </div>
                    <div className="space-y-1.5 max-h-40 overflow-y-auto text-xs">
                      {selectedQuote.history.map((h) => (
                        <div
                          key={h.id}
                          className="p-2 rounded-[4px] bg-[#F8F9FA] border border-[var(--spg-border)]"
                        >
                          <div className="flex justify-between text-[11px] text-[var(--spg-text-secondary)]">
                            <span className="font-semibold text-[var(--spg-text-primary)]">
                              {h.action}
                            </span>
                            <span className="font-mono-num">{h.timestamp}</span>
                          </div>
                          <div className="text-[11px] text-[var(--spg-text-secondary)]">
                            By {h.actor}
                            {h.note ? ` — "${h.note}"` : ''}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )
            })()}
          </div>
        )}
      </div>

      {/* Simulated Approval / Customer Response Modal */}
      <Modal
        open={Boolean(actionModal)}
        title={
          actionModal?.type === 'approve'
            ? `Simulate HQ Approval — ${actionModal.quote.id}`
            : actionModal?.type === 'return'
              ? `Return Quotation to Draft — ${actionModal.quote.id}`
              : actionModal?.type === 'accept'
                ? `Record Customer Acceptance — ${actionModal?.quote.id}`
                : `Record Customer Decline — ${actionModal?.quote.id}`
        }
        subtitle="Simulated administrative decision recorded locally."
        onClose={() => setActionModal(null)}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleConfirmActionModal} className="space-y-3">
          {(actionModal?.type === 'approve' || actionModal?.type === 'return') && (
            <div>
              <label className="block text-xs font-medium mb-1">Simulated HQ Reviewer</label>
              <input
                type="text"
                value={actionActor}
                onChange={(e) => setActionActor(e.target.value)}
                className="w-full px-2.5 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px]"
              />
            </div>
          )}
          <div>
            <label className="block text-xs font-medium mb-1">Decision / Response Notes</label>
            <textarea
              rows={3}
              value={actionNote}
              onChange={(e) => setActionNote(e.target.value)}
              placeholder="Optional notes recorded in quotation history..."
              className="w-full px-2.5 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px]"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--spg-border)]">
            <button
              type="button"
              onClick={() => setActionModal(null)}
              className="px-3.5 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px] bg-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 text-sm font-semibold bg-[var(--spg-primary)] text-white rounded-[4px]"
            >
              Confirm
            </button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

