import { createContext, useContext } from 'react'
import type {
  AdminTask,
  Client,
  CommunicationEntry,
  DocumentRecord,
  ExpenseRecord,
  InventoryItem,
  Invoice,
  OperationsState,
  ProjectHandover,
  Quotation,
  QuotationStatus,
  RegionalFinancialConfig,
  RegionCode,
  SiteVisit,
  Supplier,
  WorkspaceFilter,
} from '../types/domain'

export interface AppStateContextValue {
  state: OperationsState
  defaultRegionForCreate: RegionCode
  setWorkspace: (ws: WorkspaceFilter) => void
  updateRegionalConfig: (region: RegionCode, patch: Partial<RegionalFinancialConfig>) => void
  resetDemoData: () => void
  createClient: (
    input: Omit<Client, 'id' | 'createdAt' | 'archived' | 'communications'>,
  ) => Client
  updateClient: (clientId: string, patch: Partial<Client>) => void
  archiveClient: (clientId: string, archived: boolean) => void
  addClientCommunication: (
    clientId: string,
    entry: Omit<CommunicationEntry, 'id'>,
  ) => void
  createSiteVisit: (input: Omit<SiteVisit, 'id'>) => SiteVisit
  updateSiteVisit: (visitId: string, patch: Partial<SiteVisit>) => void
  convertVisitToQuotation: (visitId: string) => Quotation | null
  createQuotation: (
    input: Omit<Quotation, 'id' | 'history'>,
    actor?: string,
  ) => Quotation
  updateQuotation: (quotationId: string, patch: Partial<Quotation>) => void
  duplicateQuotation: (quotationId: string) => Quotation | null
  changeQuotationStatus: (
    quotationId: string,
    targetStatus: QuotationStatus,
    actor: string,
    note?: string,
  ) => void
  convertQuotationToHandover: (
    quotationId: string,
    assignedPersonnelIds?: string[],
  ) => ProjectHandover | null
  convertQuotationToInvoice: (quotationId: string) => Invoice | null
  updateHandover: (handoverId: string, patch: Partial<ProjectHandover>) => void
  createTask: (input: Omit<AdminTask, 'id'>) => AdminTask
  updateTask: (taskId: string, patch: Partial<AdminTask>) => void
  toggleTaskCompletion: (taskId: string) => void
  createInvoice: (input: Omit<Invoice, 'id'>) => Invoice
  updateInvoice: (invoiceId: string, patch: Partial<Invoice>) => void
  createExpense: (input: Omit<ExpenseRecord, 'id'>) => ExpenseRecord
  createSupplier: (input: Omit<Supplier, 'id'>) => Supplier
  createDocument: (input: Omit<DocumentRecord, 'id' | 'createdAt'>) => DocumentRecord
  updateDocument: (docId: string, patch: Partial<DocumentRecord>) => void
  createInventoryItem: (input: Omit<InventoryItem, 'id'>) => InventoryItem
  adjustInventoryQuantity: (itemId: string, delta: number, restockDate?: string) => void
}

export const AppStateContext = createContext<AppStateContextValue | null>(null)

export function useAppState(): AppStateContextValue {
  const ctx = useContext(AppStateContext)
  if (!ctx) throw new Error('useAppState must be used within AppStateProvider')
  return ctx
}

