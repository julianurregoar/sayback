import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { importLibrary, setOptions } from '@googlemaps/js-api-loader'
import { useLanguage } from '../../app/language'
import type { Design } from './stamp'
import styles from './city.module.css'

export type Place = {
  code: string
  name: string
  lat: number
  lng: number
  radius: number
  visited: boolean
}
const key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY
let configured = false
async function load() {
  if (!key) throw Error('Missing maps key')
  if (!configured) {
    setOptions({ key, v: 'quarterly', region: 'CA' })
    configured = true
  }
  return importLibrary('maps')
}

function Pin({
  map,
  place,
  design,
  active,
  select,
}: {
  map: google.maps.Map
  place: Place
  design: Design
  active: boolean
  select: () => void
}) {
  const [container] = useState(() => document.createElement('div'))
  const { lat, lng } = place
  useEffect(() => {
    const point = new google.maps.LatLng(lat, lng)
    class Marker extends google.maps.OverlayView {
      onAdd() {
        container.style.position = 'absolute'
        this.getPanes()?.overlayMouseTarget.appendChild(container)
        google.maps.OverlayView.preventMapHitsAndGesturesFrom(container)
      }
      draw() {
        const p = this.getProjection().fromLatLngToDivPixel(point)
        if (p) {
          container.style.left = p.x + 'px'
          container.style.top = p.y + 'px'
        }
      }
      onRemove() {
        container.remove()
      }
    }
    const marker = new Marker()
    marker.setMap(map)
    return () => marker.setMap(null)
  }, [map, container, lat, lng])
  useEffect(() => {
    container.style.zIndex = active ? '5' : '1'
  }, [active, container])
  return createPortal(
    <button
      className={styles.pin}
      title={place.name}
      aria-label={place.name}
      onClick={select}
      aria-pressed={active}
      data-visited={place.visited}
      style={{ backgroundColor: design.paper, color: design.ink }}
    >
      <svg aria-hidden="true" viewBox="0 0 108 96">
        <path
          d={design.path}
          stroke="currentColor"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </svg>
    </button>,
    container,
  )
}

export function CityMap({
  places,
  designs,
  selected,
  select,
}: {
  places: Place[]
  designs: Design[]
  selected: Place
  select: (code: string) => void
}) {
  const { ui } = useLanguage()
  const prior = useRef(new URLSearchParams(location.search).has('stamp') ? '' : selected.code)
  const node = useRef<HTMLDivElement>(null)
  const [map, setMap] = useState<google.maps.Map>()
  const [failed, fail] = useState(false)
  const [bounds] = useState(() => places.map(({ lat, lng }) => ({ lat, lng })))
  useEffect(() => {
    let active = true
    const callbacks = window as Window & { gm_authFailure?: () => void }
    callbacks.gm_authFailure = () => {
      if (active) fail(true)
    }
    load()
      .then(({ Map }) => {
        if (!active || !node.current) return
        const instance = new Map(node.current, {
          center: bounds[0],
          zoom: 13,
          isFractionalZoomEnabled: true,
          disableDefaultUI: true,
          zoomControl: true,
          clickableIcons: false,
          gestureHandling: 'cooperative',
          styles: [{ featureType: 'poi', stylers: [{ visibility: 'off' }] }],
        })
        const area = new google.maps.LatLngBounds()
        bounds.forEach((point) => area.extend(point))
        instance.fitBounds(area, 35)
        setMap(instance)
      })
      .catch(() => {
        if (active) fail(true)
      })
    return () => {
      active = false
      delete callbacks.gm_authFailure
    }
  }, [bounds])
  const { lat, lng, radius } = selected
  useEffect(() => {
    if (!map) return
    const center = { lat, lng }
    const circle = new google.maps.Circle({
      map,
      center,
      radius,
      clickable: false,
      fillColor: '#6746bf',
      fillOpacity: 0.15,
      strokeColor: '#6746bf',
      strokeWeight: 1,
    })
    if (selected.code !== prior.current) {
      prior.current = selected.code
      map.setCenter(center)
      map.setZoom(16)
    }
    return () => circle.setMap(null)
  }, [lat, lng, radius, map, selected.code])
  if (failed)
    return (
      <div className={styles.fallback} role="status">
        {ui.cityMapError}
      </div>
    )
  return (
    <>
      <div className={styles.frame}>
        <div className={styles.map} ref={node} aria-label={ui.cityMap} />
        {map && (
          <button
            className={styles.reset}
            onClick={() => {
              const all = new google.maps.LatLngBounds()
              bounds.forEach((point) => all.extend(point))
              map.fitBounds(all, 35)
            }}
          >
            {ui.cityAll}
          </button>
        )}
      </div>
      {map &&
        places.map((place) => {
          const design = designs.find((d) => d.code === place.code)
          return design ? (
            <Pin
              key={place.code}
              map={map}
              place={place}
              design={design}
              active={selected.code === place.code}
              select={() => {
                if (selected.code === place.code) {
                  map.setCenter({ lat: place.lat, lng: place.lng })
                  map.setZoom(16)
                } else select(place.code)
              }}
            />
          ) : null
        })}
    </>
  )
}
