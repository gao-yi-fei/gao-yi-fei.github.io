// SPDX-License-Identifier: GPL-3.0-or-later
// A checkpoint retains object identities. Map keys, scheduler handles, closures and RNG streams must agree.
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
const requireThat=(test,why)=>{if(!test)throw Error(why)}
const copy=x=>JSON.parse(JSON.stringify(x))
const cell=u=>[u.row,u.col].join(',')
const dirs=['UP','RIGHT','DOWN','LEFT']
export function parseLab(x){
 requireThat(x?.source==='browser-v1'&&x.release==='0.4.2'&&x.version==='act3autochess@V3_1_1'&&Array.isArray(x.log)&&Number.isInteger(x.seed)&&x.seed>0&&x.seed<=2147483647,'请使用 V3.1.1 浏览器版导出的演练 JSON。')
 const chain=[]
 for(const [i,e] of x.log.entries()){
  requireThat(e?.parent===(chain.at(-1)?.n??0),'记录分支无法复原')
  if(Object.hasOwn(e,'undo')){
   requireThat(e.n==null&&!e.a&&Number.isInteger(e.undo)&&e.undo>=0&&e.undo<chain.length,'回退记录无效')
   chain.length=e.undo
  }else{
   requireThat(e.n===i+1&&typeof e.a?.t==='string'&&Number.isInteger(e.r)&&e.r>=0&&e.r<=15,'动作编号或回合无效')
   if(e.a.t==='open')requireThat(e.a.itemRules===x.version+'/items-v1'&&e.a.kitProfile==='community-v1'&&e.a.supportPolicy==='targeted','开局配装或道具规则不匹配')
   chain.push(e)
  }
 }
 requireThat(x.head===(chain.at(-1)?.n??0),'演练终点无法复原')
 const rounds=[15,14].filter(r=>chain.some(e=>e.r===r&&e.a.t==='fight')||
  (x.result?.phase==='prep'&&!chain.some(e=>e.r===r&&['auto','fight'].includes(e.a.t))&&
    (chain.at(-1)?.r===r||chain.at(-1)?.combat?.at(-1)?.r===r-1||String(x.label||'').includes('R'+r))))
 requireThat(rounds.length,'请导出第 14 或 15 回合部署阶段，或手动开战后的记录。托管回合会改变阵容。')
 return {chain,rounds}
}
function checkpoint(c){
 const {m,h,row}=c
 const seen=new Set([m.data,m.gd,m.ds,m.registry,m.fields,m.runner])
 const tasks=[]
 const visit=x=>{
  if(x==null||typeof x!=='object'||seen.has(x)||Object.isFrozen(x))return
  seen.add(x)
  if(x instanceof Map||x instanceof Set){
   const map=x instanceof Map,a=[...x]
   for(const v of a)if(map){visit(v[0]);visit(v[1])}else visit(v)
   tasks.push(()=>{x.clear();for(const y of a)if(map)x.set(y[0],y[1]);else x.add(y)})
   return
  }
  if(ArrayBuffer.isView(x)){const b=x.slice();tasks.push(()=>x.set(b));return}
  const keys=Object.keys(x),keep=new Set(keys),vals=keys.map(k=>x[k])
  const rngs=new Map(),length=Array.isArray(x)?x.length:-1
  for(const [i,v] of vals.entries()){
   if(typeof v==='function'&&v.clone&&v.state)rngs.set(i,v.clone())
   else visit(v)
  }
  tasks.push(()=>{
   if(length>=0)x.length=length
   for(const k of Object.keys(x))if(!keep.has(k))delete x[k]
   for(let i=0;i<keys.length;i++){
    const key=keys[i],v=rngs.has(i)?rngs.get(i).clone():vals[i]
    if(!Object.is(x[key],v)||!Object.hasOwn(x,key))x[key]=v
   }
  })
 }
 visit(h);visit(row)
 return ()=>{for(const f of tasks)f();c.resetPhase()}
}
function describe(g,c){
 const {m,me:p}=c,v=g.view()
 const tiles=[...p.deployMap().keys()],keep=new Set([...p.board.values(),...p.hand,...p.temp].filter(x=>x?.kind==='token').map(x=>x.ownerUid))
 const pcs=v.team[0].board.map(x=>{
  const u=p.board.get(cell(x))
  const fixed=u.kind!=='chess'?'召唤物':keep.has(x.uid)?'召唤物所属干员':''
  const legal=fixed?[cell(x)]:tiles.filter(k=>p._legal(u,...k.split(',').map(Number)))
  requireThat(legal.includes(cell(x)),'原站位不在当前部署范围')
  return {uid:x.uid,name:u.kind==='token'?(p.gd.token(u.id)?.name||'召唤物'):x.name,at:cell(x),dir:x.dir,legal,fixed,skill:x.skill,items:x.items?.map(a=>a.name),type:x.type}
 })
 const id=m.round===14?m.bossId:m.hiddenBossId
 return {round:m.round,seed:v.seed,band:v.team[0].band,line:v.team[0].line,boss:m.gd.boss(id).name,map:v.map,stage:v.stage,units:pcs,tiles,team:v.team.map(t=>({id:t.playerId,band:t.band,line:t.line,lp:t.lp}))}
}
export function prepare(game,file,round,progress=()=>{},single=false){
 const {chain,rounds}=parseLab(file)
 requireThat(rounds.includes(round),'选择的回合没有部署记录')
 const stop=chain.findIndex(e=>e.r===round&&e.a.t==='fight')
 const prefix=chain.slice(0,stop<0?chain.length:stop)
 let context
 const g=game(file.seed,{planning:get=>{context=get}})
 requireThat(context,'模拟引擎版本过旧，请刷新网页')
 for(const e of prefix){
  if(e.a.t==='fight'||e.a.t==='auto')progress('正在复现第 '+e.r+' 回合')
  g.act(structuredClone(e.a),true)
  if(['auto','fight'].includes(e.a.t)){
   requireThat(same(g.view().history.filter(h=>h.r>=e.r),e.combat),'第 '+e.r+' 回合原始战报不匹配，已停止')
  }
 }
 const state=g.view()
 requireThat(state.phase==='prep'&&state.round===round&&state.canReady,'该记录没有抵达可开战的结局部署，或仍有奖励和临时区待处理。')
 const c=context(),{m,me:p}=c,info=describe(g,c)
 const reset=single?null:checkpoint(c)
 const fixed=info.units.map(u=>u.uid).sort((x,y)=>x-y)
 const signature=()=>[...p.board].map(([at,u])=>[u.uid,at,u.dir||'RIGHT']).sort((x,y)=>x[0]-y[0])
 const original=signature()
 let first=true
 function run(moves=[],expected){
  if(!first)reset()
  first=false
  requireThat(m.round===round&&m.phase==='PREP'&&same(signature(),original),'部署快照恢复失败')
  for(const a of moves){
   requireThat(a.t==='move'&&a.to?.area==='board'&&dirs.includes(a.dir),'只允许棋盘换位或转向')
   g.act(structuredClone(a),true)
  }
  const board=signature()
  requireThat(same(board.map(x=>x[0]),fixed)&&(!expected||same(board,expected)),'换位导致召唤物或阵容变化，无法核验')
  g.act({t:'fight',ready:true,ui:'native',bountyFirst:true},true)
  const v=g.view(),history=v.history.find(h=>h.r===round),boss=v.bosses.find(b=>b.r===round)
  requireThat(boss&&history?.frames?.length&&Number.isFinite(m.teamLp)&&!c.h.errors.length,'战斗没有可靠结算')
  const row=g.rounds.find(x=>x.r===round),own=history.combat[0]
  const metrics={kill:boss.kill,hidden:round===15?!!v.outcome?.hiddenCleared:!!(m.hiddenReached||v.round===15),
    left:boss.left,hp:boss.hp,lp:m.teamLp,gate:boss.gate,frames:Math.max(...history.frames.map(f=>f.frames)),
    deaths:own[2],teamDeaths:history.combat.reduce((a,x)=>a+(x[2]||0),0),damage:own[3],battle:own[5],
    layers:history.values[0][1],start:history.values[0][0],teamLayers:history.values.reduce((a,x)=>a+(x[1]||0),0)}
  const hits=row.frames.flatMap(field=>(field.leaderHits||[]).filter(h=>h.pid===p.playerId).map(h=>[h.uid,Math.round(h.dmg)]))
  return copy({metrics,hits,board,history,result:{phase:v.phase,bosses:v.bosses,outcome:v.outcome},end:v.round,
    bonds:row.after[0].bonds.filter(x=>x.active).map(x=>[x.name,x.layers])})
 }
 if(single)return {run,dispose(){m.dispose()}}
 const baseline=run()
 if(stop>=0)requireThat(same(chain[stop].combat,[baseline.history]),'原站位战报不一致，无法开始搜索')
 return {info,baseline,run,prefixLength:prefix.length,dispose(){m.dispose()}}
}
// Preserve the entire input log. A new branch never reuses the original game ID or alters an imported game.
export function forkReplay(file,round,plan,result){
 const {chain}=parseLab(file)
 const stop=chain.findIndex(e=>e.r===round&&e.a.t==='fight')
 const n=stop<0?chain.length:stop,log=file.log.slice(),now=Date.now()
 let head=chain[n-1]?.n||0
 if(n<chain.length)log.push({parent:file.head,undo:n,time:now})
 for(const a of [...plan,{t:'fight',ready:true,ui:'native',bountyFirst:true}]){
  const e={n:log.length+1,parent:head,r:round,actor:'ai',reason:'结局站位计算器',time:now,a}
  if(a.t==='fight')e.combat=[result.history]
  log.push(e);head=e.n
 }
 return {source:file.source,version:file.version,release:file.release,seed:file.seed,id:crypto.randomUUID().replaceAll('-',''),
  head,log,note:'结局站位计算器的独立分支，原始历史保留。',label:'站位复核 · R'+result.end,rev:log.length,stamp:now,status:'draft',result:result.result}
}
