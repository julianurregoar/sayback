import { buildSchema, graphql, parse, Kind } from 'graphql'
import { z } from 'zod'
import { practices, reserve } from './storage/practice.js'
import { practiceResolvers } from './resolvers/practice.js'
import { PracticeError, PracticeService } from './services/practice.js'
import * as coach from './services/coach.js'

const service = new PracticeService(practices, coach, reserve)
const schema = buildSchema(`
 input Line {role:String!,text:String!,hints:Int}
 input Conversation {coach:String,topic:String!,turns:[Line!]!}
 type Turn {role:String!,text:String!,hints:Int}
 type Tip {translation:String!, starter:String!, example:String!}
 type Fix {said:String!,better:String!,why:String!}
 type Review {coach:String,strength:String!,next:String!,corrections:[Fix!]!}
 type Practice {id:ID!,created:String!, topic:String!,turns:[Turn!]!,review:Review}
 type SuggestedPractice {topic:String!,focus:String!,assisted:Int!,replies:Int!}
 type Stamp {code:String!,earnedAt:String!,practiceId:ID!}
 type Passport {stamps:[Stamp!]!,latestTopic:String}
 type Query {passport:Passport!, history:[Practice!]!,suggestion:SuggestedPractice}
 type Mutation {
  connect(topic:String!,sdp:String!,coach:String):String!
  answer(input:Conversation!):String!
  help(input:Conversation!):Tip!
  finish(input:Conversation!):Practice!
  remove(id:ID!):Boolean!
 }
`)
export function allowed(query: string) {
  try {
    const doc = parse(query, { maxTokens: 350 })
    if (doc.definitions.length !== 1) return false
    const op = doc.definitions[0]
    return (
      op.kind === Kind.OPERATION_DEFINITION &&
      op.selectionSet.selections.length === 1 &&
      !query.includes('...')
    )
  } catch {
    return false
  }
}
export async function execute(owner: string, body: unknown) {
  const payload = z
    .object({
      query: z.string().max(2500),
      variables: z.record(z.string(), z.unknown()).optional(),
    })
    .safeParse(body)
  if (!payload.success || !allowed(payload.data.query))
    return { errors: [{ message: 'Invalid request.' }] }
  const rootValue = practiceResolvers(owner, service)
  const result = await graphql({
    schema,
    source: payload.data.query,
    variableValues: payload.data.variables,
    rootValue,
  })
  if (result.errors)
    return {
      errors: result.errors.map((e) => {
        if (e.originalError instanceof PracticeError) return { message: e.message }
        const cause = e.originalError as Error & { code?: string }
        const code = cause?.code?.match(/^[A-Z0-9_]+$/)?.[0] || 'unknown'
        const category =
          cause?.message
            .match(
              /certificate|wasm|timeout|connect|schema|password|missing|module|denied|prepared statement|undefined|relation|tenant|fetch failed/gi,
            )
            ?.join(' ') || ''
        console.warn('Operation failed', e.path?.[0], cause?.name, code, category)
        return {
          message: 'Could not complete this request. Try again or switch to text.',
          extensions: { code: 'REQUEST_FAILED' },
        }
      }),
    }
  return result
}
