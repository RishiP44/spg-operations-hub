import { describe, expect, it } from 'vitest'
import { createSeedState } from '../data/seedData'
import { calculateQuotationTotals } from '../utils/calculations'
import { buildCsvContent } from '../utils/csv'
import { computeDashboardMetrics } from '../utils/dashboardMetrics'
import { generateNextRef } from '../utils/formatters'
import {
  createDraftInvoiceFromQuotation,
  createDraftQuotationFromVisit,
  createHandoverFromQuotation,
  transitionQuotationStatus,
} from '../utils/quotationTransitions'
import {
  validateClientForm,
  validateQuotationForm,
  validateSiteVisitForm,
  validateTaskForm,
} from '../utils/validation'

describe('End-to-end QA workflow & form validation', () => {
  it('validates client, site visit, quotation, and task forms properly', () => {
    expect(
      Object.keys(
        validateClientForm({
          name: '',
          phone: '',
          email: 'bad-email',
          propertyAddress: '',
          requestedService: '',
        }),
      ),
    ).toEqual(['name', 'email', 'propertyAddress', 'requestedService'])

    expect(
      validateClientForm({
        name: 'Test',
        phone: '',
        email: '',
        propertyAddress: '100 Queen St',
        requestedService: 'Drywall repair',
      }),
    ).toHaveProperty('phone')

    expect(
      validateSiteVisitForm({
        clientId: 'OTT-CL-001',
        propertyAddress: '100 Queen St, Ottawa, ON',
        scheduledDate: '2026-12-10',
        scheduledTime: '09:00',
        purpose: 'Measure room',
      }),
    ).toEqual({})

    expect(
      validateQuotationForm({
        clientId: 'OTT-CL-001',
        projectTitle: 'Deck',
        projectAddress: '100 Queen St',
        dateIssued: '2026-12-10',
        expirationDate: '2026-12-01',
        lineItems: [],
      }),
    ).toHaveProperty('expirationDate')

    expect(validateTaskForm({ title: '', dueDate: '' })).toEqual({
      title: 'Task title is required.',
      dueDate: 'Due date is required.',
    })
  })

  it('generates sequential regional references and escapes CSV fields per RFC 4180', () => {
    expect(generateNextRef('OTT-Q', 2026, ['OTT-Q-2026-001', 'OTT-Q-2026-006'])).toBe(
      'OTT-Q-2026-007',
    )
    const csv = buildCsvContent(
      ['ID', 'Notes'],
      [['OTT-1', 'Line "with quotes", and comma']],
    )
    expect(csv).toBe('ID,Notes\r\nOTT-1,"Line ""with quotes"", and comma"')
  })

  it('executes full 16-step Ottawa workflow and updates dashboard metrics consistently', () => {
    const state = createSeedState()
    const baselineMetrics = computeDashboardMetrics(state, '2026-12-01')

    const newClient = {
      id: 'OTT-CL-008',
      region: 'OTT' as const,
      name: 'Veronique Leduc',
      phone: '613-555-0190',
      email: 'v.leduc@example.ca',
      propertyAddress: '142 Somerset St W, Ottawa, ON',
      preferredContact: 'Email' as const,
      inquirySource: 'Website' as const,
      requestedService: 'Interior renovation',
      assignedStaffId: 'STF-OTT-02',
      createdAt: '2026-12-01',
      status: 'Site visit scheduled' as const,
      internalNotes: '',
      archived: false,
      communications: [],
    }

    const newVisit = {
      id: 'OTT-SV-2026-006',
      region: 'OTT' as const,
      clientId: newClient.id,
      propertyAddress: newClient.propertyAddress,
      scheduledDate: '2026-12-02',
      scheduledTime: '10:00',
      assignedStaffId: 'STF-OTT-02',
      purpose: 'Main room renovation survey',
      requestedWork: 'Interior renovation',
      propertyAccessNotes: 'Front street parking',
      measurementsObservations: '450 sq ft open room',
      materialsPotentiallyRequired: 'Drywall, framing, paint',
      additionalRequirements: '',
      customerConcerns: 'Minimal noise',
      followUpActions: 'Prepare draft quote',
      checklist: [{ id: 'CHK-1', label: 'Dimensions recorded', checked: true }],
      simulatedPhotos: [],
      status: 'Completed' as const,
    }

    let quote = createDraftQuotationFromVisit(
      newVisit,
      newClient,
      state.regionalSettings.OTT,
      'OTT-Q-2026-007',
      '2026-12-01',
    )
    quote = {
      ...quote,
      lineItems: [
        {
          id: 'LI-QA-1',
          description: 'Materials & drywall',
          category: 'Materials',
          quantity: 1,
          unit: 'lot',
          unitPrice: 2000,
        },
        {
          id: 'LI-QA-2',
          description: 'Renovation labour',
          category: 'Labour',
          quantity: 30,
          unit: 'hrs',
          unitPrice: 80,
        },
      ],
      markupPercent: 20,
    }
    const totals = calculateQuotationTotals(quote)
    // Direct cost = 4400, 20% markup = 880, subtotal = 5280, 13% ON HST = 686.40, total = 5966.40
    expect(totals.subtotal).toBe(5280)
    expect(totals.taxAmount).toBe(686.4)
    expect(totals.total).toBe(5966.4)

    quote = transitionQuotationStatus(quote, 'Internal review', 'Claire Tremblay (Demo)')
    quote = transitionQuotationStatus(quote, 'Approved', 'David Kowalski (Demo)')
    quote = transitionQuotationStatus(quote, 'Sent — simulated', 'Claire Tremblay (Demo)')
    quote = transitionQuotationStatus(quote, 'Accepted', 'Claire Tremblay (Demo)')

    const handover = createHandoverFromQuotation(
      quote,
      newClient,
      newVisit,
      ['STF-OTT-02'],
      'OTT-PRJ-2026-003',
      '2026-12-01',
    )
    const invoice = createDraftInvoiceFromQuotation(quote, 'OTT-INV-2026-005', '2026-12-01')

    const nextState = {
      ...state,
      clients: [newClient, ...state.clients],
      siteVisits: [newVisit, ...state.siteVisits],
      quotations: [quote, ...state.quotations],
      handovers: [handover, ...state.handovers],
      invoices: [invoice, ...state.invoices],
    }

    const updatedMetrics = computeDashboardMetrics(nextState, '2026-12-01')
    expect(updatedMetrics.acceptedQuotationsCount).toBe(
      baselineMetrics.acceptedQuotationsCount + 1,
    )
    expect(updatedMetrics.acceptedRevenueSubtotal).toBe(
      baselineMetrics.acceptedRevenueSubtotal + 5280,
    )
    expect(updatedMetrics.activeHandoversCount).toBe(baselineMetrics.activeHandoversCount + 1)
  })
})

