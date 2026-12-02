import { Printer, X } from 'lucide-react'
import type { Client, Quotation, RegionalFinancialConfig } from '../../types/domain'
import { calculateLineTotal, calculateQuotationTotals, roundCurrency } from '../../utils/calculations'
import { formatCAD, formatDateCA } from '../../utils/formatters'

interface QuotationCustomerPreviewProps {
  quotation: Quotation
  client: Client | undefined
  regionalConfig: RegionalFinancialConfig
  onClose: () => void
}

export function QuotationCustomerPreview({
  quotation,
  client,
  regionalConfig,
  onClose,
}: QuotationCustomerPreviewProps) {
  const totals = calculateQuotationTotals(quotation)

  // Proportionally distribute markup onto customer-facing line totals so
  // internal direct cost and markup % remain strictly hidden while totals match exactly.
  const customerLinePrices = (() => {
    const rawScaled = quotation.lineItems.map((item) => {
      const base = calculateLineTotal(item)
      return roundCurrency(base * (1 + quotation.markupPercent / 100))
    })
    const sumScaled = roundCurrency(rawScaled.reduce((a, b) => a + b, 0))
    const diff = roundCurrency(totals.grossBeforeDiscount - sumScaled)
    if (diff !== 0 && rawScaled.length > 0) {
      let maxIdx = 0
      for (let i = 1; i < rawScaled.length; i++) {
        if (rawScaled[i] > rawScaled[maxIdx]) maxIdx = i
      }
      rawScaled[maxIdx] = roundCurrency(rawScaled[maxIdx] + diff)
    }
    return rawScaled
  })()

  return (
    <div className="bg-[var(--spg-surface)] border border-[var(--spg-border)] rounded-[6px] p-5 sm:p-8 print-only-container">
      {/* Action Bar (hidden on print) */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-4 mb-6 border-b border-[var(--spg-border)] no-print">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--spg-accent-text)]">
            Customer-Facing Preview (Internal Cost &amp; Markup Hidden)
          </span>
          <p className="text-xs text-[var(--spg-text-secondary)]">
            Simulated document preview. Never transmitted externally. Use Print / Save PDF for local output.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-[var(--spg-primary)] text-white rounded-[4px] hover:bg-[var(--spg-primary-hover)]"
          >
            <Printer className="w-3.5 h-3.5" />
            Print / Save PDF
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium border border-[var(--spg-border)] rounded-[4px] bg-white hover:bg-[#F8F9FA]"
          >
            <X className="w-3.5 h-3.5" />
            Exit Preview
          </button>
        </div>
      </div>

      {/* Typographic Letterhead */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 pb-5 border-b-2 border-[#20262C]">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-7 bg-[#D97706]" />
            <div>
              <div className="text-lg font-bold tracking-tight text-[#20262C]">
                SPG Construction Group
              </div>
              <div className="text-xs text-[#64748B]">
                {regionalConfig.label} • {regionalConfig.province}, Canada
              </div>
            </div>
          </div>
          <p className="text-[11px] text-[#64748B] mt-2">
            Independent conceptual prototype — fictional demonstration estimate
          </p>
        </div>

        <div className="sm:text-right">
          <div className="text-xs font-semibold uppercase tracking-widest text-[#64748B]">
            Estimated Quotation
          </div>
          <div className="text-xl font-bold font-mono-num text-[#20262C] mt-0.5">
            {quotation.id}
          </div>
          <div className="text-xs text-[#64748B] mt-1 font-mono-num">
            Issued: {formatDateCA(quotation.dateIssued)}
            <br />
            Valid Until: {formatDateCA(quotation.expirationDate)}
          </div>
        </div>
      </div>

      {/* Client & Project Block */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-5 border-b border-[var(--spg-border)] text-xs">
        <div>
          <div className="font-semibold uppercase tracking-wider text-[11px] text-[#64748B] mb-1">
            Prepared For
          </div>
          <div className="text-sm font-bold text-[#171B20]">{client?.name ?? quotation.clientId}</div>
          {client?.phone && <div className="font-mono-num mt-0.5">{client.phone}</div>}
          {client?.email && <div>{client.email}</div>}
        </div>
        <div>
          <div className="font-semibold uppercase tracking-wider text-[11px] text-[#64748B] mb-1">
            Project Details
          </div>
          <div className="text-sm font-bold text-[#171B20]">{quotation.projectTitle}</div>
          <div className="mt-0.5">{quotation.projectAddress}</div>
          {quotation.estimatedTimeline && (
            <div className="mt-1 text-[#64748B]">
              Estimated Timeline: <strong className="text-[#171B20]">{quotation.estimatedTimeline}</strong>
            </div>
          )}
        </div>
      </div>

      {/* Scope of Work */}
      <div className="py-4 border-b border-[var(--spg-border)]">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B] mb-1.5">
          Scope of Work
        </h3>
        <p className="text-xs sm:text-sm text-[#171B20] whitespace-pre-line leading-relaxed">
          {quotation.scopeOfWork || 'As discussed during site consultation.'}
        </p>
      </div>

      {/* Customer-Facing Line Items */}
      <div className="py-4">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B] mb-2">
          Estimated Scope Breakdown (CAD)
        </h3>
        <div className="border border-[var(--spg-border)] rounded-[4px] overflow-hidden">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F8F9FA] border-b border-[var(--spg-border)] text-[11px] uppercase tracking-wider text-[#64748B]">
                <th className="py-2 px-3">Description</th>
                <th className="py-2 px-3">Category</th>
                <th className="py-2 px-3 text-right">Qty</th>
                <th className="py-2 px-3">Unit</th>
                <th className="py-2 px-3 text-right">Estimated Price</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--spg-border)]">
              {quotation.lineItems.map((item, idx) => (
                <tr key={item.id}>
                  <td className="py-2 px-3 font-medium text-[#171B20]">{item.description}</td>
                  <td className="py-2 px-3 text-[#64748B]">{item.category}</td>
                  <td className="py-2 px-3 text-right font-mono-num">{item.quantity}</td>
                  <td className="py-2 px-3 text-[#64748B]">{item.unit}</td>
                  <td className="py-2 px-3 text-right font-mono-num font-semibold">
                    {formatCAD(customerLinePrices[idx] ?? 0)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Customer Totals */}
      <div className="flex justify-end py-3 border-b border-[var(--spg-border)]">
        <div className="w-full sm:w-80 space-y-1.5 text-xs">
          {totals.discountAmount > 0 && (
            <>
              <div className="flex justify-between text-[#64748B]">
                <span>Quoted Scope Total</span>
                <span className="font-mono-num">{formatCAD(totals.grossBeforeDiscount)}</span>
              </div>
              <div className="flex justify-between text-[#15803D]">
                <span>Approved Discount</span>
                <span className="font-mono-num">-{formatCAD(totals.discountAmount)}</span>
              </div>
            </>
          )}
          <div className="flex justify-between font-medium text-[#171B20]">
            <span>Estimated Subtotal</span>
            <span className="font-mono-num">{formatCAD(totals.subtotal)}</span>
          </div>
          <div className="flex justify-between text-[#64748B]">
            <span>
              {quotation.taxName} ({(quotation.taxRate * 100).toFixed(1)}%)
            </span>
            <span className="font-mono-num">{formatCAD(totals.taxAmount)}</span>
          </div>
          <div className="flex justify-between pt-2 border-t border-[#20262C] text-base font-bold text-[#171B20]">
            <span>Estimated Total (CAD)</span>
            <span className="font-mono-num">{formatCAD(totals.total)}</span>
          </div>
        </div>
      </div>

      {/* Assumptions, Exclusions, Customer Notes */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-4 text-xs">
        <div>
          <div className="font-semibold uppercase tracking-wider text-[11px] text-[#64748B] mb-1">
            Project Assumptions
          </div>
          <p className="text-[#171B20] whitespace-pre-line">
            {quotation.assumptions || 'Standard site access and weekday work hours.'}
          </p>
        </div>
        <div>
          <div className="font-semibold uppercase tracking-wider text-[11px] text-[#64748B] mb-1">
            Exclusions
          </div>
          <p className="text-[#171B20] whitespace-pre-line">
            {quotation.exclusions || 'Unforeseen structural, electrical, or plumbing repairs.'}
          </p>
        </div>
        {quotation.customerNotes && (
          <div className="sm:col-span-2 p-3 bg-[#F8F9FA] border border-[var(--spg-border)] rounded-[4px]">
            <div className="font-semibold uppercase tracking-wider text-[11px] text-[#64748B] mb-1">
              Additional Customer Notes
            </div>
            <p className="text-[#171B20]">{quotation.customerNotes}</p>
          </div>
        )}
      </div>

      <div className="pt-4 border-t border-[var(--spg-border)] text-[11px] text-[#64748B]">
        Illustrative estimate only. Pricing and tax rates are demonstration figures for conceptual workflow review.
      </div>
    </div>
  )
}

