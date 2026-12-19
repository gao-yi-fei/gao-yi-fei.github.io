// SPDX-License-Identifier: GPL-3.0-or-later
import {sharing,finished} from './collection.js?v=lab22'
const channel='stronghold-v311-1'
const hex=b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,'0')).join('')
const hash=async b=>hex(await crypto.subtle.digest('SHA-256',b))
const id=()=>hex(crypto.getRandomValues(new Uint8Array(16)))
const fetchJSON=async url=>{const r=await fetch(url);if(!r.ok)throw Error('载入失败 '+r.status);return r.json()}
let game,loaded,active,db
const source='sganggs/Stronghold-Protocol'
const root='/data/versions/act3autochess-v3_1_1/'
async function tables(planner=false){
 const sums=await fetchJSON('./manifest.json')
 const cache=await globalThis.caches?.open(channel).catch(()=>null)
 let done=0
 const data={}
 await Promise.all(Object.entries(sums).map(async ([k,digest])=>{
  const path=new URL('./rules/'+digest,self.location).href
  let content=await cache?.match(path).then(r=>r?.arrayBuffer()).catch(()=>null)
  if(!content||await hash(content)!==digest){
   content=null
   const load=async(url,signal)=>{
    const r=await fetch(url,{signal,referrerPolicy:'no-referrer'})
    if(!r.ok)throw Error(k)
    const buf=await r.arrayBuffer()
    if(await hash(buf)!==digest)throw Error('不符 '+k)
    return buf
   }
   const sources=['https://raw.githubusercontent.com/'+source+'/v0.4.2','https://cdn.jsdelivr.net/gh/'+source+'@v0.4.2']
   const ctrl=new AbortController(),timeout=setTimeout(()=>ctrl.abort(),45000)
   try{
    content=await Promise.any(sources.map(async (s,i)=>{
     if(i)await new Promise(r=>setTimeout(r,3000))
     return load(s+root+k+'.json',ctrl.signal)
    }))
   }catch{throw Error('无法校验规则表 '+k+'，请检查网络后重试')}
   finally{ctrl.abort();clearTimeout(timeout)}
   if(cache)await cache.put(path,new Response(content)).catch(()=>{})
  }
  data[k]=JSON.parse(new TextDecoder().decode(content))
  postMessage({progress:'正在核对规则表 '+(++done)+' / 16'})
 }))
 self.__rules=data
 game=(await import('./engine.js?v=lab22')).game
 if(!planner)postMessage({tables:data})
 return game
}
export const loadPlanner=()=>tables(true)
function req(r){return new Promise((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
async function init(){
 if(db)return
 const op=indexedDB.open(channel,1)
 op.onupgradeneeded=()=>{for(const n of ['games','list','reports'])op.result.createObjectStore(n,{keyPath:'id'})}
 db=await req(op)
}
const read=(store,k)=>req(db.transaction(store).objectStore(store).get(k))
const entries=async name=>(await req(db.transaction(name).objectStore(name).getAll())).sort((a,b)=>b.stamp-a.stamp)
async function save(r,rev){
 const tx=db.transaction(['games','list'],'readwrite'),games=tx.objectStore('games')
 const done=new Promise((ok,no)=>{tx.oncomplete=ok;tx.onabort=()=>no(Error('存档失败，请检查可用空间或关闭其他页面'))})
 const prior=await req(games.get(r.id))
 if(prior?.rev!==rev)tx.abort()
 else{
  games.put(r)
  const {id,rev,stamp,seed,status,label}=r
  tx.objectStore('list').put({id,rev,stamp,seed,status,label})
 }
 await done
}
function branch(r){
 const path=[]
 for(let k=r.head;k;k=r.log[k-1].parent)path.push(r.log[k-1])
 return path.reverse()
}
// Exported files are data. Never reuse external IDs, labels or saved results.
function readReplay(text){
 let x
 try{x=JSON.parse(text.replace(/^\uFEFF/,''))}catch{throw Error('无法读取 JSON，请选择导出的演练文件')}
 if(x?.source!=='browser-v1'||x.version!=='act3autochess@V3_1_1'||x.release!=='0.4.2')
  throw Error('请选择浏览器版 V3.1.1 的演练存档，手录文件请在实战手录中导入')
 if(!Array.isArray(x.log)||!Number.isInteger(x.seed)||x.seed<1||x.seed>2147483647)throw Error('演练数据不完整')
 const path=[]
 for(const [i,e] of x.log.entries()){
  if(e?.parent!==(path.at(-1)||0))throw Error('无法还原第 '+(i+1)+' 步的分支')
  if(Object.hasOwn(e,'undo')){
   if(e.a||e.n!=null||!Number.isInteger(e.undo)||e.undo<0||e.undo>=path.length)throw Error('回退步骤无效')
   path.length=e.undo
   continue
  }
  if(e.n!==i+1||typeof e.a?.t!=='string'||!Number.isInteger(e.r)||e.r<0||e.r>15)throw Error('演练步骤无效')
  if(e.a.t==='open'&&(e.a.itemRules!==x.version+'/items-v1'||e.a.supportPolicy!=='targeted'||e.a.kitProfile!=='community-v1'))throw Error('此存档的开局规则与当前版本不同')
  path.push(e.n)
 }
 if((path.at(-1)||0)!==x.head)throw Error('演练分支终点不匹配')
 return {id:id(),seed:x.seed,source:x.source,version:x.version,release:x.release,log:x.log,head:x.head,rev:x.log.length,status:'draft',imported:true,note:typeof x.note==='string'?x.note.slice(0,2000):''}
}
function downloadRecord(r){const {sampleKey,allowSample,...download}=r;return download}
async function run(b){
 await init()
 if(b.op==='list')return {games:await entries('list'),reports:await entries('reports')}
 if(b.op==='report'){
  const obj={id:id(),stamp:Date.now(),report:b.report,status:'已存本机'}
  await req(db.transaction('reports','readwrite').objectStore('reports').put(obj))
  return {download:obj}
 }
 const restoring=b.op==='restore'
 let r=restoring?readReplay(b.text):b.op==='new'?{id:id(),seed:Number(b.seed||0)||crypto.getRandomValues(new Uint32Array(1))[0]%2147483647+1,log:[],rev:0,status:'draft',head:0,allowSample:true,source:'browser-v1',version:'act3autochess@V3_1_1',release:'0.4.2'}:await read('games',b.id)
 if(!r||!Number.isInteger(r.seed)||r.seed<1||r.seed>2147483647)throw Error('请检查存档和种子')
 if(b.op==='export')return {download:downloadRecord(r)}
 const original=b.op==='new'||restoring?undefined:r.rev
 if(!restoring&&!['new','view'].includes(b.op)&&r.rev!==b.rev)throw Error('记录已更新，请从我的记录重新打开')
 if(b.op==='submit'){
  r.note=String(b.note||'').slice(0,2000)
  r.rev++;r.stamp=Date.now()
  await save(r,original)
  return {download:downloadRecord(r)}
 }
 if(!game)await(loaded??=tables().catch(e=>{loaded=null;throw e}))
 let path=branch(r)
 if(b.op==='undo'){
  if(!Number.isInteger(b.step)||b.step<0||b.step>=path.length)throw Error('这一步不可回退')
  r.log.push({parent:r.head,undo:b.step,time:Date.now()})
  path=path.slice(0,b.step);r.head=path.at(-1)?.n||0
 }
 if(active?.id!==r.id||active.head!==r.head){
  const g=game(r.seed,{light:true})
  for(const e of path){
   const battle=restoring&&['fight','auto'].includes(e.a.t)
   if(battle)postMessage({progress:'正在本机复盘第 '+e.r+' 回合…'})
   try{g.act(e.a)}catch(err){
    if(restoring)throw Error('演练第 '+e.n+' 步无法复现，未保存')
    throw err
   }
   if(battle&&JSON.stringify(g.view().history.filter(h=>h.r>=e.r))!==JSON.stringify(e.combat))
    throw Error('第 '+e.r+' 回合战报与本机结算不一致，未保存')
  }
  active={id:r.id,g,head:r.head}
 }
 const g=active.g
 if(b.op==='act'){
  const before=g.view(),a=b.a
  if(a.t==='open'&&r.allowSample&&!r.imported){r.sampleKey=b.share?id():null}
  if(a.t==='open')Object.assign(a,{supportPolicy:'targeted',kitProfile:'community-v1',itemRules:r.version+'/items-v1'})
  if(['fight','auto'].includes(a.t))a.bountyFirst=true
  g.act(a)
  const e={n:r.log.length+1,parent:r.head,a,r:before.round,time:Date.now(),reason:b.reason||'',subject:before.shop?.slots?.[a.slot]?.name,actor:a.t==='auto'?'ai':'human'}
  if(a.t==='open')e.config=g.config()
  if(a.t==='fight'||a.t==='auto')e.combat=g.view().history.filter(x=>x.r>=before.round)
  r.head=e.n;active.head=e.n;path.push(e);r.log.push(e)
 }
 const view=g.view()
 if(b.op!=='view'){
  if(!restoring&&b.op!=='new')r.rev++
  r.stamp=Date.now()
  r.label=(r.imported?'导入 · ':'')+(view.team?.[0].band||'准备中')+' · R'+view.round+(view.phase==='end'?' · 已结算':'')
  r.result={phase:view.phase,bosses:view.bosses,outcome:view.outcome}
  await save(r,original)
  if(b.op==='act'&&['fight','auto'].includes(b.a?.t))await finished(r)
 }
 return {sample:!!r.sampleKey,canSample:!!r.allowSample,id:r.id,rev:r.rev,view,native:g.native(),status:r.status,steps:path.map(({r,a,subject})=>[r,a.t,subject,a.to?.row,a.to?.col])}
}
self.onmessage=async({data:b})=>{if(b.op==='sync'){await sharing(b.enabled).catch(()=>postMessage({sync:'待重试'}));return}try{postMessage({ok:await run(b)})}catch(e){active=null;console.error(e);postMessage({error:e.message})}}
