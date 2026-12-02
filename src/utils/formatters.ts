const cadFormatter = new Intl.NumberFormat('en-CA', {
  style: 'currency',
  currency: 'CAD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const cadCompactFormatter = new Intl.NumberFormat('en-CA', {
  style: 'currency',
  currency: 'CAD',
  maximumFractionDigits: 0,
})

export function formatCAD(amount: number): string {
  return cadFormatter.format(Number.isFinite(amount) ? amount : 0)
}

export function formatCADCompact(amount: number): string {
  return cadCompactFormatter.format(Number.isFinite(amount) ? amount : 0)
}

export function formatDateCA(isoDate?: string): string {
  if (!isoDate) return '—'
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate)
  if (!match) return isoDate
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  return date.toLocaleDateString('en-CA', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

export function getTodayISO(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function addDaysISO(isoDate: string, days: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate)
  const base = match
    ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
    : new Date()
  base.setDate(base.getDate() + days)
  const y = base.getFullYear()
  const m = String(base.getMonth() + 1).padStart(2, '0')
  const d = String(base.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function getTimestampLabel(): string {
  const now = new Date()
  const date = getTodayISO()
  const hh = String(now.getHours()).padStart(2, '0')
  const mm = String(now.getMinutes()).padStart(2, '0')
  return `${date} ${hh}:${mm}`
}

export function generateNextRef(
  prefix: string,
  year: number,
  existingIds: string[],
  pad = 3,
): string {
  const pattern = new RegExp(`^${prefix}-${year}-(\\d+)$`)
  let maxNum = 0
  for (const id of existingIds) {
    const match = pattern.exec(id)
    if (match) {
      const n = Number(match[1])
      if (n > maxNum) maxNum = n
    }
  }
  return `${prefix}-${year}-${String(maxNum + 1).padStart(pad, '0')}`
}

export function generateSimpleSeqId(prefix: string, existingIds: string[], pad = 3): string {
  const pattern = new RegExp(`^${prefix}-(\\d+)$`)
  let maxNum = 0
  for (const id of existingIds) {
    const match = pattern.exec(id)
    if (match) {
      const n = Number(match[1])
      if (n > maxNum) maxNum = n
    }
  }
  return `${prefix}-${String(maxNum + 1).padStart(pad, '0')}`
}

