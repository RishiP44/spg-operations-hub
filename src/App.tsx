import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from './components/layout/AppShell'
import { ToastContainer } from './components/ui/ToastContainer'
import { ClientsPage } from './features/clients/ClientsPage'
import { DashboardPage } from './features/dashboard/DashboardPage'
import { DocumentsPage } from './features/documents/DocumentsPage'
import { FinancePage } from './features/finance/FinancePage'
import { HandoverPage } from './features/handover/HandoverPage'
import { InventoryPage } from './features/inventory/InventoryPage'
import { QuotationsPage } from './features/quotations/QuotationsPage'
import { SettingsPage } from './features/settings/SettingsPage'
import { SiteVisitsPage } from './features/siteVisits/SiteVisitsPage'
import { TasksPage } from './features/tasks/TasksPage'
import { AppStateProvider } from './state/AppStateContext'
import { ToastProvider } from './state/ToastContext'

export function App() {
  return (
    <ToastProvider>
      <AppStateProvider>
        <HashRouter>
          <AppShell>
            <Routes>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/clients" element={<ClientsPage />} />
              <Route path="/site-visits" element={<SiteVisitsPage />} />
              <Route path="/quotations" element={<QuotationsPage />} />
              <Route path="/handover" element={<HandoverPage />} />
              <Route path="/tasks" element={<TasksPage />} />
              <Route path="/finance" element={<FinancePage />} />
              <Route path="/documents" element={<DocumentsPage />} />
              <Route path="/inventory" element={<InventoryPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </AppShell>
          <ToastContainer />
        </HashRouter>
      </AppStateProvider>
    </ToastProvider>
  )
}

export default App
