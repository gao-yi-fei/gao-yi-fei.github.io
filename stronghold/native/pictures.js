// Same-origin scope is /stronghold/native/ only. No prefetch or opaque cache entries.
const box='sp-visible-pictures-22'
let writes=Promise.resolve()
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()))
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()))
self.addEventListener('fetch',event=>{
 const u=new URL(event.request.url)
 if(event.request.destination!=='image'||!['raw.githubusercontent.com','cdn.jsdelivr.net'].includes(u.hostname)||!/(portrait|avatar|shopitemicon|bondicon|bandicon)\//i.test(u.pathname))return
 event.respondWith((async()=>{
  const cache=await caches.open(box).catch(()=>null)
  const hit=await cache?.match(u.href).catch(()=>null)
  if(hit)return hit
  let img
  try{
   img=await fetch(u.href,{referrerPolicy:'no-referrer',credentials:'omit',mode:'cors',cache:'force-cache'})
   if(!img.ok||!img.headers.get('content-type')?.startsWith('image/'))return fetch(event.request)
  }catch{return fetch(event.request)}
  if(cache){
   const local=img.clone()
   writes=writes.then(async()=>{
    const data=await local.blob()
    if(data.size>155000)return
    await cache.put(u.href,new Response(data,{headers:{'Content-Type':data.type}}))
    const entries=await cache.keys()
    for(const e of entries.slice(0,Math.max(0,entries.length-80)))await cache.delete(e)
   }).catch(()=>{})
   event.waitUntil(writes)
  }
  return img
 })())
})
