import {buildSchema,graphql,GraphQLError,parse,Kind} from 'graphql'
import {z} from 'zod'
import {db,reserve} from './store.js'
import {recommend} from './learning.js'
import {call,conversation,hint,reply,review,report} from './coach.js'

const schema=buildSchema(`
 input Line {role:String!,text:String!,hints:Int}
 input Conversation {topic:String!,turns:[Line!]!}
 type Turn {role:String!,text:String!,hints:Int}
 type Tip {translation:String!, starter:String!, example:String!}
 type Fix {said:String!,better:String!,why:String!}
 type Review {strength:String!,next:String!,corrections:[Fix!]!}
 type Practice {id:ID!,created:String!, topic:String!,turns:[Turn!]!,review:Review}
 type SuggestedPractice {topic:String!,focus:String!,assisted:Int!,replies:Int!}
 type Query {history:[Practice!]!,suggestion:SuggestedPractice}
 type Mutation {
  connect(topic:String!,sdp:String!):String!
  answer(input:Conversation!):String!
  help(input:Conversation!):Tip!
  finish(input:Conversation!):Practice!
  remove(id:ID!):Boolean!
 }
`)
const select={id:true,created:true,topic:true,transcript:true,review:true}
function present(row:{created:Date,transcript:unknown}){
 return {...row,created:row.created.toISOString(),turns:row.transcript}
}
export function allowed(query:string){
 try{
 const doc=parse(query,{maxTokens:350})
 if(doc.definitions.length!==1)return false
 const op=doc.definitions[0]
 return op.kind===Kind.OPERATION_DEFINITION && op.selectionSet.selections.length===1 && !query.includes('...')
 }catch{return false}
}
export async function execute(owner:string,body:unknown){
 const payload=z.object({query:z.string().max(2500),variables:z.record(z.string(),z.unknown()).optional()}).safeParse(body)
 if(!payload.success||!allowed(payload.data.query))return {errors:[{message:'Invalid request.'}]}
 const recent=()=>db.practice.findMany({where:{owner},orderBy:{created:'desc'},take:30,select})
 const rootValue={
 history:async()=> (await recent()).map(present),
 suggestion:async()=> recommend((await recent()).flatMap(row=>{
 const sample=conversation.safeParse(present(row))
 const feedback=report.safeParse(row.review)
 return sample.success&&feedback.success?[{...sample.data,review:feedback.data}]:[]
 })),
 remove:async({id}:{id:string})=>(await db.practice.deleteMany({where:{owner,id}})).count===1,
 connect:async({topic,sdp}:{topic:string,sdp:string})=>{
 const offer=z.string().startsWith('v=0').max(22000).parse(sdp)
 const subject=conversation.shape.topic.parse(topic)
 await reserve(owner,true)
 return call(subject,offer)
 },
 answer:async({input}:{input:unknown})=>{
 const c=conversation.parse(input)
 await reserve(owner)
 return (await reply(c)).line
 },
 help:async({input}:{input:unknown})=>{
 const c=conversation.parse(input)
 await reserve(owner)
 return hint(c)
 },
 finish:async({input}:{input:unknown})=>{
 const c=conversation.parse(input)
 if(!c.turns.some(t=>t.role==='me'))throw new GraphQLError('Respond at least once before finishing.')
 await reserve(owner)
 const feedback=await review(c)
 return present(await db.practice.create({data:{owner,topic:c.topic,transcript:c.turns,review:feedback},select}))
 }}
 const result=await graphql({schema,source:payload.data.query,variableValues:payload.data.variables,rootValue})
 if(result.errors)return {errors:result.errors.map(e=>{
 if(e.originalError instanceof GraphQLError)return {message:e.message}
 const cause=e.originalError as Error & {code?:string}
 const code=cause?.code?.match(/^[A-Z0-9_]+$/)?.[0] || 'unknown'
 const category=cause?.message.match(/certificate|wasm|timeout|connect|schema|password|missing|module|denied|prepared statement|undefined|relation|tenant|fetch failed/gi)?.join(' ')||''
 console.warn('Operation failed',e.path?.[0],cause?.name,code,category)
 return {message:'Could not complete this request. Try again or switch to text.',extensions:{code:'REQUEST_FAILED'}}
 })}
 return result
}
