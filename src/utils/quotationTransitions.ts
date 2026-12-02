import type {
  Client,
  Invoice,
  ProjectHandover,
  Quotation,
  QuotationLineItem,
  QuotationStatus,
  RegionalFinancialConfig,
  SiteVisit,
} from '../types/domain'
import { calculateInvoiceAmounts, calculateQuotationTotals } from './calculations'
import { addDaysISO, getTimestampLabel, getTodayISO } from './formatters'

export const ALLOWED_QUOTATION_TRANSITIONS: Record<QuotationStatus, QuotationStatus[]> = {
  Draft: ['Internal review'],
  'Internal review': ['Approved', 'Draft'],
  Approved: ['Sent — simulated', 'Draft'],
  'Sent — simulated': ['Awaiting response', 'Accepted', 'Declined', 'Expired'],
  'Awaiting response': ['Accepted', 'Declined', 'Expired'],
  Accepted: [],
  Declined: ['Draft'],
  Expired: ['Draft'],
}

export function canTransitionQuotation(from: QuotationStatus, to: QuotationStatus): boolean {
  return ALLOWED_QUOTATION_TRANSITIONS[from]?.includes(to) ?? false
}

export function transitionQuotationStatus(
  quotation: Quotation,
  targetStatus: QuotationStatus,
  actor: string,
  note?: string,
): Quotation {
  if (!canTransitionQuotation(quotation.status, targetStatus)) {
    throw new Error(`Invalid quotation status transition: ${quotation.status} -> ${targetStatus}`)
  }

  const timestamp = getTimestampLabel()
  const updated: Quotation = {
    ...quotation,
    status: targetStatus,
    history: [
      ...quotation.history,
      {
        id: `QH-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        timestamp,
        action: `Status changed to ${targetStatus}`,
        actor,
        note,
      },
    ],
  }

  if (quotation.status === 'Internal review' && targetStatus === 'Approved') {
    updated.approvalDecision = {
      reviewer: actor,
      decidedAt: timestamp,
      decision: 'Approved',
      notes: note || 'Approved in simulated HQ management review.',
    }
  } else if (quotation.status === 'Internal review' && targetStatus === 'Draft') {
    updated.approvalDecision = {
      reviewer: actor,
      decidedAt: timestamp,
      decision: 'Returned to Draft',
      notes: note || 'Returned for revision.',
    }
  }

  if (targetStatus === 'Accepted' || targetStatus === 'Declined') {
    updated.customerResponse = {
      respondedAt: getTodayISO(),
      outcome: targetStatus,
      notes: note || `Customer response recorded as ${targetStatus}.`,
    }
  }

  return updated
}

export function createDraftQuotationFromVisit(
  visit: SiteVisit,
  client: Client,
  regionalConfig: RegionalFinancialConfig,
  newQuotationId: string,
  issuedDate = getTodayISO(),
): Quotation {
  const suggestedItems: QuotationLineItem[] = []

  if (visit.materialsPotentiallyRequired.trim()) {
    suggestedItems.push({
      id: `LI-${Date.now()}-1`,
      description: `Materials allowance: ${visit.materialsPotentiallyRequired.trim()}`,
      category: 'Materials',
      quantity: 1,
      unit: 'lot',
      unitPrice: 0,
    })
  }

  suggestedItems.push({
    id: `LI-${Date.now()}-2`,
    description: `Site installation & carpentry labour (${visit.requestedWork || client.requestedService})`,
    category: 'Labour',
    quantity: 16,
    unit: 'hrs',
    unitPrice: 78,
  })

  return {
    id: newQuotationId,
    region: visit.region,
    clientId: client.id,
    siteVisitId: visit.id,
    projectTitle: `${client.requestedService} — ${client.name}`,
    projectAddress: visit.propertyAddress || client.propertyAddress,
    dateIssued: issuedDate,
    expirationDate: addDaysISO(issuedDate, regionalConfig.defaultValidityDays),
    scopeOfWork: [
      visit.requestedWork,
      visit.measurementsObservations ? `Site observations: ${visit.measurementsObservations}` : '',
      visit.additionalRequirements ? `Requirements: ${visit.additionalRequirements}` : '',
    ]
      .filter(Boolean)
      .join('\n\n'),
    assumptions: 'Work performed during standard weekday operating hours unless noted otherwise.',
    exclusions: 'Hidden structural or plumbing deficiencies not visible during non-invasive assessment.',
    estimatedTimeline: 'To be confirmed upon acceptance',
    internalNotes: [
      `Generated from site visit ${visit.id}.`,
      visit.propertyAccessNotes ? `Access: ${visit.propertyAccessNotes}` : '',
      visit.customerConcerns ? `Client concerns: ${visit.customerConcerns}` : '',
    ]
      .filter(Boolean)
      .join(' '),
    customerNotes: visit.customerConcerns
      ? `Customer note addressed: ${visit.customerConcerns}`
      : 'All work areas protected and cleaned daily.',
    lineItems: suggestedItems,
    markupPercent: 18,
    discountType: 'fixed',
    discountValue: 0,
    taxName: regionalConfig.taxName,
    taxRate: regionalConfig.taxRate,
    status: 'Draft',
    history: [
      {
        id: `QH-${Date.now()}`,
        timestamp: getTimestampLabel(),
        action: `Draft quotation generated from site visit ${visit.id}`,
        actor: 'Operations Coordinator (Demo)',
      },
    ],
  }
}

export function createHandoverFromQuotation(
  quotation: Quotation,
  client: Client,
  visit: SiteVisit | undefined,
  assignedPersonnelIds: string[],
  newHandoverId: string,
  createdAt = getTodayISO(),
): ProjectHandover {
  if (quotation.status !== 'Accepted') {
    throw new Error('Project handover can only be created from an Accepted quotation.')
  }

  return {
    id: newHandoverId,
    region: quotation.region,
    clientId: client.id,
    quotationId: quotation.id,
    siteVisitId: quotation.siteVisitId,
    projectTitle: quotation.projectTitle,
    propertyAddress: quotation.projectAddress,
    agreedScopeOfWork: quotation.scopeOfWork,
    siteAssessmentNotes:
      visit?.measurementsObservations ||
      visit?.propertyAccessNotes ||
      quotation.internalNotes ||
      'Refer to approved quotation scope.',
    expectedStartDate: addDaysISO(createdAt, 14),
    assignedPersonnelIds: assignedPersonnelIds.length > 0 ? assignedPersonnelIds : [client.assignedStaffId],
    documentationRefs: [],
    specialCustomerRequirements:
      visit?.customerConcerns || quotation.customerNotes || 'Confirm site access 48h prior to start.',
    outstandingAdminActions: [
      { id: `HA-${Date.now()}-1`, label: 'Confirm mobilization date with client', completed: false },
      { id: `HA-${Date.now()}-2`, label: 'Verify deposit invoice & material lead times', completed: false },
      { id: `HA-${Date.now()}-3`, label: 'Brief field crew on site access & safety notes', completed: false },
    ],
    handoverStatus: 'Pending Setup',
    createdAt,
  }
}

export function createDraftInvoiceFromQuotation(
  quotation: Quotation,
  newInvoiceId: string,
  issuedDate = getTodayISO(),
): Invoice {
  if (quotation.status !== 'Accepted') {
    throw new Error('Illustrative invoice can only be generated from an Accepted quotation.')
  }
  const totals = calculateQuotationTotals(quotation)
  const amounts = calculateInvoiceAmounts(totals.subtotal, quotation.taxRate)

  return {
    id: newInvoiceId,
    region: quotation.region,
    clientId: quotation.clientId,
    quotationId: quotation.id,
    projectTitle: `${quotation.projectTitle} (Illustrative Billing)`,
    dateIssued: issuedDate,
    dueDate: addDaysISO(issuedDate, 14),
    subtotal: amounts.subtotal,
    taxName: quotation.taxName,
    taxRate: quotation.taxRate,
    taxAmount: amounts.taxAmount,
    totalAmount: amounts.totalAmount,
    amountPaid: 0,
    status: 'Draft',
    notes: `Generated from accepted quotation ${quotation.id}. Conceptual administrative draft for review/export.`,
  }
}

