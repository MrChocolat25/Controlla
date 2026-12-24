import GlassSheet from '../glass/GlassSheet.jsx'
import FoodStreakCard from '../tabs/health/FoodStreakCard.jsx'

export default function StreakSheet({ open, onClose }) {
  return <GlassSheet open={open} onClose={onClose} title="Série alimentaire"><FoodStreakCard /></GlassSheet>
}
