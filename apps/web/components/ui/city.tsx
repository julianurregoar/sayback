import { CityCollection, Streak } from './city-collection'
import { BookOpen } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import {
  CheckCircle2,
  ExternalLink,
  MapPin,
  LocateFixed,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import { CityMap, type Place } from './city-map'
import { request } from '../../app/client'
import { useLanguage } from '../../app/language'
import { useStampDesigns } from './stamp-designs'
import { usePlaces } from './use-places'
import { Stamp } from './stamp'
import styles from './city.module.css'
import en from '../../app/locales/en.json'

const challenges: Record<string, [string, string]> = {
  first: [en.cityFirst, 'Excuse me, where’s the Toronto sign?'],
  coffee: [en.cityCoffee, 'Could I have a small coffee, please?'],
  apartment: [en.cityApartment, 'How much is a one-bedroom around here?'],
  job: [en.cityJob, 'I enjoy helping people find books.'],
  neighbour: [en.cityNeighbour, 'Do you come to this garden often?'],
  streetcar: [en.cityStreetcar, 'Where can I catch the streetcar?'],
  counter: [en.cityCounter, 'How much are these apples?'],
  free: [en.cityFree, 'I can see the lake from here.'],
  repeat: [en.cityRepeat, 'What time do you open?'],
  five: [en.cityFive, 'What do you like about this park?'],
}
type Result = { status: string; meters: number | null }
type Start = (topic: string) => void

export function City({ start }: { start: Start }) {
  const { ui, locale, translate } = useLanguage()
  const designs = useStampDesigns()
  const { places, streak, collectedToday, retry, update } = usePlaces()
  const [selected, pick] = useState(() => new URLSearchParams(location.search).get('stamp') ?? '')
  function select(code: string) {
    warn('')
    pick(code)
    window.history.replaceState(null, '', '/explore?stamp=' + encodeURIComponent(code))
  }
  const [busy, wait] = useState(false)
  const [error, warn] = useState('')
  const active = useRef(true)
  const target = useRef<HTMLDivElement>(null)
  useEffect(() => {
    active.current = true
    return () => {
      active.current = false
    }
  }, [])
  if (places?.length === 0)
    return (
      <div role="alert">
        {ui.cityPlacesError} <button onClick={retry}>{ui.retry}</button>
      </div>
    )
  if (!places) return <div role="status">{ui.loading}</div>
  const place = places.find((p) => p.code === selected) ?? places[0]
  const design = designs.find((d) => d.code === place.code)
  if (!design || !challenges[place.code]) return <div role="alert">{ui.cityPlacesError}</div>
  const [prompt, example] = challenges[place.code]
  const count = places.filter((p) => p.visited).length
  const step = (delta: number) =>
    select(places[(places.indexOf(place) + delta + places.length) % places.length].code)

  const remaining = places.filter((p) => !p.visited)
  const candidates = collectedToday ? remaining : places

  async function collect() {
    warn('')
    if (!navigator.geolocation) return warn(ui.cityNoGPS)
    wait(true)
    try {
      const fix = await new Promise<GeolocationPosition>((resolve, reject) =>
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          maximumAge: 0,
          timeout: 15000,
        }),
      )
      if (!active.current) return
      const { latitude: lat, longitude: lng, accuracy } = fix.coords
      // Rank Toronto stops locally. Only the server decides whether the fix qualifies.
      const distanceTo = (p: Place) =>
        Math.hypot(lat - p.lat, (lng - p.lng) * Math.cos((lat * Math.PI) / 180))
      const nearest = candidates.reduce((a, b) => (distanceTo(a) <= distanceTo(b) ? a : b))
      const result = await request<Result>(
        'mutation($input:Position!){result:checkIn(input:$input){status meters}}',
        { input: { code: nearest.code, lat, lng, accuracy, timestamp: fix.timestamp } },
      )
      if (!active.current) return
      if (result.status === 'COLLECTED') {
        select(nearest.code)
        update(nearest.code, true)
      } else if (result.status === 'FAR' && result.meters !== null) {
        select(nearest.code)
        const meters = result.meters
        const distance =
          meters >= 1000
            ? (meters / 1000).toLocaleString(locale, { maximumFractionDigits: 1 }) + ' km'
            : meters + ' m'
        warn(
          (collectedToday ? ui.cityFarNew : ui.cityFar)
            .replace('{distance}', distance)
            .replace('{radius}', String(nearest.radius)),
        )
      } else warn(ui.cityWeak)
    } catch (e) {
      const code = (e as { code?: number })?.code
      warn(code === 1 ? ui.cityPermission : code === 2 || code === 3 ? ui.cityWeak : ui.cityRetry)
    } finally {
      wait(false)
    }
  }
  async function remove() {
    if (!confirm(ui.cityConfirm)) return
    wait(true)
    warn('')
    try {
      if (
        await request<boolean>('mutation($code:String!){result:removeVisit(code:$code)}', {
          code: place.code,
        })
      )
        update(place.code, false)
      else warn(ui.cityRetry)
    } catch {
      warn(ui.cityRetry)
    } finally {
      wait(false)
    }
  }

  return (
    <section className={styles.page} aria-label={ui.cityTitle}>
      <div className={styles.heading}>
        <h2>{ui.cityTitle}</h2>
        <button
          className="inline-flex items-center gap-1.5 rounded-full bg-green-100 px-3 py-2 text-green-900"
          aria-label={ui.collection}
          onClick={() => document.getElementById('collection')?.scrollIntoView({ block: 'start' })}
        >
          <BookOpen size={16} />
          {ui.cityProgress
            .replace('{count}', String(count))
            .replace('{total}', String(places.length))}
        </button>
      </div>
      <div
        className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-stone-600"
        aria-live="polite"
      >
        <Streak days={streak} />
        {collectedToday ? ui.streakSaved : streak ? ui.streakDue : ui.streakStart}
      </div>
      <div className={styles.intro}>
        <div>
          {(collectedToday && remaining.length === 0
            ? ui.allStops
            : collectedToday
              ? ui.cityNew
              : ui.cityIntro
          ).replace('{radius}', String(place.radius))}
          <small className="block">{ui.cityPrivacy}</small>
        </div>
        {candidates.length > 0 && (
          <button className="primary shrink-0" disabled={busy} onClick={collect}>
            <LocateFixed size={17} />
            {busy ? ui.cityChecking : ui.cityCheck}
          </button>
        )}
      </div>
      {error && (
        <div role="alert" className="mb-4">
          {error}
        </div>
      )}
      {place.visited && (
        <strong className="mb-4 flex items-center gap-2 text-green-800" role="status">
          <CheckCircle2 size={18} />
          {ui.cityCollected} · {place.name}
        </strong>
      )}
      <div ref={target} className={styles.explore}>
        <CityMap places={places} selected={place} select={select} designs={designs} />
        <div className={styles.panel}>
          <div className={styles.chooser}>
            <button aria-label={ui.cityPrev} onClick={() => step(-1)}>
              <ChevronLeft size={17} />
            </button>
            <select
              aria-label={ui.cityPlace}
              value={place.code}
              onChange={(e) => select(e.target.value)}
            >
              {places.map((p) => (
                <option key={p.code} value={p.code}>
                  {p.visited ? '✓ ' : ''}
                  {p.name}
                </option>
              ))}
            </select>
            <button aria-label={ui.cityNext} onClick={() => step(1)}>
              <ChevronRight size={17} />
            </button>
          </div>
          <div className={styles.challenge} aria-live="polite" data-visited={place.visited}>
            <Stamp key={place.code + place.visited} design={design} earned />
            <div>
              <strong>{design.title}</strong>
              <p>{translate(prompt)}</p>
            </div>
          </div>
          <blockquote lang="en">“{example}”</blockquote>
          <a
            className={styles.link}
            target="_blank"
            rel="noopener noreferrer"
            href={'https://www.google.com/maps/search/?api=1&query=' + place.lat + ',' + place.lng}
          >
            <MapPin size={15} />
            {ui.cityOpen}
            <ExternalLink size={13} />
          </a>

          <div className={styles.actions}>
            {place.visited ? (
              <>
                <p>{ui.cityReflect}</p>
                <button className="primary" onClick={() => start(en.cityDebrief)}>
                  {ui.cityTalk}
                </button>
                <button className="quiet" disabled={busy} onClick={remove}>
                  {ui.cityDelete}
                </button>
              </>
            ) : (
              <button className="primary" onClick={() => start(prompt)}>
                {ui.cityTry}
              </button>
            )}
          </div>
        </div>
      </div>
      <CityCollection
        places={places}
        designs={designs}
        select={(code) => {
          select(code)
          target.current?.scrollIntoView({ block: 'center' })
        }}
      />
    </section>
  )
}
