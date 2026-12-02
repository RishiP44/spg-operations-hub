import { describe, expect, it } from 'vitest'
import { createSeedState } from '../data/seedData'
import {
  calculateInvoiceAmounts,
  calculateLineTotal,
  calculateQuotationTotals,
  roundCurrency,
} from '../utils/calculations'
import {
  canTransitionQuotation,
  createDraftInvoiceFromQuotation,
  createDraftQuotationFromVisit,
  createHandoverFromQuotation,
  transitionQuotationStatus,
} from '../utils/quotationTransitions'

describe('Quotation monetary calculations and rounding', () => {
  it('rounds floating-point edge values accurately to 2 decimals', () => {
    expect(roundCurrency(10.005)).toBe(10.01)
    expect(roundCurrency(1.005)).toBe(1.01)
    expect(roundCurrency(19.994)).toBe(19.99)
    expect(roundCurrency(-0)).toBe(0)
  })

  it('calculates line totals and direct cost subtotals accurately', () => {
    expect(calculateLineTotal({ quantity: 3.5, unitPrice: 12.345 })).toBe(43.21)
    const totals = calculateQuotationTotals({
      lineItems: [
        { quantity: 10, unitPrice: 45.5 }, // 455.00
        { quantity: 3, unitPrice: 100.33 }, // 300.99
      ],
      markupPercent: 0,
      discountType: 'fixed',
      discountValue: 0,
      taxRate: 0.13,
    })
    expect(totals.directCost).toBe(755.99)
    expect(totals.subtotal).toBe(755.99)
    expect(totals.taxAmount).toBe(98.28)
    expect(totals.total).toBe(854.27)
  })

  it('distinguishes markup on cost from gross margin and handles fixed/percent discounts', () => {
    // Direct cost = 1000.00; 25% markup -> +250.00 -> grossBeforeDiscount = 1250.00
    // Gross margin without discount = 250 / 1250 = 20.0%
    const noDiscount = calculateQuotationTotals({
      lineItems: [{ quantity: 1, unitPrice: 1000 }],
      markupPercent: 25,
      discountType: 'fixed',
      discountValue: 0,
      taxRate: 0.13,
    })
    expect(noDiscount.directCost).toBe(1000)
    expect(noDiscount.markupAmount).toBe(250)
    expect(noDiscount.subtotal).toBe(1250)
    expect(noDiscount.grossMarginPercent).toBe(20)
    expect(noDiscount.taxAmount).toBe(162.5)
    expect(noDiscount.total).toBe(1412.5)

    // 10% discount on 1250 = 125 -> subtotal 1125 -> MB 12% tax = 135 -> total 1260
    const pctDiscount = calculateQuotationTotals({
      lineItems: [{ quantity: 1, unitPrice: 1000 }],
      markupPercent: 25,
      discountType: 'percent',
      discountValue: 10,
      taxRate: 0.12,
    })
    expect(pctDiscount.discountAmount).toBe(125)
    expect(pctDiscount.subtotal).toBe(1125)
    expect(pctDiscount.taxAmount).toBe(135)
    expect(pctDiscount.total).toBe(1260)
    expect(pctDiscount.grossMarginPercent).toBe(11.11)
  })

  it('clamps discount so subtotal never becomes negative', () => {
    const totals = calculateQuotationTotals({
      lineItems: [{ quantity: 1, unitPrice: 100 }],
      markupPercent: 10,
      discountType: 'fixed',
      discountValue: 500,
      taxRate: 0.13,
    })
    expect(totals.discountAmount).toBe(110)
    expect(totals.subtotal).toBe(0)
    expect(totals.taxAmount).toBe(0)
    expect(totals.total).toBe(0)
  })

  it('applies configurable regional sales tax rates cleanly to invoices', () => {
    const ontario = calculateInvoiceAmounts(2500, 0.13)
    expect(ontario.taxAmount).toBe(325)
    expect(ontario.totalAmount).toBe(2825)

    const manitoba = calculateInvoiceAmounts(2500, 0.12)
    expect(manitoba.taxAmount).toBe(300)
    expect(manitoba.totalAmount).toBe(2800)
  })
})

