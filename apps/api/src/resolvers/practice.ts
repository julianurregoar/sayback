import type { PracticeService } from '../services/practice.js'

type Input = { input: unknown }

// Bind the verified account once per request. No field takes an owner argument.
export function practiceResolvers(owner: string, service: PracticeService) {
  return {
    passport: () => service.passport(owner),
    history: () => service.history(owner),
    suggestion: () => service.suggestion(owner),
    remove: ({ id }: { id: string }) => service.remove(owner, id),
    connect: ({ topic, sdp, coach }: { topic: string; sdp: string; coach?: string }) =>
      service.connect(owner, topic, sdp, coach),
    answer: ({ input }: Input) => service.answer(owner, input),
    help: ({ input }: Input) => service.help(owner, input),
    finish: ({ input }: Input) => service.finish(owner, input),
  }
}
