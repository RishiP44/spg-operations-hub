import { AlertTriangle, Download, Minus, Package, Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { DataTable, type TableColumn } from '../../components/ui/DataTable'
import { Modal } from '../../components/ui/Modal'
import { PageHeader } from '../../components/ui/PageHeader'
import { SearchFilterBar } from '../../components/ui/SearchFilterBar'
import { RegionBadge, StatusBadge } from '../../components/ui/StatusBadge'
import { useAppState } from '../../state/appStore'
import { useToast } from '../../state/toastStore'
import type { InventoryCategory, InventoryItem, RegionCode } from '../../types/domain'
import { buildCsvContent, downloadCsv } from '../../utils/csv'
import { filterByWorkspace } from '../../utils/dashboardMetrics'
import { formatDateCA, getTodayISO } from '../../utils/formatters'

const INVENTORY_CATEGORIES: InventoryCategory[] = [
  'Paper & Printing',
  'Stationery',
  'Field Gear & PPE',
  'Signage & Forms',
  'Breakroom & Facility',
]

export function InventoryPage() {
  const { state, defaultRegionForCreate, createInventoryItem, adjustInventoryQuantity } =
    useAppState()
  const { notify } = useToast()

  const [search, setSearch] = useState('')
  const [onlyLowStock, setOnlyLowStock] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)

  const [region, setRegion] = useState<RegionCode>(defaultRegionForCreate)
  const [name, setName] = useState('')
  const [category, setCategory] = useState<InventoryCategory>('Paper & Printing')
  const [currentQuantity, setCurrentQuantity] = useState(5)
  const [minimumStockLevel, setMinimumStockLevel] = useState(3)
  const [unit, setUnit] = useState('units')
  const [supplierId, setSupplierId] = useState('')

  const visibleItems = useMemo(() => {
    const q = search.trim().toLowerCase()
    return filterByWorkspace(state.inventory, state.activeWorkspace).filter((item) => {
      const low = item.currentQuantity <= item.minimumStockLevel
      if (onlyLowStock && !low) return false
      if (!q) return true
      return (
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q)
      )
    })
  }, [onlyLowStock, search, state.activeWorkspace, state.inventory])

  const lowStockCount = useMemo(
    () =>
      filterByWorkspace(state.inventory, state.activeWorkspace).filter(
        (i) => i.currentQuantity <= i.minimumStockLevel,
      ).length,
    [state.activeWorkspace, state.inventory],
  )

  const getSupplierName = (id?: string) =>
    id ? state.suppliers.find((s) => s.id === id)?.name ?? '—' : '—'

  function handleExportCsv() {
    const csv = buildCsvContent(
      ['Item ID', 'Region', 'Name', 'Category', 'Quantity', 'Min Level', 'Unit', 'Reorder Status', 'Last Replenished'],
      visibleItems.map((i) => [
        i.id,
        i.region,
        i.name,
        i.category,
        i.currentQuantity,
        i.minimumStockLevel,
        i.unit,
        i.currentQuantity <= i.minimumStockLevel ? 'Reorder Needed' : 'In Stock',
        i.lastReplenishmentDate,
      ]),
    )
    downloadCsv('spg-office-inventory.csv', csv)
    notify('Inventory exported to CSV', undefined, 'success')
  }

  function handleCreateItem(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    const created = createInventoryItem({
      region,
      name: name.trim(),
      category,
      currentQuantity: Math.max(0, currentQuantity),
      minimumStockLevel: Math.max(0, minimumStockLevel),
      unit: unit.trim() || 'units',
      supplierId: supplierId || undefined,
      lastReplenishmentDate: getTodayISO(),
    })
    setModalOpen(false)
    setName('')
    notify('Inventory item added', created.name, 'success')
  }

  const columns: TableColumn<InventoryItem>[] = [
    {
      key: 'name',
      header: 'Supply Item',
      render: (item) => (
        <div>
          <div className="flex items-center gap-1.5">
            <RegionBadge region={item.region} />
            <span className="font-semibold text-[var(--spg-text-primary)]">{item.name}</span>
          </div>
          <div className="text-xs text-[var(--spg-text-secondary)] mt-0.5">
            {item.category} • Supplier: {getSupplierName(item.supplierId)}
          </div>
        </div>
      ),
    },
    {
      key: 'qty',
      header: 'Current / Min',
      align: 'right',
      render: (item) => (
        <div className="font-mono-num text-xs">
          <span
            className={
              item.currentQuantity <= item.minimumStockLevel
                ? 'font-bold text-[var(--spg-error)]'
                : 'font-semibold'
            }
          >
            {item.currentQuantity}
          </span>
          <span className="text-[var(--spg-text-secondary)]">
            {' '}
            / {item.minimumStockLevel} {item.unit}
          </span>
        </div>
      ),
    },
    {
      key: 'replenished',
      header: 'Last Replenished',
      render: (item) => (
        <span className="font-mono-num text-xs">{formatDateCA(item.lastReplenishmentDate)}</span>
      ),
    },
    {
      key: 'status',
      header: 'Reorder Status',
      render: (item) => (
        <StatusBadge
          status={item.currentQuantity <= item.minimumStockLevel ? 'Reorder Needed' : 'In Stock'}
        />
      ),
    },
    {
      key: 'adjust',
      header: 'Adjust Stock',
      render: (item) => (
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => adjustInventoryQuantity(item.id, -1)}
            className="p-1 border border-[var(--spg-border)] rounded-[4px] bg-white hover:bg-[#F8F9FA]"
            title="Consume 1"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => adjustInventoryQuantity(item.id, 1)}
            className="p-1 border border-[var(--spg-border)] rounded-[4px] bg-white hover:bg-[#F8F9FA]"
            title="Add 1"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              adjustInventoryQuantity(item.id, 5)
              notify('Stock replenished (+5)', item.name, 'success')
            }}
            className="px-2 py-1 text-[11px] font-medium border border-[var(--spg-border)] rounded-[4px] bg-[#F8F9FA] hover:bg-[#E2E8F0]"
          >
            +5 Restock
          </button>
        </div>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        title="Office & Field Supply Inventory"
        subtitle="Track office consumables, site clipboards, and PPE kits with automatic minimum-stock alerts."
        actions={
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-[var(--spg-border)] bg-white rounded-[4px]"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={() => {
                setRegion(defaultRegionForCreate)
                setModalOpen(true)
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-[var(--spg-primary)] text-white rounded-[4px]"
            >
              <Plus className="w-4 h-4" />
              Add Supply Item
            </button>
          </div>
        }
      />

      {lowStockCount > 0 && (
        <div className="mb-4 p-3 rounded-[6px] bg-[#FEE2E2]/60 border border-[#FECACA] flex items-center gap-2 text-xs text-[#991B1B]">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>
            <strong>{lowStockCount} item{lowStockCount === 1 ? '' : 's'}</strong> in the active workspace are at or below minimum stock level and flagged for reorder.
          </span>
        </div>
      )}

      <SearchFilterBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search supplies by name or category..."
        filters={
          <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--spg-error)] cursor-pointer">
            <input
              type="checkbox"
              checked={onlyLowStock}
              onChange={(e) => setOnlyLowStock(e.target.checked)}
              className="accent-[#B91C1C]"
            />
            Reorder needed only
          </label>
        }
      />

      <DataTable
        columns={columns}
        rows={visibleItems}
        getRowKey={(i) => i.id}
        emptyState={
          <div className="p-8 text-center bg-white border border-[var(--spg-border)] rounded-[6px]">
            <Package className="w-6 h-6 mx-auto text-[var(--spg-secondary)] mb-2" />
            <p className="text-sm font-semibold">No matching inventory items</p>
          </div>
        }
      />

      <Modal open={modalOpen} title="Add Office Supply Item" onClose={() => setModalOpen(false)} maxWidthClass="max-w-md">
        <form onSubmit={handleCreateItem} className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-medium mb-1">Region</label>
              <select value={region} onChange={(e) => setRegion(e.target.value as RegionCode)} className="w-full px-2 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px] bg-white">
                <option value="OTT">Ottawa</option>
                <option value="WPG">Winnipeg</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Category</label>
              <select value={category} onChange={(e) => setCategory(e.target.value as InventoryCategory)} className="w-full px-2 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px] bg-white">
                {INVENTORY_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Item Name *</label>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} required className="w-full px-2.5 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px]" />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-xs font-medium mb-1">Current Qty</label>
              <input type="number" min={0} value={currentQuantity} onChange={(e) => setCurrentQuantity(Number(e.target.value))} className="w-full px-2 py-1.5 text-sm font-mono-num border border-[var(--spg-border)] rounded-[4px]" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Min Level</label>
              <input type="number" min={0} value={minimumStockLevel} onChange={(e) => setMinimumStockLevel(Number(e.target.value))} className="w-full px-2 py-1.5 text-sm font-mono-num border border-[var(--spg-border)] rounded-[4px]" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Unit</label>
              <input type="text" value={unit} onChange={(e) => setUnit(e.target.value)} className="w-full px-2 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px]" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Preferred Supplier</label>
            <select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className="w-full px-2 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px] bg-white">
              <option value="">None</option>
              {state.suppliers.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.region})</option>)}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--spg-border)]">
            <button type="button" onClick={() => setModalOpen(false)} className="px-3 py-1.5 text-xs border border-[var(--spg-border)] rounded-[4px]">Cancel</button>
            <button type="submit" className="px-4 py-1.5 text-xs font-semibold bg-[var(--spg-primary)] text-white rounded-[4px]">Add Item</button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

