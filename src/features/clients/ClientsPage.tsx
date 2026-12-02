import {
  Archive,
  Calendar,
  FileSpreadsheet,
  Mail,
  MapPin,
  MessageSquarePlus,
  Pencil,
  Phone,
  Plus,
  RotateCcw,
  Users,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { DataTable, type TableColumn } from '../../components/ui/DataTable'
import { EmptyState } from '../../components/ui/EmptyState'
import { ConfirmDialog, Modal } from '../../components/ui/Modal'
import { PageHeader } from '../../components/ui/PageHeader'
import { SearchFilterBar } from '../../components/ui/SearchFilterBar'
import { RegionBadge, StatusBadge } from '../../components/ui/StatusBadge'
import { useAppState } from '../../state/appStore'
import { useToast } from '../../state/toastStore'
import type {
  Client,
  ClientStatus,
  InquirySource,
  PreferredContact,
  RegionCode,
} from '../../types/domain'
import { calculateQuotationTotals } from '../../utils/calculations'
import { filterByWorkspace } from '../../utils/dashboardMetrics'
import { formatCAD, formatDateCA, getTodayISO } from '../../utils/formatters'
import { validateClientForm, type ValidationErrors } from '../../utils/validation'

const CLIENT_STATUSES: ClientStatus[] = [
  'New inquiry',
  'Contacted',
  'Site visit scheduled',
  'Quotation in preparation',
  'Quotation submitted',
  'Accepted',
  'Declined',
  'Closed',
]

const INQUIRY_SOURCES: InquirySource[] = [
  'Website',
  'Referral',
  'Phone Inquiry',
  'Repeat Client',
  'Commercial Lead',
]

const PREFERRED_CONTACTS: PreferredContact[] = ['Email', 'Phone', 'Either']

const SERVICE_PRESETS = [
  'Interior renovation',
  'Basement finishing',
  'Drywall repair',
  'Deck installation',
  'Flooring replacement',
  'Property maintenance',
]

export function ClientsPage() {
  const {
    state,
    defaultRegionForCreate,
    createClient,
    updateClient,
    archiveClient,
    addClientCommunication,
  } = useAppState()
  const { notify } = useToast()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('ALL')
  const [showArchived, setShowArchived] = useState(false)

  const [selectedClientId, setSelectedClientId] = useState<string | null>(
    searchParams.get('client'),
  )
  const [formOpen, setFormOpen] = useState(false)
  const [editingClient, setEditingClient] = useState<Client | null>(null)
  const [archiveTarget, setArchiveTarget] = useState<Client | null>(null)

  // Form state
  const [region, setRegion] = useState<RegionCode>(defaultRegionForCreate)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [propertyAddress, setPropertyAddress] = useState('')
  const [preferredContact, setPreferredContact] = useState<PreferredContact>('Email')
  const [inquirySource, setInquirySource] = useState<InquirySource>('Website')
  const [requestedService, setRequestedService] = useState('Interior renovation')
  const [assignedStaffId, setAssignedStaffId] = useState('')
  const [followUpDate, setFollowUpDate] = useState('')
  const [status, setStatus] = useState<ClientStatus>('New inquiry')
  const [internalNotes, setInternalNotes] = useState('')
  const [errors, setErrors] = useState<ValidationErrors>({})

  // Communication log state
  const [commChannel, setCommChannel] = useState<'Phone' | 'Email' | 'In-Person'>('Phone')
  const [commDirection, setCommDirection] = useState<'Inbound' | 'Outbound'>('Outbound')
  const [commSummary, setCommSummary] = useState('')

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      openCreateModal()
      const next = new URLSearchParams(searchParams)
      next.delete('new')
      setSearchParams(next, { replace: true })
    }
  }, [searchParams]) // eslint-disable-line react-hooks/exhaustive-deps

  function openCreateModal() {
    const defaultStaff =
      state.staff.find((s) => s.region === defaultRegionForCreate)?.id ??
      state.staff[0]?.id ??
      ''
    setEditingClient(null)
    setRegion(defaultRegionForCreate)
    setName('')
    setPhone('')
    setEmail('')
    setPropertyAddress('')
    setPreferredContact('Email')
    setInquirySource('Website')
    setRequestedService('Interior renovation')
    setAssignedStaffId(defaultStaff)
    setFollowUpDate('')
    setStatus('New inquiry')
    setInternalNotes('')
    setErrors({})
    setFormOpen(true)
  }

  function openEditModal(client: Client) {
    setEditingClient(client)
    setRegion(client.region)
    setName(client.name)
    setPhone(client.phone)
    setEmail(client.email)
    setPropertyAddress(client.propertyAddress)
    setPreferredContact(client.preferredContact)
    setInquirySource(client.inquirySource)
    setRequestedService(client.requestedService)
    setAssignedStaffId(client.assignedStaffId)
    setFollowUpDate(client.followUpDate ?? '')
    setStatus(client.status)
    setInternalNotes(client.internalNotes)
    setErrors({})
    setFormOpen(true)
  }

  function handleSaveClient(e: React.FormEvent) {
    e.preventDefault()
    const validation = validateClientForm({
      name,
      phone,
      email,
      propertyAddress,
      requestedService,
    })
    if (Object.keys(validation).length > 0) {
      setErrors(validation)
      return
    }

    if (editingClient) {
      updateClient(editingClient.id, {
        region,
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim(),
        propertyAddress: propertyAddress.trim(),
        preferredContact,
        inquirySource,
        requestedService: requestedService.trim(),
        assignedStaffId,
        followUpDate: followUpDate || undefined,
        status,
        internalNotes: internalNotes.trim(),
      })
      notify('Client record updated', `${editingClient.id} — ${name.trim()}`, 'success')
    } else {
      const created = createClient({
        region,
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim(),
        propertyAddress: propertyAddress.trim(),
        preferredContact,
        inquirySource,
        requestedService: requestedService.trim(),
        assignedStaffId,
        followUpDate: followUpDate || undefined,
        status,
        internalNotes: internalNotes.trim(),
      })
      setSelectedClientId(created.id)
      notify('Client inquiry created', `${created.id} — ${created.name}`, 'success')
    }
    setFormOpen(false)
  }

  const filteredClients = useMemo(() => {
    const q = search.trim().toLowerCase()
    return filterByWorkspace(state.clients, state.activeWorkspace).filter((c) => {
      if (!showArchived && c.archived) return false
      if (statusFilter !== 'ALL' && c.status !== statusFilter) return false
      if (!q) return true
      return (
        c.id.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        c.propertyAddress.toLowerCase().includes(q) ||
        c.requestedService.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q)
      )
    })
  }, [search, showArchived, state.activeWorkspace, state.clients, statusFilter])

  const selectedClient = useMemo(
    () => state.clients.find((c) => c.id === selectedClientId) ?? null,
    [selectedClientId, state.clients],
  )

  const getStaffName = (id: string) => state.staff.find((s) => s.id === id)?.name ?? 'Unassigned'

  const columns: TableColumn<Client>[] = [
    {
      key: 'id',
      header: 'Client ID',
      render: (c) => (
        <div className="flex items-center gap-1.5">
          <RegionBadge region={c.region} />
          <span className="font-mono-num text-xs font-semibold text-[var(--spg-primary)]">
            {c.id}
          </span>
        </div>
      ),
    },
    {
      key: 'name',
      header: 'Client / Property',
      render: (c) => (
        <div>
          <div className="font-semibold text-[var(--spg-text-primary)]">{c.name}</div>
          <div className="text-xs text-[var(--spg-text-secondary)]">{c.propertyAddress}</div>
        </div>
      ),
    },
    {
      key: 'service',
      header: 'Requested Service',
      render: (c) => (
        <div>
          <div className="text-xs font-medium">{c.requestedService}</div>
          <div className="text-[11px] text-[var(--spg-text-secondary)]">
            Source: {c.inquirySource}
          </div>
        </div>
      ),
    },
    {
      key: 'contact',
      header: 'Contact',
      render: (c) => (
        <div className="text-xs">
          <div className="font-mono-num">{c.phone || '—'}</div>
          <div className="text-[var(--spg-text-secondary)] truncate max-w-[180px]">
            {c.email || '—'}
          </div>
        </div>
      ),
    },
    {
      key: 'followUp',
      header: 'Follow-Up',
      render: (c) => (
        <span className="text-xs font-mono-num text-[var(--spg-text-secondary)]">
          {formatDateCA(c.followUpDate)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (c) => <StatusBadge status={c.status} />,
    },
  ]

  const clientVisits = selectedClient
    ? state.siteVisits.filter((v) => v.clientId === selectedClient.id)
    : []
  const clientQuotes = selectedClient
    ? state.quotations.filter((q) => q.clientId === selectedClient.id)
    : []
  const clientTasks = selectedClient
    ? state.tasks.filter((t) => t.clientId === selectedClient.id && t.status !== 'Completed')
    : []

  function handleAddCommunication(e: React.FormEvent) {
    e.preventDefault()
    if (!selectedClient || !commSummary.trim()) return
    addClientCommunication(selectedClient.id, {
      date: getTodayISO(),
      channel: commChannel,
      direction: commDirection,
      summary: commSummary.trim(),
      recordedBy: 'Claire Tremblay (Demo)',
    })
    setCommSummary('')
    notify('Communication logged', `${commChannel} note saved to ${selectedClient.id}.`, 'success')
  }

  return (
    <div>
      <PageHeader
        title="Clients & Inquiries"
        subtitle="Manage prospective and active residential/commercial client records, inquiry details, and communication logs."
        actions={
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[var(--spg-primary)] hover:bg-[var(--spg-primary-hover)] text-white rounded-[4px]"
          >
            <Plus className="w-4 h-4" />
            New Client Inquiry
          </button>
        }
      />

      <SearchFilterBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search by ID, client name, address, phone, or service..."
        filters={
          <>
            <select
              aria-label="Filter by client status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-white border border-[var(--spg-border)] rounded-[4px]"
            >
              <option value="ALL">All Statuses</option>
              {CLIENT_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
            <label className="inline-flex items-center gap-1.5 text-xs text-[var(--spg-text-secondary)] px-2 cursor-pointer">
              <input
                type="checkbox"
                checked={showArchived}
                onChange={(e) => setShowArchived(e.target.checked)}
                className="accent-[#20262C]"
              />
              Show archived
            </label>
          </>
        }
        rightSlot={
          <span className="text-xs font-mono-num text-[var(--spg-text-secondary)]">
            {filteredClients.length} record{filteredClients.length === 1 ? '' : 's'}
          </span>
        }
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div className={selectedClient ? 'xl:col-span-7' : 'xl:col-span-12'}>
          <DataTable
            columns={columns}
            rows={filteredClients}
            getRowKey={(c) => c.id}
            onRowClick={(c) => setSelectedClientId(c.id)}
            emptyState={
              <EmptyState
                icon={<Users className="w-5 h-5" />}
                title="No matching client records"
                description="Adjust your search or regional workspace filter, or log a new client inquiry."
                action={
                  <button
                    type="button"
                    onClick={openCreateModal}
                    className="px-3.5 py-1.5 text-xs font-semibold bg-[var(--spg-primary)] text-white rounded-[4px]"
                  >
                    New Client Inquiry
                  </button>
                }
              />
            }
          />
        </div>

        {/* Client Profile Panel */}
        {selectedClient && (
          <div className="xl:col-span-5 bg-[var(--spg-surface)] border border-[var(--spg-border)] rounded-[6px] p-4">
            <div className="flex items-start justify-between gap-2 pb-3 border-b border-[var(--spg-border)]">
              <div>
                <div className="flex items-center gap-2">
                  <RegionBadge region={selectedClient.region} />
                  <span className="font-mono-num text-xs font-semibold text-[var(--spg-text-secondary)]">
                    {selectedClient.id}
                  </span>
                  <StatusBadge status={selectedClient.status} />
                </div>
                <h2 className="text-base font-bold text-[var(--spg-text-primary)] mt-1">
                  {selectedClient.name}
                </h2>
                <p className="text-xs text-[var(--spg-text-secondary)]">
                  Created {formatDateCA(selectedClient.createdAt)} • Assigned:{' '}
                  {getStaffName(selectedClient.assignedStaffId)}
                </p>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => openEditModal(selectedClient)}
                  className="p-1.5 border border-[var(--spg-border)] rounded-[4px] hover:bg-[#F8F9FA]"
                  title="Edit client"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setArchiveTarget(selectedClient)}
                  className="p-1.5 border border-[var(--spg-border)] rounded-[4px] hover:bg-[#F8F9FA]"
                  title={selectedClient.archived ? 'Restore client' : 'Archive client'}
                >
                  {selectedClient.archived ? (
                    <RotateCcw className="w-3.5 h-3.5" />
                  ) : (
                    <Archive className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>

            {/* Contact & Property Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 py-3 border-b border-[var(--spg-border)] text-xs">
              <div className="flex items-center gap-2">
                <Phone className="w-3.5 h-3.5 text-[var(--spg-text-secondary)] shrink-0" />
                <span className="font-mono-num">{selectedClient.phone || '—'}</span>
              </div>
              <div className="flex items-center gap-2 min-w-0">
                <Mail className="w-3.5 h-3.5 text-[var(--spg-text-secondary)] shrink-0" />
                <span className="truncate">{selectedClient.email || '—'}</span>
              </div>
              <div className="sm:col-span-2 flex items-start gap-2">
                <MapPin className="w-3.5 h-3.5 text-[var(--spg-text-secondary)] shrink-0 mt-0.5" />
                <span>{selectedClient.propertyAddress}</span>
              </div>
              <div>
                <span className="text-[var(--spg-text-secondary)]">Requested Service: </span>
                <strong className="text-[var(--spg-text-primary)]">
                  {selectedClient.requestedService}
                </strong>
              </div>
              <div>
                <span className="text-[var(--spg-text-secondary)]">Preferred Contact: </span>
                <strong>{selectedClient.preferredContact}</strong>
              </div>
              <div>
                <span className="text-[var(--spg-text-secondary)]">Follow-Up Date: </span>
                <strong className="font-mono-num">
                  {formatDateCA(selectedClient.followUpDate)}
                </strong>
              </div>
              <div>
                <span className="text-[var(--spg-text-secondary)]">Source: </span>
                <strong>{selectedClient.inquirySource}</strong>
              </div>
            </div>

            {selectedClient.internalNotes && (
              <div className="py-3 border-b border-[var(--spg-border)]">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--spg-text-secondary)] mb-1">
                  Internal Notes
                </div>
                <p className="text-xs text-[var(--spg-text-primary)] leading-relaxed">
                  {selectedClient.internalNotes}
                </p>
              </div>
            )}

            {/* Quick Workflow Actions */}
            <div className="py-3 border-b border-[var(--spg-border)] flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => navigate(`/site-visits?new=1&clientId=${selectedClient.id}`)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold bg-[#20262C] text-white rounded-[4px] hover:bg-[#2C343C]"
              >
                <Calendar className="w-3.5 h-3.5" />
                Schedule Site Visit
              </button>
              <button
                type="button"
                onClick={() => navigate(`/quotations?new=1&clientId=${selectedClient.id}`)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold border border-[var(--spg-border)] bg-white hover:bg-[#F8F9FA] rounded-[4px]"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                New Quotation
              </button>
              <button
                type="button"
                onClick={() => setSelectedClientId(null)}
                className="ml-auto text-xs text-[var(--spg-text-secondary)] hover:text-[var(--spg-text-primary)]"
              >
                Close
              </button>
            </div>

            {/* Linked Records */}
            <div className="py-3 border-b border-[var(--spg-border)] space-y-2.5 text-xs">
              <div>
                <div className="font-semibold text-[var(--spg-text-secondary)] uppercase tracking-wider text-[11px] mb-1">
                  Site Visits ({clientVisits.length})
                </div>
                {clientVisits.length === 0 ? (
                  <p className="text-[var(--spg-text-muted)]">No site visits logged yet.</p>
                ) : (
                  <div className="space-y-1">
                    {clientVisits.map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => navigate(`/site-visits?visit=${v.id}`)}
                        className="w-full text-left px-2.5 py-1.5 rounded-[4px] border border-[var(--spg-border)] hover:bg-[#F9FAFB] flex items-center justify-between gap-2"
                      >
                        <span className="font-mono-num font-medium">
                          {v.id} • {formatDateCA(v.scheduledDate)}
                        </span>
                        <StatusBadge status={v.status} />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <div className="font-semibold text-[var(--spg-text-secondary)] uppercase tracking-wider text-[11px] mb-1">
                  Quotations ({clientQuotes.length})
                </div>
                {clientQuotes.length === 0 ? (
                  <p className="text-[var(--spg-text-muted)]">No quotations created yet.</p>
                ) : (
                  <div className="space-y-1">
                    {clientQuotes.map((q) => (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => navigate(`/quotations?quote=${q.id}`)}
                        className="w-full text-left px-2.5 py-1.5 rounded-[4px] border border-[var(--spg-border)] hover:bg-[#F9FAFB] flex items-center justify-between gap-2"
                      >
                        <span className="font-mono-num font-medium">
                          {q.id} • {formatCAD(calculateQuotationTotals(q).total)}
                        </span>
                        <StatusBadge status={q.status} />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {clientTasks.length > 0 && (
                <div>
                  <div className="font-semibold text-[var(--spg-text-secondary)] uppercase tracking-wider text-[11px] mb-1">
                    Outstanding Admin Actions ({clientTasks.length})
                  </div>
                  <ul className="space-y-1">
                    {clientTasks.map((t) => (
                      <li
                        key={t.id}
                        className="px-2.5 py-1.5 rounded-[4px] bg-[#FEF3C7]/40 border border-[#FDE68A] flex items-center justify-between gap-2"
                      >
                        <span className="truncate">{t.title}</span>
                        <span className="font-mono-num text-[11px] shrink-0">
                          Due {formatDateCA(t.dueDate)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* Simulated Communication Log */}
            <div className="pt-3">
              <div className="font-semibold text-[var(--spg-text-secondary)] uppercase tracking-wider text-[11px] mb-2">
                Communication History (Simulated Log)
              </div>
              <form onSubmit={handleAddCommunication} className="space-y-2 mb-3">
                <div className="flex gap-2">
                  <select
                    value={commChannel}
                    onChange={(e) =>
                      setCommChannel(e.target.value as 'Phone' | 'Email' | 'In-Person')
                    }
                    className="px-2 py-1 text-xs border border-[var(--spg-border)] rounded-[4px] bg-white"
                  >
                    <option value="Phone">Phone</option>
                    <option value="Email">Email</option>
                    <option value="In-Person">In-Person</option>
                  </select>
                  <select
                    value={commDirection}
                    onChange={(e) => setCommDirection(e.target.value as 'Inbound' | 'Outbound')}
                    className="px-2 py-1 text-xs border border-[var(--spg-border)] rounded-[4px] bg-white"
                  >
                    <option value="Outbound">Outbound</option>
                    <option value="Inbound">Inbound</option>
                  </select>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={commSummary}
                    onChange={(e) => setCommSummary(e.target.value)}
                    placeholder="Record call/email summary (no actual messages sent)..."
                    className="flex-1 px-2.5 py-1.5 text-xs border border-[var(--spg-border)] rounded-[4px]"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold bg-[var(--spg-secondary)] text-white rounded-[4px]"
                  >
                    <MessageSquarePlus className="w-3.5 h-3.5" />
                    Log
                  </button>
                </div>
              </form>

              {selectedClient.communications.length === 0 ? (
                <p className="text-xs text-[var(--spg-text-muted)]">No communication entries recorded.</p>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {selectedClient.communications.map((entry) => (
                    <div
                      key={entry.id}
                      className="text-xs p-2 rounded-[4px] bg-[#F8F9FA] border border-[var(--spg-border)]"
                    >
                      <div className="flex items-center justify-between text-[11px] text-[var(--spg-text-secondary)]">
                        <span className="font-semibold">
                          {entry.channel} ({entry.direction})
                        </span>
                        <span className="font-mono-num">{formatDateCA(entry.date)}</span>
                      </div>
                      <p className="mt-1 text-[var(--spg-text-primary)]">{entry.summary}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Add/Edit Client Modal */}
      <Modal
        open={formOpen}
        title={editingClient ? `Edit Client ${editingClient.id}` : 'New Client Inquiry'}
        subtitle="Fictional demonstration record stored in local browser storage."
        onClose={() => setFormOpen(false)}
      >
        <form onSubmit={handleSaveClient} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Region *</label>
              <select
                value={region}
                onChange={(e) => setRegion(e.target.value as RegionCode)}
                className="w-full px-2.5 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px] bg-white"
              >
                <option value="OTT">Ottawa — Regional Operations</option>
                <option value="WPG">Winnipeg — Headquarters</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Client Status *</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ClientStatus)}
                className="w-full px-2.5 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px] bg-white"
              >
                {CLIENT_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Full Name or Business Name *</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Rideau Oak Residence or Carleton Commercial Ltd."
              className="w-full px-2.5 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px]"
            />
            {errors.name && <p className="text-xs text-[var(--spg-error)] mt-1">{errors.name}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Telephone</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="613-555-0199"
                className="w-full px-2.5 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px]"
              />
              {errors.phone && (
                <p className="text-xs text-[var(--spg-error)] mt-1">{errors.phone}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Email Address</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="client@example.ca"
                className="w-full px-2.5 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px]"
              />
              {errors.email && (
                <p className="text-xs text-[var(--spg-error)] mt-1">{errors.email}</p>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Property Address *</label>
            <input
              type="text"
              value={propertyAddress}
              onChange={(e) => setPropertyAddress(e.target.value)}
              placeholder="123 Elgin Street, Ottawa, ON"
              className="w-full px-2.5 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px]"
            />
            {errors.propertyAddress && (
              <p className="text-xs text-[var(--spg-error)] mt-1">{errors.propertyAddress}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Requested Service *</label>
              <input
                type="text"
                list="service-presets"
                value={requestedService}
                onChange={(e) => setRequestedService(e.target.value)}
                className="w-full px-2.5 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px]"
              />
              <datalist id="service-presets">
                {SERVICE_PRESETS.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
              {errors.requestedService && (
                <p className="text-xs text-[var(--spg-error)] mt-1">{errors.requestedService}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Inquiry Source</label>
              <select
                value={inquirySource}
                onChange={(e) => setInquirySource(e.target.value as InquirySource)}
                className="w-full px-2.5 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px] bg-white"
              >
                {INQUIRY_SOURCES.map((src) => (
                  <option key={src} value={src}>
                    {src}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Preferred Contact</label>
              <select
                value={preferredContact}
                onChange={(e) => setPreferredContact(e.target.value as PreferredContact)}
                className="w-full px-2.5 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px] bg-white"
              >
                {PREFERRED_CONTACTS.map((pc) => (
                  <option key={pc} value={pc}>
                    {pc}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Assigned Staff</label>
              <select
                value={assignedStaffId}
                onChange={(e) => setAssignedStaffId(e.target.value)}
                className="w-full px-2.5 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px] bg-white"
              >
                {state.staff.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name} ({st.region})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Follow-Up Date</label>
              <input
                type="date"
                value={followUpDate}
                onChange={(e) => setFollowUpDate(e.target.value)}
                className="w-full px-2.5 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Internal Notes</label>
            <textarea
              rows={3}
              value={internalNotes}
              onChange={(e) => setInternalNotes(e.target.value)}
              placeholder="Preliminary scope notes, access details, or client preferences..."
              className="w-full px-2.5 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-[var(--spg-border)]">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-3.5 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px] bg-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 text-sm font-semibold bg-[var(--spg-primary)] text-white rounded-[4px]"
            >
              {editingClient ? 'Save Changes' : 'Create Client'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        title={archiveTarget?.archived ? 'Restore Client Record' : 'Archive Client Record'}
        message={
          archiveTarget?.archived
            ? `Restore ${archiveTarget.name} (${archiveTarget.id}) to active client views?`
            : `Archive ${archiveTarget?.name} (${archiveTarget?.id})? Linked historical visits and quotations will remain intact.`
        }
        confirmLabel={archiveTarget?.archived ? 'Restore' : 'Archive'}
        onConfirm={() => {
          if (archiveTarget) {
            archiveClient(archiveTarget.id, !archiveTarget.archived)
            notify(
              archiveTarget.archived ? 'Client restored' : 'Client archived',
              archiveTarget.name,
              'info',
            )
            setArchiveTarget(null)
          }
        }}
        onCancel={() => setArchiveTarget(null)}
      />
    </div>
  )
}

