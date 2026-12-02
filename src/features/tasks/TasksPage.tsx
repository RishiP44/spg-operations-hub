import {
  AlertTriangle,
  ClipboardCheck,
  Columns3,
  List,
  Pencil,
  Plus,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { EmptyState } from '../../components/ui/EmptyState'
import { Modal } from '../../components/ui/Modal'
import { PageHeader } from '../../components/ui/PageHeader'
import { SearchFilterBar } from '../../components/ui/SearchFilterBar'
import { RegionBadge, StatusBadge } from '../../components/ui/StatusBadge'
import { useAppState } from '../../state/appStore'
import { useToast } from '../../state/toastStore'
import type {
  AdminTask,
  RegionCode,
  TaskCategory,
  TaskPriority,
  TaskStatus,
} from '../../types/domain'
import { filterByWorkspace } from '../../utils/dashboardMetrics'
import { formatDateCA, getTodayISO } from '../../utils/formatters'
import { validateTaskForm, type ValidationErrors } from '../../utils/validation'

const TASK_CATEGORIES: TaskCategory[] = [
  'Client follow-up',
  'Quotation preparation',
  'Documentation',
  'Appointment scheduling',
  'Invoice follow-up',
  'Supplier communication',
  'General administration',
]

const TASK_PRIORITIES: TaskPriority[] = ['Low', 'Medium', 'High', 'Urgent']
const TASK_STATUSES: TaskStatus[] = ['Pending', 'In Progress', 'Completed']

export function TasksPage() {
  const { state, defaultRegionForCreate, createTask, updateTask, toggleTaskCompletion } =
    useAppState()
  const { notify } = useToast()
  const today = getTodayISO()

  const [viewMode, setViewMode] = useState<'list' | 'board'>('list')
  const [search, setSearch] = useState('')
  const [priorityFilter, setPriorityFilter] = useState('ALL')
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [categoryFilter, setCategoryFilter] = useState('ALL')
  const [onlyOverdue, setOnlyOverdue] = useState(false)

  // Modal state
  const [modalOpen, setModalOpen] = useState(false)
  const [editingTask, setEditingTask] = useState<AdminTask | null>(null)
  const [region, setRegion] = useState<RegionCode>(defaultRegionForCreate)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState<TaskCategory>('Client follow-up')
  const [clientId, setClientId] = useState('')
  const [assignedStaffId, setAssignedStaffId] = useState('')
  const [priority, setPriority] = useState<TaskPriority>('Medium')
  const [dueDate, setDueDate] = useState(today)
  const [status, setStatus] = useState<TaskStatus>('Pending')
  const [errors, setErrors] = useState<ValidationErrors>({})

  function openCreate() {
    setEditingTask(null)
    setRegion(defaultRegionForCreate)
    setTitle('')
    setDescription('')
    setCategory('Client follow-up')
    setClientId('')
    setAssignedStaffId(
      state.staff.find((s) => s.region === defaultRegionForCreate)?.id ?? state.staff[0]?.id ?? '',
    )
    setPriority('Medium')
    setDueDate(today)
    setStatus('Pending')
    setErrors({})
    setModalOpen(true)
  }

  function openEdit(t: AdminTask) {
    setEditingTask(t)
    setRegion(t.region)
    setTitle(t.title)
    setDescription(t.description)
    setCategory(t.category)
    setClientId(t.clientId ?? '')
    setAssignedStaffId(t.assignedStaffId)
    setPriority(t.priority)
    setDueDate(t.dueDate)
    setStatus(t.status)
    setErrors({})
    setModalOpen(true)
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault()
    const vErrors = validateTaskForm({ title, dueDate })
    if (Object.keys(vErrors).length > 0) {
      setErrors(vErrors)
      return
    }

    if (editingTask) {
      updateTask(editingTask.id, {
        region,
        title: title.trim(),
        description: description.trim(),
        category,
        clientId: clientId || undefined,
        assignedStaffId,
        priority,
        dueDate,
        status,
        completionDate: status === 'Completed' ? editingTask.completionDate ?? today : undefined,
      })
      notify('Task updated', title.trim(), 'success')
    } else {
      createTask({
        region,
        title: title.trim(),
        description: description.trim(),
        category,
        clientId: clientId || undefined,
        assignedStaffId,
        priority,
        dueDate,
        status,
        completionDate: status === 'Completed' ? today : undefined,
      })
      notify('Task created', title.trim(), 'success')
    }
    setModalOpen(false)
  }

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase()
    return filterByWorkspace(state.tasks, state.activeWorkspace)
      .filter((t) => {
        if (priorityFilter !== 'ALL' && t.priority !== priorityFilter) return false
        if (statusFilter !== 'ALL' && t.status !== statusFilter) return false
        if (categoryFilter !== 'ALL' && t.category !== categoryFilter) return false
        if (onlyOverdue && (t.status === 'Completed' || t.dueDate >= today)) return false
        if (!q) return true
        return (
          t.title.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q) ||
          t.category.toLowerCase().includes(q)
        )
      })
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
  }, [
    categoryFilter,
    onlyOverdue,
    priorityFilter,
    search,
    state.activeWorkspace,
    state.tasks,
    statusFilter,
    today,
  ])

  const getClientName = (id?: string) =>
    id ? state.clients.find((c) => c.id === id)?.name ?? id : '—'
  const getStaffName = (id: string) => state.staff.find((s) => s.id === id)?.name ?? id

  return (
    <div>
      <PageHeader
        title="Administrative Tasks"
        subtitle="Track client follow-ups, quotation preparation, document filing, invoice reminders, and office coordination."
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
                onClick={() => setViewMode('board')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-[3px] ${
                  viewMode === 'board'
                    ? 'bg-[var(--spg-primary)] text-white'
                    : 'text-[var(--spg-text-secondary)]'
                }`}
              >
                <Columns3 className="w-3.5 h-3.5" />
                Board
              </button>
            </div>
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[var(--spg-primary)] text-white rounded-[4px]"
            >
              <Plus className="w-4 h-4" />
              New Task
            </button>
          </div>
        }
      />

      <SearchFilterBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search tasks..."
        filters={
          <>
            <select
              aria-label="Filter by priority"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="px-2 py-1.5 text-xs bg-white border border-[var(--spg-border)] rounded-[4px]"
            >
              <option value="ALL">All Priorities</option>
              {TASK_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-2 py-1.5 text-xs bg-white border border-[var(--spg-border)] rounded-[4px]"
            >
              <option value="ALL">All Categories</option>
              {TASK_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-2 py-1.5 text-xs bg-white border border-[var(--spg-border)] rounded-[4px]"
            >
              <option value="ALL">All Statuses</option>
              {TASK_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <label className="inline-flex items-center gap-1.5 text-xs text-[var(--spg-error)] font-medium px-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={onlyOverdue}
                onChange={(e) => setOnlyOverdue(e.target.checked)}
                className="accent-[#B91C1C]"
              />
              Overdue only
            </label>
          </>
        }
      />

      {filteredTasks.length === 0 ? (
        <EmptyState
          icon={<ClipboardCheck className="w-5 h-5" />}
          title="No tasks match current filters"
          description="Create an administrative task or clear filters to view other items."
        />
      ) : viewMode === 'list' ? (
        <div className="bg-[var(--spg-surface)] border border-[var(--spg-border)] rounded-[6px] divide-y divide-[var(--spg-border)]">
          {filteredTasks.map((task) => {
            const isOverdue = task.status !== 'Completed' && task.dueDate < today
            return (
              <div
                key={task.id}
                className={`p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  isOverdue ? 'bg-[#FEE2E2]/25' : ''
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <input
                    type="checkbox"
                    checked={task.status === 'Completed'}
                    onChange={() => {
                      toggleTaskCompletion(task.id)
                      notify('Task status updated', task.title, 'success')
                    }}
                    className="mt-1 w-4 h-4 accent-[#15803D] cursor-pointer shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <RegionBadge region={task.region} />
                      <span
                        className={`text-sm font-semibold ${
                          task.status === 'Completed'
                            ? 'line-through text-[var(--spg-text-secondary)]'
                            : 'text-[var(--spg-text-primary)]'
                        }`}
                      >
                        {task.title}
                      </span>
                      <StatusBadge status={task.priority} />
                      <StatusBadge status={task.status} />
                      {isOverdue && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--spg-error)]">
                          <AlertTriangle className="w-3 h-3" />
                          Overdue
                        </span>
                      )}
                    </div>
                    {task.description && (
                      <p className="text-xs text-[var(--spg-text-secondary)] mt-0.5">
                        {task.description}
                      </p>
                    )}
                    <div className="text-[11px] text-[var(--spg-text-secondary)] mt-1 flex flex-wrap gap-x-3 gap-y-0.5">
                      <span>Category: {task.category}</span>
                      <span>Assigned: {getStaffName(task.assignedStaffId)}</span>
                      {task.clientId && <span>Client: {getClientName(task.clientId)}</span>}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
                  <div className="text-right text-xs font-mono-num">
                    <div
                      className={
                        isOverdue ? 'text-[var(--spg-error)] font-bold' : 'text-[var(--spg-text-primary)]'
                      }
                    >
                      Due {formatDateCA(task.dueDate)}
                    </div>
                    {task.completionDate && (
                      <div className="text-[11px] text-[var(--spg-success)]">
                        Done {formatDateCA(task.completionDate)}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => openEdit(task)}
                    className="p-1.5 border border-[var(--spg-border)] rounded-[4px] bg-white hover:bg-[#F8F9FA]"
                    title="Edit task"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        /* Board View */
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {TASK_STATUSES.map((colStatus) => {
            const colTasks = filteredTasks.filter((t) => t.status === colStatus)
            return (
              <div
                key={colStatus}
                className="bg-[var(--spg-surface)] border border-[var(--spg-border)] rounded-[6px] p-3"
              >
                <div className="flex items-center justify-between pb-2 mb-3 border-b border-[var(--spg-border)]">
                  <StatusBadge status={colStatus} />
                  <span className="text-xs font-mono-num text-[var(--spg-text-secondary)]">
                    {colTasks.length}
                  </span>
                </div>
                <div className="space-y-2.5">
                  {colTasks.map((t) => {
                    const isOverdue = t.status !== 'Completed' && t.dueDate < today
                    return (
                      <div
                        key={t.id}
                        className={`p-3 rounded-[4px] border ${
                          isOverdue
                            ? 'border-[#FECACA] bg-[#FEE2E2]/30'
                            : 'border-[var(--spg-border)] bg-[#F9FAFB]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5 mb-1.5">
                          <RegionBadge region={t.region} />
                          <StatusBadge status={t.priority} />
                        </div>
                        <div className="text-xs font-semibold text-[var(--spg-text-primary)]">
                          {t.title}
                        </div>
                        <div className="text-[11px] text-[var(--spg-text-secondary)] mt-1">
                          {t.category} •{' '}
                          <span className="font-mono-num">{formatDateCA(t.dueDate)}</span>
                        </div>
                        <div className="mt-2.5 pt-2 border-t border-[var(--spg-border)] flex items-center justify-between gap-2">
                          <select
                            aria-label={`Change status for ${t.title}`}
                            value={t.status}
                            onChange={(e) => {
                              const next = e.target.value as TaskStatus
                              updateTask(t.id, {
                                status: next,
                                completionDate: next === 'Completed' ? today : undefined,
                              })
                            }}
                            className="px-2 py-1 text-[11px] bg-white border border-[var(--spg-border)] rounded-[4px]"
                          >
                            {TASK_STATUSES.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => openEdit(t)}
                            className="text-[11px] text-[var(--spg-text-secondary)] hover:text-[var(--spg-primary)]"
                          >
                            Edit
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        title={editingTask ? `Edit Task ${editingTask.id}` : 'New Administrative Task'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-3">
          <div>
            <label className="block text-xs font-medium mb-1">Task Title *</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-2.5 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px]"
            />
            {errors.title && <p className="text-xs text-[var(--spg-error)] mt-1">{errors.title}</p>}
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Description</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-2.5 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Region</label>
              <select
                value={region}
                onChange={(e) => setRegion(e.target.value as RegionCode)}
                className="w-full px-2 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px] bg-white"
              >
                <option value="OTT">Ottawa (OTT)</option>
                <option value="WPG">Winnipeg (WPG)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as TaskCategory)}
                className="w-full px-2 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px] bg-white"
              >
                {TASK_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="w-full px-2 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px] bg-white"
              >
                {TASK_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Due Date *</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-2 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
                className="w-full px-2 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px] bg-white"
              >
                {TASK_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Assigned Staff</label>
              <select
                value={assignedStaffId}
                onChange={(e) => setAssignedStaffId(e.target.value)}
                className="w-full px-2 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px] bg-white"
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
            <label className="block text-xs font-medium mb-1">Associated Client (Optional)</label>
            <select
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
              className="w-full px-2 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px] bg-white"
            >
              <option value="">None / General Office</option>
              {state.clients.map((c) => (
                <option key={c.id} value={c.id}>
                  [{c.region}] {c.id} — {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-[var(--spg-border)]">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-3.5 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px] bg-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 text-sm font-semibold bg-[var(--spg-primary)] text-white rounded-[4px]"
            >
              {editingTask ? 'Save Changes' : 'Create Task'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

