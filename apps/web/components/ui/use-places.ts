import { useEffect, useState } from 'react'
import type { Place } from './city-map'
import { request } from '../../app/client'

type Collection = { places: Place[]; streak: number; collectedToday: boolean }
const calendar = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto' })

export function usePlaces(visible = true) {
  const [data, setData] = useState<Collection>()
  const [reload, refresh] = useState(0)
  useEffect(() => {
    if (!visible) return
    let active = true
    const day = calendar.format()
    function checkDate() {
      if (document.visibilityState === 'visible' && day !== calendar.format()) refresh((n) => n + 1)
    }
    const timer = window.setInterval(checkDate, 30000)
    document.addEventListener('visibilitychange', checkDate)
    request<Collection>(
      '{result:collection{streak collectedToday places{code name lat lng radius visited}}}',
    )
      .then((rows) => {
        if (active) setData(rows)
      })
      .catch(() => {
        if (active) setData({ places: [], streak: 0, collectedToday: false })
      })
    return () => {
      active = false
      clearInterval(timer)
      document.removeEventListener('visibilitychange', checkDate)
    }
  }, [visible, reload])

  function retry() {
    setData(undefined)
    refresh((n) => n + 1)
  }
  function update(code: string, visited: boolean) {
    setData(
      (current) =>
        current && {
          ...current,
          places: current.places.map((p) => (p.code === code ? { ...p, visited } : p)),
        },
    )
    refresh((n) => n + 1)
  }
  return {
    places: data?.places,
    streak: data?.streak ?? 0,
    collectedToday: data?.collectedToday ?? false,
    retry,
    update,
  }
}
