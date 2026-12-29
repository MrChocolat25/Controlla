import { HEALTH_ENABLED } from '../config/features.js'
import { RemoteHealthProvider } from './RemoteHealthContext.jsx'

export default function HealthSyncBoundary({ children }) {
  return HEALTH_ENABLED ? <RemoteHealthProvider>{children}</RemoteHealthProvider> : children
}
