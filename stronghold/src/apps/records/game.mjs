import {terrain,bodyOf,attackRangeGrid} from './terrain.mjs'
import {data,fullRepriseLoadout,priorLoadout,makeMatch,itemRules,kitProfile,cultivationDefaults} from './match-runtime.mjs'
import {runtimeModule,version,release} from './release.mjs'
const {fillShowTags,itemShowStart}=await runtimeModule('public/js/ui/showTags.js')
const {bountySpawns}=await runtimeModule('server/match/waves.js')
const {botPrep,botPickCard}=await runtimeModule('server/match/bot.js')
const {commandView}=await runtimeModule('server/match/bandCommands.js')
const {placeClass,FIELD,ownerRangeKeys}=await runtimeModule('server/match/board.js')
import {legacyOptionsFor} from './legacy-support.mjs'
import {cards,chooseSeats,optionsFor,advise,levelTarget,playerSupportPreset} from '../../research/src/current/coop-plan.mjs'
import assert from 'node:assert/strict'
const {playerSupportPreset:legacyRoster}=await import('../../research/src/teams/n20_reprise_supports.mjs')
const bands=['band_gain','band_bonus','band_protect','band_amedic']
const checked=x=>{if(!x?.ok)throw Error('操作未生效，请检查费用、格位和奖励选择 '+(x?.code||x?.err||''))}
const bond=k=>data.bonds[k]?.name||k
const item=k=>data.items[k]?.name||k
export function rulesForOpen(open){
 if(!open)return {}
 if(open.itemRules!==undefined&&open.itemRules!==itemRules)throw Error('回放道具版本未知，已保留存档')
 if(open.kitProfile!==undefined&&open.kitProfile!==kitProfile)throw Error('回放配装版本未知，已保留存档')
 return {oldKit:open.kitProfile===undefined,legacy:open.supportPolicy!=='targeted',oldItems:open.itemRules===undefined}
}
function game(seed,{legacy=false,oldItems=legacy,oldKit=oldItems,planning,light=false}={}){
 const seats=bands.map((_,seat)=>({seat,playerId:'p_'+seat,name:seat?'AI '+seat:'玩家',isBot:false,connected:true,diy:structuredClone(legacy?legacyRoster:playerSupportPreset)}))
 const h=makeMatch({seed,seats,oldItems})
 const m=h.m
 const off=new Set([...m.disabledBonds,...m.staticInactiveBonds])
 const roster=new Set(m.gd.visibleChess.filter(id=>!m.chessExcluded(m.gd.chess(id))).map(id=>m.gd.chess(id).name))
 const lines=chooseSeats(off,roster),ps=seats.map(x=>h.ps(x.playerId))
 let me=ps[0]
 const playable=cards.filter(x=>!off.has(x.id)).map(x=>({...x,minor:x.minor.filter(k=>!off.has(k))}))
 let slots,phase='setup',row
 const rounds=[],bosses=[]
 function open(bid,focus,seat=0,noSupport=false){
   assert(phase==='setup'&&available.some(x=>x.id===bid)&&playable.some(x=>x.id===focus))
   const idx=lines.findIndex(x=>x.id===focus)
   if(idx<0)lines[0]=playable.find(x=>x.id===focus);else [lines[0],lines[idx]]=[lines[idx],lines[0]]
   const fixed=bands.indexOf(bid)
   if(fixed>0)seat=fixed
   assert(seat>=0&&seat<4&&Number.isInteger(seat))
   const picks=bands.slice()
   if(seat&&bid===bands[0])seat=0
   picks[seat]=bid
   me=ps[seat]
   if(seat)ps.unshift(...ps.splice(seat,1))
   for(const p of ps)assert(p.setLoadout(oldKit?priorLoadout:fullRepriseLoadout))
   h.confirmInfo()
   for(let i=0;i<4;i++){
     assert(h.run(()=>m.phase==='BAND_DRAFT'&&m.draftTurn()!=null))
     const id=m.draftTurn()
     checked(m.handle(id,{t:'g.band',bandId:picks[h.ps(id).seat]}))
   }
   assert(h.run(()=>m.phase==='CUSTOM_CHECK'))
   slots=ps.map((p,i)=>legacy?legacyOptionsFor(m,p,lines[i]):(i===0&&noSupport?[]:optionsFor(m,p,lines[i])))
   for(const p of ps)checked(m.handle(p.playerId,{t:'g.diyBring',slots:slots[ps.indexOf(p)]}))
   advance(0)
 }
 const available=m.gd.bandIds().filter(k=>m.gd.bandAllowed(k)&&!m.gd.band(k).inactiveModeIds?.includes(m.modeId)&&!(m.gd.band(k).bondIds??[]).some(n=>off.has(n))).map(id=>({id,name:m.gd.band(id).name,hp:m.gd.band(id).totalHp,desc:m.gd.band(id).desc}))
 const unit=(q,p=me)=>{
   if(!q)return null
   const c=q.kind==='chess'?p.gd.chess(q.id):null,body=c?bodyOf(p,c):null
   const desc=c?.trait?.description||c?.trait?.desc||data.items[q.id]?.desc||''
   return {...q,range:c&&q.row!=null?[...ownerRangeKeys(attackRangeGrid(body),q.row,q.col,q.dir)]:undefined,profession:c?.profession,skill:body?.skill?.name,module:oldKit||body?.module?.active?body?.module?.name:undefined,loadout:c?p.loadoutFor(c):undefined,name:c?.name||item(q.id),desc:(oldItems||c?desc:fillShowTags(desc,q.showTag,itemShowStart(data.items[q.id]))).toString().replace(/<[^>]*>/g,''),type:c?.subProfessionName||c?.profession||'道具',tier:c?.tier||0,
    pos:c?placeClass(p,c):null,bonds:(c?.bonds||[]).map(bond),items:(q.items||[]).map(t=>({uid:t.uid,name:item(t.id)}))}
 }
 const snap=()=>ps.map((p,i)=>({seat:p.seat,playerId:p.playerId,role:i?'ai':'player',bandId:p.bandId,band:p.gd.band(p.bandId).name,line:lines[i].name,lp:p.lp,max:p.gd.startLp(p.bandId),alive:p.alive,level:p.shop.level,money:p.funds,layers:p.activatedLayers(),
 bonds:light&&i?[]:Object.entries(p.bonds).map(([id,b])=>({name:bond(id),active:b.active,count:b.count,layers:b.layers,tier:b.tier})).filter(b=>b.count||b.layers),
 board:light&&i?[]:p.privateView().board.map(q=>unit(q,p))}))
 const settle=m.settle,prep=m.endPrep,finish=m._finishFinal
 m.endPrep=function(...args){const res=prep.apply(this,args);row.start=snap();return res}
 m.settle=function(...args){
   row.leaks=ps.map(p=>m.lastResults.get(p.playerId)?.leaked.filter(e=>e.counted!==false).length??null)
   const res=settle.apply(this,args);row.after=snap();return res
 }
 m._finishFinal=function(hidden,f){
   const pool=m.bossPool
   bosses.push({r:m.round,name:m.gd.boss(hidden?m.hiddenBossId:m.bossId).name,hp:pool.maxHp,left:pool.hp,kill:m._finalEnding?m._finalEnding==='cleared':pool.hp<=0,gate:m.hiddenLayerSum})
   return finish.call(this,hidden,f)
 }
 function ai(p){
   if(!p.alive)return
   const log={seat:p.seat,playerId:p.playerId,band:p.bandId,level:p.shop.level,funds:p.funds,actions:[]}
   ;(row.ai??=[]).push(log)
   const originals=new Map()
   for(const name of ['buy','sell','refresh','levelUp','pickReward','equip','move','freeze','useCommand']){
     const fn=p[name];if(typeof fn!=='function')continue
     originals.set(name,fn)
     p[name]=function(...args){
       const before=p.funds,offer=name==='buy'?p.shop.slots[args[0]]?.id:undefined
       const result=fn.apply(this,args)
       if(result?.ok)log.actions.push({name,args,offer,before,after:p.funds})
       return result
     }
   }
   if(p.bandId==='band_protect'){
     const low=m.alivePlayers().filter(q=>q!==p).sort((a,b)=>a.lp-b.lp||a.seat-b.seat)[0]
     const cmd=commandView(p)
     if(cmd?.usable&&cmd.targets?.length&&low&&low.lp>=6&&low.lp<p.lp&&low.lp<m.gd.startLp(low.bandId)){
       const hp=p.lp,coins=p.funds
       if(p.useCommand(cmd.effectId,cmd.targets[0]).ok)row.support={to:ps.indexOf(low),from:ps.indexOf(p),cost:hp-p.lp,gold:p.funds-coins}
     }
   }
   while(p.shop.level<levelTarget(p,m.round)&&p.funds>=p.shop.upgradePrice){
     if(p.shop.slots.some(s=>s&&!s.sold&&s.kind==='chess'&&p.completesChessMerge(s.id)&&p.priceOf(s)>p.funds-p.shop.upgradePrice&&p.priceOf(s)<=p.funds))break
     if(!p.levelUp().ok)break
   }
   const plan=advise(m,p,lines[ps.indexOf(p)],slots[ps.indexOf(p)],legacy)
   plan.economy.why='避开队友主阵容，保留可进阶对子'
   m.externalAI={config:{mode:'local'},planFor:q=>q===p?plan:null,observe(){}}
   try{botPrep(m,p)}finally{m.externalAI=null;for(const [k,fn] of originals)p[k]=fn}
   assert(p.ready)
 }
 function advance(prev){
   while(!h.ended){
     assert(h.run(()=>h.ended||m.phase==='PREP'&&m.round>prev||m.phase==='SP_DRAFT'&&m.spTurn()!=null))
     if(h.ended)break
     if(m.phase==='SP_DRAFT'){
       const p=h.ps(m.spTurn())
       if(p===me){phase='draft';return}
       const pick=botPickCard(m,p,m.sp.cards,m.sp.cards.filter(c=>m.spCardAvailable(c)).map(c=>c.idx))
       ;(row.aiDraft??=[]).push({seat:p.seat,r:m.round,pick,card:m.sp.cards.find(c=>c.idx===pick)?.id})
       checked(m.pickCard(p,pick))
       continue
     }
     row={r:m.round};rounds.push(row);prev=m.round
     if(me.alive){phase='prep';return}
     for(const p of ps.slice(1))ai(p)
   }
   phase='end'
 }
 const spawnBattle=m.newBattle
 m.newBattle=function(spec,opt){
   const b=spawnBattle.call(this,spec,opt)
   if(!oldItems&&!opt?.preview)assert.equal(b.data?.raw?.config,data.config,'Battle data version mismatch')
   if(!opt?.preview)(row.fields??=[]).push({b,id:spec.fieldId})
   return b
 }
 function drain(){
   for(const r of rounds){
     if(!r.fields)continue
     r.frames=r.fields.map(({b,id})=>{
       const z=b.result()
       assert(b.finished&&!z.synthetic&&!z.errors&&!b.errorCount,JSON.stringify({round:r.r,id,finished:b.finished,errors:z.errors,log:h.errors.slice(0,2)}))
       const result=Object.fromEntries(Object.entries(z.perPlayer).map(([pid,p])=>[pid,Object.fromEntries(['killed','total','leaked','perfect','coins','layerGains','damageDealt','bossDamage','healingDone','deaths','unitsEnd','unitStats'].map(k=>[k,p[k]]))]))
       return {id,frames:b.tickCount,seconds:b.time,leaderHits:b.leaderHits(),result}
     })
     delete r.fields
     if(!r.after)r.after=snap()
   }
 }
 function enemies(info){
   const group=m.bossGroupOf(me)
   const wave=group?.wave||(m.wave&&phase==='prep'?m._normalOpts(me,{preview:true}):null)
   if(!wave)return []
   const rows=new Map()
   const spawns=group?[...wave.spawns,...ps.filter(p=>group.players.includes(p.playerId)).flatMap((p)=>bountySpawns(m.gd,m.round,wave,p.bounties,p.playerId,{solo:false,side:group.players.indexOf(p.playerId)?'R':'L'}))]:wave.spawns
   for(const s of spawns){
     const e=m.gd.enemy(s.enemyKey),path=wave.routes?.[s.routeIndex],key=s.enemyKey+'@'+s.routeIndex
     if(!rows.has(key))rows.set(key,{name:e?.name||s.enemyKey,count:0,boss:s.tag==='boss',def:e?.stats?.def,res:e?.stats?.res,route:s.routeIndex,
       ...info.route(path,s)})
     rows.get(key).count+=s.count||1
   }
   return [...rows.values()]
 }
 function view(){
   const base={version,seed,controllerSeat:me.seat,phase,ban:m.disabledBonds.map(bond),round:m.round,lines:lines.map(x=>({name:x.name,id:x.id,minor:x.minor.map(bond)}))}
   if(phase==='setup')return {...base,available,playable:playable.map(x=>{
     const slot=optionsFor(m,me,x)[0],card=slot?me.gd.chess(slot):null
     const support=card?{name:card.name,tier:card.tier,skill:me.diy[slot].skillIndex+1,skillName:card.skill?.name}:null
     return {name:x.name,id:x.id,minor:x.minor.map(bond),support}
   })}
   const v=me.privateView(),shop=v.shop,info=terrain(m,me)
   const team=snap(),reward=shop.rewardOffer
   const options=phase==='draft'?m.sp.cards.filter(c=>m.spCardAvailable(c)):v.personalChoice?.cards||[]
   const history=rounds.filter(x=>x.start).map(x=>({r:x.r,frames:x.frames?.map(({id,frames})=>({id,frames})),combat:ps.map(p=>{
      const fields=x.frames?.map(f=>f.result[p.playerId]).filter(Boolean)||[]
      return ['damageDealt','healingDone','deaths','bossDamage','coins','layerGains'].map(k=>Math.round(fields.reduce((sum,f)=>sum+(k==='layerGains'?Object.values(f[k]||{}).reduce((a,b)=>a+b,0):Number(f[k]||0)),0)))
    }),leaks:x.leaks,aid:x.support,values:x.start.map((p,i)=>[p.layers,x.after?.[i]?.layers??null,x.after?.[i]?.lp??null])}))
   return {...base,effects:v.effects,medics:v.prepMapChars,stage:m.stageId,terrain:info.info,enemies:enemies(info),team,history,bosses,outcome:phase==='end'?m.outcome:null,field:FIELD,map:Object.fromEntries(me.deployMap()),cap:v.deployCap,count:v.deployCount,canReady:v.canReady,
    shop:{...shop,slots:shop.slots.map(x=>unit(x)),rewardOffer:reward?{...reward,slots:reward.slots.map(x=>unit(x))}:null},
    hand:v.hand.map(x=>unit(x)),temp:v.temp.map(x=>unit(x)),options:options.map((c,idx)=>({...c,idx:c.idx??idx,name:c.name||data.chess[c.id]?.name||item(c.id)})),
    choice:v.personalChoice?.id,command:v.command,commandDraft:v.commandDraft}
 }
 // Keep the engine's shuffle and priority rules for all other shared drafts.
 let playerFirst=true
 const startSpTurn=m.startSpTurn
 m.startSpTurn=function(...args){
   const s=this.sp
   if(playerFirst&&s?.family==='bounty'&&s.idx===0&&me.alive){
     const pos=s.order.indexOf(me.playerId)
     if(pos>0)s.order.unshift(...s.order.splice(pos,1))
   }
   return startSpTurn.apply(this,args)
 }
 function act(a,first=true){
   playerFirst=first
   if(phase==='setup'&&a.t==='open')open(a.band,a.focus,a.seat,a.noSupport)
   else if(phase==='draft'&&a.t==='choice'){checked(m.pickCard(me,a.idx));advance(row.r)}
   else if(phase==='prep'){
     if(a.t==='fight'||a.t==='auto'){
       if(a.t==='fight')checked(m.handle(me.playerId,{t:'g.ready',ready:true}))
       else ai(me)
       row.delegated=a.t==='auto'
       for(let i=0;i<3;i++)ai(ps[1+(m.round+i-1)%3])
       advance(row.r)
     }else{
       assert(['buy','refresh','freeze','levelUp','sell','move','equip','art','unequip','reward','choice','command','commandChoice','destroy'].includes(a.t))
       if(a.t==='command'){
         const c=commandView(me)
         assert(c?.usable&&c.targets[a.idx])
         checked(m.handle(me.playerId,{t:'g.command',effectId:c.effectId,target:c.targets[a.idx]}))
       }else checked(m.handle(me.playerId,{...a,t:'g.'+a.t}))
     }
   }else throw Error('阶段已变化，请刷新')
   drain()
   if(h.errors.length)throw Error('引擎校验失败')
 }
 function native(){
   if(!['prep','draft'].includes(phase))return null
   const v=me.privateView(),traits={}
   for(const c of [...v.board,...v.hand,...v.temp,...v.shop.slots,...(v.shop.rewardOffer?.slots??[])]){
     if(c?.kind!=='chess'||traits[c.id])continue
     traits[c.id]=(me.gd.chess(c.id)?.garrisonIds??[]).map(id=>me.gd.garrison(id)?.desc).filter(Boolean).join('　')
   }
   const pub=m.publicView()
   if(light){
    const {bossMate,...own}=v
    const minimal={...pub,players:pub.players.map(p=>p.playerId===v.playerId?p:((({bonds,boardOps,effects,...rest})=>rest)(p)))}
    return {public:minimal,private:own,itemRules:oldItems?'legacy':itemRules,traits,layers:me.activatedLayers()}
   }
   return {public:pub,private:v,itemRules:oldItems?'legacy':itemRules,traits,layers:me.activatedLayers()}
 }
 // Only isolated endgame workers opt in. No reference is sent to a client or recorded in a game.
 if(typeof planning==='function')planning(()=>{
   assert(phase==='prep'&&me.alive&&m.phase==='PREP'&&row?.r===m.round)
   const oldRow=row,n=rounds.length,b=bosses.length,first=playerFirst
   return {m,h,me,ps,row,resetPhase(){
     phase='prep';row=oldRow;rounds.length=n;bosses.length=b;playerFirst=first
   }}
 })
 return {view,act,rounds,bosses,native,config:()=>({mode:m.modeId,difficulty:'ABYSS',slots,loadout:me.loadout,diy:me.diy,version,release,kitProfile:oldKit?'original':kitProfile,cultivationDefaults,itemRules:oldItems?'legacy':itemRules,supportPolicy:legacy?'legacy':'targeted',supports:ps.map((p,i)=>({seat:p.seat,line:lines[i].name,picks:slots[i].map(slot=>({slot,...p.diy[slot],name:p.gd.chess(slot).name}))}))})}
}
export {game}
