import GlassSegmentedControl from '../glass/GlassSegmentedControl.jsx'
import { prepLabel, prepYield } from '../../lib/foodPrep.js'

export default function PrepControl({ food, onChange }) {
  const state = food.prepState || 'unspecified'
  if (!prepYield(food.name)) return null
  return <div className="flex flex-col gap-1.5">
    <p className="text-[13px] font-semibold t2">Base : {(food.prepBase?.state || state) === 'raw' ? 'Cru / sec' : prepLabel(food.prepBase?.state || state)}</p>
    {state === 'unspecified' && <p className="text-xs t2">Choisis la base des valeurs affichées avant toute conversion.</p>}
    <GlassSegmentedControl ariaLabel="État de préparation" value={state} onChange={onChange}
      options={[{ value: 'raw', label: 'Cru' }, { value: 'cooked', label: 'Cuit' }, { value: 'unspecified', label: 'Non précisé' }].filter((o) => o.value !== 'unspecified' || state === 'unspecified')} />
    {food.prepEstimated && <p className="text-[12px] t2">Valeurs {state === 'cooked' ? 'cuites' : 'crues'} estimées</p>}
  </div>
}

