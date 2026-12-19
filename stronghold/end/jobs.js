// SPDX-License-Identifier: GPL-3.0-or-later
import {prepare,forkReplay} from './engine.js?v=22'
import {translate,encode} from './space.js?v=22'
export function planner(game,file,round,status){
 const s=prepare(game,file,round,status)
 const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
 function fresh(moves,board){
  const g=prepare(game,file,round,status,true)
  try{return g.run(moves,board)}finally{g.dispose()}
 }
 const repeat=s.run()
 if(!equal(repeat,s.baseline))throw Error('重复对照检测到状态漂移，停止搜索')
 return {
  init:{info:s.info,baseline:s.baseline},
  solve(board,strict=false){
   const moves=translate(s.info,board)
   const result=strict?fresh(moves,board):s.run(moves,board)
   return {...result,moves}
  },
  verify(row){
   if(!row)throw Error('尚无待验证的候选')
   const {moves,...record}=row
   const real=fresh(moves,record.board)
   if(!equal(record,real))throw Error('从种子复核与试算不一致，已撤销最优标记')
   if(!equal(s.run(),s.baseline))throw Error('复原原局未通过，已撤销最优标记')
   return {key:encode(row.board),replay:forkReplay(file,round,moves,real)}
  },
  close(){s.dispose()}
 }
}
export function serve(send,load){
 let service
 const status=message=>send({status:message})
 return async ({id,op,file,round,board,strict,row})=>{
  try{
   let value
   if(op==='init'){
    service?.close()
    service=planner(await load(),file,round,status)
    value=service.init
   }else if(op==='solve')value=service.solve(board,strict)
   else if(op==='verify')value=service.verify(row)
   else throw Error('未知的计算操作')
   send({id,value})
  }catch(e){send({id,error:e.message||'计算中断'})}
 }
}
