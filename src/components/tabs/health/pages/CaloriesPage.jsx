import CaloriesSection from '../CaloriesSection.jsx'
import HydrationCard from '../HydrationCard.jsx'
import MealJournal from '../MealJournal.jsx'

/** Page dédiée : budget, macros, hydratation, série alimentaire, journal des repas. */
export default function CaloriesPage() {
  return (
    <div className="flex flex-col gap-4">
      <CaloriesSection />
      <MealJournal />
      <HydrationCard />
    </div>
  )
}
