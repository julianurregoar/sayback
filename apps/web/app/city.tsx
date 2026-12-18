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
import { request } from './client'
import { useLanguage } from './language'
import { Stamp, type Design } from './stamp'
import styles from './city.module.css'
import en from './locales/en.json'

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
function CheckIn({
  place,
  update,
  start,
}: {
  place: Place
  update: (visited: boolean) => void
  start?: Start
}) {
  const { ui, locale } = useLanguage()
  const [busy, wait] = useState(false)
  const [error, warn] = useState('')
  const active = useRef(true)
  useEffect(() => {
    active.current = true
    return () => {
      active.current = false
    }
  }, [])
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
      const result = await request<Result>(
        'mutation($input:Position!){result:checkIn(input:$input){status meters}}',
        { input: { code: place.code, lat, lng, accuracy, timestamp: fix.timestamp } },
      )
      if (!active.current) return
      if (result.status === 'COLLECTED') update(true)
      else if (result.status === 'FAR' && result.meters !== null) {
        const meters = result.meters
        const distance =
          meters >= 1000
            ? (meters / 1000).toLocaleString(locale, { maximumFractionDigits: 1 }) + ' km'
            : meters + ' m'
        warn(ui.cityFar.replace('{distance}', distance).replace('{radius}', String(place.radius)))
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
        update(false)
      else warn(ui.cityRetry)
    } catch {
      warn(ui.cityRetry)
    } finally {
      wait(false)
    }
  }
  return (
    <div className={styles.actions}>
      {place.visited ? (
        <>
          <strong className="flex items-center gap-2 text-green-800" role="status">
            <CheckCircle2 size={18} />
            {ui.cityCollected}
          </strong>
          {start && (
            <>
              <p>{ui.cityReflect}</p>
              <button
                className="primary"
                onClick={() =>
                  start(
                    'Talk to a friend about practicing English in the city. Ask me how it went, what I said and what I could try next time.',
                  )
                }
              >
                {ui.cityTalk}
              </button>
            </>
          )}
          <button className="quiet" disabled={busy} onClick={remove}>
            {ui.cityDelete}
          </button>
        </>
      ) : (
        <>
          <button className="primary" disabled={busy} onClick={collect}>
            <LocateFixed size={17} />
            {busy ? ui.cityChecking : ui.cityCheck}
          </button>
          {start && (
            <button
              className="ghost"
              disabled={busy}
              onClick={() => start(challenges[place.code][0])}
            >
              {ui.cityTry}
            </button>
          )}
          <small>{ui.cityPrivacy}</small>
        </>
      )}
      {error && <div role="alert">{error}</div>}
    </div>
  )
}
export function City({
  designs,
  initial,
  start,
}: {
  designs: Design[]
  initial: string
  start?: Start
}) {
  const { ui, translate } = useLanguage()
  const [places, setPlaces] = useState<Place[]>()
  const [selected, select] = useState(initial)
  const [attempt, retry] = useState(0)
  const [failed, fail] = useState(false)
  useEffect(() => {
    let active = true
    const timer = setTimeout(() => {
      request<Place[]>('{result:city{code name lat lng radius visited}}')
        .then((rows) => {
          if (active) setPlaces(rows)
        })
        .catch(() => {
          if (active) fail(true)
        })
    }, 0)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [attempt])
  if (failed || places?.length === 0)
    return (
      <div role="alert">
        {ui.cityPlacesError}{' '}
        <button
          onClick={() => {
            fail(false)
            retry(attempt + 1)
          }}
        >
          {ui.retry}
        </button>
      </div>
    )
  if (!places) return <div role="status">{ui.loading}</div>
  const place = places.find((p) => p.code === selected) ?? places[0]
  const design = designs.find((d) => d.code === place.code)
  if (!design || !challenges[place.code]) return <div role="alert">{ui.cityPlacesError}</div>
  const [prompt, example] = challenges[place.code]
  const count = places.filter((p) => p.visited).length
  function step(delta: number) {
    select(places![(places!.indexOf(place) + delta + places!.length) % places!.length].code)
  }
  return (
    <>
      <div className={styles.intro}>
        <div>{ui.cityIntro.replace('{radius}', String(place.radius))}</div>
        <strong>
          {ui.cityProgress
            .replace('{count}', String(count))
            .replace('{total}', String(places.length))}
        </strong>
      </div>
      <div className={styles.explore}>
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
          <div className={styles.challenge} aria-live="polite">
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
          <CheckIn
            key={place.code}
            place={place}
            update={(visited) =>
              setPlaces(places.map((p) => (p === place ? { ...p, visited } : p)))
            }
            start={start}
          />
        </div>
      </div>
    </>
  )
}
