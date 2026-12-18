import { passport, type Completion } from './passport.js'
import { z } from 'zod'
import { conversation, report } from './coach.js'
import type * as coach from './coach.js'
import { recommend } from './learning.js'

type Conversation = z.infer<typeof conversation>
type Reviewed = Conversation & { review: z.infer<typeof report> & { coach?: string } }
type Stored = {
  id: string
  created: Date
  topic: string
  transcript: unknown
  review: unknown
}
export interface PracticeRepository {
  completions(owner: string): Promise<Completion[]>
  recent(owner: string): Promise<Stored[]>
  create(owner: string, input: Reviewed): Promise<Stored>
  remove(owner: string, id: string): Promise<boolean>
}
type Coach = Pick<typeof coach, 'call' | 'reply' | 'hint' | 'review'>
type Reserve = (owner: string, voice?: boolean) => Promise<void>
export class PracticeError extends Error {}

function present({ id, created, topic, transcript, review }: Stored) {
  return {
    id,
    created: created.toISOString(),
    topic,
    turns: transcript,
    review,
  }
}

export class PracticeService {
  constructor(
    private readonly repository: PracticeRepository,
    private readonly coach: Coach,
    private readonly reserve: Reserve,
  ) {}

  async passport(owner: string) {
    return passport(await this.repository.completions(owner))
  }

  async history(owner: string) {
    return (await this.repository.recent(owner)).map(present)
  }

  async suggestion(owner: string) {
    const history = await this.history(owner)
    return recommend(
      history.flatMap((row) => {
        const sample = conversation.safeParse(row)
        const feedback = report.safeParse(row.review)
        return sample.success && feedback.success ? [{ ...sample.data, review: feedback.data }] : []
      }),
    )
  }

  remove(owner: string, id: string) {
    return this.repository.remove(owner, id)
  }

  async connect(owner: string, topic: string, sdp: string, coach?: string) {
    const offer = z.string().startsWith('v=0').max(22000).parse(sdp)
    const subject = conversation.shape.topic.parse(topic)
    const selected = conversation.shape.coach.parse(coach)
    await this.reserve(owner, true)
    return this.coach.call(subject, offer, selected)
  }

  async answer(owner: string, input: unknown) {
    const c = conversation.parse(input)
    await this.reserve(owner)
    return (await this.coach.reply(c)).line
  }

  async help(owner: string, input: unknown) {
    const c = conversation.parse(input)
    await this.reserve(owner)
    return this.coach.hint(c)
  }

  async finish(owner: string, input: unknown) {
    const c = conversation.parse(input)
    if (!c.turns.some((t) => t.role === 'me'))
      throw new PracticeError('Respond at least once before finishing.')
    await this.reserve(owner)
    const feedback = await this.coach.review(c)
    // Store attribution with the saved feedback, independent of later account preferences.
    const review = c.coach ? { ...feedback, coach: c.coach } : feedback
    return present(await this.repository.create(owner, { ...c, review }))
  }
}
