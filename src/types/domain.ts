export type RegionCode = 'OTT' | 'WPG'

export type WorkspaceFilter = 'ALL' | RegionCode

export interface RegionalFinancialConfig {
  code: RegionCode
  label: string
  shortLabel: string
  province: string
  taxName: string
  taxRate: number // decimal, e.g. 0.13 for 13%
  defaultValidityDays: number
  refPrefix: string
}

export interface StaffMember {
  id: string
  name: string
  role: string
  region: RegionCode
  email: string
  phone: string
  isFieldStaff: boolean
}

export type ClientStatus =
  | 'New inquiry'
  | 'Contacted'
  | 'Site visit scheduled'
  | 'Quotation in preparation'
  | 'Quotation submitted'
  | 'Accepted'
  | 'Declined'
  | 'Closed'

export type PreferredContact = 'Phone' | 'Email' | 'Either'

export type InquirySource =
  | 'Website'
  | 'Referral'
  | 'Phone Inquiry'
  | 'Repeat Client'
  | 'Commercial Lead'

export interface CommunicationEntry {
  id: string
  date: string
  channel: 'Phone' | 'Email' | 'In-Person'
  direction: 'Inbound' | 'Outbound'
  summary: string
  recordedBy: string
}

export interface Client {
  id: string
  region: RegionCode
  name: string
  phone: string
  email: string
  propertyAddress: string
  preferredContact: PreferredContact
  inquirySource: InquirySource
  requestedService: string
  assignedStaffId: string
  createdAt: string
  followUpDate?: string
  status: ClientStatus
  internalNotes: string
  archived: boolean
  communications: CommunicationEntry[]
}

export type VisitStatus =
  | 'Scheduled'
  | 'Completed'
  | 'Rescheduled'
  | 'Cancelled'
  | 'Awaiting follow-up'

export interface VisitChecklistItem {
  id: string
  label: string
  checked: boolean
}

export interface SimulatedPhoto {
  id: string
  caption: string
  areaTag: string
  capturedAt: string
}

export interface SiteVisit {
  id: string
  region: RegionCode
  clientId: string
  propertyAddress: string
  scheduledDate: string
  scheduledTime: string
  assignedStaffId: string
  purpose: string
  requestedWork: string
  propertyAccessNotes: string
  measurementsObservations: string
  materialsPotentiallyRequired: string
  additionalRequirements: string
  customerConcerns: string
  followUpActions: string
  checklist: VisitChecklistItem[]
  simulatedPhotos: SimulatedPhoto[]
  status: VisitStatus
}

export type LineItemCategory =
  | 'Materials'
  | 'Labour'
  | 'Equipment'
  | 'Transportation'
  | 'Subcontracting'
  | 'Other'

export interface QuotationLineItem {
  id: string
  description: string
  category: LineItemCategory
  quantity: number
  unit: string
  unitPrice: number
}

export type QuotationStatus =
  | 'Draft'
  | 'Internal review'
  | 'Approved'
  | 'Sent — simulated'
  | 'Awaiting response'
  | 'Accepted'
  | 'Declined'
  | 'Expired'

export type DiscountType = 'fixed' | 'percent'

export interface QuotationHistoryEntry {
  id: string
  timestamp: string
  action: string
  actor: string
  note?: string
}

export interface ApprovalDecision {
  reviewer: string
  decidedAt: string
  decision: 'Approved' | 'Returned to Draft'
  notes: string
}

export interface CustomerResponseRecord {
  respondedAt: string
  outcome: 'Accepted' | 'Declined'
  notes: string
}

export interface Quotation {
  id: string
  region: RegionCode
  clientId: string
  siteVisitId?: string
  projectTitle: string
  projectAddress: string
  dateIssued: string
  expirationDate: string
  scopeOfWork: string
  assumptions: string
  exclusions: string
  estimatedTimeline: string
  internalNotes: string
  customerNotes: string
  lineItems: QuotationLineItem[]
  markupPercent: number
  discountType: DiscountType
  discountValue: number
  taxName: string
  taxRate: number
  status: QuotationStatus
  approvalDecision?: ApprovalDecision
  customerResponse?: CustomerResponseRecord
  history: QuotationHistoryEntry[]
}

export interface QuotationTotals {
  directCost: number
  markupAmount: number
  grossBeforeDiscount: number
  discountAmount: number
  subtotal: number
  taxAmount: number
  total: number
  grossMarginPercent: number
}

