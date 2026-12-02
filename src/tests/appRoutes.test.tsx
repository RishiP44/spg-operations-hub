import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'

class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}

describe('Application route & interactive DOM QA (all 10 modules)', () => {
  let container: HTMLDivElement
  let errorSpy: ReturnType<typeof vi.spyOn>
  let warnSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    window.localStorage.clear()
    vi.stubGlobal('ResizeObserver', ResizeObserverMock)
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      width: 640,
      height: 240,
      top: 0,
      left: 0,
      bottom: 240,
      right: 640,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    })
    container = document.createElement('div')
    document.body.appendChild(container)
    errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(() => {
    errorSpy.mockRestore()
    warnSpy.mockRestore()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    container.remove()
  })

  const routes: [string, string][] = [
    ['#/', 'Operations Dashboard'],
    ['#/clients', 'Clients & Inquiries'],
    ['#/site-visits', 'Site Visits & Field Assessment'],
    ['#/quotations', 'Quotations & Management Review'],
    ['#/handover', 'Project Handover'],
    ['#/tasks', 'Administrative Tasks'],
    ['#/finance', 'Financial Overview (Conceptual)'],
    ['#/documents', 'Document Register'],
    ['#/inventory', 'Office & Field Supply Inventory'],
    ['#/settings', 'Regional Financial Configuration & Workflow Guide'],
  ]

  it('renders every module route cleanly without React or console errors', async () => {
    const root = createRoot(container)
    for (const [hash, expectedHeading] of routes) {
      window.location.hash = hash
      await act(async () => {
        root.render(<App />)
      })
      expect(container.textContent).toContain(expectedHeading)
      expect(container.textContent).toContain('Independent conceptual prototype')
    }

    // Verify workspace selector switches between Ottawa, Winnipeg, and All Operations
    window.location.hash = '#/'
    await act(async () => {
      root.render(<App />)
    })
    const workspaceSelect = container.querySelector('#sidebar-workspace') as HTMLSelectElement
    expect(workspaceSelect).not.toBeNull()
    expect(workspaceSelect.value).toBe('OTT')

    await act(async () => {
      workspaceSelect.value = 'ALL'
      workspaceSelect.dispatchEvent(new Event('change', { bubbles: true }))
    })
    expect(container.textContent).toContain('CONSOLIDATED')

    // Verify quotation customer preview hides internal markup & cost
    window.location.hash = '#/quotations?quote=OTT-Q-2026-001'
    await act(async () => {
      root.render(<App />)
    })
    expect(container.textContent).toContain('Lower-Level Rec Room & Flooring Finishing')
    expect(container.textContent).toContain('Internal Markup')

    const previewBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Customer Preview'),
    )
    expect(previewBtn).toBeDefined()
    await act(async () => {
      previewBtn!.click()
    })
    expect(container.textContent).toContain('Estimated Quotation')
    expect(container.textContent).not.toContain('Internal Markup')
    expect(container.textContent).not.toContain('Effective Gross Margin')

    await act(async () => {
      root.unmount()
    })
    expect(errorSpy).not.toHaveBeenCalled()
    expect(warnSpy).not.toHaveBeenCalled()
  })
})
