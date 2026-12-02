import type { RegionCode } from '../../types/domain'

const STATUS_STYLE_MAP: Record<string, string> = {
  // Positive / Complete
  Accepted: 'bg-[#DCFCE7] text-[#15803D] border-[#BBF7D0]',
  Approved: 'bg-[#DCFCE7] text-[#15803D] border-[#BBF7D0]',
  Completed: 'bg-[#DCFCE7] text-[#15803D] border-[#BBF7D0]',
  Paid: 'bg-[#DCFCE7] text-[#15803D] border-[#BBF7D0]',
  Verified: 'bg-[#DCFCE7] text-[#15803D] border-[#BBF7D0]',
  'Handed Over': 'bg-[#DCFCE7] text-[#15803D] border-[#BBF7D0]',
  'In Stock': 'bg-[#DCFCE7] text-[#15803D] border-[#BBF7D0]',
  Reviewed: 'bg-[#DCFCE7] text-[#15803D] border-[#BBF7D0]',

  // Attention / In Review / Amber
  'Internal review': 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]',
  'Awaiting response': 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]',
  'Awaiting follow-up': 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]',
  'Quotation in preparation': 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]',
  'Partially paid': 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]',
  Rescheduled: 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]',
  'Pending Setup': 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]',
  'Reorder Needed': 'bg-[#FEE2E2] text-[#B91C1C] border-[#FECACA]',
  High: 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]',

  // Active / Info / Steel Blue
  'New inquiry': 'bg-[#DBEAFE] text-[#1D4ED8] border-[#BFDBFE]',
  Contacted: 'bg-[#DBEAFE] text-[#1D4ED8] border-[#BFDBFE]',
  'Site visit scheduled': 'bg-[#DBEAFE] text-[#1D4ED8] border-[#BFDBFE]',
  Scheduled: 'bg-[#DBEAFE] text-[#1D4ED8] border-[#BFDBFE]',
  'Sent — simulated': 'bg-[#DBEAFE] text-[#1D4ED8] border-[#BFDBFE]',
  'Quotation submitted': 'bg-[#DBEAFE] text-[#1D4ED8] border-[#BFDBFE]',
  'Ready for Field Team': 'bg-[#DBEAFE] text-[#1D4ED8] border-[#BFDBFE]',
  'In Progress': 'bg-[#DBEAFE] text-[#1D4ED8] border-[#BFDBFE]',
  Issued: 'bg-[#DBEAFE] text-[#1D4ED8] border-[#BFDBFE]',
  Filed: 'bg-[#E2E8F0] text-[#334155] border-[#CBD5E1]',

  // Neutral / Draft
  Draft: 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1]',
  Pending: 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1]',
  Recorded: 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1]',
  Closed: 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1]',
  Low: 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1]',
  Medium: 'bg-[#E2E8F0] text-[#334155] border-[#CBD5E1]',

  // Danger / Declined / Overdue
  Declined: 'bg-[#FEE2E2] text-[#B91C1C] border-[#FECACA]',
  Cancelled: 'bg-[#FEE2E2] text-[#B91C1C] border-[#FECACA]',
  Expired: 'bg-[#FEE2E2] text-[#B91C1C] border-[#FECACA]',
  Overdue: 'bg-[#FEE2E2] text-[#B91C1C] border-[#FECACA]',
  Urgent: 'bg-[#FEE2E2] text-[#B91C1C] border-[#FECACA]',
}

export function StatusBadge({ status, className = '' }: { status: string; className?: string }) {
  const colors = STATUS_STYLE_MAP[status] ?? 'bg-[#F1F5F9] text-[#334155] border-[#CBD5E1]'
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide border rounded-[4px] whitespace-nowrap ${colors} ${className}`}
    >
      {status}
    </span>
  )
}

export function RegionBadge({ region }: { region: RegionCode }) {
  const styles =
    region === 'OTT'
      ? 'bg-[#20262C] text-white border-[#20262C]'
      : 'bg-[#F1F5F9] text-[#20262C] border-[#CBD5E1]'
  return (
    <span
      className={`inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono-num font-semibold tracking-wider border rounded-[4px] ${styles}`}
      title={region === 'OTT' ? 'Ottawa — Regional Operations' : 'Winnipeg — Headquarters'}
    >
      {region}
    </span>
  )
}

