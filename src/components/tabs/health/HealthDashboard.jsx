import { ChevronRight, Dumbbell, Droplets, Flame, Footprints, HeartPulse, MoonStar, Plus, Scale, Sparkles, TrendingDown, TrendingUp, Trophy } from 'lucide-react'
import GlassCard from '../../glass/GlassCard.jsx'
import Ring from '../../charts/Ring.jsx'
import Sparkline from '../../charts/Sparkline.jsx'
import { Badge, Meter } from '../../ui/bits.jsx'
import { useControlla } from '../../../context/ControllaContext.jsx'
import { useUI } from '../../../context/UIContext.jsx'
import { buildInsights, computeBudget, fitnessScore, foodStreakInfo, macroTargets, scoreLabel, sleepSummary, sumFoods, waterGoal, weightDelta7 } from '../../../lib/health.js'
import { fmt, fmtDuration, addDays, todayISO } from '../../../lib/format.js'
import { sessionDate, sessionsLast7, setStats, strengthSummary } from '../../../lib/sport.js'

const TONES = { good: 'var(--c-good)', warn: 'var(--c-warn)', sleep: 'var(--c-sleep)', info: 'var(--c-protein)' }

/** Petit chevron discret : indique qu'un widget est cliquable. */
const Chevron = () => <ChevronRight size={16} className="absolute right-3 top-3.5 t3" aria-hidden />

/** Widget carré : même structure que la carte "Pas" (référence visuelle). */
function Widget({ icon: Icon, color, label, value, unit, sub, onClick, children }) {
  return (
    <GlassCard className="h-full p-4" onClick={onClick} aria-label={`${label} : ouvrir le détail`}>
      <Chevron />
      <p className="flex items-center gap-1.5 text-[13px] font-semibold t2"><Icon size={16} style={{ color }} aria-hidden />{label}</p>
      <p className="mt-1 text-[26px] font-bold leading-none t1">{value}{unit && <span className="text-[14px] font-semibold t3"> {unit}</span>}</p>
      <p className="mb-2 mt-1 text-[12.5px] t3">{sub}</p>
      {children}
    </GlassCard>
  )
}

