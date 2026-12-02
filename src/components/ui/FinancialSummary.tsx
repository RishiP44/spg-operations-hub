import type { QuotationTotals } from '../../types/domain'
import { formatCAD } from '../../utils/formatters'

interface FinancialSummaryProps {
  totals: QuotationTotals
  markupPercent: number
  taxName: string
  taxRate: number
  showInternalBreakdown?: boolean
}

export function FinancialSummary({
  totals,
  markupPercent,
  taxName,
  taxRate,
  showInternalBreakdown = true,
}: FinancialSummaryProps) {
  return (
    <div className="bg-[var(--spg-surface)] border border-[var(--spg-border)] rounded-[6px] p-4">
      <div className="flex items-center justify-between mb-3 pb-2 border-b border-[var(--spg-border)]">
        <span className="text-xs font-semibold uppercase tracking-wider text-[var(--spg-text-secondary)]">
          {showInternalBreakdown ? 'Internal Cost & Pricing Estimate' : 'Quotation Summary (CAD)'}
        </span>
        <span className="text-[11px] font-medium text-[var(--spg-accent-text)] bg-[var(--spg-accent-soft)] px-2 py-0.5 rounded-[4px]">
          Illustrative Estimate
        </span>
      </div>

      <dl className="space-y-2 text-sm">
        {showInternalBreakdown && (
          <>
            <div className="flex justify-between text-[var(--spg-text-secondary)]">
              <dt>Direct Cost (Line Items)</dt>
              <dd className="font-mono-num text-[var(--spg-text-primary)]">
                {formatCAD(totals.directCost)}
              </dd>
            </div>
            <div className="flex justify-between text-[var(--spg-text-secondary)]">
              <dt>Internal Markup ({markupPercent.toFixed(1)}% on Cost)</dt>
              <dd className="font-mono-num text-[var(--spg-text-primary)]">
                +{formatCAD(totals.markupAmount)}
              </dd>
            </div>
            <div className="flex justify-between text-xs text-[var(--spg-text-secondary)] pb-2 border-b border-dashed border-[var(--spg-border)]">
              <dt>Effective Gross Margin (on Subtotal)</dt>
              <dd className="font-mono-num font-medium">{totals.grossMarginPercent.toFixed(1)}%</dd>
            </div>
          </>
        )}

        {totals.discountAmount > 0 && (
          <div className="flex justify-between text-[var(--spg-success)]">
            <dt>Discount Applied</dt>
            <dd className="font-mono-num">-{formatCAD(totals.discountAmount)}</dd>
          </div>
        )}

        <div className="flex justify-between font-medium text-[var(--spg-text-primary)]">
          <dt>Estimated Subtotal (before tax)</dt>
          <dd className="font-mono-num">{formatCAD(totals.subtotal)}</dd>
        </div>

        <div className="flex justify-between text-[var(--spg-text-secondary)]">
          <dt>
            {taxName} ({(taxRate * 100).toFixed(1)}%)
          </dt>
          <dd className="font-mono-num">{formatCAD(totals.taxAmount)}</dd>
        </div>

        <div className="flex justify-between pt-2.5 border-t border-[var(--spg-border-strong)] text-base font-bold text-[var(--spg-text-primary)]">
          <dt>Estimated Quotation Total</dt>
          <dd className="font-mono-num">{formatCAD(totals.total)}</dd>
        </div>
      </dl>
    </div>
  )
}

