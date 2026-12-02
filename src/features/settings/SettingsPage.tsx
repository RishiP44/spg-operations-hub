import { CheckCircle2, Info, Settings } from 'lucide-react'
import { PageHeader } from '../../components/ui/PageHeader'
import { RegionBadge } from '../../components/ui/StatusBadge'
import { useAppState } from '../../state/appStore'
import { useToast } from '../../state/toastStore'
import type { RegionCode } from '../../types/domain'

export function SettingsPage() {
  const { state, updateRegionalConfig } = useAppState()
  const { notify } = useToast()

  const regions: RegionCode[] = ['OTT', 'WPG']

  return (
    <div>
      <PageHeader
        title="Regional Financial Configuration & Workflow Guide"
        subtitle="Configure illustrative Canadian provincial tax settings, quotation validity defaults, and review the end-to-end demonstration workflow."
      />

      <div className="mb-5 p-3.5 rounded-[6px] bg-[#FEF3C7]/60 border border-[#FDE68A] text-xs text-[#78350F] flex items-start gap-2.5">
        <Info className="w-4 h-4 shrink-0 mt-0.5" />
        <div>
          <strong>Illustrative Configuration Only:</strong> Ontario HST (13%) and Manitoba GST+PST (12%) defaults are configurable demonstration rules. Ontario HST is never applied automatically to Manitoba transactions.
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        {regions.map((code) => {
          const cfg = state.regionalSettings[code]
          return (
            <div
              key={code}
              className="bg-[var(--spg-surface)] border border-[var(--spg-border)] rounded-[6px] p-4 space-y-3"
            >
              <div className="flex items-center justify-between pb-2 border-b border-[var(--spg-border)]">
                <div className="flex items-center gap-2">
                  <RegionBadge region={code} />
                  <h2 className="text-sm font-bold text-[var(--spg-text-primary)]">{cfg.label}</h2>
                </div>
                <span className="text-xs text-[var(--spg-text-secondary)]">{cfg.province}</span>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Tax Label</label>
                <input
                  type="text"
                  value={cfg.taxName}
                  onChange={(e) => updateRegionalConfig(code, { taxName: e.target.value })}
                  className="w-full px-2.5 py-1.5 text-sm border border-[var(--spg-border)] rounded-[4px]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Default Tax Rate (%)</label>
                  <input
                    type="number"
                    min={0}
                    step="0.1"
                    value={Number((cfg.taxRate * 100).toFixed(2))}
                    onChange={(e) =>
                      updateRegionalConfig(code, {
                        taxRate: Math.max(0, Number(e.target.value)) / 100,
                      })
                    }
                    className="w-full px-2.5 py-1.5 text-sm font-mono-num border border-[var(--spg-border)] rounded-[4px]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Quote Validity (Days)</label>
                  <input
                    type="number"
                    min={1}
                    value={cfg.defaultValidityDays}
                    onChange={(e) =>
                      updateRegionalConfig(code, {
                        defaultValidityDays: Math.max(1, Number(e.target.value)),
                      })
                    }
                    className="w-full px-2.5 py-1.5 text-sm font-mono-num border border-[var(--spg-border)] rounded-[4px]"
                  />
                </div>
              </div>

              <div className="pt-2 flex items-center justify-between text-xs text-[var(--spg-text-secondary)]">
                <span>
                  Reference Prefix: <strong className="font-mono-num">{cfg.refPrefix}-Q-YYYY-###</strong>
                </span>
                <button
                  type="button"
                  onClick={() => notify('Regional setting saved', cfg.label, 'success')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-[#20262C] text-white rounded-[4px]"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Apply
                </button>
              </div>
            </div>
          )
        })}
      </div>

      {/* Guided Demonstration Walkthrough */}
      <div className="bg-[var(--spg-surface)] border border-[var(--spg-border)] rounded-[6px] p-5">
        <div className="flex items-center gap-2 mb-3 pb-2 border-b border-[var(--spg-border)]">
          <Settings className="w-4 h-4 text-[var(--spg-accent)]" />
          <h2 className="text-sm font-bold text-[var(--spg-text-primary)]">
            Connected End-to-End Demonstration Walkthrough (Ottawa Expansion Scenario)
          </h2>
        </div>
        <ol className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-[var(--spg-text-primary)] list-decimal list-inside">
          <li className="p-2.5 rounded-[4px] bg-[#F9FAFB] border border-[var(--spg-border)]">
            <strong>Client Inquiry:</strong> Open <em>Clients &amp; Inquiries</em>, click <strong>New Client Inquiry</strong>, enter client &amp; property details.
          </li>
          <li className="p-2.5 rounded-[4px] bg-[#F9FAFB] border border-[var(--spg-border)]">
            <strong>Site Visit &amp; Field Notes:</strong> Click <strong>Schedule Site Visit</strong> from the client profile, fill in measurements, checklist, and simulated photos, then click <strong>Mark Visit Completed</strong>.
          </li>
          <li className="p-2.5 rounded-[4px] bg-[#F9FAFB] border border-[var(--spg-border)]">
            <strong>Draft Quotation:</strong> Click <strong>Generate Draft Quotation</strong> directly from the completed visit; adjust line items, markup %, discount, and 13% ON HST.
          </li>
          <li className="p-2.5 rounded-[4px] bg-[#F9FAFB] border border-[var(--spg-border)]">
            <strong>Customer Preview &amp; HQ Review:</strong> Inspect <strong>Customer Preview</strong> (internal cost/markup hidden) and submit to the <strong>HQ Management Review Queue</strong>.
          </li>
          <li className="p-2.5 rounded-[4px] bg-[#F9FAFB] border border-[var(--spg-border)]">
            <strong>Approval &amp; Acceptance:</strong> Simulate HQ approval, mark <strong>Sent — simulated</strong>, then record <strong>Customer Accepted</strong>.
          </li>
          <li className="p-2.5 rounded-[4px] bg-[#F9FAFB] border border-[var(--spg-border)]">
            <strong>Handover, Invoice &amp; Dashboard:</strong> Generate a <strong>Project Handover</strong> packet, create an illustrative <strong>Draft Invoice</strong>, and verify updated KPIs on the <strong>Operations Dashboard</strong>.
          </li>
        </ol>
      </div>
    </div>
  )
}

