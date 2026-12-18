// Only completion metadata crosses the storage boundary. A hint never costs a stamp.
export type Completion = { id: string; created: Date; topic: string; replies: number }
const situations = new Map([
  ['Coffee run · Order your usual and ask for a change.', 'coffee'],
  ['Apartment viewing · Ask a landlord what the rent includes.', 'apartment'],
  ['First interview · Tell a hiring manager about yourself.', 'job'],
  ['Meet a neighbour · Introduce yourself and make small talk.', 'neighbour'],
  ['On the streetcar · Find the right stop and ask about fares.', 'streetcar'],
  ['At the counter · Exchange a jacket that doesn’t fit.', 'counter'],
  ['Free speech', 'free'],
])

// Oldest first, with the practice id as tie breaker. Rebuild from saved sessions so
// old learners get credit and deletion removes the last evidence for an award.
export function passport(completions: Completion[]) {
  const stamps = new Map<string, { code: string; earnedAt: string; practiceId: string }>()
  const seen = new Set<string>()
  let latestTopic: string | null = null
  for (const { id, created, topic, replies } of completions) {
    if (replies < 1) continue
    latestTopic = topic
    const award = (code?: string) => {
      if (code && !stamps.has(code))
        stamps.set(code, { code, earnedAt: created.toISOString(), practiceId: id })
    }
    award('first')
    award(situations.get(topic))
    const key = topic.toLowerCase().trim()
    if (seen.has(key)) award('repeat')
    seen.add(key)
    if (replies >= 5) award('five')
  }
  return { stamps: [...stamps.values()], latestTopic }
}
