// SPDX-License-Identifier: GPL-3.0-or-later
import {compare,enumerate,explore,encode} from './space.js?v=22'
export function client(w,notify){
 let seq=0,task,failed
 function reject(message){if(task)task.no(Error(message));task=null}
 function receive(msg){
  if(msg.status||msg.progress){notify(msg.status||msg.progress);return}
  if(!task||msg.id!==task.id)return
  const {ok,no}=task;task=null
  if(msg.error)no(Error(msg.error));else ok(msg.value)
 }
 const error=e=>{failed=e.message||'计算线程已关闭';reject(failed)}
 if(typeof w.on==='function'){w.on('message',receive);w.on('error',error)}
 else{w.onmessage=e=>receive(e.data);w.onerror=error}
 return {
  send(op,data={}){
   if(failed||task)throw Error(failed||'计算线程繁忙')
   return new Promise((ok,no)=>{task={ok,no,id:++seq};w.postMessage({op,id:seq,...data})})
  },
  stop(){failed='已停止';reject(failed);w.terminate()}
 }
}
export async function solve({space,goal,mode,budget,strict,seed,workers,control,onTick=()=>{}}){
 if(!space.count)throw Error('没有可行站位，请检查格子冲突')
 const complete=mode==='all'||space.count<=BigInt(budget)
 const target=complete?space.count:BigInt(budget)
 const leaders=[],errors=[],start=Date.now()
 const generator=complete?enumerate(space):explore(space,budget,seed,()=>leaders)
 const stats={done:0,started:0,errors:0,wins:0,unlocks:0,leaders,errorsList:errors,target:target.toString(),count:space.count.toString(),goal,mode,strict}
 function tick(){stats.ms=Date.now()-start;onTick(stats)}
 const worker=async w=>{
  while(!control.stop){
   if(control.paused){await new Promise(r=>setTimeout(r,180));continue}
   const next=generator.next()
   if(next.done)return
   stats.started++
   try{
    const row=await w.send('solve',{board:next.value,strict})
    if(row.metrics.kill)stats.wins++
    if(row.metrics.hidden)stats.unlocks++
    leaders.push(row);leaders.sort((a,b)=>compare(a,b,goal))
    if(leaders.length>6)leaders.pop()
    stats.done++
   }catch(e){
    if(control.stop)return
    if(errors.length<8)errors.push({message:e.message,board:encode(next.value)})
    stats.errors++
    if(stats.errors>=3){control.stop=true;tick();return}
   }
   tick()
  }
 }
 tick()
 await Promise.all(workers.map(worker))
 stats.exhausted=BigInt(stats.done)===space.count&&stats.errors===0
 stats.interrupted=stats.done+stats.errors<Number(target)
 if(!leaders.length)throw Error(errors[0]?.message||'没有已完成的计算')
 return stats
}
