import type { DiscountType, QuotationLineItem, QuotationTotals } from '../types/domain'

/**
 * Rounds a monetary number to 2 decimal places using half-away-from-zero
 * epsilon compensation to avoid binary floating-point drift.
 */
export function roundCurrency(value: number): number {
  if (!Number.isFinite(value)) return 0
  const rounded = Math.round((value + Math.sign(value) * Number.EPSILON) * 100) / 100
  return Object.is(rounded, -0) ? 0 : rounded
}

export function calculateLineTotal(item: Pick<QuotationLineItem, 'quantity' | 'unitPrice'>): number {
  const qty = Math.max(0, Number.isFinite(item.quantity) ? item.quantity : 0)
  const price = Math.max(0, Number.isFinite(item.unitPrice) ? item.unitPrice : 0)
  return roundCurrency(qty * price)
}

export interface QuotationCalculationInput {
  lineItems: Pick<QuotationLineItem, 'quantity' | 'unitPrice'>[]
  markupPercent: number
  discountType: DiscountType
  discountValue: number
  taxRate: number
}

/**
 * Computes quotation financials cleanly separating Markup (applied on direct cost)
 * from Gross Margin ((subtotal - directCost) / subtotal).
 */
export function calculateQuotationTotals(input: QuotationCalculationInput): QuotationTotals {
  const directCost = roundCurrency(
    input.lineItems.reduce((sum, item) => sum + calculateLineTotal(item), 0),
  )

  const safeMarkupPct = Math.max(0, Number.isFinite(input.markupPercent) ? input.markupPercent : 0)
  const markupAmount = roundCurrency(directCost * (safeMarkupPct / 100))
  const grossBeforeDiscount = roundCurrency(directCost + markupAmount)

  const safeDiscountVal = Math.max(0, Number.isFinite(input.discountValue) ? input.discountValue : 0)
  const rawDiscount =
    input.discountType === 'percent'
      ? grossBeforeDiscount * (Math.min(100, safeDiscountVal) / 100)
      : safeDiscountVal

  const discountAmount = roundCurrency(Math.min(grossBeforeDiscount, rawDiscount))
  const subtotal = roundCurrency(Math.max(0, grossBeforeDiscount - discountAmount))

  const safeTaxRate = Math.max(0, Number.isFinite(input.taxRate) ? input.taxRate : 0)
  const taxAmount = roundCurrency(subtotal * safeTaxRate)
  const total = roundCurrency(subtotal + taxAmount)

  const grossMarginPercent =
    subtotal > 0 ? roundCurrency(((subtotal - directCost) / subtotal) * 100) : 0

  return {
    directCost,
    markupAmount,
    grossBeforeDiscount,
    discountAmount,
    subtotal,
    taxAmount,
    total,
    grossMarginPercent,
  }
}

export function calculateInvoiceAmounts(
  subtotal: number,
  taxRate: number,
): { subtotal: number; taxAmount: number; totalAmount: number } {
  const cleanSubtotal = roundCurrency(Math.max(0, subtotal))
  const cleanTaxRate = Math.max(0, taxRate)
  const taxAmount = roundCurrency(cleanSubtotal * cleanTaxRate)
  const totalAmount = roundCurrency(cleanSubtotal + taxAmount)
  return { subtotal: cleanSubtotal, taxAmount, totalAmount }
}

