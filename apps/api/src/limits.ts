// Per-instance burst protection. Only verified identities become map keys.
// The verification ceiling also bounds the map size each minute.
export function requestLimits(now = Date.now) {
  let reset = now() + 60_000
  let checks = 0
  const requests = new Map<string, number>()
  function rotate() {
    const time = now()
    if (time >= reset) {
      reset = time + 60_000
      checks = 0
      requests.clear()
    }
  }
  return {
    verify() {
      rotate()
      return ++checks <= 600
    },
    run(owner: string) {
      rotate()
      const count = (requests.get(owner) ?? 0) + 1
      requests.set(owner, count)
      return count <= 60
    },
  }
}
