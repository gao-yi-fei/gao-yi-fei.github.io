'use strict'
const $=s=>document.querySelector(s),app=$('#app'),modal=$('#dialog')
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const clean=s=>esc(String(s??'').replace(/<[^>]*>/g,''))
const names={open:'选择策略',buy:'购买',sell:'卖出',move:'调整站位',refresh:'刷新',levelUp:'升级',freeze:'切换锁定',reward:'领取晋升',choice:'选择奖励',equip:'使用道具',art:'使用战术',unequip:'卸下装备',destroy:'销毁',command:'发动指挥',commandChoice:'切换指挥',auto:'托管一回合',fight:'开战'}
const arrow={UP:'↑',RIGHT:'→',DOWN:'↓',LEFT:'←'}
const fixed=['band_gain','band_bonus','band_protect','band_amedic'],seatNames=['自选席','复奏','信仰搅拌机','Touch']
let seat=0,noSupport=false
let d,v,selected,dir='RIGHT',route=-1,busy=false,page='home',list,focusId,bandId,timer,dragged,query='',reason=''
// Discard old link fragments without reading or storing them.
history.replaceState(null,'',location.pathname)
const btn=(k,t,c='',disabled=false)=>'<button class="'+c+'" data-k="'+esc(k)+'" '+(disabled?'disabled':'')+'>'+t+'</button>'
const chips=(a,c='')=>(a||[]).map(x=>'<span class="chip '+c+'">'+esc(x)+'</span>').join(' ')
const fmt=x=>new Date(x).toLocaleString('zh-CN',{hour12:false})
function toast(t){clearTimeout(timer);$('#toast').textContent=t;$('#toast').hidden=false;timer=setTimeout(()=>$('#toast').hidden=true,3600)}
function pop(title,html){modal.innerHTML='<div class="bar"><h2>'+title+'</h2>'+btn('close','×','close')+'</div>'+html;if(!modal.open)modal.showModal();modal.scrollTop=0}
// Browser adapter. No request is sent to a local computer.
const webWorker=new Worker('./worker.js?v=lab22',{type:'module'})
let pending,crashed=false,sampleOn=localStorage.getItem('lab-share-v1')!=='off',syncText=''
function syncMode(){
 webWorker.postMessage({op:'sync',enabled:sampleOn})
}
function syncLabels(){
 document.querySelectorAll('[data-upload]').forEach(x=>x.textContent=!sampleOn?'仅本机':d&&!d.canSample?'本地存档':syncText||'自动上传')
}
function sampleChoice(){
 return '<label class="lab-option"><input type="checkbox" id="sampleOpt" '+(sampleOn?'checked':'')+'> 自动上传新演练战报</label><p class="sample-info">每战后分享本局种子、游戏操作、回退和战斗结果，用于策略研究。批注、手录和导入存档留在本机。可随时关闭，已上传数据保留。</p>'
}
document.addEventListener('change',e=>{
 if(e.target.id!=='sampleOpt')return
 sampleOn=e.target.checked
 localStorage.setItem('lab-share-v1',sampleOn?'on':'off')
 syncText='';syncMode();syncLabels()
})
window.addEventListener('online',syncMode)
window.addEventListener('storage',e=>{if(e.key==='lab-share-v1'){sampleOn=e.newValue!=='off';syncMode();syncLabels();if($('#sampleOpt'))$('#sampleOpt').checked=sampleOn}})

// Old links may still contain a fragment. Only share the plain site URL.
async function shareLink(){
 const url=new URL('./',location.href).href
 try{
  await navigator.clipboard.writeText(url)
  toast('已复制公开链接，直接打开即可演练')
 }catch{
  pop('分享网址','<p>把这条链接发给好友，即可直接进入演练。可在开局前选择是否分享演练数据。</p><input id="shareLink" readonly>')
  const el=$('#shareLink')
  el.value=url;el.select()
 }
}
function importReplay(){
 const input=document.createElement('input')
 input.type='file';input.accept='.json,application/json'
 input.onchange=async()=>{
  const file=input.files[0]
  if(!file)return
  try{
   await update('restore',{text:await file.text()})
   toast('已在本机保存独立副本，可回退后重打')
  }catch(e){toast(e.message)}
 }
 input.click()
}
webWorker.onmessage=({data:r})=>{
 if(r.sync){syncText=r.sync;syncLabels();return}
 if(r.progress){$('#busy').textContent=r.progress;return}
 if(r.tables){window.versionData=r.tables;return}
 const task=pending
 if(!task)return
 if(r.error)task.reject(Error(r.error))
 else task.resolve(r.ok)
}
syncMode()
webWorker.onerror=()=>{crashed=true;pending?.reject(Error('模拟线程已中断，请刷新后从记录中继续'))}
function saveReplay(obj){
 const blob=new Blob([JSON.stringify(obj)],{type:'application/json'})
 const href=URL.createObjectURL(blob)
 const a=document.createElement('a')
 a.href=href;a.download='演练-'+obj.id+'.json'
 document.body.appendChild(a);a.click();a.remove()
 setTimeout(()=>URL.revokeObjectURL(href),60000)
}
async function api(b){
 if(busy)throw Error('请等待上一条操作')
 if(crashed)throw Error('模拟线程已停止，请刷新后继续')
 busy=true
 const wait=$('#busy')
 wait.textContent=['auto','fight'].includes(b.a?.t)?'正在本地逐帧结算…':b.op==='restore'?'正在本机校验演练…':b.op==='undo'?'正在复原这一步…':'正在加载演练…'
 const t=setTimeout(()=>wait.hidden=false,150)
 try{
   const result=await new Promise((resolve,reject)=>{pending={resolve,reject};webWorker.postMessage({...b,share:sampleOn})})
   $('#conn').innerHTML='<i></i> 本机模拟'
   if(result.download)saveReplay(result.download)
   return result
 }finally{pending=null;busy=false;clearTimeout(t);wait.hidden=true}
}

