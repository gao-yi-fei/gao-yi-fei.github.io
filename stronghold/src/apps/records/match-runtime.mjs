// SPDX-License-Identifier: GPL-3.0-or-later
// Native match, driven by the recorded actions and the engine's own virtual clock.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {communityLoadout} from '../../research/src/current/coop-plan.mjs'
import {runtimeModule,version,releaseURL} from './release.mjs'
const [{Match},{VirtualScheduler},{getVersionData}]=await Promise.all([
 runtimeModule('server/match/Match.js'),runtimeModule('server/match/scheduler.js'),runtimeModule('server/data.js')
])
export const data=getVersionData(version)
// One rule set per worker. Combat effects use this lookup as well as Match.gd.
const {setGameData,gameData}=await runtimeModule('server/sim/content/support/index.js')
const {setSimData,getSimData}=await runtimeModule('server/sim/simdata.js')
setGameData(data)
setSimData(data)
assert.equal(gameData(),data)
assert.equal(getSimData(),data)
// Match.data alone does not configure the prep effect registry. Build it in the
// same order as the release, but resolve the buff keys from this season's items.
// Historical recordings use an isolated registry, never the current default.
const [{createRegistry},{registerBuiltins},{registerAllMeta},{registerExtensionMeta},{itemKey}]=await Promise.all([
 runtimeModule('server/match/effectsMeta.js'),runtimeModule('server/match/builtinMeta.js'),
 runtimeModule('server/sim/content/index.js'),runtimeModule('server/sim/content/extensions.js'),
 runtimeModule('server/match/gamedata.js')
])
export const itemRules=version+'/items-v1'
function buildRegistry(tables){
 const reg=createRegistry({builtins:false,content:false})
 registerBuiltins(reg,tables)
 registerAllMeta(reg)
 registerExtensionMeta(reg)
 return reg
}
const registry=buildRegistry(data)
let replayRegistry
function priorRegistry(){
 return replayRegistry??=buildRegistry({items:JSON.parse(readFileSync(new URL('data/items.json',releaseURL),'utf8'))})
}
assert(registry.has('global:passbook_hold'),'Missing passbook growth')
for(const rec of Object.values(data.items)){
 if(rec.kind?.startsWith('consume_on_equip'))
   assert(registry.get('item:'+itemKey(rec.effectRef??rec.id))?.onEquip,'Missing equip handler '+rec.id)
}
assert.equal(data.config.version.id,version)
assert.equal(data.config.finalAssault.layerGainsEnabled,true)
assert.equal(data.bands.band_bonus.totalHp,18)
// Preserve the ordering and settings of the active strategy to keep saved runs deterministic.
const standard={鸿雪:2,远牙:2,黑键:2,迷迭香:2,妮芙:2,蓝毒:1,纯烬艾雅法拉:0}
const preferred={霍尔海雅:{skill:0,module:'uniequip_003_heyak'},灵知:{skill:1,module:'uniequip_003_gnosis'},
 凛御银灰:{skill:1},空弦:{skill:1},耶拉:{skill:1},卡达:{skill:1}}
const roster=Object.values(data.chess).filter(c=>c.visible&&!c.isGolden)
const byName=table=>Object.fromEntries(roster.filter(c=>Object.hasOwn(table,c.name)).map(c=>[c.chessId,table[c.name]]))
export const priorLoadout=Object.freeze({
 ...byName(Object.fromEntries(Object.entries(standard).map(([key,skill])=>[key,{skill}]))),
 ...byName(preferred),...byName({圣聆初雪:{skill:1}})
})
export const fullRepriseLoadout=communityLoadout(data,priorLoadout)
export const kitProfile='community-v1'
const {POTENTIAL_DEFAULT,CULTIVATE_DEFAULT}=await runtimeModule('shared/potential.js')
assert.equal(POTENTIAL_DEFAULT,6)
assert.equal(CULTIVATE_DEFAULT,3)
export const cultivationDefaults=Object.freeze({potential:POTENTIAL_DEFAULT,cultivate:CULTIVATE_DEFAULT})
export function makeMatch({seed,seats,oldItems=false}){
 const scheduler=new VirtualScheduler({instantCombat:true})
 const h={ended:null,errors:[]}
 const log={info(){},debug(){},warn(){},error(...msg){h.errors.push(msg.map(String).join(' '))}}
 const m=new Match({roomCode:'TEST',mode:'coop',modeId:'mode_multi_abyss',difficulty:'ABYSS',seats,seed,data,version:oldItems?undefined:version,registry:oldItems?priorRegistry():registry,
   scheduler,log,botRehearsal:0,clientCombat:false,verify:'off',
   // No socket or synthetic frame stream. Results come from the completed battles in game.mjs.
   send:()=>true,broadcast(){},onEnd(result){h.ended=result}
 })
 if(!oldItems){
   assert.equal(m.version,version)
   assert.equal(m.gd.raw,data)
   assert.equal(m.ds.raw.config,data.config)
   assert.equal(m.registry,registry)
 }
 h.m=m
 h.ps=id=>m.players.get(id)
 h.run=pred=>scheduler.runUntil(pred,{maxSteps:3000000})
 m.start()
 assert(h.run(()=>h.ended||m.phase==='INFO_CHECK')&&!h.ended)
 h.confirmInfo=()=>{
   for(const p of m.players.values())if(!p.infoReady)assert(m.handle(p.playerId,{t:'g.infoReady'}).ok)
   assert(h.run(()=>h.ended||m.phase==='BAND_DRAFT')&&!h.ended)
 }
 return h
}
