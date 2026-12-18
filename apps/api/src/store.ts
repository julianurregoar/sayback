import {PrismaClient} from '../generated/esm/client.js'
import {PrismaPg} from '@prisma/adapter-pg'
import {ca} from './cert.js'
import {createClient} from '@supabase/supabase-js'
import {GraphQLError} from 'graphql'
const connectionString=process.env.DATABASE_URL?.split('?')[0]
export const db=new PrismaClient({adapter:new PrismaPg({connectionString,max:3,ssl:{ca},connectionTimeoutMillis:8000})})
const auth=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false}}).auth
export async function identity(bearer:string){
 if(!bearer?.startsWith('Bearer '))return
 return (await auth.getUser(bearer.slice(7))).data.user?.id
}
export async function reserve(user:string,voice=false){
 const date=new Date().toISOString().slice(0,10)
 // A single atomic upsert per counter prevents concurrent requests bypassing a cap.
 await db.$transaction(async tx=>{
 for(const [who,max] of [[user,voice?5:60],['global',voice?35:500]] as const){
  const id=[who,date,voice?'call':'turn'].join(':')
  const {count}=await tx.allowance.upsert({where:{id},create:{id},update:{count:{increment:1}}})
  if(count>max)throw new GraphQLError('Daily practice limit reached. Please try tomorrow.')
 }
 })
}
