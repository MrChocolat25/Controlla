import { Suspense, lazy, useRef } from 'react'
import { useUI } from '../../context/UIContext.jsx'
import { isModalEnabled } from '../../config/features.js'

// Feuilles modales chargées à la demande
const loaders = {
  appleHealth: () => import('../modals/AppleHealthSheet.jsx'),
  addFood: () => import('../modals/AddFoodSheet.jsx'),
  streak: () => import('../modals/StreakSheet.jsx'),
  profile: () => import('../modals/ProfileSheet.jsx'),
  weight: () => import('../modals/WeightSheet.jsx'),
  export: () => import('../modals/ExportSheet.jsx'),
  event: () => import('../modals/EventSheet.jsx'),
  deviceAction: () => import('../modals/DeviceActionSheet.jsx'),
  deviceActionConfirm: () => import('../modals/DeviceActionConfirm.jsx'),
  deviceActionsBackup: () => import('../modals/DeviceActionsBackupSheet.jsx'),
  orgaItem: () => import('../modals/OrgaItemSheet.jsx'),
  orgaBackup: () => import('../modals/OrgaBackupSheet.jsx'),
  orgaIcs: () => import('../modals/OrgaIcsSheet.jsx'),
  finance: () => import('../modals/FinanceSheet.jsx'),
  paymentSchedule: () => import('../modals/PaymentScheduleSheet.jsx'),
  financeImport: () => import('../modals/FinanceImportSheet.jsx'),
  savings: () => import('../modals/SavingsSheet.jsx'),
  variableTransaction: () => import('../modals/VariableTransactionSheet.jsx'),
  variableHistory: () => import('../modals/VariableHistorySheet.jsx'),
  program: () => import('../modals/ProgramSheet.jsx'),
  finishWorkout: () => import('../modals/FinishWorkoutSheet.jsx'),
  rest: () => import('../modals/RestSheet.jsx'),
  record: () => import('../modals/RecordSheet.jsx'),
}
const MODALS = Object.fromEntries(Object.entries(loaders).map(([k, l]) => [k, lazy(l)]))
/** Précharge toutes les feuilles (appelé quand le navigateur est au repos). */
export const prefetchModals = () => Object.entries(loaders).filter(([name]) => isModalEnabled(name)).forEach(([, load]) => load())

/** Affiche la modale courante ; garde le dernier contenu monté pendant l'animation de fermeture. */
export default function ModalHost() {
  const { modal, closeModal } = useUI()
  const last = useRef(null)
  const seq = useRef(0)
  if (modal && modal !== last.current) {
    seq.current += 1
    last.current = modal
  }
  const m = modal || last.current
  if (!m || !isModalEnabled(m.name)) return null
  const Comp = MODALS[m.name]
  return <Suspense fallback={null}><Comp key={seq.current} open={!!modal} onClose={closeModal} {...m.props} /></Suspense>
}
