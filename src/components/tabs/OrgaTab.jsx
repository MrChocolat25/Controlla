import { HEALTH_ENABLED } from '../../config/features.js'
import AgendaSection from './orga/AgendaSection.jsx'
import WorkoutCard from './orga/WorkoutCard.jsx'
import TasksSection from './orga/TasksSection.jsx'
import MailsSection from './orga/MailsSection.jsx'

/** Onglet 3 — Orga : agenda, séance du jour (pont vers Santé), tâches/courses, mails IA. */
export default function OrgaTab() {
  return (
    <div className="flex flex-col gap-4">
      <AgendaSection />
      {HEALTH_ENABLED && <WorkoutCard />}
      <TasksSection />
      <MailsSection />
    </div>
  )
}
