import { createSeedState, DEFAULT_REGIONAL_SETTINGS } from '../data/seedData'
import type { OperationsState } from '../types/domain'

export const STORAGE_KEY = 'spg_operations_hub_state_v1'

function isValidState(candidate: unknown): candidate is OperationsState {
  if (!candidate || typeof candidate !== 'object') return false
  const s = candidate as Partial<OperationsState>
  return (
    Array.isArray(s.clients) &&
    Array.isArray(s.siteVisits) &&
    Array.isArray(s.quotations) &&
    Array.isArray(s.handovers) &&
    Array.isArray(s.tasks) &&
    Array.isArray(s.invoices) &&
    Array.isArray(s.staff)
  )
}

export function loadOperationsState(): OperationsState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      const seed = createSeedState()
      saveOperationsState(seed)
      return seed
    }
    const parsed: unknown = JSON.parse(raw)
    if (!isValidState(parsed)) {
      const seed = createSeedState()
      saveOperationsState(seed)
      return seed
    }
    const seed = createSeedState()
    return {
      ...seed,
      ...parsed,
      regionalSettings: {
        OTT: { ...DEFAULT_REGIONAL_SETTINGS.OTT, ...(parsed.regionalSettings?.OTT ?? {}) },
        WPG: { ...DEFAULT_REGIONAL_SETTINGS.WPG, ...(parsed.regionalSettings?.WPG ?? {}) },
      },
    }
  } catch {
    return createSeedState()
  }
}

export function saveOperationsState(state: OperationsState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Ignore quota or storage restriction errors in restricted environments
  }
}

export function resetOperationsState(): OperationsState {
  const seed = createSeedState()
  saveOperationsState(seed)
  return seed
}

