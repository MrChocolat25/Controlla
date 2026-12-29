import { ControllaProvider } from './context/ControllaContext.jsx'
import HealthSyncBoundary from './context/HealthSyncBoundary.jsx'
import { UIProvider } from './context/UIContext.jsx'
import AppShell from './components/shell/AppShell.jsx'

export default function App() {
  return (
    <ControllaProvider>
      <HealthSyncBoundary>
        <UIProvider>
          <AppShell />
        </UIProvider>
      </HealthSyncBoundary>
    </ControllaProvider>
  )
}
