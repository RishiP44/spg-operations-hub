import { beforeEach, describe, expect, it } from 'vitest'
import { createSeedState } from '../data/seedData'
import { computeDashboardMetrics, filterByWorkspace } from '../utils/dashboardMetrics'
import {
  loadOperationsState,
  resetOperationsState,
  saveOperationsState,
  STORAGE_KEY,
} from '../utils/storage'

describe('LocalStorage initialization, persistence, and reset', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('initializes with Ottawa default workspace and realistic seed records when empty', () => {
    const state = loadOperationsState()
    expect(state.activeWorkspace).toBe('OTT')
    expect(state.clients.length).toBeGreaterThanOrEqual(8)
    expect(state.quotations.length).toBeGreaterThanOrEqual(8)
    expect(state.siteVisits.length).toBeGreaterThanOrEqual(5)
    expect(window.localStorage.getItem(STORAGE_KEY)).not.toBeNull()
  })

  it('persists modifications and restores original baseline on reset', () => {
    const state = loadOperationsState()
    const modified = {
      ...state,
      activeWorkspace: 'WPG' as const,
      clients: state.clients.slice(0, 2),
    }
    saveOperationsState(modified)

    const reloaded = loadOperationsState()
    expect(reloaded.activeWorkspace).toBe('WPG')
    expect(reloaded.clients).toHaveLength(2)

    const reset = resetOperationsState()
    expect(reset.activeWorkspace).toBe('OTT')
    expect(reset.clients.length).toBe(createSeedState().clients.length)
  })

  it('recovers gracefully from corrupted JSON in localStorage', () => {
    window.localStorage.setItem(STORAGE_KEY, '{invalid-json')
    const state = loadOperationsState()
    expect(state.clients.length).toBeGreaterThanOrEqual(8)
  })
})

describe('Dashboard metrics and regional filtering', () => {
  it('filters entities by workspace and keeps Ontario vs Manitoba isolated', () => {
    const seed = createSeedState()
    const ottQuotes = filterByWorkspace(seed.quotations, 'OTT')
    const wpgQuotes = filterByWorkspace(seed.quotations, 'WPG')
    const allQuotes = filterByWorkspace(seed.quotations, 'ALL')

    expect(ottQuotes.every((q) => q.region === 'OTT')).toBe(true)
    expect(wpgQuotes.every((q) => q.region === 'WPG')).toBe(true)
    expect(allQuotes.length).toBe(ottQuotes.length + wpgQuotes.length)
    expect(ottQuotes.every((q) => q.taxRate === 0.13)).toBe(true)
    expect(wpgQuotes.every((q) => q.taxRate === 0.12)).toBe(true)
  })

  it('derives KPI metrics dynamically from underlying state changes', () => {
    const seed = createSeedState()
    const ottMetrics = computeDashboardMetrics(seed, '2026-12-01')

    expect(ottMetrics.quotationsAwaitingApprovalCount).toBe(1)
    expect(ottMetrics.acceptedQuotationsCount).toBe(2)
    expect(ottMetrics.upcomingVisitsCount).toBe(2)

    // Move an Ottawa Draft quotation to Internal review and verify metric updates
    const updatedState = {
      ...seed,
      quotations: seed.quotations.map((q) =>
        q.id === 'OTT-Q-2026-005' ? { ...q, status: 'Internal review' as const } : q,
      ),
    }
    const updatedMetrics = computeDashboardMetrics(updatedState, '2026-12-01')
    expect(updatedMetrics.quotationsAwaitingApprovalCount).toBe(2)
    expect(updatedMetrics.quotationsInPreparationCount).toBe(0)

    // Consolidated ALL workspace sums both regions
    const allMetrics = computeDashboardMetrics(
      { ...seed, activeWorkspace: 'ALL' },
      '2026-12-01',
    )
    expect(allMetrics.acceptedQuotationsCount).toBe(3)
    expect(allMetrics.regionalComparison).toHaveLength(2)
  })
})

