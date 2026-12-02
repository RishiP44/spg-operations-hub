import {
  Calendar,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  FileSpreadsheet,
  List,
  MapPin,
  Phone,
  Plus,
  XCircle,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { EmptyState } from '../../components/ui/EmptyState'
import { Modal } from '../../components/ui/Modal'
import { PageHeader } from '../../components/ui/PageHeader'
import { SearchFilterBar } from '../../components/ui/SearchFilterBar'
import { RegionBadge, StatusBadge } from '../../components/ui/StatusBadge'
import { useAppState } from '../../state/appStore'
import { useToast } from '../../state/toastStore'
import type { RegionCode, SiteVisit, VisitStatus } from '../../types/domain'
import { filterByWorkspace } from '../../utils/dashboardMetrics'
import { formatDateCA, getTimestampLabel, getTodayISO } from '../../utils/formatters'
import { validateSiteVisitForm, type ValidationErrors } from '../../utils/validation'

const VISIT_STATUSES: VisitStatus[] = [
  'Scheduled',
  'Completed',
  'Rescheduled',
  'Cancelled',
  'Awaiting follow-up',
]

export function SiteVisitsPage() {
  const {
    state,
    defaultRegionForCreate,
    createSiteVisit,
    updateSiteVisit,
    convertVisitToQuotation,
  } = useAppState()
  const { notify } = useToast()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()

  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('ALL')
  const [selectedVisitId, setSelectedVisitId] = useState<string | null>(
    searchParams.get('visit'),
  )

  // Schedule modal state
  const [scheduleOpen, setScheduleOpen] = useState(false)
  const [rescheduleVisit, setRescheduleVisit] = useState<SiteVisit | null>(null)
  const [region, setRegion] = useState<RegionCode>(defaultRegionForCreate)
  const [clientId, setClientId] = useState('')
  const [propertyAddress, setPropertyAddress] = useState('')
  const [scheduledDate, setScheduledDate] = useState(getTodayISO())
  const [scheduledTime, setScheduledTime] = useState('10:00')
  const [assignedStaffId, setAssignedStaffId] = useState('')
  const [purpose, setPurpose] = useState('Initial site measurement & scope walkthrough')
  const [requestedWork, setRequestedWork] = useState('')
  const [propertyAccessNotes, setPropertyAccessNotes] = useState('')
  const [errors, setErrors] = useState<ValidationErrors>({})

  // Field Assessment Form local draft state synced to selectedVisit
  const selectedVisit = useMemo(
    () => state.siteVisits.find((v) => v.id === selectedVisitId) ?? null,
    [selectedVisitId, state.siteVisits],
  )

  const [measurements, setMeasurements] = useState(
    () => selectedVisit?.measurementsObservations ?? '',
  )
  const [materials, setMaterials] = useState(
    () => selectedVisit?.materialsPotentiallyRequired ?? '',
  )
  const [additionalReq, setAdditionalReq] = useState(
    () => selectedVisit?.additionalRequirements ?? '',
  )
  const [concerns, setConcerns] = useState(
    () => selectedVisit?.customerConcerns ?? '',
  )
  const [followUpActions, setFollowUpActions] = useState(
    () => selectedVisit?.followUpActions ?? '',
  )
  const [accessNotesEdit, setAccessNotesEdit] = useState(
    () => selectedVisit?.propertyAccessNotes ?? '',
  )
  const [photoCaption, setPhotoCaption] = useState('')
  const [photoTag, setPhotoTag] = useState('Main Area')

  function selectVisit(visit: SiteVisit | null) {
    setSelectedVisitId(visit?.id ?? null)
    setMeasurements(visit?.measurementsObservations ?? '')
    setMaterials(visit?.materialsPotentiallyRequired ?? '')
    setAdditionalReq(visit?.additionalRequirements ?? '')
    setConcerns(visit?.customerConcerns ?? '')
    setFollowUpActions(visit?.followUpActions ?? '')
    setAccessNotesEdit(visit?.propertyAccessNotes ?? '')
  }

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      const prefillClientId = searchParams.get('clientId') ?? ''
      openScheduleModal(prefillClientId)
      const next = new URLSearchParams(searchParams)
      next.delete('new')
      next.delete('clientId')
      setSearchParams(next, { replace: true })
    }
  }, [searchParams]) // eslint-disable-line react-hooks/exhaustive-deps

  function openScheduleModal(prefillClientId = '') {
    const visibleClients = filterByWorkspace(state.clients, state.activeWorkspace).filter(
      (c) => !c.archived,
    )
    const targetClient =
      state.clients.find((c) => c.id === prefillClientId) ?? visibleClients[0]
    const targetRegion = targetClient?.region ?? defaultRegionForCreate
    const fieldStaff =
      state.staff.find((s) => s.region === targetRegion && s.isFieldStaff)?.id ??
      state.staff.find((s) => s.region === targetRegion)?.id ??
      state.staff[0]?.id ??
      ''

    setRescheduleVisit(null)
    setRegion(targetRegion)
    setClientId(targetClient?.id ?? '')
    setPropertyAddress(targetClient?.propertyAddress ?? '')
    setScheduledDate(getTodayISO())
    setScheduledTime('10:00')
    setAssignedStaffId(fieldStaff)
    setPurpose('Initial site measurement & scope walkthrough')
    setRequestedWork(targetClient?.requestedService ?? '')
    setPropertyAccessNotes('')
    setErrors({})
    setScheduleOpen(true)
  }

  function openRescheduleModal(visit: SiteVisit) {
    setRescheduleVisit(visit)
    setRegion(visit.region)
    setClientId(visit.clientId)
    setPropertyAddress(visit.propertyAddress)
    setScheduledDate(visit.scheduledDate)
    setScheduledTime(visit.scheduledTime)
    setAssignedStaffId(visit.assignedStaffId)
    setPurpose(visit.purpose)
    setRequestedWork(visit.requestedWork)
    setPropertyAccessNotes(visit.propertyAccessNotes)
    setErrors({})
    setScheduleOpen(true)
  }

  function handleClientPick(nextClientId: string) {
    setClientId(nextClientId)
    const c = state.clients.find((item) => item.id === nextClientId)
    if (c) {
      setRegion(c.region)
      setPropertyAddress(c.propertyAddress)
      setRequestedWork(c.requestedService)
    }
  }

  function handleSaveSchedule(e: React.FormEvent) {
    e.preventDefault()
    const vErrors = validateSiteVisitForm({
      clientId,
      propertyAddress,
      scheduledDate,
      scheduledTime,
      purpose,
    })
    if (Object.keys(vErrors).length > 0) {
      setErrors(vErrors)
      return
    }

    if (rescheduleVisit) {
      updateSiteVisit(rescheduleVisit.id, {
        scheduledDate,
        scheduledTime,
        assignedStaffId,
        purpose: purpose.trim(),
        propertyAccessNotes: propertyAccessNotes.trim(),
        status: 'Rescheduled',
      })
      notify('Visit rescheduled', `${rescheduleVisit.id} updated to ${scheduledDate}`, 'info')
    } else {
      const created = createSiteVisit({
        region,
        clientId,
        propertyAddress: propertyAddress.trim(),
        scheduledDate,
        scheduledTime,
        assignedStaffId,
        purpose: purpose.trim(),
        requestedWork: requestedWork.trim(),
        propertyAccessNotes: propertyAccessNotes.trim(),
        measurementsObservations: '',
        materialsPotentiallyRequired: '',
        additionalRequirements: '',
        customerConcerns: '',
        followUpActions: '',
        checklist: [
          { id: 'CHK-1', label: 'Site dimensions & ceiling/wall clearances recorded', checked: false },
          { id: 'CHK-2', label: 'Substrate, moisture & structural conditions checked', checked: false },
          { id: 'CHK-3', label: 'Material staging, parking & access confirmed', checked: false },
          { id: 'CHK-4', label: 'Customer requirements & concerns reviewed', checked: false },
        ],
        simulatedPhotos: [],
        status: 'Scheduled',
      })
      selectVisit(created)
      notify('Site visit scheduled', `${created.id} booked for ${scheduledDate}`, 'success')
    }
    setScheduleOpen(false)
  }

  function saveAssessmentNotes(markCompleted = false) {
    if (!selectedVisit) return
    updateSiteVisit(selectedVisit.id, {
      propertyAccessNotes: accessNotesEdit,
      measurementsObservations: measurements,
      materialsPotentiallyRequired: materials,
      additionalRequirements: additionalReq,
      customerConcerns: concerns,
      followUpActions,
      ...(markCompleted ? { status: 'Completed' as VisitStatus } : {}),
    })
    notify(
      markCompleted ? 'Site visit marked Completed' : 'Assessment notes saved',
      selectedVisit.id,
      'success',
    )
  }

  function toggleChecklistItem(itemId: string) {
    if (!selectedVisit) return
    const next = selectedVisit.checklist.map((item) =>
      item.id === itemId ? { ...item, checked: !item.checked } : item,
    )
    updateSiteVisit(selectedVisit.id, { checklist: next })
  }

  function addSimulatedPhoto() {
    if (!selectedVisit || !photoCaption.trim()) return
    const nextPhotos = [
      ...selectedVisit.simulatedPhotos,
      {
        id: `PHO-${Date.now()}`,
        caption: photoCaption.trim(),
        areaTag: photoTag.trim() || 'Site Area',
        capturedAt: getTimestampLabel(),
      },
    ]
    updateSiteVisit(selectedVisit.id, { simulatedPhotos: nextPhotos })
    setPhotoCaption('')
    notify('Simulated photo attachment added', photoTag, 'info')
  }

  function handleConvertToQuote(visit: SiteVisit) {
    // Save any unsaved assessment edits first
    if (selectedVisit && selectedVisit.id === visit.id) {
      updateSiteVisit(visit.id, {
        propertyAccessNotes: accessNotesEdit,
        measurementsObservations: measurements,
        materialsPotentiallyRequired: materials,
        additionalRequirements: additionalReq,
        customerConcerns: concerns,
        followUpActions,
      })
    }
    const createdQuote = convertVisitToQuotation(visit.id)
    if (createdQuote) {
      notify(
        'Draft quotation generated',
        `${createdQuote.id} populated from ${visit.id}.`,
        'success',
      )
      navigate(`/quotations?quote=${createdQuote.id}&edit=1`)
    }
  }

  const filteredVisits = useMemo(() => {
    const q = search.trim().toLowerCase()
    return filterByWorkspace(state.siteVisits, state.activeWorkspace)
      .filter((v) => {
        if (statusFilter !== 'ALL' && v.status !== statusFilter) return false
        if (!q) return true
        const clientName = state.clients.find((c) => c.id === v.clientId)?.name ?? ''
        return (
          v.id.toLowerCase().includes(q) ||
          v.propertyAddress.toLowerCase().includes(q) ||
          v.purpose.toLowerCase().includes(q) ||
          clientName.toLowerCase().includes(q)
        )
      })
      .sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate))
  }, [search, state.activeWorkspace, state.clients, state.siteVisits, statusFilter])

  // Group visits by date for Calendar-style schedule view
  const visitsByDate = useMemo(() => {
    const map = new Map<string, SiteVisit[]>()
    for (const v of filteredVisits) {
      const list = map.get(v.scheduledDate) ?? []
      list.push(v)
      map.set(v.scheduledDate, list)
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]))
  }, [filteredVisits])

  const getClient = (id: string) => state.clients.find((c) => c.id === id)
  const getStaffName = (id: string) => state.staff.find((s) => s.id === id)?.name ?? id

  const existingQuoteForVisit = selectedVisit
    ? state.quotations.find((q) => q.siteVisitId === selectedVisit.id)
    : undefined

  return (
    <div>
      <PageHeader
        title="Site Visits & Field Assessment"
        subtitle="Mobile-friendly site walkthroughs, measurements, assessment checklists, and one-click quotation generation."
        actions={
          <div className="flex items-center gap-2">
            <div className="inline-flex border border-[var(--spg-border)] rounded-[4px] bg-white p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-[3px] ${
                  viewMode === 'list'
                    ? 'bg-[var(--spg-primary)] text-white'
                    : 'text-[var(--spg-text-secondary)]'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                List
              </button>
              <button
                type="button"
                onClick={() => setViewMode('calendar')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-[3px] ${
                  viewMode === 'calendar'
                    ? 'bg-[var(--spg-primary)] text-white'
                    : 'text-[var(--spg-text-secondary)]'
                }`}
              >
                <Calendar className="w-3.5 h-3.5" />
                Schedule
              </button>
            </div>
            <button
              type="button"
              onClick={() => openScheduleModal()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[var(--spg-primary)] hover:bg-[var(--spg-primary-hover)] text-white rounded-[4px]"
            >
              <Plus className="w-4 h-4" />
              Schedule Visit
            </button>
          </div>
        }
      />

      <SearchFilterBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search visits by reference, client, or address..."
        filters={
          <select
            aria-label="Filter visits by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-white border border-[var(--spg-border)] rounded-[4px]"
          >
            <option value="ALL">All Statuses</option>
            {VISIT_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        }
        rightSlot={
          <span className="text-xs font-mono-num text-[var(--spg-text-secondary)]">
            {filteredVisits.length} visit{filteredVisits.length === 1 ? '' : 's'}
          </span>
        }
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Visits List / Schedule Column */}
        <div className={selectedVisit ? 'xl:col-span-5 space-y-2.5' : 'xl:col-span-12 space-y-2.5'}>
          {filteredVisits.length === 0 ? (
            <EmptyState
              icon={<MapPin className="w-5 h-5" />}
              title="No matching site visits"
              description="Schedule a property walkthrough for a client inquiry to capture site measurements and requirements."
              action={
                <button
                  type="button"
                  onClick={() => openScheduleModal()}
                  className="px-3.5 py-1.5 text-xs font-semibold bg-[var(--spg-primary)] text-white rounded-[4px]"
                >
                  Schedule Site Visit
                </button>
              }
            />
          ) : viewMode === 'list' ? (
            <div className="space-y-2.5">
              {filteredVisits.map((visit) => {
                const client = getClient(visit.clientId)
                const isSelected = selectedVisit?.id === visit.id
                return (
                  <button
                    key={visit.id}
                    type="button"
                    onClick={() => selectVisit(visit)}
                    className={`w-full text-left bg-[var(--spg-surface)] border rounded-[6px] p-3.5 transition-colors ${
                      isSelected
                        ? 'border-[var(--spg-accent)] ring-1 ring-[var(--spg-accent)]'
                        : 'border-[var(--spg-border)] hover:border-[var(--spg-border-strong)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2">
                        <RegionBadge region={visit.region} />
                        <span className="font-mono-num text-xs font-bold text-[var(--spg-primary)]">
                          {visit.id}
                        </span>
                      </div>
                      <StatusBadge status={visit.status} />
                    </div>

                    <div className="mt-2 font-semibold text-sm text-[var(--spg-text-primary)]">
                      {client?.name ?? visit.clientId}
                    </div>
                    <div className="text-xs text-[var(--spg-text-secondary)] mt-0.5">
                      {visit.propertyAddress}
                    </div>

                    <div className="mt-2.5 pt-2 border-t border-[var(--spg-border)] flex items-center justify-between text-xs text-[var(--spg-text-secondary)] flex-wrap gap-2">
                      <span className="font-mono-num font-medium text-[var(--spg-text-primary)]">
                        {formatDateCA(visit.scheduledDate)} • {visit.scheduledTime}
                      </span>
                      <span>{getStaffName(visit.assignedStaffId)}</span>
                    </div>
                  </button>
                )
              })}
            </div>
          ) : (
            /* Calendar-style Grouped Schedule View */
            <div className="bg-[var(--spg-surface)] border border-[var(--spg-border)] rounded-[6px] divide-y divide-[var(--spg-border)]">
              {visitsByDate.map(([dateKey, dayVisits]) => (
                <div key={dateKey} className="p-3.5">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-mono-num font-bold uppercase tracking-wider text-[var(--spg-primary)]">
                      {formatDateCA(dateKey)}
                    </span>
                    <span className="text-[11px] text-[var(--spg-text-secondary)]">
                      {dayVisits.length} appointment{dayVisits.length === 1 ? '' : 's'}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {dayVisits.map((v) => {
                      const client = getClient(v.clientId)
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => selectVisit(v)}
                          className={`text-left p-2.5 rounded-[4px] border transition-colors ${
                            selectedVisit?.id === v.id
                              ? 'border-[var(--spg-accent)] bg-[#FEF3C7]/20'
                              : 'border-[var(--spg-border)] bg-[#F9FAFB] hover:border-[var(--spg-border-strong)]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono-num text-xs font-bold">
                              {v.scheduledTime} — {v.id}
                            </span>
                            <StatusBadge status={v.status} />
                          </div>
                          <div className="text-xs font-semibold mt-1">{client?.name}</div>
                          <div className="text-[11px] text-[var(--spg-text-secondary)] truncate">
                            {v.purpose}
                          </div>
                        </button>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Mobile-Friendly Field Assessment Workspace */}
        {selectedVisit && (
          <div className="xl:col-span-7 bg-[var(--spg-surface)] border border-[var(--spg-border)] rounded-[6px] p-4 sm:p-5">
            {(() => {
              const client = getClient(selectedVisit.clientId)
              return (
                <>
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 pb-4 border-b border-[var(--spg-border)]">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <RegionBadge region={selectedVisit.region} />
                        <span className="font-mono-num text-xs font-bold text-[var(--spg-primary)]">
                          {selectedVisit.id}
                        </span>
                        <StatusBadge status={selectedVisit.status} />
                        <span className="text-[11px] px-2 py-0.5 bg-[#F1F5F9] rounded-[4px] font-medium text-[var(--spg-secondary)]">
                          Field Assessment View
                        </span>
                      </div>
                      <h2 className="text-lg font-bold text-[var(--spg-text-primary)] mt-1.5">
                        {client?.name ?? selectedVisit.clientId}
                      </h2>
                      <div className="text-xs text-[var(--spg-text-secondary)] mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span>{selectedVisit.propertyAddress}</span>
                        {client?.phone && (
                          <span className="inline-flex items-center gap-1 font-mono-num">
                            <Phone className="w-3 h-3" />
                            {client.phone}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => openRescheduleModal(selectedVisit)}
                        className="px-3 py-2 text-xs font-medium border border-[var(--spg-border)] rounded-[4px] bg-white hover:bg-[#F8F9FA]"
                      >
                        Reschedule
                      </button>
                      {selectedVisit.status !== 'Cancelled' && (
                        <button
                          type="button"
                          onClick={() => {
                            updateSiteVisit(selectedVisit.id, { status: 'Cancelled' })
                            notify('Visit cancelled', selectedVisit.id, 'warning')
                          }}
                          className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium border border-[#FECACA] text-[var(--spg-error)] rounded-[4px] bg-[#FEE2E2]/40"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Cancel Visit
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => selectVisit(null)}
                        className="px-2.5 py-2 text-xs text-[var(--spg-text-secondary)]"
                      >
                        Close
                      </button>
                    </div>
                  </div>

                  {/* Scheduled metadata */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 py-3 border-b border-[var(--spg-border)] text-xs">
                    <div>
                      <span className="text-[var(--spg-text-secondary)] block">Scheduled</span>
                      <strong className="font-mono-num">
                        {formatDateCA(selectedVisit.scheduledDate)} at {selectedVisit.scheduledTime}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[var(--spg-text-secondary)] block">Assigned Staff</span>
                      <strong>{getStaffName(selectedVisit.assignedStaffId)}</strong>
                    </div>
                    <div>
                      <span className="text-[var(--spg-text-secondary)] block">Purpose</span>
                      <strong>{selectedVisit.purpose}</strong>
                    </div>
                  </div>

                  {/* Touch-Friendly Field Checklist */}
                  <div className="py-4 border-b border-[var(--spg-border)]">
                    <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--spg-text-secondary)] mb-2.5">
                      <ClipboardCheck className="w-4 h-4 text-[var(--spg-accent)]" />
                      Field Assessment Checklist
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {selectedVisit.checklist.map((item) => (
                        <label
                          key={item.id}
                          className={`flex items-center gap-3 p-3 rounded-[4px] border cursor-pointer min-h-[46px] transition-colors ${
                            item.checked
                              ? 'bg-[#DCFCE7]/50 border-[#BBF7D0]'
                              : 'bg-[#F9FAFB] border-[var(--spg-border)]'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={item.checked}
                            onChange={() => toggleChecklistItem(item.id)}
                            className="w-5 h-5 accent-[#15803D] shrink-0"
                          />
                          <span className="text-xs font-medium text-[var(--spg-text-primary)]">
                            {item.label}
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>

                  {/* Field Notes & Measurements Form (Large touch targets) */}
                  <div className="py-4 space-y-3.5 border-b border-[var(--spg-border)]">
                    <div>
                      <label className="block text-xs font-semibold text-[var(--spg-text-primary)] mb-1">
                        Measurements &amp; Site Observations
                      </label>
                      <textarea
                        rows={3}
                        value={measurements}
                        onChange={(e) => setMeasurements(e.target.value)}
                        placeholder="Record dimensions, ceiling heights, moisture readings, framing/electrical conditions..."
                        className="w-full px-3 py-2.5 text-sm border border-[var(--spg-border)] rounded-[4px] focus:outline-none focus:border-[var(--spg-primary)]"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-[var(--spg-text-primary)] mb-1">
                          Materials Potentially Required
                        </label>
                        <textarea
                          rows={2}
                          value={materials}
                          onChange={(e) => setMaterials(e.target.value)}
                          placeholder="Lumber, drywall, flooring sq ft, fasteners..."
                          className="w-full px-3 py-2 text-sm border border-[var(--spg-border)] rounded-[4px]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[var(--spg-text-primary)] mb-1">
                          Property &amp; Access Notes
                        </label>
                        <textarea
                          rows={2}
                          value={accessNotesEdit}
                          onChange={(e) => setAccessNotesEdit(e.target.value)}
                          placeholder="Parking, lockbox, elevator hours..."
                          className="w-full px-3 py-2 text-sm border border-[var(--spg-border)] rounded-[4px]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-[var(--spg-text-primary)] mb-1">
                          Customer Concerns
                        </label>
                        <input
                          type="text"
                          value={concerns}
                          onChange={(e) => setConcerns(e.target.value)}
                          placeholder="Dust control, pets, quiet hours..."
                          className="w-full px-3 py-2.5 text-sm border border-[var(--spg-border)] rounded-[4px]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[var(--spg-text-primary)] mb-1">
                          Additional Requirements &amp; Follow-Up
                        </label>
                        <input
                          type="text"
                          value={additionalReq}
                          onChange={(e) => setAdditionalReq(e.target.value)}
                          placeholder="Permits, sub-trade checks..."
                          className="w-full px-3 py-2.5 text-sm border border-[var(--spg-border)] rounded-[4px]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[var(--spg-text-primary)] mb-1">
                        Follow-Up Actions
                      </label>
                      <input
                        type="text"
                        value={followUpActions}
                        onChange={(e) => setFollowUpActions(e.target.value)}
                        placeholder="Next steps after site visit..."
                        className="w-full px-3 py-2.5 text-sm border border-[var(--spg-border)] rounded-[4px]"
                      />
                    </div>
                  </div>

                  {/* Simulated Photo Attachments */}
                  <div className="py-4 border-b border-[var(--spg-border)]">
                    <div className="flex items-center justify-between mb-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--spg-text-secondary)]">
                        <Camera className="w-4 h-4" />
                        Simulated Site Photo Log ({selectedVisit.simulatedPhotos.length})
                      </span>
                      <span className="text-[11px] text-[var(--spg-text-muted)]">
                        Local metadata only
                      </span>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2 mb-3">
                      <input
                        type="text"
                        value={photoTag}
                        onChange={(e) => setPhotoTag(e.target.value)}
                        placeholder="Area tag (e.g. Rec Room)"
                        className="sm:w-36 px-3 py-2 text-xs border border-[var(--spg-border)] rounded-[4px]"
                      />
                      <input
                        type="text"
                        value={photoCaption}
                        onChange={(e) => setPhotoCaption(e.target.value)}
                        placeholder="Photo caption (e.g. North wall electrical clearance)..."
                        className="flex-1 px-3 py-2 text-xs border border-[var(--spg-border)] rounded-[4px]"
                      />
                      <button
                        type="button"
                        onClick={addSimulatedPhoto}
                        className="px-3.5 py-2 text-xs font-semibold bg-[var(--spg-secondary)] text-white rounded-[4px] shrink-0"
                      >
                        + Add Photo Note
                      </button>
                    </div>

                    {selectedVisit.simulatedPhotos.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {selectedVisit.simulatedPhotos.map((ph) => (
                          <div
                            key={ph.id}
                            className="p-2.5 rounded-[4px] border border-[var(--spg-border)] bg-[#F9FAFB] flex items-start gap-2.5"
                          >
                            <div className="w-9 h-9 rounded-[4px] bg-[#E2E8F0] flex items-center justify-center shrink-0">
                              <Camera className="w-4 h-4 text-[var(--spg-secondary)]" />
                            </div>
                            <div className="min-w-0 text-xs">
                              <div className="font-semibold text-[var(--spg-primary)]">
                                {ph.areaTag}
                              </div>
                              <div className="text-[var(--spg-text-secondary)] truncate">
                                {ph.caption}
                              </div>
                              <div className="text-[10px] font-mono-num text-[var(--spg-text-muted)]">
                                {ph.capturedAt}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Primary Field Actions */}
                  <div className="pt-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => saveAssessmentNotes(false)}
                        className="px-4 py-2.5 text-xs font-semibold border border-[var(--spg-border)] bg-white hover:bg-[#F8F9FA] rounded-[4px]"
                      >
                        Save Field Notes
                      </button>
                      {selectedVisit.status !== 'Completed' && (
                        <button
                          type="button"
                          onClick={() => saveAssessmentNotes(true)}
                          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold bg-[var(--spg-success)] text-white rounded-[4px] hover:bg-[#166534]"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          Mark Visit Completed
                        </button>
                      )}
                    </div>

                    {existingQuoteForVisit ? (
                      <button
                        type="button"
                        onClick={() => navigate(`/quotations?quote=${existingQuoteForVisit.id}`)}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold bg-[var(--spg-accent)] text-white rounded-[4px] hover:bg-[#B45309]"
                      >
                        <FileSpreadsheet className="w-4 h-4" />
                        Open Linked Quote ({existingQuoteForVisit.id})
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={selectedVisit.status !== 'Completed'}
                        onClick={() => handleConvertToQuote(selectedVisit)}
                        title={
                          selectedVisit.status !== 'Completed'
                            ? 'Mark visit completed first to generate a draft quotation'
                            : 'Generate draft quotation from assessment'
                        }
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold bg-[var(--spg-primary)] text-white rounded-[4px] hover:bg-[var(--spg-primary-hover)] disabled:opacity-45 disabled:cursor-not-allowed"
                      >
                        <FileSpreadsheet className="w-4 h-4" />
                        Generate Draft Quotation
                      </button>
                    )}
                  </div>
                </>
              )
            })()}
          </div>
        )}
      </div>

      {/* Schedule / Reschedule Modal */}
      <Modal
        open={scheduleOpen}
        title={rescheduleVisit ? `Reschedule ${rescheduleVisit.id}` : 'Schedule Site Visit'}
        onClose={() => setScheduleOpen(false)}
      >
        <form onSubmit={handleSaveSchedule} className="space-y-3.5">
          {!rescheduleVisit && (
            <div>
              <label className="block text-xs font-medium mb-1">Associated Client *</label>
              <select
                value={clientId}
                onChange={(e) => handleClientPick(e.target.value)}
                className="w-full px-2.5 py-2 text-sm border border-[var(--spg-border)] rounded-[4px] bg-white"
              >
                <option value="">Select client...</option>
                {state.clients
                  .filter((c) => !c.archived)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      [{c.region}] {c.id} — {c.name}
                    </option>
                  ))}
              </select>
              {errors.clientId && (
                <p className="text-xs text-[var(--spg-error)] mt-1">{errors.clientId}</p>
              )}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium mb-1">Property Address *</label>
            <input
              type="text"
              value={propertyAddress}
              onChange={(e) => setPropertyAddress(e.target.value)}
              className="w-full px-2.5 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px]"
            />
            {errors.propertyAddress && (
              <p className="text-xs text-[var(--spg-error)] mt-1">{errors.propertyAddress}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Date *</label>
              <input
                type="date"
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                className="w-full px-2.5 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Time *</label>
              <input
                type="time"
                value={scheduledTime}
                onChange={(e) => setScheduledTime(e.target.value)}
                className="w-full px-2.5 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Assigned Staff</label>
              <select
                value={assignedStaffId}
                onChange={(e) => setAssignedStaffId(e.target.value)}
                className="w-full px-2.5 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px] bg-white"
              >
                {state.staff.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Purpose of Visit *</label>
            <input
              type="text"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              className="w-full px-2.5 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px]"
            />
            {errors.purpose && (
              <p className="text-xs text-[var(--spg-error)] mt-1">{errors.purpose}</p>
            )}
          </div>

          {!rescheduleVisit && (
            <div>
              <label className="block text-xs font-medium mb-1">Requested Work Summary</label>
              <textarea
                rows={2}
                value={requestedWork}
                onChange={(e) => setRequestedWork(e.target.value)}
                className="w-full px-2.5 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px]"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium mb-1">Property &amp; Access Notes</label>
            <input
              type="text"
              value={propertyAccessNotes}
              onChange={(e) => setPropertyAccessNotes(e.target.value)}
              placeholder="Parking instructions, lockbox code, contact on arrival..."
              className="w-full px-2.5 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-[var(--spg-border)]">
            <button
              type="button"
              onClick={() => setScheduleOpen(false)}
              className="px-3.5 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px] bg-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 text-sm font-semibold bg-[var(--spg-primary)] text-white rounded-[4px]"
            >
              {rescheduleVisit ? 'Save Reschedule' : 'Confirm Schedule'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