describe('Quotation lifecycle transitions and entity conversions', () => {
  it('enforces valid quotation transitions and rejects invalid jumps', () => {
    const seed = createSeedState()
    const draftQuote = seed.quotations.find((q) => q.status === 'Draft')!
    expect(canTransitionQuotation('Draft', 'Internal review')).toBe(true)
    expect(canTransitionQuotation('Draft', 'Accepted')).toBe(false)

    const inReview = transitionQuotationStatus(draftQuote, 'Internal review', 'Coordinator')
    expect(inReview.status).toBe('Internal review')

    const approved = transitionQuotationStatus(inReview, 'Approved', 'HQ Manager', 'Verified')
    expect(approved.status).toBe('Approved')
    expect(approved.approvalDecision?.decision).toBe('Approved')

    const sent = transitionQuotationStatus(approved, 'Sent — simulated', 'Coordinator')
    expect(sent.status).toBe('Sent — simulated')

    const accepted = transitionQuotationStatus(sent, 'Accepted', 'Coordinator', 'Signed')
    expect(accepted.status).toBe('Accepted')
    expect(accepted.customerResponse?.outcome).toBe('Accepted')

    expect(() => transitionQuotationStatus(accepted, 'Draft', 'Coordinator')).toThrow()
  })

  it('preserves client, regional tax, and site visit details when generating a draft quotation', () => {
    const seed = createSeedState()
    const completedOttawaVisit = seed.siteVisits.find((v) => v.id === 'OTT-SV-2026-003')!
    const client = seed.clients.find((c) => c.id === completedOttawaVisit.clientId)!
    const cfg = seed.regionalSettings.OTT

    const generated = createDraftQuotationFromVisit(
      completedOttawaVisit,
      client,
      cfg,
      'OTT-Q-2026-099',
      '2026-12-01',
    )

    expect(generated.id).toBe('OTT-Q-2026-099')
    expect(generated.region).toBe('OTT')
    expect(generated.clientId).toBe(client.id)
    expect(generated.siteVisitId).toBe(completedOttawaVisit.id)
    expect(generated.projectAddress).toBe(completedOttawaVisit.propertyAddress)
    expect(generated.taxRate).toBe(0.13)
    expect(generated.status).toBe('Draft')
    expect(generated.scopeOfWork).toContain(completedOttawaVisit.measurementsObservations)
  })

  it('converts only Accepted quotations into Project Handover and Draft Invoice records', () => {
    const seed = createSeedState()
    const draftQuote = seed.quotations.find((q) => q.status === 'Draft')!
    const acceptedQuote = seed.quotations.find((q) => q.status === 'Accepted')!
    const client = seed.clients.find((c) => c.id === acceptedQuote.clientId)!
    const visit = seed.siteVisits.find((v) => v.id === acceptedQuote.siteVisitId)

    expect(() =>
      createHandoverFromQuotation(draftQuote, client, visit, [], 'OTT-PRJ-2026-099'),
    ).toThrow()
    expect(() => createDraftInvoiceFromQuotation(draftQuote, 'OTT-INV-2026-099')).toThrow()

    const handover = createHandoverFromQuotation(
      acceptedQuote,
      client,
      visit,
      ['STF-OTT-02'],
      'OTT-PRJ-2026-099',
      '2026-12-01',
    )
    expect(handover.quotationId).toBe(acceptedQuote.id)
    expect(handover.clientId).toBe(client.id)
    expect(handover.region).toBe('OTT')
    expect(handover.handoverStatus).toBe('Pending Setup')

    const invoice = createDraftInvoiceFromQuotation(
      acceptedQuote,
      'OTT-INV-2026-099',
      '2026-12-01',
    )
    const totals = calculateQuotationTotals(acceptedQuote)
    expect(invoice.subtotal).toBe(totals.subtotal)
    expect(invoice.taxAmount).toBe(totals.taxAmount)
    expect(invoice.totalAmount).toBe(totals.total)
    expect(invoice.status).toBe('Draft')
  })
})

