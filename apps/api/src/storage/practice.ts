import { PracticeError, type PracticeRepository } from '../services/practice.js'
import { PrismaClient } from '../../generated/esm/client.js'
import { PrismaPg } from '@prisma/adapter-pg'
import { ca } from '../cert.js'
const connectionString = process.env.DATABASE_URL?.split('?')[0]
const db = new PrismaClient({
  adapter: new PrismaPg({
    connectionString,
    max: 3,
    ssl: { ca },
    connectionTimeoutMillis: 8000,
  }),
})
export async function reserve(user: string, voice = false) {
  const date = new Date().toISOString().slice(0, 10)
  // A single atomic upsert per counter prevents concurrent requests bypassing a cap.
  await db.$transaction(async (tx) => {
    for (const [who, max] of [
      [user, voice ? 5 : 60],
      ['global', voice ? 35 : 500],
    ] as const) {
      const id = [who, date, voice ? 'call' : 'turn'].join(':')
      const { count } = await tx.allowance.upsert({
        where: { id },
        create: { id },
        update: { count: { increment: 1 } },
      })
      if (count > max)
        throw new PracticeError(
          'Daily practice limit reached. Please try tomorrow.',
        )
    }
  })
}

const select = {
  id: true,
  created: true,
  topic: true,
  transcript: true,
  review: true,
}
export const practices: PracticeRepository = {
  recent: (owner) =>
    db.practice.findMany({
      where: { owner },
      orderBy: { created: 'desc' },
      take: 30,
      select,
    }),
  create: (owner, { topic, turns, review }) =>
    db.practice.create({
      data: { owner, topic, transcript: turns, review },
      select,
    }),
  remove: async (owner, id) =>
    (await db.practice.deleteMany({ where: { owner, id } })).count === 1,
}
