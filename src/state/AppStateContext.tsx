import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { AppStateContext, type AppStateContextValue } from './appStore'
import type {
  ActivityEvent,
  AdminTask,
  Client,
  CommunicationEntry,
  DocumentRecord,
  ExpenseRecord,
  InventoryItem,
  Invoice,
  OperationsState,
  ProjectHandover,
  Quotation,
  QuotationStatus,
  RegionalFinancialConfig,
  RegionCode,
  SiteVisit,
  Supplier,
  WorkspaceFilter,
} from '../types/domain'
import {
  generateNextRef,
  generateSimpleSeqId,
  getTimestampLabel,
  getTodayISO,
} from '../utils/formatters'
import {
  createDraftInvoiceFromQuotation,
  createDraftQuotationFromVisit,
  createHandoverFromQuotation,
  transitionQuotationStatus,
} from '../utils/quotationTransitions'
import { loadOperationsState, resetOperationsState, saveOperationsState } from '../utils/storage'

function appendActivity(
  prev: ActivityEvent[],
  event: Omit<ActivityEvent, 'id' | 'timestamp'>,
): ActivityEvent[] {
  const item: ActivityEvent = {
    id: `ACT-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    timestamp: getTimestampLabel(),
    ...event,
  }
  return [item, ...prev].slice(0, 40)
}

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<OperationsState>(() => loadOperationsState())

  useEffect(() => {
    saveOperationsState(state)
  }, [state])

  const defaultRegionForCreate: RegionCode =
    state.activeWorkspace === 'WPG' ? 'WPG' : 'OTT'

  const setWorkspace = useCallback((ws: WorkspaceFilter) => {
    setState((prev) => ({ ...prev, activeWorkspace: ws }))
  }, [])

  const updateRegionalConfig = useCallback(
    (region: RegionCode, patch: Partial<RegionalFinancialConfig>) => {
      setState((prev) => ({
        ...prev,
        regionalSettings: {
          ...prev.regionalSettings,
          [region]: { ...prev.regionalSettings[region], ...patch },
        },
      }))
    },
    [],
  )

  const resetDemoData = useCallback(() => {
    const fresh = resetOperationsState()
    setState(fresh)
  }, [])

  const createClient = useCallback(
    (input: Omit<Client, 'id' | 'createdAt' | 'archived' | 'communications'>): Client => {
      const id = generateSimpleSeqId(
        `${input.region}-CL`,
        state.clients.map((c) => c.id),
      )
      const created: Client = {
        ...input,
        id,
        createdAt: getTodayISO(),
        archived: false,
        communications: [],
      }
      setState((prev) => ({
        ...prev,
        clients: [created, ...prev.clients],
        activityLog: appendActivity(prev.activityLog, {
          region: created.region,
          module: 'Clients',
          summary: `New client record ${created.id} (${created.name}) added.`,
          refId: created.id,
        }),
      }))
      return created
    },
    [state.clients],
  )

  const updateClient = useCallback((clientId: string, patch: Partial<Client>) => {
    setState((prev) => ({
      ...prev,
      clients: prev.clients.map((c) => (c.id === clientId ? { ...c, ...patch } : c)),
    }))
  }, [])

  const archiveClient = useCallback((clientId: string, archived: boolean) => {
    setState((prev) => {
      const target = prev.clients.find((c) => c.id === clientId)
      return {
        ...prev,
        clients: prev.clients.map((c) => (c.id === clientId ? { ...c, archived } : c)),
        activityLog: target
          ? appendActivity(prev.activityLog, {
              region: target.region,
              module: 'Clients',
              summary: `${archived ? 'Archived' : 'Restored'} client ${target.id} (${target.name}).`,
              refId: target.id,
            })
          : prev.activityLog,
      }
    })
  }, [])

  const addClientCommunication = useCallback(
    (clientId: string, entry: Omit<CommunicationEntry, 'id'>) => {
      setState((prev) => {
        const target = prev.clients.find((c) => c.id === clientId)
        const comm: CommunicationEntry = {
          id: `COM-${Date.now()}`,
          ...entry,
        }
        return {
          ...prev,
          clients: prev.clients.map((c) =>
            c.id === clientId
              ? { ...c, communications: [comm, ...c.communications] }
              : c,
          ),
          activityLog: target
            ? appendActivity(prev.activityLog, {
                region: target.region,
                module: 'Clients',
                summary: `Logged ${entry.channel} communication for ${target.name}.`,
                refId: target.id,
              })
            : prev.activityLog,
        }
      })
    },
    [],
  )

  const createSiteVisit = useCallback(
    (input: Omit<SiteVisit, 'id'>): SiteVisit => {
      const year = new Date().getFullYear()
      const id = generateNextRef(
        `${input.region}-SV`,
        year,
        state.siteVisits.map((v) => v.id),
      )
      const created: SiteVisit = { ...input, id }
      setState((prev) => ({
        ...prev,
        siteVisits: [created, ...prev.siteVisits],
        clients: prev.clients.map((c) =>
          c.id === created.clientId && (c.status === 'New inquiry' || c.status === 'Contacted')
            ? { ...c, status: 'Site visit scheduled' }
            : c,
        ),
        activityLog: appendActivity(prev.activityLog, {
          region: created.region,
          module: 'Site Visits',
          summary: `Site visit ${created.id} scheduled for ${created.scheduledDate} at ${created.scheduledTime}.`,
          refId: created.id,
        }),
      }))
      return created
    },
    [state.siteVisits],
  )

  const updateSiteVisit = useCallback((visitId: string, patch: Partial<SiteVisit>) => {
    setState((prev) => {
      const target = prev.siteVisits.find((v) => v.id === visitId)
      const updatedVisits = prev.siteVisits.map((v) =>
        v.id === visitId ? { ...v, ...patch } : v,
      )
      const statusChanged = patch.status && target && patch.status !== target.status
      return {
        ...prev,
        siteVisits: updatedVisits,
        activityLog:
          statusChanged && target
            ? appendActivity(prev.activityLog, {
                region: target.region,
                module: 'Site Visits',
                summary: `Site visit ${target.id} marked ${patch.status}.`,
                refId: target.id,
              })
            : prev.activityLog,
      }
    })
  }, [])

  const convertVisitToQuotation = useCallback(
    (visitId: string): Quotation | null => {
      const visit = state.siteVisits.find((v) => v.id === visitId)
      if (!visit) return null
      const client = state.clients.find((c) => c.id === visit.clientId)
      if (!client) return null

      const year = new Date().getFullYear()
      const newQuoteId = generateNextRef(
        `${visit.region}-Q`,
        year,
        state.quotations.map((q) => q.id),
      )
      const config = state.regionalSettings[visit.region]
      const draftQuote = createDraftQuotationFromVisit(visit, client, config, newQuoteId)

      setState((prev) => ({
        ...prev,
        quotations: [draftQuote, ...prev.quotations],
        clients: prev.clients.map((c) =>
          c.id === client.id &&
          ['New inquiry', 'Contacted', 'Site visit scheduled'].includes(c.status)
            ? { ...c, status: 'Quotation in preparation' }
            : c,
        ),
        activityLog: appendActivity(prev.activityLog, {
          region: draftQuote.region,
          module: 'Quotations',
          summary: `Draft quotation ${draftQuote.id} generated from visit ${visit.id}.`,
          refId: draftQuote.id,
        }),
      }))

      return draftQuote
    },
    [state.clients, state.quotations, state.regionalSettings, state.siteVisits],
  )

  const createQuotation = useCallback(
    (
      input: Omit<Quotation, 'id' | 'history'>,
      actor = 'Operations Coordinator (Demo)',
    ): Quotation => {
      const year = new Date().getFullYear()
      const id = generateNextRef(
        `${input.region}-Q`,
        year,
        state.quotations.map((q) => q.id),
      )
      const created: Quotation = {
        ...input,
        id,
        history: [
          {
            id: `QH-${Date.now()}`,
            timestamp: getTimestampLabel(),
            action: 'Draft quotation created',
            actor,
          },
        ],
      }
      setState((prev) => ({
        ...prev,
        quotations: [created, ...prev.quotations],
        clients: prev.clients.map((c) =>
          c.id === created.clientId &&
          ['New inquiry', 'Contacted', 'Site visit scheduled'].includes(c.status)
            ? { ...c, status: 'Quotation in preparation' }
            : c,
        ),
        activityLog: appendActivity(prev.activityLog, {
          region: created.region,
          module: 'Quotations',
          summary: `Quotation ${created.id} (${created.projectTitle}) created.`,
          refId: created.id,
        }),
      }))
      return created
    },
    [state.quotations],
  )

  const updateQuotation = useCallback((quotationId: string, patch: Partial<Quotation>) => {
    setState((prev) => ({
      ...prev,
      quotations: prev.quotations.map((q) => (q.id === quotationId ? { ...q, ...patch } : q)),
    }))
  }, [])

  const duplicateQuotation = useCallback(
    (quotationId: string): Quotation | null => {
      const source = state.quotations.find((q) => q.id === quotationId)
      if (!source) return null
      const year = new Date().getFullYear()
      const newId = generateNextRef(
        `${source.region}-Q`,
        year,
        state.quotations.map((q) => q.id),
      )
      const issued = getTodayISO()
      const copy: Quotation = {
        ...source,
        id: newId,
        projectTitle: `${source.projectTitle} (Copy)`,
        dateIssued: issued,
        status: 'Draft',
        approvalDecision: undefined,
        customerResponse: undefined,
        lineItems: source.lineItems.map((li, idx) => ({
          ...li,
          id: `LI-${Date.now()}-${idx}`,
        })),
        history: [
          {
            id: `QH-${Date.now()}`,
            timestamp: getTimestampLabel(),
            action: `Duplicated from ${source.id}`,
            actor: 'Operations Coordinator (Demo)',
          },
        ],
      }
      setState((prev) => ({
        ...prev,
        quotations: [copy, ...prev.quotations],
        activityLog: appendActivity(prev.activityLog, {
          region: copy.region,
          module: 'Quotations',
          summary: `Duplicated ${source.id} into new draft ${copy.id}.`,
          refId: copy.id,
        }),
      }))
      return copy
    },
    [state.quotations],
  )

  const changeQuotationStatus = useCallback(
    (quotationId: string, targetStatus: QuotationStatus, actor: string, note?: string) => {
      setState((prev) => {
        const current = prev.quotations.find((q) => q.id === quotationId)
        if (!current) return prev
        const updatedQuote = transitionQuotationStatus(current, targetStatus, actor, note)

        let nextClientStatus: Client['status'] | undefined
        if (targetStatus === 'Sent — simulated' || targetStatus === 'Awaiting response') {
          nextClientStatus = 'Quotation submitted'
        } else if (targetStatus === 'Accepted') {
          nextClientStatus = 'Accepted'
        } else if (targetStatus === 'Declined') {
          nextClientStatus = 'Declined'
        }

        return {
          ...prev,
          quotations: prev.quotations.map((q) => (q.id === quotationId ? updatedQuote : q)),
          clients: nextClientStatus
            ? prev.clients.map((c) =>
                c.id === current.clientId ? { ...c, status: nextClientStatus! } : c,
              )
            : prev.clients,
          activityLog: appendActivity(prev.activityLog, {
            region: current.region,
            module: 'Quotations',
            summary: `Quotation ${current.id} moved to "${targetStatus}".`,
            refId: current.id,
          }),
        }
      })
    },
    [],
  )

  const convertQuotationToHandover = useCallback(
    (quotationId: string, assignedPersonnelIds: string[] = []): ProjectHandover | null => {
      const existing = state.handovers.find((h) => h.quotationId === quotationId)
      if (existing) return existing
      const quote = state.quotations.find((q) => q.id === quotationId)
      if (!quote || quote.status !== 'Accepted') return null
      const client = state.clients.find((c) => c.id === quote.clientId)
      if (!client) return null
      const visit = quote.siteVisitId
        ? state.siteVisits.find((v) => v.id === quote.siteVisitId)
        : undefined

      const year = new Date().getFullYear()
      const newId = generateNextRef(
        `${quote.region}-PRJ`,
        year,
        state.handovers.map((h) => h.id),
      )
      const handover = createHandoverFromQuotation(
        quote,
        client,
        visit,
        assignedPersonnelIds,
        newId,
      )

      setState((prev) => ({
        ...prev,
        handovers: [handover, ...prev.handovers],
        activityLog: appendActivity(prev.activityLog, {
          region: handover.region,
          module: 'Handover',
          summary: `Project handover ${handover.id} generated from ${quote.id}.`,
          refId: handover.id,
        }),
      }))
      return handover
    },
    [state.clients, state.handovers, state.quotations, state.siteVisits],
  )

  const convertQuotationToInvoice = useCallback(
    (quotationId: string): Invoice | null => {
      const quote = state.quotations.find((q) => q.id === quotationId)
      if (!quote || quote.status !== 'Accepted') return null
      const year = new Date().getFullYear()
      const newId = generateNextRef(
        `${quote.region}-INV`,
        year,
        state.invoices.map((i) => i.id),
      )
      const draftInv = createDraftInvoiceFromQuotation(quote, newId)
      setState((prev) => ({
        ...prev,
        invoices: [draftInv, ...prev.invoices],
        activityLog: appendActivity(prev.activityLog, {
          region: draftInv.region,
          module: 'Finance',
          summary: `Illustrative draft invoice ${draftInv.id} created from ${quote.id}.`,
          refId: draftInv.id,
        }),
      }))
      return draftInv
    },
    [state.invoices, state.quotations],
  )

  const updateHandover = useCallback((handoverId: string, patch: Partial<ProjectHandover>) => {
    setState((prev) => ({
      ...prev,
      handovers: prev.handovers.map((h) => (h.id === handoverId ? { ...h, ...patch } : h)),
    }))
  }, [])

  const createTask = useCallback(
    (input: Omit<AdminTask, 'id'>): AdminTask => {
      const id = generateSimpleSeqId(
        `TSK-${input.region}`,
        state.tasks.map((t) => t.id),
      )
      const created: AdminTask = { ...input, id }
      setState((prev) => ({
        ...prev,
        tasks: [created, ...prev.tasks],
        activityLog: appendActivity(prev.activityLog, {
          region: created.region,
          module: 'Tasks',
          summary: `Task created: ${created.title}.`,
          refId: created.id,
        }),
      }))
      return created
    },
    [state.tasks],
  )

  const updateTask = useCallback((taskId: string, patch: Partial<AdminTask>) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === taskId ? { ...t, ...patch } : t)),
    }))
  }, [])

  const toggleTaskCompletion = useCallback((taskId: string) => {
    setState((prev) => {
      const target = prev.tasks.find((t) => t.id === taskId)
      if (!target) return prev
      const nextCompleted = target.status !== 'Completed'
      return {
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === taskId
            ? {
                ...t,
                status: nextCompleted ? 'Completed' : 'Pending',
                completionDate: nextCompleted ? getTodayISO() : undefined,
              }
            : t,
        ),
        activityLog: appendActivity(prev.activityLog, {
          region: target.region,
          module: 'Tasks',
          summary: `Task "${target.title}" marked ${nextCompleted ? 'Completed' : 'Pending'}.`,
          refId: target.id,
        }),
      }
    })
  }, [])

  const createInvoice = useCallback(
    (input: Omit<Invoice, 'id'>): Invoice => {
      const year = new Date().getFullYear()
      const id = generateNextRef(
        `${input.region}-INV`,
        year,
        state.invoices.map((i) => i.id),
      )
      const created: Invoice = { ...input, id }
      setState((prev) => ({
        ...prev,
        invoices: [created, ...prev.invoices],
        activityLog: appendActivity(prev.activityLog, {
          region: created.region,
          module: 'Finance',
          summary: `Invoice ${created.id} created (${created.status}).`,
          refId: created.id,
        }),
      }))
      return created
    },
    [state.invoices],
  )

  const updateInvoice = useCallback((invoiceId: string, patch: Partial<Invoice>) => {
    setState((prev) => ({
      ...prev,
      invoices: prev.invoices.map((inv) => (inv.id === invoiceId ? { ...inv, ...patch } : inv)),
    }))
  }, [])

  const createExpense = useCallback(
    (input: Omit<ExpenseRecord, 'id'>): ExpenseRecord => {
      const id = generateSimpleSeqId(
        `EXP-${input.region}`,
        state.expenses.map((e) => e.id),
      )
      const created: ExpenseRecord = { ...input, id }
      setState((prev) => ({
        ...prev,
        expenses: [created, ...prev.expenses],
        activityLog: appendActivity(prev.activityLog, {
          region: created.region,
          module: 'Finance',
          summary: `Expense ${created.id} recorded (${created.vendor}).`,
          refId: created.id,
        }),
      }))
      return created
    },
    [state.expenses],
  )

  const createSupplier = useCallback(
    (input: Omit<Supplier, 'id'>): Supplier => {
      const id = generateSimpleSeqId(
        `SUP-${input.region}`,
        state.suppliers.map((s) => s.id),
        2,
      )
      const created: Supplier = { ...input, id }
      setState((prev) => ({
        ...prev,
        suppliers: [created, ...prev.suppliers],
      }))
      return created
    },
    [state.suppliers],
  )

  const createDocument = useCallback(
    (input: Omit<DocumentRecord, 'id' | 'createdAt'>): DocumentRecord => {
      const id = generateSimpleSeqId(
        `DOC-${input.region}`,
        state.documents.map((d) => d.id),
      )
      const created: DocumentRecord = {
        ...input,
        id,
        createdAt: getTodayISO(),
      }
      setState((prev) => ({
        ...prev,
        documents: [created, ...prev.documents],
        activityLog: appendActivity(prev.activityLog, {
          region: created.region,
          module: 'Documents',
          summary: `Document metadata ${created.id} ("${created.title}") filed.`,
          refId: created.id,
        }),
      }))
      return created
    },
    [state.documents],
  )

  const updateDocument = useCallback((docId: string, patch: Partial<DocumentRecord>) => {
    setState((prev) => ({
      ...prev,
      documents: prev.documents.map((d) => (d.id === docId ? { ...d, ...patch } : d)),
    }))
  }, [])

  const createInventoryItem = useCallback(
    (input: Omit<InventoryItem, 'id'>): InventoryItem => {
      const id = generateSimpleSeqId(
        `INV-${input.region}`,
        state.inventory.map((i) => i.id),
        2,
      )
      const created: InventoryItem = { ...input, id }
      setState((prev) => ({
        ...prev,
        inventory: [created, ...prev.inventory],
      }))
      return created
    },
    [state.inventory],
  )

  const adjustInventoryQuantity = useCallback(
    (itemId: string, delta: number, restockDate?: string) => {
      setState((prev) => ({
        ...prev,
        inventory: prev.inventory.map((item) =>
          item.id === itemId
            ? {
                ...item,
                currentQuantity: Math.max(0, item.currentQuantity + delta),
                lastReplenishmentDate:
                  delta > 0 ? restockDate || getTodayISO() : item.lastReplenishmentDate,
              }
            : item,
        ),
      }))
    },
    [],
  )

  const value = useMemo<AppStateContextValue>(
    () => ({
      state,
      defaultRegionForCreate,
      setWorkspace,
      updateRegionalConfig,
      resetDemoData,
      createClient,
      updateClient,
      archiveClient,
      addClientCommunication,
      createSiteVisit,
      updateSiteVisit,
      convertVisitToQuotation,
      createQuotation,
      updateQuotation,
      duplicateQuotation,
      changeQuotationStatus,
      convertQuotationToHandover,
      convertQuotationToInvoice,
      updateHandover,
      createTask,
      updateTask,
      toggleTaskCompletion,
      createInvoice,
      updateInvoice,
      createExpense,
      createSupplier,
      createDocument,
      updateDocument,
      createInventoryItem,
      adjustInventoryQuantity,
    }),
    [
      state,
      defaultRegionForCreate,
      setWorkspace,
      updateRegionalConfig,
      resetDemoData,
      createClient,
      updateClient,
      archiveClient,
      addClientCommunication,
      createSiteVisit,
      updateSiteVisit,
      convertVisitToQuotation,
      createQuotation,
      updateQuotation,
      duplicateQuotation,
      changeQuotationStatus,
      convertQuotationToHandover,
      convertQuotationToInvoice,
      updateHandover,
      createTask,
      updateTask,
      toggleTaskCompletion,
      createInvoice,
      updateInvoice,
      createExpense,
      createSupplier,
      createDocument,
      updateDocument,
      createInventoryItem,
      adjustInventoryQuantity,
    ],
  )

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>
}

