'use strict'
const tint=['#ff855f','#6de3ff','#ffcf62','#bdb1ff','#8df1ab','#f397c2']
const tileNames={road:'通道',floor:'地板',wall:'墙体',fence_bound:'围栏',infection:'活性源石',mire:'泥地',speedup:'加速带',duel_grassland:'草地',start:'出敌口',end:'目标点',forbidden:'禁区',telin:'传送入口',telout:'传送出口'}
const sigils={
 SNIPER:'<circle cx="16" cy="16" r="10"/><path d="M16 1v11m0 8v11M1 16h11m8 0h11"/><circle cx="16" cy="16" r="2"/>',
 MEDIC:'<path d="M12 3h8v9h9v8h-9v9h-8v-9H3v-8h9Z"/>',
 TANK:'<path d="M4 6 16 2l12 4v11q-2 8-12 13Q6 25 4 17ZM16 8v15M9 12h14"/>',
 WARRIOR:'<path d="m4 28 20-20 5-3-2 6L8 30M4 18l10 10M6 5l20 23M22 27l6-6"/>',
 SUPPORT:'<path d="m16 2 12 23H4ZM16 30 28 7H4Z"/>',
 CASTER:'<path d="M16 2 29 16 16 30 3 16ZM16 8l6 8-6 8-6-8Z"/>',
 PIONEER:'<path d="m4 28 12-9 12 9M4 18 16 9l12 9M16 2v25"/>',
 SPECIAL:'<path d="M4 9 16 2l12 7v14l-12 7-12-7ZM4 9l24 14M28 9 4 23M16 2v28"/>'
}
function icon(q){
 return '<svg class="glyph" viewBox="0 0 32 32" stroke="currentColor" stroke-width="2" stroke-linejoin="round" fill="none">'+(sigils[q?.profession]||'<path d="m16 1 13 8v14l-13 8-13-8V9Zm0 14L3 9m13 6 13-6M16 15v16"/>')+'</svg>'
}
function lanes(){
 const out=new Map()
 v.enemies.forEach((e,i)=>{
   const k=e.route+'-'+e.fly+'-'+e.fixed
   if(!out.has(k))out.set(k,{...e,idx:i,count:0,names:[],color:tint[out.size%tint.length]})
   const lane=out.get(k)
   lane.count+=e.count;lane.names.push(e.name+' ×'+e.count)
 })
 return [...out.values()]
}
function arrows(lane,n,rect,lit){
 const {path,color,fly}=lane
 if(!path.length)return ''
 const pts=path.map(([r,c])=>[(c-rect.c0+.5)*100,(rect.r1-r+.5)*100])
 const points=pts.map(x=>x.join(',')).join(' ')
 let arrows=''
 for(let i=1;i<pts.length;i++){
   const [x,y]=pts[i-1],[a,b]=pts[i],angle=Math.atan2(b-y,a-x)*180/Math.PI
   const count=Math.max(1,Math.round(Math.hypot(a-x,b-y)/100))
   for(let j=0;j<count;j++){
     const f=(j+.55)/count
     arrows+='<path d="m-6-9 11 9-11 9" transform="translate('+(x+(a-x)*f)+' '+(y+(b-y)*f)+') rotate('+angle+')" stroke-width="4" stroke-linejoin="round"/>'
   }
 }
 const [x,y]=pts[0]
 return `<g opacity="${lit?1:.14}" stroke="${color}" fill="none" transform="translate(0 ${n%2?7:-6})">
 <polyline points="${points}" stroke="#11191b" stroke-width="7" opacity=".55"/><polyline points="${points}" stroke-width="3.7" stroke-linejoin="round" stroke-dasharray="${fly?'11 7':'none'}"/>${arrows}
 ${lane.fixed?'<circle cx="'+x+'" cy="'+y+'" r="36" stroke-width="4"/>':'<circle class="flow" r="5" stroke-width="2" fill="#fff"><animateMotion dur="'+Math.max(4,pts.length*.52)+'s" repeatCount="indefinite" path="M'+points.replaceAll(' ',' L')+'"/></circle>'}
 <g transform="translate(${x+22},${y+(n%2?21:-21)})"><circle r="15" fill="#171e22" stroke-width="2"/><text y="7" text-anchor="middle" font-size="20" font-weight="900" stroke="none" fill="${color}">${String.fromCharCode(n+65)}</text></g></g>`
}
function board(){
 const p=v.team[0],t=v.terrain,rect=t.rect,q=piece(),boss=t.field!=='normal',right=t.field==='bossR',width=rect.c1-rect.c0+1,height=rect.r1-rect.r0+1
 const paths=lanes(),inView=route>=0&&paths.some(x=>x.idx===route)
 const lookup=new Map(t.cells.map(x=>[x.r+','+x.c,x]))
 const symbols={infection:'✷',mire:'≋',speedup:'»',duel_grassland:'♧',telout:'◉',telin:'◎',start:'◀',end:'◈'}
 const cells=t.cells.map(x=>{
   const {r,c,br,bc,kind,device,deploy}=x
   const u=p.board.find(z=>z.row===br&&z.col===bc),ally=t.allies.find(z=>z.r===r&&z.c===c),mark=t.marks.find(z=>z.r===r&&z.c===c)
   const covered=q?.range?.includes(br+','+bc)
   const valid=q&&deploy&&!(q.pos==='melee'&&deploy!=='melee'||q.pos==='high'&&deploy!=='ranged')
   const name=device?.name||tileNames[kind]||kind
   const info=[name,deploy?(deploy==='ranged'?'高台':'可部署'):'不可部署',x.pass?'地面通行':'地面不通','('+r+','+c+')'].join(' · ')
   const cls=['cell','terrain',kind,device?.role||'',deploy||'closed',valid?'valid':'',covered?'covered':'',u?.uid===selected&&u?'selected':'',u?.golden?'elite':'',x.pass?'walk':''].join(' ')
   const k=u||deploy?'tile:'+br+':'+bc:'info:'+r+':'+c
   const direction=right?({RIGHT:'LEFT',LEFT:'RIGHT'}[u?.dir]||u?.dir):u?.dir
   return `<button class="${cls}" title="${u?title(u)+'　':''}${esc(info)}" data-k="${k}" ${u?'data-uid="'+u.uid+'" draggable="true"':''}>
   <span class="surface"></span>${device?.role==='crate'||device?.role==='mound'?'<span class="box"></span>':''}
   ${symbols[kind]?'<span class="tilemark">'+(kind==='start'&&c<width/2?'▶':symbols[kind])+'</span>':''}
   ${mark||ally?'<span class="allele">'+esc(ally?.name||(mark.name.includes('医疗')?'✚ 医疗':mark.name))+'</span>':''}
   ${u?`<span class="operator">${icon(u)}<b>${u.golden?'★':''}${esc(u.name)}</b><em class="facing ${direction}">${arrow[direction]||''}</em>${u.items.length?'<small>◆'+u.items.length+'</small>':''}</span>`:''}
   </button>`
 }).join('')
 const pathsBar=paths.map((l,j)=>{
   const tiles=new Set(l.path.map(x=>x.join(',')))
   const seen=[...tiles].filter(k=>{const x=lookup.get(k);return x&&q?.range?.includes(x.br+','+x.bc)}).length
   return `<button class="lane ${route===l.idx?'lit':''}" style="--lane:${l.color}" data-k="route:${l.idx}" title="${esc(l.names.join('、'))}"><strong>${String.fromCharCode(65+j)}</strong> ${l.fixed?'驻守':l.patrol?'巡回':l.fly?'飞行':l.hover?'悬浮':'地面'} · ${l.count} ${q?.row!=null?' / 覆盖 '+seen+' 格':''}</button>`
 }).join('')
 const tools=q?`<div class="row"><b>${esc(q.name)}</b> ${chips(q.bonds)} ${Object.entries(arrow).map(([k,a])=>btn('dir:'+(right?({RIGHT:'LEFT',LEFT:'RIGHT'}[k]||k):k),a,dir===(right?({RIGHT:'LEFT',LEFT:'RIGHT'}[k]||k):k)?'active':'')).join('')} ${btn('sell','出售','danger')}${q.kind==='item'?btn('destroy','销毁'):''}${btn('cancel','取消')}</div><p>${q.loadout?'S'+(q.loadout.skillIndex+1)+' '+esc(q.skill)+'　'+esc(q.module||'无模组')+'　':''}${d.native?.traits?.[q.id]?esc(d.native.traits[q.id]):clean(q.desc)} ${q.kind==='item'?'选择使用对象或目标格。':''}</p>${q.items.map(it=>btn('unequip:'+it.uid,'卸下 '+esc(it.name))).join('')}`:'<span>点击或拖动手牌部署　·　选中干员调整朝向、查看射程　·　点击路线单独查看</span>'
 return `<section class="panel field ${boss?'boss':''}"><div class="bar"><h3>${esc(t.name)}　<small>${boss?(right?'首领战 · 右场':'首领战 · 左场'):'常规战场'}　部署 ${v.count} / ${v.cap}</small></h3><div class="row">${btn('legend','地形说明')}${btn('enemies','来敌详情 ↗')}</div></div>
 <div class="row foes">${btn('allroutes','全部分路',inView?'':'active')}${pathsBar}<span class="foeNames">${esc(paths.filter(l=>!inView||l.idx===route).flatMap(x=>x.names).join('　'))}</span></div>
 <div class="arenaScroll"><div class="arena"><div class="grid scene" style="--w:${width};--h:${height}">${cells}<svg class="paths" viewBox="0 0 ${width*100} ${height*100}" preserveAspectRatio="none" aria-hidden="true">${paths.map((l,j)=>arrows(l,j,rect,!inView||l.idx===route)).join('')}</svg></div></div></div>
 <div class="bar key"><small><b>◈</b> 目标点　<em>◀</em> 出敌口　▤ 高台　▧ 工事　<span>▨ 射程</span></small><small>${boss?'对侧为队友备战阵型':esc(t.effects.join(' · '))}</small></div>
 <div class="tools">${tools}</div>
 <div class="hand">${v.hand.map((u,i)=>tile(u,'hand:'+i)).join('')}</div>
 ${v.temp.some(Boolean)?'<div class="hand stash">'+v.temp.map((u,i)=>tile(u,'temp:'+i)).join('')+'</div>':''}</section>`
}
