// The iframe reads the worker's verified tables via its same-origin parent.
const fallback=window.fetch.bind(window)
const path='https://raw.githubusercontent.com/yuanyan3060/ArknightsGameResource/main/'
const artBase='https://raw.githubusercontent.com/ArknightsAssets/ArknightsAssets2/cn/assets/dyn/'
const common=artBase+'ui/autochess/%5Buc%5Dautochesscommon/arts/'
const tables=parent.versionData
const art={chars:{},items:{},enemies:{},bands:{},bonds:{},skills:{},skillsById:{},modules:{},ui:{},tokens:{},prof:{icon:{},mark:{},large:{},sub:{},battlecard:{}},fonts:{}}
for(const r of Object.values(tables.chess)){
 if(!r.charId||r.isGolden)continue
 const key=r.charId
 art.chars[key]={avatar:path+'avatar/'+key+'.png',avatarE2:path+'avatar/'+key+'_2.png',portrait:path+'portrait/'+key+'_1.png',portraitE2:path+'portrait/'+key+'_2.png'}
 for(const sk of r.skills||[]){const id=sk.iconId||sk.skillId;if(id)art.skills[id]=path+'skill/skill_icon_'+id+'.png'}
}
for(const key of ['char_1050_chen3','char_4152_morphs','char_1015_aglna2'])art.chars[key]={avatar:path+'avatar/'+key+'.png',avatarE2:path+'avatar/'+key+'_2.png',portrait:path+'portrait/'+key+'_1.png',portraitE2:path+'portrait/'+key+'_2.png'}
for(const r of Object.values(tables.items))art.items[r.iconId]=common+'shopitemicon/'+r.iconId+'.png'
for(const key of Object.keys(tables.enemies))art.enemies[key]={icon:path+'enemy/'+key+'.png'}
for(const [k,v]of Object.entries(tables.bands))if(v.iconId)art.bands[k]=common+'bandicon/'+v.iconId+'.png'
for(const [k,v]of Object.entries(tables.bonds))if(v.iconId)art.bonds[k]=common+'bondicon/'+v.iconId.toLowerCase()+'.png'
window.fetch=async (url,opt)=>{
 const loc=new URL(url?.url||url,location.href)
 if(loc.origin===location.origin&&loc.pathname.includes('/data/')){
  const k=loc.pathname.split('/').pop().split('.')[0]
  const t=k==='assets'?art:k==='local-assets'?{groups:{}}:tables[k]
  return Response.json(t||{})
 }
 return fallback(url,opt)
}
// Prioritise the visible cards. Ignore image results for a card that changed during the request.
const mirror=u=>u.startsWith(path)?u.replace(path,'https://cdn.jsdelivr.net/gh/yuanyan3060/ArknightsGameResource@main/'):u.startsWith(artBase)?u.replace(artBase,'https://cdn.jsdelivr.net/gh/ArknightsAssets/ArknightsAssets2@cn/assets/dyn/'):''
const preparePicture=im=>{
 const src=im.src
 if(im.dataset.request===src)return
 im.dataset.request=src
 im.style.visibility=''
 delete im.dataset.loaded
 if(im.complete&&im.naturalWidth)im.dataset.loaded='1'
 if(!im.closest('.scard,.ff-piece'))return
 im.loading='eager';im.fetchPriority='high'
 const alt=mirror(src)
 if(alt)setTimeout(()=>{
  if(!im.isConnected||im.src!==src||im.naturalWidth)return
  const probe=new Image()
  probe.onload=()=>{if(im.isConnected&&im.src===src&&!im.naturalWidth)im.src=alt}
  probe.src=alt
 },1000)
}
document.addEventListener('load',e=>{if(e.target.tagName==='IMG'){e.target.dataset.loaded='1';e.target.style.visibility=''}},true)
document.addEventListener('error',e=>{
 const im=e.target
 if(im.tagName!=='IMG')return
 const alt=mirror(im.src)
 if(alt){im.src=alt;return}
 delete im.dataset.loaded
 im.style.visibility='hidden'
},true)
new MutationObserver(list=>{
 for(const e of list){
  if(e.type==='attributes'&&e.target.tagName==='IMG')preparePicture(e.target)
  for(const node of e.addedNodes)if(node.nodeType===1){
   if(node.tagName==='IMG')preparePicture(node)
   else if(node.id!=='labPaths')node.querySelectorAll('img').forEach(preparePicture)
  }
 }
}).observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['src']})

if('serviceWorker' in navigator)navigator.serviceWorker.register('./pictures.js',{scope:'./'}).catch(()=>{})
