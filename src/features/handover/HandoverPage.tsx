import {
  CheckSquare,
  FileText,
  HardHat,
  Plus,
  Receipt,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { DataTable, type TableColumn } from '../../components/ui/DataTable'
import { EmptyState } from '../../components/ui/EmptyState'
import { Modal } from '../../components/ui/Modal'
import { PageHeader } from '../../components/ui/PageHeader'
import { RegionBadge, StatusBadge } from '../../components/ui/StatusBadge'
import { useAppState } from '../../state/appStore'
import { useToast } from '../../state/toastStore'
import type { HandoverStatus, ProjectHandover } from '../../types/domain'
import { calculateQuotationTotals } from '../../utils/calculations'
import { filterByWorkspace } from '../../utils/dashboardMetrics'
import { formatCAD, formatDateCA } from '../../utils/formatters'

const HANDOVER_STATUSES: HandoverStatus[] = [
  'Pending Setup',
  'Ready for Field Team',
  'Handed Over',
]

export function HandoverPage() {
  const {
    state,
    convertQuotationToHandover,
    convertQuotationToInvoice,
    updateHandover,
  } = useAppState()
  const { notify } = useToast()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const [selectedId, setSelectedId] = useState<string | null>(
    searchParams.get('handover'),
  )
  const [createOpen, setCreateOpen] = useState(false)
  const [pickedQuoteId, setPickedQuoteId] = useState('')
  const [newActionLabel, setNewActionLabel] = useState('')

  const visibleHandovers = useMemo(
    () => filterByWorkspace(state.handovers, state.activeWorkspace),
    [state.activeWorkspace, state.handovers],
  )

  const eligibleAcceptedQuotes = useMemo(() => {
    const existingQuoteIds = new Set(state.handovers.map((h) => h.quotationId))
    return filterByWorkspace(state.quotations, state.activeWorkspace).filter(
      (q) => q.status === 'Accepted' && !existingQuoteIds.has(q.id),
    )
  }, [state.activeWorkspace, state.handovers, state.quotations])

  const selected = useMemo(
    () => state.handovers.find((h) => h.id === selectedId) ?? visibleHandovers[0] ?? null,
    [selectedId, state.handovers, visibleHandovers],
  )

  const getClient = (id: string) => state.clients.find((c) => c.id === id)
  const getQuote = (id: string) => state.quotations.find((q) => q.id === id)

  const columns: TableColumn<ProjectHandover>[] = [
    {
      key: 'id',
      header: 'Project Ref',
      render: (h) => (
        <div className="flex items-center gap-1.5">
          <RegionBadge region={h.region} />
          <span className="font-mono-num text-xs font-bold">{h.id}</span>
        </div>
      ),
    },
    {
      key: 'project',
      header: 'Project / Client',
      render: (h) => (
        <div>
          <div className="font-semibold text-[var(--spg-text-primary)]">{h.projectTitle}</div>
          <div className="text-xs text-[var(--spg-text-secondary)]">
            {getClient(h.clientId)?.name ?? h.clientId}
          </div>
        </div>
      ),
    },
    {
      key: 'start',
      header: 'Expected Start',
      render: (h) => (
        <span className="font-mono-num text-xs">{formatDateCA(h.expectedStartDate)}</span>
      ),
    },
    {
      key: 'status',
      header: 'Handover Status',
      render: (h) => <StatusBadge status={h.handoverStatus} />,
    },
  ]

  function handleCreateFromQuote(e: React.FormEvent) {
    e.preventDefault()
    if (!pickedQuoteId) return
    const created = convertQuotationToHandover(pickedQuoteId)
    if (created) {
      setSelectedId(created.id)
      setCreateOpen(false)
      notify('Project handover created', `${created.id} ready for admin prep.`, 'success')
    }
  }

  function toggleAdminAction(handover: ProjectHandover, actionId: string) {
    const next = handover.outstandingAdminActions.map((a) =>
      a.id === actionId ? { ...a, completed: !a.completed } : a,
    )
    updateHandover(handover.id, { outstandingAdminActions: next })
  }

  function addAdminAction(handover: ProjectHandover) {
    if (!newActionLabel.trim()) return
    const next = [
      ...handover.outstandingAdminActions,
      { id: `HA-${Date.now()}`, label: newActionLabel.trim(), completed: false },
    ]
    updateHandover(handover.id, { outstandingAdminActions: next })
    setNewActionLabel('')
  }

  function toggleStaffAssignment(handover: ProjectHandover, staffId: string) {
    const exists = handover.assignedPersonnelIds.includes(staffId)
    const next = exists
      ? handover.assignedPersonnelIds.filter((id) => id !== staffId)
      : [...handover.assignedPersonnelIds, staffId]
    updateHandover(handover.id, { assignedPersonnelIds: next })
  }

  return (
    <div>
      <PageHeader
        title="Project Handover"
        subtitle="Administrative transition packets from accepted quotations to field execution."
        actions={
          <button
            type="button"
            onClick={() => {
              setPickedQuoteId(eligibleAcceptedQuotes[0]?.id ?? '')
              setCreateOpen(true)
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[var(--spg-primary)] hover:bg-[var(--spg-primary-hover)] text-white rounded-[4px]"
          >
            <Plus className="w-4 h-4" />
            Create Handover from Quote
          </button>
        }
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div className={selected ? 'xl:col-span-5' : 'xl:col-span-12'}>
          <DataTable
            columns={columns}
            rows={visibleHandovers}
            getRowKey={(h) => h.id}
            onRowClick={(h) => setSelectedId(h.id)}
            emptyState={
              <EmptyState
                icon={<HardHat className="w-5 h-5" />}
                title="No project handovers in this workspace"
                description="Accept a quotation to generate an administrative project handover packet."
              />
            }
          />
        </div>

        {selected && (
          <div className="xl:col-span-7 bg-[var(--spg-surface)] border border-[var(--spg-border)] rounded-[6px] p-4 sm:p-5 space-y-4">
            {(() => {
              const client = getClient(selected.clientId)
              const quote = getQuote(selected.quotationId)
              const linkedDocs = state.documents.filter(
                (d) => d.handoverId === selected.id || d.quotationId === selected.quotationId,
              )

              return (
                <>
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 pb-3 border-b border-[var(--spg-border)]">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <RegionBadge region={selected.region} />
                        <span className="font-mono-num text-xs font-bold">{selected.id}</span>
                        <StatusBadge status={selected.handoverStatus} />
                      </div>
                      <h2 className="text-base font-bold text-[var(--spg-text-primary)] mt-1">
                        {selected.projectTitle}
                      </h2>
                      <p className="text-xs text-[var(--spg-text-secondary)]">
                        Client: <strong>{client?.name ?? selected.clientId}</strong> ({client?.phone}) •{' '}
                        {selected.propertyAddress}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        aria-label="Handover status"
                        value={selected.handoverStatus}
                        onChange={(e) => {
                          const nextStatus = e.target.value as HandoverStatus
                          updateHandover(selected.id, { handoverStatus: nextStatus })
                          notify('Handover status updated', `${selected.id}: ${nextStatus}`, 'success')
                        }}
                        className="px-2.5 py-1.5 text-xs font-semibold border border-[var(--spg-border)] rounded-[4px] bg-white"
                      >
                        {HANDOVER_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Key References & Start Date */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pb-3 border-b border-[var(--spg-border)]">
                    <div>
                      <span className="text-[var(--spg-text-secondary)] block">Approved Quote</span>
                      <button
                        type="button"
                        onClick={() => navigate(`/quotations?quote=${selected.quotationId}`)}
                        className="font-mono-num font-bold text-[var(--spg-accent-text)] hover:underline"
                      >
                        {selected.quotationId}
                      </button>
                      {quote && (
                        <div className="font-mono-num text-[11px] text-[var(--spg-text-secondary)]">
                          {formatCAD(calculateQuotationTotals(quote).total)}
                        </div>
                      )}
                    </div>
                    <div>
                      <label className="text-[var(--spg-text-secondary)] block mb-1">
                        Expected Start Date
                      </label>
                      <input
                        type="date"
                        value={selected.expectedStartDate}
                        onChange={(e) =>
                          updateHandover(selected.id, { expectedStartDate: e.target.value })
                        }
                        className="px-2 py-1 text-xs font-mono-num border border-[var(--spg-border)] rounded-[4px]"
                      />
                    </div>
                    <div className="flex items-end">
                      {quote && quote.status === 'Accepted' && (
                        <button
                          type="button"
                          onClick={() => {
                            const inv = convertQuotationToInvoice(quote.id)
                            if (inv) {
                              notify(
                                'Illustrative draft invoice generated',
                                `${inv.id} created in Financial Overview.`,
                                'success',
                              )
                            }
                          }}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold border border-[var(--spg-border)] rounded-[4px] bg-white hover:bg-[#F8F9FA]"
                        >
                          <Receipt className="w-3.5 h-3.5" />
                          Generate Draft Invoice
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Scope & Site Assessment Notes */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div className="p-3 rounded-[4px] bg-[#F9FAFB] border border-[var(--spg-border)]">
                      <div className="font-semibold uppercase tracking-wider text-[11px] text-[var(--spg-text-secondary)] mb-1">
                        Agreed Scope of Work
                      </div>
                      <p className="whitespace-pre-line leading-relaxed">
                        {selected.agreedScopeOfWork}
                      </p>
                    </div>
                    <div className="p-3 rounded-[4px] bg-[#F9FAFB] border border-[var(--spg-border)]">
                      <div className="font-semibold uppercase tracking-wider text-[11px] text-[var(--spg-text-secondary)] mb-1">
                        Site Assessment &amp; Access Notes
                      </div>
                      <p className="whitespace-pre-line leading-relaxed">
                        {selected.siteAssessmentNotes}
                      </p>
                      <div className="mt-2 pt-2 border-t border-[var(--spg-border)]">
                        <span className="font-semibold text-[var(--spg-accent-text)]">
                          Special Requirements:{' '}
                        </span>
                        <span>{selected.specialCustomerRequirements}</span>
                      </div>
                    </div>
                  </div>

                  {/* Assigned Personnel */}
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--spg-text-secondary)] mb-1.5">
                      Assigned Personnel
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {state.staff.map((st) => {
                        const assigned = selected.assignedPersonnelIds.includes(st.id)
                        return (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => toggleStaffAssignment(selected, st.id)}
                            className={`px-2.5 py-1 text-xs rounded-[4px] border transition-colors ${
                              assigned
                                ? 'bg-[#20262C] text-white border-[#20262C]'
                                : 'bg-white text-[var(--spg-text-secondary)] border-[var(--spg-border)]'
                            }`}
                          >
                            {st.name} ({st.region})
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  {/* Outstanding Administrative Actions */}
                  <div>
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--spg-text-secondary)] mb-2">
                      <CheckSquare className="w-3.5 h-3.5" />
                      Administrative Handover Checklist
                    </div>
                    <div className="space-y-1.5 mb-2.5">
                      {selected.outstandingAdminActions.map((act) => (
                        <label
                          key={act.id}
                          className="flex items-center gap-2.5 p-2 rounded-[4px] border border-[var(--spg-border)] bg-[#F9FAFB] cursor-pointer text-xs"
                        >
                          <input
                            type="checkbox"
                            checked={act.completed}
                            onChange={() => toggleAdminAction(selected, act.id)}
                            className="w-4 h-4 accent-[#15803D]"
                          />
                          <span
                            className={
                              act.completed
                                ? 'line-through text-[var(--spg-text-secondary)]'
                                : 'text-[var(--spg-text-primary)]'
                            }
                          >
                            {act.label}
                          </span>
                        </label>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={newActionLabel}
                        onChange={(e) => setNewActionLabel(e.target.value)}
                        placeholder="Add administrative handover action..."
                        className="flex-1 px-2.5 py-1.5 text-xs border border-[var(--spg-border)] rounded-[4px]"
                      />
                      <button
                        type="button"
                        onClick={() => addAdminAction(selected)}
                        className="px-3 py-1.5 text-xs font-semibold bg-[var(--spg-secondary)] text-white rounded-[4px]"
                      >
                        Add Action
                      </button>
                    </div>
                  </div>

                  {/* Linked Documents */}
                  <div className="pt-2 border-t border-[var(--spg-border)]">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--spg-text-secondary)]">
                        <FileText className="w-3.5 h-3.5" />
                        Linked Documentation ({linkedDocs.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => navigate('/documents')}
                        className="text-xs text-[var(--spg-accent-text)] hover:underline"
                      >
                        Open Register
                      </button>
                    </div>
                    {linkedDocs.length === 0 ? (
                      <p className="text-xs text-[var(--spg-text-muted)]">
                        No documents linked yet.
                      </p>
                    ) : (
                      <div className="space-y-1">
                        {linkedDocs.map((doc) => (
                          <div
                            key={doc.id}
                            className="text-xs px-2.5 py-1.5 rounded-[4px] border border-[var(--spg-border)] flex items-center justify-between"
                          >
                            <span>
                              <strong className="font-mono-num">{doc.id}</strong> — {doc.title}
                            </span>
                            <StatusBadge status={doc.status} />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )
            })()}
          </div>
        )}
      </div>

      {/* Create Handover Modal */}
      <Modal
        open={createOpen}
        title="Generate Project Handover"
        subtitle="Select an Accepted quotation without an existing handover record."
        onClose={() => setCreateOpen(false)}
        maxWidthClass="max-w-md"
      >
        {eligibleAcceptedQuotes.length === 0 ? (
          <div className="text-xs text-[var(--spg-text-secondary)] space-y-3">
            <p>
              All Accepted quotations in the active workspace already have handover records. Mark another quotation as Accepted in the Quotations module to generate a new handover.
            </p>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="px-3.5 py-1.5 text-xs border border-[var(--spg-border)] rounded-[4px]"
              >
                Close
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleCreateFromQuote} className="space-y-3">
            <div>
              <label className="block text-xs font-medium mb-1">Accepted Quotation *</label>
              <select
                value={pickedQuoteId}
                onChange={(e) => setPickedQuoteId(e.target.value)}
                className="w-full px-2.5 py-2 text-sm border border-[var(--spg-border)] rounded-[4px] bg-white"
              >
                {eligibleAcceptedQuotes.map((q) => (
                  <option key={q.id} value={q.id}>
                    {q.id} — {q.projectTitle}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--spg-border)]">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="px-3.5 py-1.5 text-xs border border-[var(--spg-border)] rounded-[4px]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 text-xs font-semibold bg-[var(--spg-primary)] text-white rounded-[4px]"
              >
                Generate Handover
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  )
}