function nav(k){document.body.classList.remove('battle');page=k;document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('active',b.dataset.k===k))}
async function update(op,x={}){
 const old=d
 const next=await api({op,id:d?.id,rev:d?.rev,...x,reason})
 d=next;v=d.view;modal.close();nav('home')
 if(op==='act')reason=''
 if(op==='new'||op==='view'||op==='restore'||op==='undo'||old?.view.round!==v.round){route=-1;dir='RIGHT';reason='';window.scrollTo(0,0)}
 if(v.phase==='setup'){seat=0;noSupport=false;bandId='band_gain';focusId=v.lines[0].id;query=''}
 selected=null;render()
 if(op==='view'&&d.native?.itemRules==='legacy')pop('旧版道具存档','<p>本局按修复前的规则回放。定期存折、博士投影等道具的效果可能有误。用同一种子另开一局会启用新版规则，原记录保留。</p>'+btn('sameSeed','用新版规则另开一局','primary full')+btn('close','继续查看旧局','full'))
}
const act=(t,x)=>update('act',{a:{t,ui:'analysis',...x}})
const heroArt=()=>`<svg class="art" viewBox="0 0 600 235" aria-hidden="true"><defs><pattern id="net" width="27" height="27" patternUnits="userSpaceOnUse"><path d="M27 0H0V27" stroke="#cadbcd" stroke-width=".6" fill="none" opacity=".23"/></pattern></defs><path d="M0 0H600V235H0Z" fill="url(#net)"/><g fill="none" stroke="#b6c7c3" stroke-width=".7" opacity=".28">${Array.from({length:24},(_,i)=>'<path d="M0 '+(255-i*5)+' Q90 '+(100-i*4)+' 178 '+(186-i*5)+' T351 '+(109-i*6)+' T650 '+(143-i*5)+'"/>').join('')}</g><g transform="translate(390,116)" fill="none"><circle r="103" stroke="#86908b" stroke-dasharray="2 6"/><circle r="86" stroke="#87908b" stroke-width=".7"/><path d="M0 -120V120M-134 0H134" stroke="#777f78" stroke-dasharray="4 6"/><g stroke="#f8ce54" stroke-width="2"><path d="M-85 24 0 -20 85 24 0 70Z" fill="#4c4941"/><path d="M-85 4 0 -40 85 4 0 50Z" fill="#272e32"/><path d="M-85 -16 0 -60 85 -16 0 30Z" fill="#f6c74d"/></g><path d="M-57 -16 0 -46 57 -16 0 15Z" stroke="#39362c"/><path d="M-27 -15 0 -30 27 -15 0 -1Z" fill="#292c2a"/><path d="M-5 -15H5M0 -20V-10" stroke="#ffcf49" stroke-width="2"/></g><g fill="#f7d465"><circle cx="248" cy="101" r="3"/><circle cx="521" cy="177" r="3"/><path d="M159 52h22v2h-22zM169 42v22h2V42z"/></g></svg>`
function home(){
 nav('home')
 const last=list.games.find(x=>x.status==='draft')
 app.innerHTML=`<section class="hero">${heroArt()}<div><div class="eyebrow">CO-OP　 /　四人协作</div><h1>协作演练场</h1><p>一席由你指挥，三名 AI 队友共同迎敌。战斗在你的设备上运行。</p><div class="row">${btn('new','新建演练　 →','primary big')}${last?btn('view:'+last.id,'继续上局　R'+last.label.split('R').at(-1).split(' ')[0],'big'):''}${btn('seed','指定种子','ghost')}</div></div></section>
 <div class="bar space"><h2>出战编队 <small>　04 / 04</small></h2><small>协作 · 深渊　/　规程 V3.1.1</small></div>
 <section class="four">${[['自主指挥','选择策略与阵容，决定每一手运营。','玩家','◆'],['复奏','优先凑对子，借晋升奖励补强阵容。','晋升运营','◇'],['信仰搅拌机','视队友生命与自身余量换血支援。','生命支援','♡'],['Touch','为小队提供外勤医疗支持。','医疗保障','✚']].map(([n,t,label,icon],i)=>`<article class="panel seat ${i?'':'human'}"><div class="bar"><small>0${i+1}　/　${i?'AI':'YOU'}</small><b class="symbol">${icon}</b></div><h3>${n}</h3><p>${t}</p><small class="role">${label}</small></article>`).join('')}</section>
 <section class="panel intro"><div><h3>数据与存档</h3><p>可在「我的记录」导入或导出本地存档。</p>${sampleChoice()}</div>${'<div class="row">'+btn('share','复制网址','primary')+btn('help','查看说明 ↗')+'</div>'}</section>`
}
function setup(){
 const pick=v.playable.find(x=>x.id===focusId)?.support
 const support=pick?`<div class="row" style="margin-top:9px"><strong>自选外援</strong>${btn('support:yes',pick.name+' · S'+pick.skill,noSupport?'':'active')}${btn('support:no','不带',noSupport?'active':'')}</div><p>${noSupport?'本局不加入自选牌':'五阶 · '+esc(pick.skillName)+' · 仅这一张入池'}</p>`:'<p>本局不带自选外援</p>'
 const band=v.available.find(x=>x.id===bandId)||v.available[0];bandId=band.id
 app.innerHTML=`<div class="bar space"><h2>选择策略</h2><small>种子 #${v.seed}</small></div>
 <div class="panel ban">本局禁用　${chips(v.ban,'red')}</div><div class="layout setup"><section class="panel"><div class="bar"><h3>可用策略　<small>${v.available.length}</small></h3><input id="search" placeholder="搜索策略 / 效果" value="${esc(query)}"></div><div id="bands"></div></section>
 <aside><section class="panel"><h3>选择接管席位</h3><div class="row">${seatNames.map((n,i)=>btn('seat:'+i,n,seat===i?'active':'')).join('')}</div><p>AI 友军　${seatNames.map((n,i)=>i===0?'铃兰':n).filter((n,i)=>i!==seat).join('、')}</p><h2 class="accent">${esc(band.name)}</h2><p>生命 ${band.hp}</p><p>${clean(band.desc)}</p></section>
 <section class="panel"><h3>起手意向</h3><p>决定本局外援与队友分工，局中可自由转阵。</p><div class="row">${v.playable.map(x=>btn('focus:'+x.id,x.name,x.id===focusId?'active':'')).join('')}</div>${support}<p>接管固定席时，铃兰补位。</p>${d.canSample?sampleChoice():""}${btn('open','确认并进入部署　 →','primary full big')}</section></aside></div>`
 bands()
}
function bands(){
 $('#bands').innerHTML=v.available.filter(x=>(x.name+x.desc).toLowerCase().includes(query.toLowerCase())).map(x=>btn('band:'+x.id,esc(x.name)+'<small>♡ '+x.hp+'</small>',x.id===bandId?'active':'')).join('')||'<p>无匹配策略</p>'
}
function archive(){
 nav('archive')
 app.innerHTML='<div class="bar space"><h2>我的记录</h2><div class="row">'+btn('restore','导入演练 JSON')+btn('new','新建演练','primary')+'</div>'+'</div><p>可导入浏览器版导出的演练，另存为独立副本。清理网站数据前请导出。</p>'+list.games.map(g=>'<div class="panel bar record"><div><b>'+esc(g.label)+'</b><p>#'+g.seed+'　'+fmt(g.stamp)+'　'+g.rev+' 步</p></div>'+btn('savefile:'+g.id,'导出')+btn('view:'+g.id,g.status==='draft'?'继续 →':'查看 · '+({pending:'待审核',approved:'已审核',rejected:'退回'}[g.status]||g.status))+'</div>').join('')+list.reports.map(r=>'<div class="panel record">手录记录　'+fmt(r.stamp)+'　'+esc(r.status)+'</div>').join('')+(!list.games.length&&!list.reports.length?'<div class="panel">暂无记录</div>':'')
}
function manual(){
 nav('manual')
 app.innerHTML=`<div class="bar space"><h2>实战手录</h2>${btn('import','导入 JSON')}</div><form id="report" class="panel"><p>从实际游戏或攻略整理。只填已知内容，缺失值请留空。草稿保存在本浏览器。</p>
 <div class="split"><label>来源<select name="kind"><option>实战</option><option>攻略</option></select></label><label>结果<select name="result"><option>通关</option><option>失败</option><option>未完</option></select></label></div>
 <label>策略与核心阵容 *<input name="strategy" maxlength="500" required placeholder="策略、核心干员、技能与模组"></label>
 <div class="split"><label>版本与难度<input name="version" maxlength="500"></label><label>本局禁用<input name="ban" maxlength="500"></label></div>
 <label>四席分工<input name="seats" maxlength="500" placeholder="各席策略、盟约、存活与最终层数"></label>
 <label>逐回合记录<textarea name="rounds" rows="5" maxlength="5000" placeholder="每回合一行，记录资金、本数、发牌、买卖、部署、开战层、战后层、漏怪与生命"></textarea></label>
 <label>关键操作与理由 *<textarea name="notes" required rows="4" maxlength="5000"></textarea></label><label>证据或录像链接<input name="evidence" type="url" maxlength="500" placeholder="https://"></label>
 <div class="bar">${btn('download','导出草稿')}<button class="primary" type="submit">保存并下载</button></div></form>`
 fill(JSON.parse(localStorage.spLabDraft||'{}'))
}
function fill(x){for(const e of $('#report').elements)if(e.name&&typeof x[e.name]==='string')e.value=x[e.name]}
function draft(){return Object.fromEntries(new FormData($('#report')))}
function units(){return [...v.team[0].board,...v.hand,...v.temp].filter(Boolean)}
const piece=()=>units().find(q=>q.uid===selected)
const title=q=>esc([q.name,q.type,...q.bonds,q.desc].join(' · '))
const tile=(q,k,cls='')=>`<button class="cell ${cls} ${q?.golden?'elite':''} ${q&&selected===q.uid?'selected':''}" data-k="${k}" ${q?'draggable="true" data-uid="'+q.uid+'" title="'+title(q)+'"':''}>${q?icon(q)+esc((q.golden?'★':'')+q.name)+'<em>'+(arrow[q.dir]||'')+(q.items.length?' •'+q.items.length:'')+'</em>':''}</button>`
function shop(){
 const s=v.shop,p=v.team[0],reward=s.rewardOffer
 const row=(arr,k)=>'<div class="row shop">'+arr.map((q,i)=>!q||q.sold?'<div class="sold">已购</div>':`<button data-k="${k}:${i}" title="${title(q)}" class="card ${q.kind}" ${k==='buy'&&p.money<q.price?'disabled':''}>${icon(q)}<small>${q.tier?q.tier+'阶　':''}${esc(q.type)}</small><strong>${esc(q.name)}</strong><span>${esc(q.bonds.join(' · ')||q.desc.slice(0,22))}</span><b>◇ ${q.price??0}</b></button>`).join('')+'</div>'
 return `<section class="panel"><div class="bar"><h3>招募商店　<small>${s.level} 本</small></h3><div class="row">${btn('refresh','↻ 刷新 '+s.refreshPrice,'',p.money<s.refreshPrice)}${btn('freeze',s.frozen?'解锁':'锁定',s.frozen?'active':'')}${btn('levelUp','↑ 升本 '+s.upgradePrice,'',s.level===s.maxLevel||p.money<s.upgradePrice)}</div></div>${row(s.slots,'buy')}
 ${reward?'<h3>晋升与奖励　'+esc(reward.label||'选择一项')+'　剩余 '+(reward.queued+1)+'</h3>'+row(reward.slots,'reward'):''}</section>`
}
function side(){
 const p=v.team[0],last=v.history.at(-1)
 return `<aside> <section class="panel"><h3>当前盟约</h3><div class="row">${p.bonds.map(x=>'<span class="chip '+(x.active?'live':'')+'">'+esc(x.name)+' '+x.count+' · '+x.layers+' 层</span>').join('')||'<p>部署后显示盟约与层数</p>'}</div><p>${clean(v.command?.desc)}</p>${v.command?.usable?btn('command','发动指挥 · '+v.command.currentCost,'active'):''} ${btn('effects','效果与禁用')}</section>
 ${last?`<section class="panel"><h3>R${last.r} 战报</h3><p>漏怪 ${last.leaks?.[0]??'—'}　层数 ${last.values[0][0]} → ${last.values[0][1]??'—'}<br>战斗用时 ${Math.max(...last.frames.map(f=>f.frames))} 帧</p>${btn('history','逐轮复盘 ↗')}</section>`:''}</aside>`
}
function render(){
 if(v.phase==='draft'&&d.native)simple=false
 document.body.classList.toggle('battle',v.phase==='prep'||v.phase==='draft'&&!!d.native)
 if(v.phase==='setup')return setup()
 if((v.phase==='prep'||v.phase==='draft')&&d.native&&d.status==='draft'&&!simple)return nativeView()
 const p=v.team[0],end=v.phase==='end',draft=v.phase==='draft',locked=d.status!=='draft'
 const options=v.commandDraft?.cards||v.options
 app.innerHTML=`<section class="bar space top"><div class="row">${btn('archive','‹ 记录','return')}${simple?btn('native','原生界面'):''}<h2>R${String(v.round).padStart(2,'0')}　${end?'演练结束':draft?'奖励选择':'部署阶段'}</h2><b class="accent">◇ ${p.money}</b><b class="life">♡ ${p.lp}</b><small class="livebrand">${esc(p.band)} · ${p.layers} 层</small><small>#${v.seed}</small></div>
 <div class="row">${btn('steps','↶ 回退 · '+d.steps.length,'',locked)}${btn('reason',reason?'已写批注':'批注','',locked)}${btn('submit',locked?'已提交':'导出记录','',locked)}</div></section>
 <div class="layout"><div class="stack">
 ${options.length?'<section class="panel"><h3>选择一项</h3>'+options.map((c,i)=>btn('choice:'+i,esc(c.name||'选项 '+(i+1))+'<p>'+clean(c.desc)+'</p>','option')).join('')+'</section>':''}
 ${end?'<section class="panel"><h2>'+(v.outcome?.hiddenCleared?'隐秘核心通关':v.outcome?.victory?'通关':'未通关')+'</h2>'+v.bosses.map(b=>'<p>'+esc(b.name)+'　剩余 '+Math.ceil(b.left).toLocaleString()+' / '+b.hp.toLocaleString()+'　门槛统计 '+b.gate+' 层</p>').join('')+'<div class="row">'+btn('history','逐轮复盘')+btn('submit',locked?'已提交':'导出这局','primary',locked)+btn('new','再开一局')+'</div></section>':''}
 ${draft?'':board()}${draft||end?'':shop()}
 ${!end&&!draft&&!locked?`<div class="bar panel action"><div class="row">${btn('full','⛶ 全屏')}${btn('bonds','我的盟约')}${v.command?.usable?btn('command','发动指挥'):''}</div><div class="row">${btn('auto','托管一回合')}${btn('fight','确认开战　 →','primary big',!v.canReady)}</div></div>`:''}</div>${side()}</div><div class="rotate"><h2>请横屏部署</h2><p>将设备横放，或使用横向全屏。</p>${btn('full','横向全屏','primary')}${btn('home','返回首页')}</div>`
}
function target(k,i,j){
 const q=piece(),p=v.team[0],to=k==='tile'?{area:'board',row:i,col:j}:{area:k,idx:i}
 const target=k==='tile'?p.board.find(x=>x.row===i&&x.col===j):v[k][i]
 if(q&&target?.uid!==q.uid){
   if(q.kind==='item'&&target?.kind==='chess')return act('equip',{itemUid:q.uid,targetUid:target.uid})
   if(q.kind==='item'&&k==='tile')return act('art',{itemUid:q.uid,row:i,col:j,dir})
   if(q.kind!=='item'&&target?.kind!=='item')return act('move',{uid:q.uid,to,dir})
 }
 selected=target?.uid===selected?null:target?.uid;dir=target?.dir||'RIGHT';render()
}
const help=`<h3>一人决策，三席联防</h3><p>查看禁用，选择策略和起手阵容。炎可带赤刃明霄陈三技能，维多利亚可带莫菲丝三技能，叙拉古可带予愿安洁莉娜二技能。均可选择不带，其余阵容默认不带。队友根据可用阵营分工，使用同一牌库。你完成运营后，三席各自行动。信仰搅拌机有条件地支援，队友无法保证全队存活。</p>
<h3>操作</h3><p>商店点一次选中，再点确认购买。把手牌拖到格子后用方向轮确定朝向。分路分析可切换到点选部署。点场上干员后可调方向、换位、退回手牌或卖出。道具先点道具再点目标。多色路线展示各路来敌的寻路预览，实际绕行以引擎为准。</p>
<p>开战省去播放时间，保留原引擎计算。托管仅接管本回合。回退可恢复到任一步之后，跨回合需要重新结算。批注会附在下一步操作上。</p>
<h3>数据使用</h3><p>演练不依赖房主电脑。记录保存在当前设备，可导出包含种子、分支、操作、战况和批注的 JSON 文件。启用上传时，新演练每战结束自动回传种子、操作、回退和战况。批注、手录及导入档不上传。</p>`
async function click(key){
 const [k,s,z]=key.split(':')
 if(k==='simple'||k==='native'){simple=k==='simple';render();return}
 if(k==='paths'){overlay=!overlay;drawPaths();return}
 if(k==='routes'){modal.close();return pop('分路与预估射程',board())}
 const i=Number(s)
 if(k==='close')return modal.close()
 if(k==='help')return pop('玩法与采集说明',help)
 if(k==='home'||k==='archive'){list=await api({op:'list'});d=v=null;return k==='home'?home():archive()}
 if(k==='syncSettings')return pop('数据设置',sampleChoice()+'<p>关闭后将清空本机待上传队列。重新开启对新演练生效。</p>')
 if(k==='share')return shareLink()
 if(k==='restore')return importReplay()
 if(k==='manual')return manual()
 if(k==='import'){const el=document.createElement('input');el.type='file';el.accept='.json';el.onchange=async()=>{try{if(el.files[0].size>32000)throw Error();fill(JSON.parse(await el.files[0].text()));localStorage.spLabDraft=JSON.stringify(draft())}catch{toast('文件无效或过大')}};return el.click()}
 if(k==='download'){const a=document.createElement('a');a.download='report.json';a.href=URL.createObjectURL(new Blob([JSON.stringify(draft(),null,2)]));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);return}
 if(k==='sameSeed')return update('new',{seed:v.seed})
 if(k==='new')return update('new')
 if(k==='seed')return pop('指定种子','<label>正整数种子<input type="number" min="1" max="2147483647" id="seed"></label>'+btn('seedGo','开始演练','primary full'))
 if(k==='seedGo')return update('new',{seed:$('#seed').value})
 if(k==='savefile')return api({op:'export',id:s})
 if(k==='view')return update('view',{id:s})
 if(k==='seat'){seat=i;bandId=fixed[i];setup();return}
 if(k==='support'){noSupport=s==='no';const y=$('#bands').scrollTop;setup();$('#bands').scrollTop=y;return}
 if(k==='band'||k==='focus'){if(k==='band'){bandId=s;if(fixed.indexOf(s)>=0)seat=fixed.indexOf(s)}else focusId=s;const y=$('#bands').scrollTop;setup();$('#bands').scrollTop=y;return}
 if(k==='open')return act('open',{band:bandId,focus:focusId,seat,noSupport})
 if(k==='effects')return pop('场上效果与禁用',chips(v.ban,'red')+v.effects.map(x=>'<h3>'+esc(x.name)+'</h3><p>'+clean(x.desc)+'</p>').join(''))
 if(k==='history')return pop('逐轮复盘','<p>显示你的开战层数、战后层数和生命。</p>'+v.history.map(h=>'<div class="record"><b>R'+h.r+'　漏怪 '+(h.leaks?.[0]??'—')+'</b><div class="split">'+h.values.slice(0,1).map(([a,b,hp],i)=>'<p>'+(i?'AI '+i:'你')+'　'+a+' → '+(b??'—')+' / ♡ '+(hp??'—')+'</p>').join('')+'</div>'+'<details><summary>战斗增层与贡献</summary>'+h.combat.slice(0,1).map(([dmg,heal,deaths,boss,coins,layers],i)=>'<p>'+(i?'AI '+i:'你')+'　实增 '+layers+' 层　伤害 '+dmg.toLocaleString()+'　首领 '+boss.toLocaleString()+'　治疗 '+heal.toLocaleString()+'　阵亡 '+deaths+'　金币 '+coins+'</p>').join('')+'</details>'+(h.aid?.to===0?'收到信仰搅拌机支援':'')+'</div>').join(''))
 if(k==='enemies')return pop('即将交战 · R'+v.round,'<p>防御与法抗显示基础值。点击敌人切换路线。</p>'+v.enemies.map((x,j)=>btn('route:'+j,esc(x.name)+' ×'+x.count+'　'+(x.approximate?'近似路径':x.fixed?'驻守':x.fly?'空中':'地面')+'　防御 '+(x.def??'—')+'　法抗 '+(x.res??'—')+'<p>'+esc(x.path.map(a=>'('+a.join(',')+')').join(' → '))+'</p>','option')).join(''))
 if(k==='route'||k==='allroutes'){const wasMap=!!modal.querySelector('.scene');route=k==='allroutes'||route===i?-1:i;modal.close();if(wasMap)return click('routes');render();return}
 if(k==='info'){
 const x=v.terrain.cells.find(t=>t.r===i&&t.c===Number(z))
 return pop(esc(x.device?.name||tileNames[x.kind]||x.kind),'<p>坐标 ('+x.r+','+x.c+')　'+(x.pass?'地面可通行':'地面无法通行')+'　不可部署</p><p>'+clean(x.device?.desc)+'</p>')
 }
 if(k==='bonds')return pop('我的盟约',side())
 if(k==='full'){
 if(document.fullscreenElement){await document.exitFullscreen();return}
 try{await document.documentElement.requestFullscreen();await screen.orientation?.lock?.('landscape')}catch{toast('浏览器限制自动旋转，请横放设备并打开屏幕旋转')}
 return
 }
 if(k==='legend')return pop(esc(v.terrain.name),'<p>红门为出生点，蓝门为防守目标。实线标出地面行走路线，虚线标出飞行路线。分路按钮可单独高亮。战中受阻、位移或地形改变可能影响实际路径。</p><p>黄色斜线为选中单位的基础攻击范围。覆盖格数按路线节点去重统计，不代表一定能打到。灰色围栏可站人，地面敌人不会穿过。</p>'+[...new Set(v.terrain.cells.map(x=>x.kind))].map(k=>'<p>'+esc(tileNames[k]||k)+'　'+v.terrain.cells.filter(x=>x.kind===k).length+' 格</p>').join('')+v.terrain.cells.filter(x=>x.device).map(x=>'<p>'+esc(x.device.name)+' ('+x.r+','+x.c+')　'+clean(x.device.desc)+'</p>').join(''))
 if(d.status!=='draft')return toast('已提交的记录只读')
 if(k==='steps')return pop('恢复到指定步骤','<p>选择要保留的最后一步。原分支单独留档。</p>'+d.steps.map(([r,t,name,y,x],j)=>btn('undo:'+j,'#'+j+'　'+(j?'R'+d.steps[j-1][0]+'　'+names[d.steps[j-1][1]]+' '+esc(d.steps[j-1][2])+(d.steps[j-1][3]!=null?' ('+d.steps[j-1].slice(3).join(',')+')':''):'重新选择策略'),'option')).reverse().join(''))
 if(k==='undo')return update('undo',{step:i})
 if(k==='reason'||k==='submit')return pop(k==='reason'?'为下一步写批注':'导出完整记录','<p>记录编号 '+esc(d.id)+'</p><textarea id="note" rows="4" maxlength="500" placeholder="可选，记录决策理由、转阵时机或遇到的问题">'+esc(reason)+'</textarea>'+btn(k==='reason'?'note':'send',k==='reason'?'保存批注':'下载 JSON','primary full'))
 if(k==='note'){reason=$('#note').value;modal.close();render();return}
 if(k==='send'){await api({op:'submit',id:d.id,rev:d.rev,note:$('#note').value});modal.close();toast('已请求下载演练记录');return click('archive')}
 if(k==='choice')return v.commandDraft?act('commandChoice',{choiceId:v.commandDraft.id,idx:i}):act('choice',{choiceId:v.choice,idx:v.options[i].idx})
 if(k==='command')return pop('选择指挥目标',v.command.targets.map((t,j)=>btn('use:'+j,esc(units().find(x=>x.uid===t.uid)?.name||t.name||'目标 '+(j+1))+'　'+esc(JSON.stringify(t)),'option')).join(''))
 if(k==='use')return act('command',{idx:i})
 if(k==='auto')return pop('本回合交给 AI','<p>AI 会继续购买、调整队形并结算。此步标记为托管。</p>'+btn('goAuto','确认托管','primary'))
 if(k==='goAuto'){modal.close();return act('auto')}
 if(['tile','hand','temp'].includes(k))return target(k,i,Number(z))
 if(k==='dir'){dir=s;const q=piece();if(q.row!=null)return act('move',{uid:q.uid,to:{area:'board',row:q.row,col:q.col},dir});return render()}
 if(k==='cancel'){selected=null;return render()}
 if(k==='buy')return act(k,{slot:i})
 if(k==='reward')return act(k,{idx:i})
 if(k==='unequip')return act(k,{itemUid:i})
 if(['sell','destroy'].includes(k))return act(k,{uid:selected})
 if(['freeze','refresh','levelUp','fight'].includes(k))return act(k)
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-k]');if(!b)return;e.preventDefault();if(!busy)click(b.dataset.k).catch(e=>{if(modal.open)modal.close();toast(e.message)})})
document.addEventListener('input',e=>{if(e.target.id==='search'){query=e.target.value;bands()}if(e.target.form?.id==='report')localStorage.spLabDraft=JSON.stringify(draft())})
document.addEventListener('submit',async e=>{e.preventDefault();try{await api({op:'report',report:draft()});localStorage.removeItem('spLabDraft');toast('已请求下载手录记录');await click('archive')}catch(err){toast(err.message)}})
app.ondragstart=e=>{dragged=Number(e.target.dataset.uid);e.dataTransfer.setData('text/plain',String(dragged))}
app.ondragover=e=>{if(dragged&&e.target.closest('.cell'))e.preventDefault()}
app.ondrop=e=>{e.preventDefault();const b=e.target.closest('button.cell');if(!busy&&b&&dragged){selected=dragged;dir=piece()?.dir||'RIGHT';click(b.dataset.k).catch(x=>toast(x.message))}dragged=null}
app.ondragend=()=>dragged=null
async function start(){
 try{list=await api({op:'list'});home()}
 catch{
  $('#conn').textContent='无法加载'
  app.innerHTML='<section class="panel space"><h2>无法打开本地存档</h2><p>请允许浏览器保存网站数据，再重新加载。</p><button class="primary" id="reloadLab">重新加载</button></section>'
  $('#reloadLab').onclick=()=>location.reload()
 }
}
let simple=false,overlay=true
start()

