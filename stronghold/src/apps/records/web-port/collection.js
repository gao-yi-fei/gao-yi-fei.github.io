// SPDX-License-Identifier: GPL-3.0-or-later
// Only consented games started on this version enter this outbox. It is independent of the game store.
const endpoint='https://piglin-stronghold-replays.canflyhigh.chatgpt.site/v1/records'
let db,enabled=false,running=false,timer,retry=3000,signal
const req=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})
const status=sync=>postMessage({sync})
async function storage(){
 if(!db){
  const q=indexedDB.open('lab-optional-samples-1',1)
  q.onupgradeneeded=()=>q.result.createObjectStore('pending',{keyPath:'id'})
  db=req(q)
 }
 return db
}
const store=async()=> (await storage()).transaction('pending','readwrite').objectStore('pending')
function schedule(ms){clearTimeout(timer);if(enabled)timer=setTimeout(flush,ms)}
export async function sharing(on){
 enabled=!!on&&self.location.origin==='https://piglin.me'
 if(!enabled){
  clearTimeout(timer);signal?.abort()
  if(self.location.origin==='https://piglin.me')await req((await store()).clear())
  status('仅本机')
 }else schedule(20)
}
export async function finished(r){
 if(!enabled||!r.sampleKey||r.imported)return
 try{
  const log=r.log.map(e=>e.undo!=null?{parent:e.parent,undo:e.undo}:{n:e.n,parent:e.parent,r:e.r,a:e.a,combat:e.combat})
  const pending=await store()
  if(!enabled)return
  const body={id:r.sampleKey,seed:r.seed,head:r.head,release:r.release,source:r.source,version:r.version,ended:r.result?.phase==='end',log}
  const old=await req(pending.get(body.id))
  if(!old||old.head<body.head)await req(pending.put(body))
  status('待上传');schedule(25)
 }catch{status('暂存失败')}
}
async function flush(){
 if(!enabled||running)return
 running=true
 let wait=0
 try{
  while(enabled){
   const rec=await req((await store()).getAll(null,1)).then(a=>a[0])
   if(!rec||!enabled)break
   signal=new AbortController()
   const timeout=setTimeout(()=>signal.abort(),16000)
   status('上传中')
   try{
    const response=await fetch(endpoint,{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',headers:{'Content-Type':'application/json'},body:JSON.stringify(rec),signal:signal.signal})
    const reply=response.ok&&await response.json()
    if(!reply?.ok||reply.revision!==rec.log.length)throw Error('unconfirmed')
   }finally{clearTimeout(timeout)}
   const pending=await store(),latest=await req(pending.get(rec.id))
   if(latest?.head===rec.head)await req(pending.delete(rec.id))
   retry=3000;if(enabled)status('已上传')
  }
 }catch{if(enabled){status('待重试');wait=retry;retry=Math.min(retry*2,120000)}}
 finally{running=false;if(wait)schedule(wait)}
}
