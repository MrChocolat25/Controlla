import CaloriesSection from '../CaloriesSection.jsx'
import FoodStreakCard from '../FoodStreakCard.jsx'
import MealJournal from '../MealJournal.jsx'

/** Page dédiée : budget, macros, hydratation, série alimentaire, journal des repas. */
export default function CaloriesPage() {
  return (
    <div className="flex flex-col gap-4">
      <CaloriesSection />
      <FoodStreakCard />
      <MealJournal />
    </div>
  )
}
