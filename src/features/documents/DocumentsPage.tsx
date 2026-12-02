import { FileText, FolderOpen, Paperclip, Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { DataTable, type TableColumn } from '../../components/ui/DataTable'
import { EmptyState } from '../../components/ui/EmptyState'
import { Modal } from '../../components/ui/Modal'
import { PageHeader } from '../../components/ui/PageHeader'
import { SearchFilterBar } from '../../components/ui/SearchFilterBar'
import { RegionBadge } from '../../components/ui/StatusBadge'
import { useAppState } from '../../state/appStore'
import { useToast } from '../../state/toastStore'
import type { DocumentCategory, DocumentRecord, RegionCode } from '../../types/domain'
import { filterByWorkspace } from '../../utils/dashboardMetrics'
import { formatDateCA } from '../../utils/formatters'

const DOCUMENT_CATEGORIES: DocumentCategory[] = [
  'Client correspondence',
  'Site assessments',
  'Quotations',
  'Invoices',
  'Receipts',
  'Purchase orders',
  'Agreements',
  'Project documentation',
]

export function DocumentsPage() {
  const { state, defaultRegionForCreate, createDocument, updateDocument } = useAppState()
  const { notify } = useToast()

  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('ALL')
  const [modalOpen, setModalOpen] = useState(false)

  const [region, setRegion] = useState<RegionCode>(defaultRegionForCreate)
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState<DocumentCategory>('Project documentation')
  const [clientId, setClientId] = useState('')
  const [quotationId, setQuotationId] = useState('')
  const [fileName, setFileName] = useState('')
  const [notes, setNotes] = useState('')

  const filteredDocs = useMemo(() => {
    const q = search.trim().toLowerCase()
    return filterByWorkspace(state.documents, state.activeWorkspace).filter((d) => {
      if (categoryFilter !== 'ALL' && d.category !== categoryFilter) return false
      if (!q) return true
      return (
        d.id.toLowerCase().includes(q) ||
        d.title.toLowerCase().includes(q) ||
        d.fileName.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q)
      )
    })
  }, [categoryFilter, search, state.activeWorkspace, state.documents])

  const getClientName = (id?: string) =>
    id ? state.clients.find((c) => c.id === id)?.name ?? id : '—'

  function handleSaveDoc(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim()) return
    const created = createDocument({
      region,
      title: title.trim(),
      category,
      clientId: clientId || undefined,
      quotationId: quotationId || undefined,
      fileName: fileName.trim() || `${title.trim().toLowerCase().replace(/\s+/g, '_')}.pdf`,
      fileType: 'Simulated Metadata Attachment',
      uploadedBy: 'Claire Tremblay (Demo)',
      status: 'Filed',
      notes: notes.trim(),
    })
    setModalOpen(false)
    setTitle('')
    setFileName('')
    setNotes('')
    notify('Document metadata filed', `${created.id} — ${created.title}`, 'success')
  }

  const columns: TableColumn<DocumentRecord>[] = [
    {
      key: 'id',
      header: 'Doc Ref',
      render: (d) => (
        <div className="flex items-center gap-1.5">
          <RegionBadge region={d.region} />
          <span className="font-mono-num text-xs font-bold">{d.id}</span>
        </div>
      ),
    },
    {
      key: 'title',
      header: 'Document Title & Simulated File',
      render: (d) => (
        <div>
          <div className="font-semibold text-[var(--spg-text-primary)]">{d.title}</div>
          <div className="text-xs text-[var(--spg-text-secondary)] inline-flex items-center gap-1 mt-0.5">
            <Paperclip className="w-3 h-3" />
            <span className="font-mono-num">{d.fileName}</span>
            <span>({d.fileType})</span>
          </div>
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      render: (d) => <span className="text-xs">{d.category}</span>,
    },
    {
      key: 'linked',
      header: 'Client / Quote Link',
      render: (d) => (
        <div className="text-xs">
          <div>{getClientName(d.clientId)}</div>
          {d.quotationId && (
            <div className="font-mono-num text-[11px] text-[var(--spg-text-secondary)]">
              {d.quotationId}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'date',
      header: 'Filed Date',
      render: (d) => <span className="font-mono-num text-xs">{formatDateCA(d.createdAt)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (d) => (
        <select
          aria-label={`Document status for ${d.title}`}
          value={d.status}
          onChange={(e) =>
            updateDocument(d.id, {
              status: e.target.value as DocumentRecord['status'],
            })
          }
          className="px-2 py-1 text-xs border border-[var(--spg-border)] rounded-[4px] bg-white"
        >
          <option value="Draft">Draft</option>
          <option value="Verified">Verified</option>
          <option value="Filed">Filed</option>
        </select>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        title="Document Register"
        subtitle="Centralized filing index for correspondence, site assessments, quotes, receipts, and project packets (simulated metadata)."
        actions={
          <button
            type="button"
            onClick={() => {
              setRegion(defaultRegionForCreate)
              setModalOpen(true)
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[var(--spg-primary)] text-white rounded-[4px]"
          >
            <Plus className="w-4 h-4" />
            File Document Record
          </button>
        }
      />

      <SearchFilterBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search documents by title, filename, or ID..."
        filters={
          <select
            aria-label="Filter documents by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-white border border-[var(--spg-border)] rounded-[4px]"
          >
            <option value="ALL">All Categories</option>
            {DOCUMENT_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        }
        rightSlot={
          <span className="text-xs font-mono-num text-[var(--spg-text-secondary)]">
            {filteredDocs.length} record{filteredDocs.length === 1 ? '' : 's'}
          </span>
        }
      />

      <DataTable
        columns={columns}
        rows={filteredDocs}
        getRowKey={(d) => d.id}
        emptyState={
          <EmptyState
            icon={<FolderOpen className="w-5 h-5" />}
            title="No matching document records"
            description="Add a simulated document metadata entry to track client or project files."
          />
        }
      />

      <Modal
        open={modalOpen}
        title="File Simulated Document Metadata"
        subtitle="No external files are uploaded; metadata is stored locally for demonstration."
        onClose={() => setModalOpen(false)}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleSaveDoc} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Region</label>
              <select
                value={region}
                onChange={(e) => setRegion(e.target.value as RegionCode)}
                className="w-full px-2.5 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px] bg-white"
              >
                <option value="OTT">Ottawa</option>
                <option value="WPG">Winnipeg</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as DocumentCategory)}
                className="w-full px-2.5 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px] bg-white"
              >
                {DOCUMENT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Document Title *</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Signed Scope Addendum — Kanata Flooring"
              required
              className="w-full px-2.5 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Simulated File Name</label>
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-[var(--spg-text-secondary)] shrink-0" />
              <input
                type="text"
                value={fileName}
                onChange={(e) => setFileName(e.target.value)}
                placeholder="e.g. signed_addendum_2026.pdf"
                className="flex-1 px-2.5 py-1.5 text-sm font-mono-num border border-[var(--spg-border)] rounded-[4px]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Associated Client</label>
              <select
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                className="w-full px-2 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px] bg-white"
              >
                <option value="">None</option>
                {state.clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.id} — {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Associated Quotation</label>
              <select
                value={quotationId}
                onChange={(e) => setQuotationId(e.target.value)}
                className="w-full px-2 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px] bg-white"
              >
                <option value="">None</option>
                {state.quotations.map((q) => (
                  <option key={q.id} value={q.id}>
                    {q.id}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Filing Notes</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-2.5 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-[var(--spg-border)]">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-3.5 py-1.5 text-xs border border-[var(--spg-border)] rounded-[4px]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 text-xs font-semibold bg-[var(--spg-primary)] text-white rounded-[4px]"
            >
              File Document
            </button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

