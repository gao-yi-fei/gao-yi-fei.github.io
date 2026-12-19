// SPDX-License-Identifier: GPL-3.0-or-later
// Adjust the installed client's layout at bundle time. Keep its board and hit-test coordinates together.
import {readFileSync} from 'node:fs'
function substitute(s,pattern,repl){
 const changed=s.replace(pattern,repl)
 if(changed===s)throw Error('Check upstream client changes: '+pattern)
 return changed
}
function geometry(s){
 s=substitute(s,'${src ? html`<img src=${src} alt="" draggable=${false} />` : html`<span>${[...pieceName(p)][0]}</span>`}','<span class="lab-unit-name">${pieceName(p)}</span>${src ? html`<img src=${src} alt="" draggable=${false} />` : null}')
 const layout=`    if(prep && st.camera!=='pen'){
      const nrows=r.r1-r.r0+1
      const topLine=Math.max(1.7*rem,h*.182)
      const bottomLine=h*.763
      const slots=10
      const tile=Math.floor(Math.min((bottomLine-topLine)/(nrows+(hasTemp?1.73:1.02)),w*.682/cols))
      const slot=Math.floor(Math.min(tile*.69,w*.055))
      const left=Math.round(w*.5-(cols/2+.46)*tile)
      const trayX=Math.round((w-slots*slot)*.5-left)
      const trayY=Math.round((bottomLine-slot*(hasTemp?2.09:1))-topLine)
      const top=Math.round(topLine+(trayY-nrows*tile-.34*tile)*.5)
      return {tile,slot,left,top,cols,rows:nrows,bw:tile*cols,bh:bottomLine-top,
        trayX,trayY:Math.round(trayY+topLine-top)}
    }
`
 s=substitute(s,'    const rows = r.r1 - r.r0 + 1 + (prep',layout+'    const rows = r.r1 - r.r0 + 1 + (prep')
 s=substitute(s,/  const handPos = [^\n]+\n  const tempPos = [^\n]+/,`  const handPos=(L,i)=>({x:L.trayX+i*L.slot,y:L.trayY})
  const tempPos=(L,i)=>({x:L.trayX+(2.5+i)*L.slot,y:L.trayY+Math.round(L.slot*1.09)})`)
 s=substitute(s,'const wedge = (area',`const side=area==='board'||st.held.has(p.uid)?L.tile:L.slot
    const wedge = (area`)
 s=substitute(s,/data-uid=\$\{p.uid\} style=[^\n]+/,line=>line.replaceAll('L.tile','side'))
 s=substitute(s,/hand\.push\(html[\s\S]*?<\/div>`\);/g,line=>line.replaceAll('L.tile','L.slot'))
 s=substitute(s,'s = L.tile;\n      return { x: x0', 's = (row===GEO.HAND_ROW||row===GEO.TEMP_ROW)?L.slot:L.tile;\n      return { x: x0')
 s=substitute(s,/    const ghost = d\?\.moved/, '    const ghost = d?.moved && st.camera!==\'pen\'')
 s=substitute(s,/^      \$\{st.mode === 'prep' \? html`<div class="ff-hand-label"[^\n]+/m,
  '      ${st.mode === \'prep\' ? html`<div class="lab-tray" style=${`left:${L.trayX}px;top:${L.trayY}px;--slot:${L.slot}px`}><b>整备区</b><b>装备区</b></div>` : null}')
 return s
}
function lean(s){
 // Remove all teammate flyouts and subscriptions at bundle time, keeping personal bonds.
 s=substitute(s,/^  const peek = useStore[^\n]+/m,'')
 s=substitute(s,/  const badgeBase = usePrefabPack[\s\S]*?const teamBadges =[^\n]+/,'')
 s=substitute(s,/  const watchPlayer = useCallback[\s\S]*?(?=  const watchField = useCallback)/,'')
 s=substitute(s,/  const flyBonds = Object.fromEntries[\s\S]*?(?=  const popupNav =)/,'')
 s=substitute(s,', players: pub?.players, seatBonds: flyBonds','')
 s=substitute(s,/  const flyOps = mergeFlyOps[^\n]+\n  const watchingNow =[^\n]+/,'')
 s=substitute(s,/      <\$\{TeamPanel\}[\s\S]*?badges=\$\{teamBadges\} \/>/,'')
 s=substitute(s,/      \$\{watchingOther && !combat \? html`<div class="gm__watching"[\s\S]*?<\/div>` : null\}/,'')

 s=substitute(s,/^  useEffect\(\(\) => \{ (?:if \(gd\.ready\) )?preload(?:Boot|Downed|Popup|BossPlate|TurnPopup)Art\(\); \}, \[.*\]\);$/gm,'')
 s=substitute(s,/      <div class="gm__corner">[\s\S]*?\n      <\/div>/,'      <div class="gm__corner" hidden></div>')
 s=substitute(s,/    <\$\{SettingsModal\} open=[^\n]+/,'')
 s=substitute(s,/  const prepStatsUid = [\s\S]*?\? resolved.piece.uid : null;/,'  const prepStatsUid = null;')
 s=substitute(s,/^import \{ EmoteWheel \} [^\n]+/m,'')
 s=substitute(s,/  \/\/ One owner for both shared-draft turn cues:[\s\S]*?(?=  \/\/ promotion \(merge reward offered\))/,' ')
 s=substitute(s,/    \$\{!hasOffers && turnCue &&[\s\S]*?\n      : null\}/,'')
 return s
}
export function adaptClient(b){
 const alter=(filter,change)=>b.onLoad({filter},a=>({contents:change(readFileSync(a.path,'utf8').replaceAll('\r\n','\n'))}))
 alter(/js[\\/]data\.js$/,s=>substitute(s.replaceAll("cache: 'no-cache'","cache: 'no-store'"),"assets: 'assets.json'","assets: 'assets.json?art=042a'"))
 alter(/ui[\\/]hud\.js$/,s=>{
   s=substitute(s,/        <div class="gtop__net">[\s\S]*?\n        <\/div>/,'')
   s=substitute(s,/^          <.*LpTower.*size="lg".*\n +note=.*$/m,line=>'          ${!boss&&priv?.labLayers!=null?html`<span class="lab-layers">激活层数 <b class="num">${priv.labLayers}</b></span>`:html`'+line+'`}')
   return substitute(s,/^    \$\{Number\.isFinite\(total\).*readywrap__count.*$/m,
  '    <span class="lab-available">剩余可部署 <b class="num">${Math.max(0,(priv?.deployCap??8)-(priv?.deployCount??0))}</b></span>')
 })
 // No peer, room session, heartbeat, browser battle worker or battle download.
 // GameScreen has a native non-client-combat path when battleRunner is null.
 alter(/js[\\/]net\.js$/,()=>`export const net={on(){return ()=>{}},request:null}`)
 alter(/battle[\\/]runner\.js$/,()=>'export const battleRunner=null')
 alter(/fallbackField\.js$/,geometry)
 alter(/screens[\\/]game\.js$/,lean)
 alter(/fieldHost\.js$/,s=>substitute(s,/  if \(pref !== 'fallback'\) \{[\s\S]+?\n  checkActive\(signal\);/,'  checkActive(signal);'))
 alter(/ui[\\/]shopBar\.js$/,s=>{
   return substitute(s,/        const corner = document.querySelector\('\.gm__corner'\);[\s\S]*?el\.style\.setProperty\('--reg-k'[^\n]+/, `        const w=el.offsetWidth,h=el.offsetHeight
        if(w&&h)el.style.setProperty('--reg-k',Math.min(globalThis.innerWidth*.96/w,globalThis.innerHeight*.207/h,1.42).toFixed(4))`)
 })
}
