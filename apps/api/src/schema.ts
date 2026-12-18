import { cityResolvers } from './resolvers/city.js'
import { CityService } from './services/city.js'

import { buildSchema, graphql } from 'graphql'
import { allowed } from './operation.js'
import { z } from 'zod'
import { practices, cityStamps, finishWarmup } from './storage/practice.js'
import { practiceResolvers } from './resolvers/practice.js'
import { PracticeError, PracticeService } from './services/practice.js'
import * as coach from './services/coach.js'

// TODO: Re-enable personal and shared daily quotas when the product is ready.
// Restore the reserve import and constructor below, then update the uncapped practice test.
// import { reserve } from './storage/practice.js'
// const service = new PracticeService(practices, coach, reserve)
const service = new PracticeService(practices, coach, async () => {})
const city = new CityService(cityStamps)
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
 type Place {code:String!,name:String!,lat:Float!,lng:Float!,radius:Int!,visited:Boolean!}
 input Position {code:String!,lat:Float!,lng:Float!,accuracy:Float!,timestamp:Float!}
 type CheckIn {status:String!,meters:Int}
 type Collection {activeToday:Boolean!,places:[Place!]!,streak:Int!,collectedToday:Boolean!}
 type Query {collection:Collection!,city:[Place!]!,passport:Passport!, history:[Practice!]!,suggestion:SuggestedPractice}
 input Warmup {goal:Int!,answers:[Int!]!,hints:Int!}
 type Mutation {
  finishWarmup(input:Warmup!):Boolean!
  checkIn(input:Position!):CheckIn!
  removeVisit(code:String!):Boolean!
  connect(topic:String!,sdp:String!,coach:String):String!
  answer(input:Conversation!):String!
  help(input:Conversation!):Tip!
  finish(input:Conversation!):Practice!
  remove(id:ID!):Boolean!
 }
`)
export async function execute(owner: string, body: unknown) {
  const payload = z
    .object({
      query: z.string().max(2500),
      variables: z.record(z.string(), z.unknown()).optional(),
    })
    .safeParse(body)
  if (!payload.success || !allowed(payload.data.query))
    return { errors: [{ message: 'Invalid request.' }] }
  const rootValue = {
    finishWarmup: ({ input }: { input: unknown }) => {
      z.object({
        goal: z.number().int().min(0).max(2),
        answers: z.array(z.number().int().min(0).max(1)).length(2),
        hints: z.number().int().min(0).max(2),
      }).parse(input)
      return finishWarmup(owner)
    },
    ...practiceResolvers(owner, service),
    ...cityResolvers(owner, city),
  }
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
        const code =
          typeof cause?.code === 'string' &&
          /^(P[0-9]{4}|ECONNRESET|ETIMEDOUT|ECONNREFUSED)$/.test(cause.code)
            ? cause.code
            : 'unknown'
        const category =
          cause?.message
            .match(
              /certificate|wasm|timeout|connect|schema|password|missing|module|denied|prepared statement|undefined|relation|tenant|fetch failed/gi,
            )
            ?.join(' ') || ''
        console.warn('Operation failed', code, category)
        return {
          message: 'Could not complete this request. Try again or switch to text.',
          extensions: { code: 'REQUEST_FAILED' },
        }
      }),
    }
  return result
}
