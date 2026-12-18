type Turn = { role: string; text: string; hints?: number }
type Sample = {
  topic: string
  turns: Turn[]
  review: { next: string; corrections: { said: string }[] } | null
}

export function summarize(sample: Sample) {
  const replies = sample.turns.filter((t) => t.role === 'me')
  const assisted = replies.filter((t) => t.hints).length
  // A correction is counted once, even if the model suggests several rewrites.
  const corrected = new Set(sample.review?.corrections.map((c) => c.said))
  const need = replies.reduce(
    (total, t) => total + (t.hints ?? 0) + (corrected.has(t.text) ? 1 : 0),
    0,
  )
  return {
    replies: replies.length,
    assisted,
    independent: replies.length - assisted,
    priority: need / Math.max(1, replies.length),
  }
}

// Read newest first. A subsequent independent attempt replaces the old signal.
// A tie stays with the most recent situation. This never estimates proficiency.
export function recommend(history: Sample[]) {
  const seen = new Set<string>()
  let best: {
    topic: string
    focus: string
    assisted: number
    replies: number
    priority: number
  } | null = null
  for (const sample of history) {
    const key = sample.topic.trim().toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    const result = summarize(sample)
    if (
      !sample.review ||
      !result.priority ||
      result.priority <= (best?.priority ?? 0)
    )
      continue
    best = { topic: sample.topic, focus: sample.review.next, ...result }
  }
  return best
}
