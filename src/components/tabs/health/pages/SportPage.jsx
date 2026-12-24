import GlassSegmentedControl from '../../../glass/GlassSegmentedControl.jsx'
import { useControlla } from '../../../../context/ControllaContext.jsx'
import { useUI } from '../../../../context/UIContext.jsx'
import ProgramsView from '../sport/ProgramsView.jsx'
import HistoryView from '../sport/HistoryView.jsx'
import RecordsView from '../sport/RecordsView.jsx'
import RunnerView from '../sport/RunnerView.jsx'

/** Page "Sport" V1 : Programmes (démarrer), Historique, Records ; la séance en cours remplace la page. */
export default function SportPage() {
  const { state } = useControlla()
  const { sportView: view, setSportView: setView } = useUI()
  if (state.sport.active) return <RunnerView />
  return (
    <div className="flex flex-col gap-4">
      <GlassSegmentedControl ariaLabel="Vue Sport" value={view} onChange={setView} options={[{ value: 'programs', label: 'Programmes' }, { value: 'history', label: 'Historique' }, { value: 'records', label: 'Records' }]} />
      {view === 'programs' && <ProgramsView />}
      {view === 'history' && <HistoryView />}
      {view === 'records' && <RecordsView />}
    </div>
  )
}
