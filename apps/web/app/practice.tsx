import {useEffect,useRef,useState} from 'react'
import {ArrowUp,ArrowLeft,ArrowRight,Lightbulb,Volume2,RotateCcw,LoaderCircle} from 'lucide-react'
import {type Turn,type Entry,request} from './client'
import {Orb} from './orb'

type Hint={translation:string,starter:string,example:string}
const nextLine=(topic:string,turns:Turn[])=>request<string>('mutation($input:Conversation!){result:answer(input:$input)}',{input:{topic,turns}})
export const fields='id created topic turns{role text hints} review{strength next corrections{said better why}}'

export function Practice({topic,close,done}:{topic:string,close:()=>void,done:(entry:Entry)=>void}){
 const [turns,setTurns]=useState<Turn[]>([])
 const [text,write]=useState(''),[busy,task]=useState(''),[error,warn]=useState('')
 const [help,show]=useState<Hint|null>(null),[depth,reveal]=useState(0)
 const scroll=useRef<HTMLDivElement>(null)
 const started=useRef(false)
 const question=turns.at(-1)
 const replies=turns.filter(t=>t.role==='me').length
 const locked=!!busy
 useEffect(()=>{scroll.current?.scrollTo({top:scroll.current.scrollHeight,behavior:'smooth'})},[turns,busy,depth])
 useEffect(()=>()=>window.speechSynthesis?.cancel(),[])
 async function run(name:string,operation:()=>Promise<void>){
 if(busy)return
 task(name);warn('')
 try{await operation()}catch(e){warn((e as Error).message)}finally{task('')}
 }
 function answer(){
 const line=text.trim()
 if(!line&&turns.length)return
 const updated:Turn[]=line?[...turns,{role:'me',text:line,hints:depth}]:[]
 run('Thinking',async()=>{
 const next=await nextLine(topic,updated)
 setTurns([...updated,{role:'coach',text:next}]);write('');show(null);reveal(0)
 })
 }
 useEffect(()=>{if(!started.current){started.current=true;answer()}},[])
 function stuck(){
 if(help){reveal(Math.min(depth+1,3));return}
 run('Finding a hint',async()=>{
 const tip=await request<Hint>('mutation($input:Conversation!){result:help(input:$input){translation starter example}}',{input:{topic,turns}})
 show(tip);reveal(1)
 })
 }
 function finish(){
 run('Reviewing your conversation',async()=>{
 const entry=await request<Entry>('mutation($input:Conversation!){result:finish(input:$input){'+fields+'}}',{input:{topic,turns}})
 done(entry)
 })
 }
 function replay(line:string){
 if(!window.speechSynthesis){warn('Playback is unavailable in this browser.');return}
 speechSynthesis.cancel()
 const voice=new SpeechSynthesisUtterance(line)
 voice.lang='en-CA';voice.rate=0.85
 speechSynthesis.speak(voice)
 }
 return <div className="practice">
 <div className="row">
 <button className="quiet" disabled={locked} onClick={()=>{if(!replies||confirm('Leave without saving this practice?'))close()}}><ArrowLeft size={16}/> Leave</button>
 <button className="ghost" disabled={!replies||locked} onClick={finish}>Finish & review <ArrowRight size={16}/></button>
 </div>
 <div className="studio">
 <div className="presence">
 <Orb/>
 <div className="label"><i/>{busy||'Text practice'}</div>
 <h2>{topic.split(' · ')[0]}</h2>
 <p>{topic.split(' · ')[1]}</p>
 </div>
 <div className="dialogue">
 <div className="lines" role="log" aria-label="Transcript" ref={scroll}>
 {turns.map((t,i)=><div key={i} className={'turn '+t.role}>
 <small>{t.role==='me'?'You':'SayBack'}</small>
 <p>{t.text}</p>
 {t.role==='coach'&&<button className="quiet" onClick={()=>replay(t.text)}><Volume2 size={15}/> Listen</button>}
 </div>)}
 {busy&&<div role="status" className="label"><LoaderCircle size={16} className="animate-spin"/>{busy}…</div>}
 {help&&<section className="hint">
 <small>En español</small><p lang="es">{help.translation}</p>
 {depth>=2&&<><small>Start with</small><p>{help.starter}</p></>}
 {depth===3&&<><small>One possible answer</small><p>{help.example}</p><button onClick={()=>replay(help.example)}><Volume2 size={16}/> Listen</button></>}
 </section>}
 </div>
 {error&&<p role="alert">{error}</p>}
 {!turns.length&&!busy&&<button onClick={answer} className="ghost"><RotateCcw size={15}/> Try again</button>}
 <div className="row">
 <button disabled={locked||question?.role!=='coach'||depth>=3} className="quiet" onClick={stuck}><Lightbulb size={17}/>{["I’m stuck","Give me a start","Show an example","Try it in your own words"][depth]}</button>
 {turns.length>=3&&<button className="quiet" disabled={locked} onClick={()=>{setTurns(turns.slice(0,-2));write(turns.at(-2)!.text);show(null);reveal(0)}}><RotateCcw size={15}/> Retry</button>}
 </div>
 <form className="composer" onSubmit={e=>{e.preventDefault();answer()}}>
 <input aria-label="Your response" maxLength={600} value={text} disabled={locked||!turns.length||turns.length>=59} onChange={e=>write(e.target.value)} placeholder={turns.length>=59?'Finish to see your review':'Type your reply…'}/>
 <button aria-label="Send" disabled={locked||!text.trim()||!turns.length} className="primary"><ArrowUp size={18}/></button>
 </form>
 </div>
 </div></div>
}