window.openTool=k=>click(k).catch(e=>toast(e.message))
window.getGame=()=>d?.native
window.gameRequest=async a=>{
 try{if(busy)throw Error('请等待上一条操作');await update('act',{a:{...a,ui:'native'}})}catch(e){toast(e.message);throw e}
}
window.nativeReady=()=>{document.querySelector('.waitart')?.remove();setTimeout(drawPaths,400)}
window.nativeFail=()=>{simple=true;render();toast('原生界面加载失败，已切换分路视图')}
function nativeView(){
 const frame=$('#native')
 if(!frame){
   app.innerHTML='<section class="nativewrap"><div id="aux"></div><iframe id="native" title="部署界面" src="./native/index.html?render=fallback&layout=lab22" allow="fullscreen"></iframe><div class="waitart">正在载入静态棋盘…</div><div class="rotate"><h2>请横屏部署</h2>'+btn('full','横向全屏','primary')+btn('archive','返回记录')+'</div></section>'
 }else frame.contentWindow.syncLab?.(d.native)
 const ready=v.phase==='prep'
 $('#aux').innerHTML='<div class="row">'+btn('archive','‹ 记录')+'<span>'+esc(v.terrain.name)+'</span>'+(ready?btn('enemies','来敌')+btn('paths',overlay?'隐藏路线':'显示路线')+btn('simple','分路分析'):'')+btn('history','战报')+'</div><div class="row">'+btn('steps','↶ 回退 '+d.steps.length)+'<button data-upload data-k=syncSettings>数据设置</button>'+btn('reason','批注')+(ready?btn('auto','托管'):'')+btn('submit','导出')+btn('full','⛶')+'</div>'
 syncLabels();setTimeout(drawPaths,90)
}
window.refitBattle=drawPaths
function drawPaths(){
 const doc=$('#native')?.contentDocument
 if(!doc||!v?.terrain)return
 const b=$('[data-k=paths]');if(b){b.textContent=overlay?'隐藏路线':'显示路线';b.setAttribute('aria-pressed',String(overlay))}
 const board=doc.querySelector('.ff-board--prep:not(.ff-board--pen)')
 const clear=()=>doc.getElementById('labPaths')?.remove()
 if(!board||v.phase!=='prep'){clear();return}
 const {cells,field}=v.terrain
 const byCell=new Map(cells.map(x=>[x.br+','+x.bc,x]))
 const tiles=[...board.querySelectorAll('.ff-tile[data-drop=board]')]
 let r0=Infinity,r1=-Infinity,c0=Infinity,c1=-Infinity
 for(const tile of tiles){
   const r=+tile.dataset.row,c=+tile.dataset.col,x=byCell.get(r+','+c)
   if(!x)continue
   r0=Math.min(r0,r);r1=Math.max(r1,r);c0=Math.min(c0,c);c1=Math.max(c1,c)
   const role=x.device?.role,deploy=x.deploy||'none'
   const art=role==='crate'||role==='mound'?'crateTop':role==='platform'?'platformTop':
     x.kind==='start'||x.kind==='end'||x.kind==='infection'?x.kind:deploy==='ranged'?'wall':
     x.kind==='forbidden'?'forbid':x.kind==='fence_bound'?'fence':x.kind==='speedup'?'road':
     x.kind==='wall'?'rock':x.kind==='duel_grassland'?'duelGrass':x.kind
   tile.dataset.structure=role||x.kind
   tile.dataset.art=art
   tile.dataset.deploy=deploy
   tile.dataset.ground=x.pass?'path':'block'
   const name=x.device?.name||(deploy==='ranged'?'高台':tileNames[x.kind]||x.kind)
   tile.title=name+' · '+(deploy==='melee'?'地面':deploy==='ranged'?'高台':'不可部署')+' · '+(x.pass?'可通行':'不通行')+' ('+r+','+c+')'
 }
 if(!overlay||!tiles.length||!Number.isFinite(r1)||doc.querySelector('.modal-mask,.gm.is-deploy-partial,.gm__drawer,.spov,.ff-board--pen')){clear();return}
 const w=c1-c0+1,h=r1-r0+1
 const pivot=cells[0]
 const point=([r,c])=>[pivot.br+r-pivot.r,pivot.bc+(field==='bossR'?pivot.c-c:c-pivot.c)]
 const markup='<svg width="100%" height="100%" viewBox="0 0 '+w*100+' '+h*100+'" preserveAspectRatio="none">'+lanes().filter(l=>l.path.length).map((l,j)=>arrows({...l,path:l.path.map(point)},j,{r1,c0},true)).join('')+'</svg>'
 let layer=doc.getElementById('labPaths')
 if(layer?.parentElement!==board){clear();layer=doc.createElement('div');layer.id='labPaths';layer.setAttribute('aria-hidden','true');board.append(layer)}
 layer.style.width='calc(var(--tile) * '+w+')'
 layer.style.height='calc(var(--tile) * '+h+')'
 if(layer._content!==markup){layer._content=markup;layer.innerHTML=markup}
}
window.addEventListener('resize',()=>setTimeout(drawPaths,150))
