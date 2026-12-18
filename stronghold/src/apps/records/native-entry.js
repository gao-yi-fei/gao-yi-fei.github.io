// SPDX-License-Identifier: GPL-3.0-or-later
// Adapter to the installed Stronghold Protocol client. Rendering remains in its own document.
import {h,render} from 'preact'
import {ToastHost} from '../../client/v0.4.2/Stronghold-Protocol/public/js/ui/toasts.js'
import {UiHosts} from '../../client/v0.4.2/Stronghold-Protocol/public/js/ui/components.js'
import {drawArtLayer,DEFAULT_ART_LAYERS,MAT_DRAW,INNER,PROC_UNIT,rng} from '../../client/v0.4.2/Stronghold-Protocol/public/js/render/textures.js'
import {GameScreen} from '../../client/v0.4.2/Stronghold-Protocol/public/js/screens/game.js'
import {store} from '../../client/v0.4.2/Stronghold-Protocol/public/js/store.js'
import {net} from '../../client/v0.4.2/Stronghold-Protocol/public/js/net.js'
import {installDeviceSupport} from '../../client/v0.4.2/Stronghold-Protocol/public/js/ui/device.js'
import {data} from '../../client/v0.4.2/Stronghold-Protocol/public/js/data.js'
import {GAME_FILES} from '../../client/v0.4.2/Stronghold-Protocol/public/js/ui/gameComponents.js'
import {updateSettings} from '../../client/v0.4.2/Stronghold-Protocol/public/js/ui/settings.js'
globalThis.__SP_RENDER__='fallback'
installDeviceSupport()
updateSettings({muted:true,bgm:0,sfx:0,voice:0,themeMotion:false,quality:'low',officialFx:'off'})
const root=document.getElementById('app')
let cur
net.request=async(t,fields={})=>{
 if(t==='g.watch'||t==='g.peek'||t==='g.leave'){parent.openTool(t==='g.leave'?'archive':'squad');return {}}
 if(!/^g\.(buy|sell|move|equip|unequip|art|freeze|refresh|levelUp|ready|command|commandChoice|choice|destroy|reward)$/.test(t))return {}
 const a={...fields,t:t.slice(2)}
 if(t==='g.ready'){if(!fields.ready)return {};a.t='fight'}
 if(t==='g.command'){
   a.idx=cur.private.command.targets.findIndex(x=>Object.entries(x).every(([k,v])=>fields.target?.[k]===v))
 }
 await parent.gameRequest(a)
 return {ok:true}
}
function push(n){
 cur=n
 const pub={...n.public,deadline:null,serverNow:Date.now()}
 if(pub.sp)pub.sp={...pub.sp,untimed:true,deadline:null}
 const sid=n.private.playerId
 pub.players=pub.players.map(x=>({...x,name:x.playerId===sid?'你':(data.lookup('bands',x.bandId)?.name||'AI '+(x.seat+1))}))
 const seats=pub.players.map(x=>({...x,connected:true,isBot:x.playerId!==sid}))
 store.set({connection:{status:'online',ping:0,everOnline:true},session:{entered:true},me:{playerId:sid,name:'你'},room:{code:'LAB',seats,mode:'coop',modeId:pub.modeId,inMatch:true,hostId:sid},match:{...store.get().match,public:pub,private:{...n.private,labLayers:n.layers},field:null}})
}
try{
 await data.loadAll(GAME_FILES)
 window.syncLab=push
 // The previous shell can stay open for a whole session. Keep its existing frame
 // for the shared pick as well, and restore the original renderer on exit.
 if(!new URL(location.href).searchParams.has('layout')&&typeof parent.nativeView==='function'){
   const oldRender=parent.render
   const renderCurrent=()=>{
     if(parent.getGame()?.public?.phase!=='SP_DRAFT')return oldRender()
     parent.document.body.classList.add('battle')
     parent.nativeView()
     for(const button of parent.document.querySelectorAll('#aux [data-k]')){
       if(['auto','simple','paths','enemies'].includes(button.dataset.k))button.hidden=true
     }
   }
   parent.render=renderCurrent
   addEventListener('pagehide',()=>{if(parent.render===renderCurrent)parent.render=oldRender},{once:true})
 }
 const observer=new MutationObserver(()=>{clearTimeout(window.refit);window.refit=setTimeout(()=>parent.refitBattle(),30)})
 observer.observe(root,{childList:true,subtree:true})
 const n=parent.getGame()
 if(n){push(n);render(h('div',{class:'app-root'},h(GameScreen,{}),h(ToastHost,{}),h(UiHosts,{})),root);parent.nativeReady()}
}catch(e){console.error('client',e);parent.nativeFail()}
// The built-in 2D material recipes, resolved once per frame document. No animation clock.
async function installGround(){
 const dir='/assets/local/map/autochess/'
 const tiles=await fetch(dir+'tiles.json').then(r=>r.json())
 const images={}
 await Promise.all(['D','common'].map(async k=>{
   const img=new Image();img.src=tiles.source[k].path.replace('.png','.webp')
   await img.decode();images[k]=img
 }))
 const style=document.createElement('style')
 for(const [index,name] of ['road','fence','wall','crateTop','platformTop','floor','infection','mire','duelGrass','forbid','start','end','telin','telout','hand','temp'].entries()){
   const layers=tiles.materials[name]||DEFAULT_ART_LAYERS[name]
   const canvas=document.createElement('canvas');canvas.width=canvas.height=112
   const ctx=canvas.getContext('2d')
   if(layers){
     ctx.scale(112/INNER,112/INNER)
     for(const ly of layers)drawArtLayer(ctx,images[ly.src],ly,0,0)
   }else if(MAT_DRAW[name]){
     ctx.scale(112/PROC_UNIT,112/PROC_UNIT)
     MAT_DRAW[name](ctx,0,0,PROC_UNIT,rng(1000+index))
   }else continue
   const selector=name==='hand'?'.ff-slot[data-drop=hand]':name==='temp'?'.ff-slot[data-drop=temp]':'.ff-tile[data-art="'+name+'"]'
   style.textContent+='.ff-board '+selector+'{--lab-art:url('+canvas.toDataURL('image/webp',.89)+');background-image:var(--lab-art);background-size:cover;background-position:center;}'
 }
 document.head.appendChild(style)
}
installGround().catch(e=>console.warn('2d materials',e.message))