export type HandoverStatus = 'Pending Setup' | 'Ready for Field Team' | 'Handed Over'

export interface HandoverActionItem {
  id: string
  label: string
  completed: boolean
}

export interface ProjectHandover {
  id: string
  region: RegionCode
  clientId: string
  quotationId: string
  siteVisitId?: string
  projectTitle: string
  propertyAddress: string
  agreedScopeOfWork: string
  siteAssessmentNotes: string
  expectedStartDate: string
  assignedPersonnelIds: string[]
  documentationRefs: string[]
  specialCustomerRequirements: string
  outstandingAdminActions: HandoverActionItem[]
  handoverStatus: HandoverStatus
  createdAt: string
}

export type TaskCategory =
  | 'Client follow-up'
  | 'Quotation preparation'
  | 'Documentation'
  | 'Appointment scheduling'
  | 'Invoice follow-up'
  | 'Supplier communication'
  | 'General administration'

export type TaskPriority = 'Low' | 'Medium' | 'High' | 'Urgent'
export type TaskStatus = 'Pending' | 'In Progress' | 'Completed'

export interface AdminTask {
  id: string
  region: RegionCode
  title: string
  description: string
  category: TaskCategory
  clientId?: string
  quotationId?: string
  handoverId?: string
  assignedStaffId: string
  priority: TaskPriority
  dueDate: string
  status: TaskStatus
  completionDate?: string
}

export type InvoiceStatus = 'Draft' | 'Issued' | 'Partially paid' | 'Paid' | 'Overdue'

export interface Invoice {
  id: string
  region: RegionCode
  clientId: string
  quotationId?: string
  projectTitle: string
  dateIssued: string
  dueDate: string
  subtotal: number
  taxName: string
  taxRate: number
  taxAmount: number
  totalAmount: number
  amountPaid: number
  status: InvoiceStatus
  notes: string
}

export type ExpenseCategory =
  | 'Materials'
  | 'Equipment Rental'
  | 'Subcontractor'
  | 'Fuel & Fleet'
  | 'Office & Admin'
  | 'Permits & Fees'

export interface ExpenseRecord {
  id: string
  region: RegionCode
  date: string
  vendor: string
  supplierId?: string
  category: ExpenseCategory
  description: string
  amount: number
  taxAmount: number
  handoverId?: string
  status: 'Recorded' | 'Reviewed'
}

export interface Supplier {
  id: string
  region: RegionCode
  name: string
  category: string
  contactName: string
  phone: string
  email: string
  accountRef: string
  city: string
  notes: string
}

export type DocumentCategory =
  | 'Client correspondence'
  | 'Site assessments'
  | 'Quotations'
  | 'Invoices'
  | 'Receipts'
  | 'Purchase orders'
  | 'Agreements'
  | 'Project documentation'

export interface DocumentRecord {
  id: string
  region: RegionCode
  title: string
  category: DocumentCategory
  clientId?: string
  quotationId?: string
  handoverId?: string
  fileName: string
  fileType: string
  createdAt: string
  uploadedBy: string
  status: 'Draft' | 'Verified' | 'Filed'
  notes: string
}

export type InventoryCategory =
  | 'Paper & Printing'
  | 'Stationery'
  | 'Field Gear & PPE'
  | 'Signage & Forms'
  | 'Breakroom & Facility'

export interface InventoryItem {
  id: string
  region: RegionCode
  name: string
  category: InventoryCategory
  currentQuantity: number
  minimumStockLevel: number
  unit: string
  supplierId?: string
  lastReplenishmentDate: string
}

export interface ActivityEvent {
  id: string
  region: RegionCode
  timestamp: string
  module: 'Clients' | 'Site Visits' | 'Quotations' | 'Handover' | 'Tasks' | 'Finance' | 'Documents' | 'Inventory'
  summary: string
  refId?: string
}

export interface OperationsState {
  activeWorkspace: WorkspaceFilter
  regionalSettings: Record<RegionCode, RegionalFinancialConfig>
  staff: StaffMember[]
  clients: Client[]
  siteVisits: SiteVisit[]
  quotations: Quotation[]
  handovers: ProjectHandover[]
  tasks: AdminTask[]
  invoices: Invoice[]
  expenses: ExpenseRecord[]
  suppliers: Supplier[]
  documents: DocumentRecord[]
  inventory: InventoryItem[]
  activityLog: ActivityEvent[]
}