/** Accueil Santé : en-tête compact + grille de widgets cliquables. */
export default function HealthDashboard() {
  const { state, actions } = useControlla()
  const { setHealthPage } = useUI()
  const go = (p) => () => setHealthPage(p)

  const score = fitnessScore(state)
  const insight = buildInsights(state)[0]
  const b = computeBudget(state)
  const m = macroTargets(state.profile)
  const t = sumFoods(state.meals)
  const over = !!b.bmr && b.remaining < 0
  const sl = sleepSummary(state.sleep)
  const hr = state.vitals.hrSeries24h.filter(Number.isFinite)
  const stepsPct = Math.min(100, Math.round((state.activity.steps / state.activity.stepsGoal) * 100))
  const goal = waterGoal(state.profile)
  const { last, delta, good } = weightDelta7(state)
  const w30 = state.weights.filter((w) => w.date >= addDays(todayISO(), -29)).map((w) => w.weightKg)
  const streak = foodStreakInfo(state)
  const sessions = [...state.sport.sessions].sort((a, b) => b.date.localeCompare(a.date))
  const lastSession = sessions[0]
  const week = sessionsLast7(sessions)
  const weekTonnage = week.filter((x) => x.type === 'strength').reduce((a, x) => a + strengthSummary(x).tonnage, 0)
  const activeW = state.sport.active
  const aStats = activeW ? setStats(activeW.exercises) : null
  const macros = [['P', t.protein, m.protein, 'var(--c-protein)'], ['G', t.carbs, m.carbs, 'var(--c-carb)'], ['L', t.fat, m.fat, 'var(--c-fat)']]

  return (
    <div className="flex flex-col gap-3.5">
      {/* En-tête compact : score + synthèse IA (2 lignes max) */}
      <GlassCard className="p-4">
        <div className="flex items-center gap-4">
          <Ring size={74} stroke={8} value={score / 100} from={score >= 50 ? 'var(--c-good)' : 'var(--c-warn)'} to={score >= 50 ? 'var(--c-ev)' : 'var(--c-bad)'}>
            <span className="big-num text-[26px] t1">{state.demoMode || state.weights.length || state.meals.length ? score : '—'}</span>
          </Ring>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[16px] font-bold t1">Forme · {scoreLabel(score)}</p>
              <Badge color="var(--c-warm)" icon={Flame}>{state.profile.streakDays} j</Badge>
            </div>
            <p className="mt-1 line-clamp-2 flex gap-1.5 text-[13.5px] leading-snug t2" aria-live="polite">
              <Sparkles size={14} className="mt-[3px] flex-none" style={{ color: TONES[insight.tone] }} aria-label="Analyse IA" />
              <span>{insight.short}</span>
            </p>
          </div>
        </div>
      </GlassCard>

      <div className="grid grid-cols-2 gap-3.5">
        {/* Calories & Macros — bannière */}
        <GlassCard className="col-span-2 p-4" onClick={go('calories')} aria-label="Calories et macros : ouvrir le détail">
          <Chevron />
          <span className="badge absolute right-9 top-3" style={{ '--bc': 'var(--c-warm)' }} title="Série alimentaire"><Flame size={11} aria-hidden />{streak.current} j</span>
          <p className="flex items-center gap-1.5 text-[13px] font-semibold t2"><Flame size={16} style={{ color: 'var(--c-good)' }} aria-hidden />Calories & Macros</p>
          <div className="mt-1 flex items-end justify-between gap-3">
            <p className="big-num text-[38px]" style={{ color: over ? 'var(--c-bad)' : 'var(--text)' }}>{b.bmr ? fmt(b.remaining) : '—'}<span className="text-[14px] font-semibold tracking-normal t3"> kcal {!b.bmr ? 'profil à compléter' : over ? 'en trop' : 'restantes'}</span></p>
            <p className="flex-none pb-1 text-[12.5px] t3">{fmt(b.eaten)} / {fmt(b.target)}</p>
          </div>
          <div className="mb-3 mt-2.5"><Meter value={b.eaten} max={b.target} color={over ? 'var(--c-bad)' : 'var(--c-good)'} over={over} /></div>
          <div className="grid grid-cols-3 gap-3">
            {macros.map(([l, v, mx, c]) => (
              <div key={l}>
                <p className="mb-1 text-[12px] font-semibold t3"><span className="font-extrabold" style={{ color: c }}>{l}</span> <b className="t1">{Math.round(v)}</b>/{mx} g</p>
                <Meter thin value={v} max={mx} color={c} over={v > mx} />
              </div>
            ))}
          </div>
        </GlassCard>

        {/* Pas — forme et rendu de référence, désormais cliquable */}
        <GlassCard className="h-full p-4" onClick={go('steps')} aria-label="Pas : ouvrir le détail">
          <Chevron />
          <p className="flex items-center gap-1.5 text-[13px] font-semibold t2"><Footprints size={16} style={{ color: 'var(--c-good)' }} aria-hidden />Pas</p>
          <p className="mt-1 text-[26px] font-bold leading-none t1">{fmt(state.activity.steps)}</p>
          <p className="mb-2 mt-1 text-[12.5px] t3">sur {fmt(state.activity.stepsGoal)} · {stepsPct} %</p>
          <Meter value={state.activity.steps} max={state.activity.stepsGoal} color="var(--c-good)" />
        </GlassCard>

        <Widget icon={MoonStar} color="var(--c-sleep)" label="Sommeil" value={sl.asleep ? fmtDuration(sl.asleep) : '—'} sub={state.sleep.score != null ? `Score ${state.sleep.score} / 100` : 'Aucune mesure'} onClick={go('sleep')}>
          <Meter value={state.sleep.score} max={100} color="var(--c-sleep)" />
        </Widget>

        <Widget icon={HeartPulse} color="var(--c-bad)" label="FC repos" value={state.vitals.restingHr ?? '—'} unit={hr.length ? 'bpm' : ''} sub={hr.length ? `Min ${Math.min(...hr)} · Max ${Math.max(...hr)}` : 'Aucune mesure'} onClick={go('heart')}>
          {hr.length > 1 && <Sparkline data={hr} height={22} />}
        </Widget>

        {/* Hydratation : action rapide, aucune navigation */}
        <GlassCard className="h-full p-4">
          <button type="button" className="icon-btn icon-btn-sm absolute right-2.5 top-2.5" aria-label="Ajouter un verre d'eau" onClick={() => actions.addWater(250)}><Plus size={17} /></button>
          <p className="flex items-center gap-1.5 text-[13px] font-semibold t2"><Droplets size={16} style={{ color: 'var(--c-protein)' }} aria-hidden />Eau</p>
          <p className="mt-1 text-[26px] font-bold leading-none t1">{fmt(state.water / 1000, 2)}<span className="text-[14px] font-semibold t3"> L</span></p>
          <p className="mb-2 mt-1 text-[12.5px] t3">sur {fmt(goal / 1000, 1)} L · {Math.round(state.water / 250)} verres</p>
          <Meter value={state.water} max={goal} color="var(--c-protein)" />
        </GlassCard>

        {/* Sport — bannière compacte */}
        <GlassCard className="col-span-2 p-4" onClick={go('sport')} aria-label="Sport : ouvrir le détail">
          <Chevron />
          <p className="flex items-center gap-1.5 text-[13px] font-semibold t2"><Dumbbell size={16} style={{ color: 'var(--c-good)' }} aria-hidden />Sport</p>
          <div className="mt-1 flex items-end justify-between gap-3">
            <p className="text-[26px] font-bold leading-none t1">{week.length}<span className="text-[14px] font-semibold tracking-normal t3"> séance{week.length > 1 ? 's' : ''} / 7 j</span></p>
            {activeW ? <Badge color="var(--c-warm)" icon={Trophy}>En cours{aStats.total ? ` · ${aStats.done}/${aStats.total}` : ''}</Badge> : <Badge color="var(--c-good)">Vol. {fmt(weekTonnage / 1000, 1)} t</Badge>}
          </div>
          {lastSession && <p className="mt-2 truncate text-[12.5px] t3">Dernière : <b className="font-semibold t2">{lastSession.title}</b> · {sessionDate(lastSession.date)} · {lastSession.type === 'run' ? `${fmt(lastSession.distanceKm, 1)} km` : `${lastSession.durationMin} min`}</p>}
        </GlassCard>

        {/* Poids & Balance — bannière compacte */}
        <GlassCard className="col-span-2 p-4" onClick={go('weight')} aria-label="Poids et balance : ouvrir le détail">
          <Chevron />
          <p className="flex items-center gap-1.5 text-[13px] font-semibold t2"><Scale size={16} style={{ color: 'var(--c-protein)' }} aria-hidden />Poids & Balance</p>
          <div className="mt-1 flex items-end justify-between gap-4">
            <div>
              <p className="text-[26px] font-bold leading-none t1">{last ? fmt(last.weightKg, 1) : '—'}<span className="text-[14px] font-semibold t3"> kg</span></p>
              {last && <p className="mt-1.5 flex items-center gap-1 text-[13px] font-bold" style={{ color: good ? 'var(--c-good)' : 'var(--c-bad)' }}>
                {delta <= 0 ? <TrendingDown size={15} aria-hidden /> : <TrendingUp size={15} aria-hidden />}{delta > 0 ? '+' : delta < 0 ? '−' : ''}{fmt(Math.abs(delta), 1)} kg <span className="font-semibold t3">· 7 j</span>
              </p>}
            </div>
            <div className="w-[120px] flex-none pb-1">{w30.length > 1 && <Sparkline data={w30} color="var(--accent)" height={36} />}</div>
          </div>
        </GlassCard>
      </div>
    </div>
  )
}
