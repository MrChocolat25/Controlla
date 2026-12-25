import { ControllaProvider } from './context/ControllaContext.jsx'
import { RemoteHealthProvider } from './context/RemoteHealthContext.jsx'
import { UIProvider } from './context/UIContext.jsx'
import AppShell from './components/shell/AppShell.jsx'

export default function App() {
  return (
    <ControllaProvider>
      <RemoteHealthProvider>
        <UIProvider>
          <AppShell />
        </UIProvider>
      </RemoteHealthProvider>
    </ControllaProvider>
  )
}
