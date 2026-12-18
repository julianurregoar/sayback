import { useEffect, useState } from 'react'
import type { Place } from './city-map'
import { request } from '../../app/client'

export function usePlaces(visible = true) {
  const [places, setPlaces] = useState<Place[]>()

  const [reload, refresh] = useState(0)
  useEffect(() => {
    if (!visible) return
    let active = true
    request<Place[]>('{result:city{code name lat lng radius visited}}')
      .then((rows) => {
        if (active) setPlaces(rows)
      })
      .catch(() => {
        if (active) setPlaces([])
      })
    return () => {
      active = false
    }
  }, [visible, reload])

  function retry() {
    setPlaces(undefined)
    refresh((n) => n + 1)
  }
  function update(code: string, visited: boolean) {
    setPlaces((list) => list?.map((p) => (p.code === code ? { ...p, visited } : p)))
  }
  return { places, retry, update }
}
