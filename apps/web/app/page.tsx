'use client'
import {useState,useEffect} from 'react'
import {ArrowRight,AudioLines,ChevronLeft,LoaderCircle} from 'lucide-react'
import {auth} from './client'
import {Orb} from './orb'
import type {Session} from '@supabase/supabase-js'

export function Logo(){return <span className="logo"><AudioLines size={29} strokeWidth={2.6}/>SayBack</span>}

export default function Page(){
 const [google,enableGoogle]=useState(false)
 useEffect(()=>{
  fetch(process.env.NEXT_PUBLIC_SUPABASE_URL+'/auth/v1/settings',{headers:{apikey:process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!}})
   .then(res=>res.json()).then(config=>enableGoogle(Boolean(config.external?.google))).catch(()=>{})
  const reason=new URLSearchParams(location.hash.slice(1)).get('error_description')
  if(reason){set('in');alert('Google sign-in was cancelled. You can try again.')}
 },[])
 const [session,user]=useState<Session|null|undefined>()
 const [mode,set]=useState<'in'|'up'|'home'>('home')
 const [busy,wait]=useState(false),[error,alert]=useState('')
 useEffect(()=>{const sub=auth.onAuthStateChange((_,session)=>user(session)).data.subscription;return ()=>sub.unsubscribe()},[])
 function change(next:typeof mode){alert('');set(next)}
 if(session)return <main className="shell"><Logo/><button onClick={()=>auth.signOut()}>Sign out</button></main>
 return <main className="shell">
 <header><button aria-label="Home" onClick={()=>change('home')}><Logo/></button><button className="ghost" onClick={()=>change(mode==='in'?'up':'in')}>{mode==='in'?'Create account':'Sign in'} <ArrowRight size={16}/></button></header>
 <section className="hero">
 {mode==='home'?<article>
 <div className="label"><i/> English conversation practice</div>
 <h1>Find your words.<br/><em>Find your confidence.</em></h1>
 <p>Rehearse real conversations in English. Get a little help in Spanish when you’re stuck, then try again in your own words.</p>
 <button className="primary" onClick={()=>change('up')}>Start practicing <ArrowRight size={19}/></button>
 </article>:<form className="auth" onSubmit={async e=>{
 e.preventDefault()
 const form=new FormData(e.currentTarget)
 const credentials={email:String(form.get('email')).trim(),password:String(form.get('password'))}
 wait(true);alert('')
 try{
 const {data,error}=mode==='in'?await auth.signInWithPassword(credentials):await auth.signUp(credentials)
 if(error)throw error
 if(!data.session)alert('Check your email to confirm your account.')
 else change('home')
 }catch(e){alert((e as Error).message)}finally{wait(false)}
 }}>
 <button type="button" className="quiet" onClick={()=>change('home')}><ChevronLeft size={15}/> Back</button>
 <h2>{mode==='in'?'Welcome back.':'Let’s get talking.'}</h2>
 {google&&<>
 <button type="button" className="ghost bg-white" disabled={busy} onClick={async()=>{
 wait(true)
 try{
 const {error}=await auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+'/'}})
 if(error)throw error
 }catch{alert('Could not open Google. Try email instead.');wait(false)}
 }}>Continue with Google</button>
 <span className="text-center text-sm text-stone-500">or use your email</span></>}
 <label>Email<input type="email" name="email" autoComplete="email" placeholder="you@example.com" required/></label>
 <label>Password<input type="password" minLength={8} name="password" autoComplete={mode==='in'?'current-password':'new-password'} placeholder="At least 8 characters" required/></label>
 {error&&<p role="alert">{error}</p>}
 <button className="primary" disabled={busy}>{busy?<LoaderCircle className="animate-spin"/>:mode==='in'?'Sign in':'Create account'} <ArrowRight size={18}/></button>
 <button type="button" className="quiet" onClick={()=>change(mode==='in'?'up':'in')}>{mode==='in'?'New here? Create an account':'Already registered? Sign in'}</button>
 </form>}
 <aside><Orb/></aside>
 </section>
 <footer>SayBack <span>Made in Toronto · English / Español</span></footer>
 </main>
}
