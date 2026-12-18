import { Check, Flame } from 'lucide-react'
import { useLanguage } from '../../app/language'
import type { Place } from './city-map'
import { Stamp, type Design } from './stamp'

export function Streak({ days }: { days: number }) {
  const { ui } = useLanguage()
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap text-sm font-medium text-orange-900">
      <Flame size={17} fill={days ? '#ffb06d' : 'none'} aria-hidden />
      {days === 1 ? ui.streakOne : ui.streak.replace('{n}', String(days))}
    </span>
  )
}

export function CityCollection({
  places,
  designs,
  select,
}: {
  places: Place[]
  designs: Design[]
  select: (code: string) => void
}) {
  const { ui } = useLanguage()
  const count = places.filter((p) => p.visited).length
  return (
    <section
      id="collection"
      aria-label={ui.collection}
      className="mt-9 scroll-mt-24 border-t border-stone-200 pt-6"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="!text-4xl sm:!text-5xl">{ui.collection}</h2>
        <strong className="whitespace-nowrap font-medium text-green-900">
          {count} / {places.length}
        </strong>
      </div>
      <p className="mt-3 mb-5 max-w-2xl text-sm text-stone-600">{ui.streakRule}</p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {places.map((place) => {
          const design = designs.find((d) => d.code === place.code)
          if (!design) return null
          return (
            <button
              key={place.code}
              onClick={() => select(place.code)}
              aria-label={
                design.title +
                ' · ' +
                place.name +
                ' · ' +
                (place.visited ? ui.cityCollected : ui.toCollect)
              }
              className="relative flex-col rounded-2xl border border-stone-200 bg-white/60 px-2 py-4 hover:border-green-800"
            >
              {place.visited && (
                <Check
                  size={19}
                  className="absolute right-3 top-3 rounded-full bg-green-800 p-0.5 text-white"
                />
              )}
              <Stamp design={design} earned={place.visited} />
              <span>
                {design.title}
                <span className="block text-xs font-normal text-stone-600">{place.name}</span>
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
