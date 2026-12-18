import type { Completion } from '../services/passport.js'
import { PracticeError, type PracticeRepository } from '../services/practice.js'
import { PrismaClient, type Prisma } from '../../generated/esm/client.js'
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
// Pin the verified identity to a single pooled transaction. A session-wide SET
// would leak identity when the pooler hands the connection to the next request.
async function scoped<T>(
  owner: string,
  work: (tx: Prisma.TransactionClient) => Promise<T>,
  bucket = '',
) {
  if (!/^[0-9a-f-]{36}$/i.test(owner)) throw new Error('Missing learner identity')
  return db.$transaction(async (tx) => {
    const [scope] = await tx.$queryRaw<{ safe: boolean }[]>`
      SELECT set_config('sayback.owner', ${owner}, true),
             set_config('sayback.bucket', ${bucket}, true) AS bucket,
             (current_user = 'sayback_api'
               AND row_security_active('public."Practice"')
               AND row_security_active('public."CityStamp"')
               AND row_security_active('public."Allowance"')) AS safe`
    if (!scope.safe) throw new Error('Database role must enforce learner isolation')
    return work(tx)
  })
}

export async function reserve(user: string, voice = false) {
  const date = new Date().toISOString().slice(0, 10)
  // A single atomic upsert per counter prevents concurrent requests bypassing a cap.
  const bucket = date + (voice ? ':call' : ':turn')
  await scoped(
    user,
    async (tx) => {
      for (const [who, max] of [
        [user, voice ? 5 : 60],
        ['global', voice ? 35 : 500],
      ] as const) {
        const id = who + ':' + bucket
        const { count } = await tx.allowance.upsert({
          where: { id },
          create: { id },
          update: { count: { increment: 1 } },
        })
        if (count > max)
          throw new PracticeError('Daily practice limit reached. Please try tomorrow.')
      }
    },
    bucket,
  )
}

const select = {
  id: true,
  created: true,
  topic: true,
  transcript: true,
  review: true,
}
export const practices: PracticeRepository = {
  completions: (owner) =>
    scoped(
      owner,
      (tx) => tx.$queryRaw<Completion[]>`
    SELECT id, created, topic,
           jsonb_array_length(jsonb_path_query_array(transcript, '$[*] ? (@.role == "me")')) AS replies
    FROM "Practice"
    WHERE owner = ${owner} AND review IS NOT NULL AND review <> 'null'::jsonb
    ORDER BY created ASC, id ASC
  `,
    ),
  recent: (owner) =>
    scoped(owner, (tx) =>
      tx.practice.findMany({
        where: { owner },
        orderBy: { created: 'desc' },
        take: 30,
        select,
      }),
    ),
  create: (owner, { topic, turns, review }) =>
    scoped(owner, (tx) =>
      tx.practice.create({
        data: { owner, topic, transcript: turns, review },
        select,
      }),
    ),
  remove: (owner, id) =>
    scoped(
      owner,
      async (tx) => (await tx.practice.deleteMany({ where: { owner, id } })).count === 1,
    ),
}

export const cityStamps: import('../services/city.js').CityRepository = {
  list: (owner) =>
    scoped(owner, async (tx) =>
      (await tx.cityStamp.findMany({ where: { owner }, select: { code: true } })).map(
        (row) => row.code,
      ),
    ),
  add: (owner, code) =>
    scoped(owner, async (tx) => {
      await tx.cityStamp.createMany({ data: [{ owner, code }], skipDuplicates: true })
    }),
  remove: (owner, code) =>
    scoped(owner, async (tx) => {
      await tx.cityStamp.deleteMany({ where: { owner, code } })
    }),
}
