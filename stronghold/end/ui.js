// SPDX-License-Identifier: GPL-3.0-or-later
import {parseLab} from './engine.js?v=22'
import {client,solve} from './pool.js?v=22'
import {original,dirs,domain} from './space.js?v=22'
const $=s=>document.querySelector(s),el=id=>$('#'+id)
const esc=s=>String(s??'').replace(/[<>"'&]/g,x=>'&#'+x.charCodeAt(0)+';')
const arrow={UP:'↑',RIGHT:'→',DOWN:'↓',LEFT:'←'}
const num=x=>Number(x).toLocaleString('zh-CN'),note=(s,warn=false)=>{el('message').textContent=s;el('message').className=warn?'warn':''}
let file,info,baseline,choices,space,selected,viewBest=false,working=false,control,latest,verified,iteration=0
let workers=[]
const lock=on=>{
 working=on
 for(const e of document.querySelectorAll('#config select,#config input,#presets button,#pieces button,#editor button,#load button,#load select'))e.disabled=on
 el('read').disabled=on||!file
 el('round').disabled=on||!file
 el('run').hidden=on
 el('cancel').hidden=!on
 el('reset').hidden=!info||on
 if(!on){el('pause').hidden=el('finish').hidden=true;el('pause').textContent='暂停'}
}
function shutdown(keep=0){workers.splice(keep).forEach(w=>w.stop())}
addEventListener('pagehide',()=>shutdown())
function discard(){
 verified=latest=null;viewBest=false
 el('export').disabled=el('audit').disabled=el('compare').lastElementChild.disabled=true
 el('progress').value=0;el('speed').textContent=''
 el('resultTitle').textContent='原局战报'
}
function reset(){
 iteration++;shutdown();info=null;file=null;lock(false)
 el('workspace').hidden=true;el('intro').hidden=false
 el('round').innerHTML='<option>第 15 回合</option>'
 el('games').value='';note('请选择本机记录或导入演练文件。')
}
const req=q=>new Promise((ok,no)=>{q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)})
async function fromStore(selectedId){
 if(!indexedDB)return
 const open=indexedDB.open('stronghold-v311-1',1)
 open.onupgradeneeded=()=>{for(const k of ['games','list','reports'])open.result.createObjectStore(k,{keyPath:'id'})}
 const db=await req(open)
 try{
  if(selectedId)return use(await req(db.transaction('games').objectStore('games').get(selectedId)))
  const games=await req(db.transaction('list').objectStore('list').getAll())
  for(const item of games.filter(x=>/R1[45]/.test(x.label)).sort((a,b)=>b.stamp-a.stamp)){
   const option=new Option(item.label+'　#'+item.seed,item.id);el('games').add(option)
  }
 }finally{db.close()}
}
function use(x){
 if(working)return
 try{
  const {rounds}=parseLab(x)
  discard();shutdown();info=null;file=x
  el('round').replaceChildren(...rounds.map(r=>new Option(r===14?'R14 · 最终突袭':'R15 · 隐秘核心',r)))
  el('workspace').hidden=true;el('intro').hidden=false
  lock(false);note('已选种子 #'+x.seed+'，确认回合后读取战场。')
 }catch(e){reset();note(e.message,true)}
}
async function pick(f){
 if(!f||working)return
 try{el('games').value='';use(JSON.parse((await f.text()).replace(/^\uFEFF/,'')))}catch{reset();note('无法读取文件，请使用演练 JSON。',true)}
}
fromStore().catch(()=>note('本机存档暂不可用，可以从文件导入。'))
el('games').onchange=e=>{if(e.target.value)fromStore(e.target.value).catch(()=>note('无法读取本机存档',true))}
el('choose').onclick=el('browse').onclick=()=>el('file').click()
el('file').onchange=e=>{pick(e.target.files[0]);e.target.value=''}
document.ondragover=e=>e.preventDefault()
document.ondrop=e=>{e.preventDefault();pick(e.dataTransfer.files[0])}
el('threads').value=Math.max(1,Math.min(4,Math.floor((navigator.hardwareConcurrency||4)/3)))
el('reset').onclick=reset
el('round').onchange=()=>{if(info){shutdown();discard();info=null;el('workspace').hidden=true;el('intro').hidden=false;note('回合已切换，请重新读取战场。')}}
async function spin(round){
 const id=iteration,worker=client(new Worker('../end-worker.js?v=22',{type:'module'}),s=>{if(id===iteration)note(s+'…')})
 workers.push(worker)
 return worker.send('init',{file,round})
}
el('read').onclick=async()=>{
 const id=++iteration
 shutdown();discard();info=null;lock(true);el('intro').hidden=true;el('workspace').hidden=true
 el('cancel').hidden=true;el('reset').hidden=false;el('reset').textContent='停止读取'
 note('正在加载引擎并核对数据表…')
 try{
  const start=await spin(+el('round').value)
  if(id!==iteration)return
  info=start.info;baseline=start.baseline;choices={}
  selected=info.units.find(x=>!x.fixed)?.uid
  el('title').textContent='R'+info.round+'　'+info.boss
  el('seed').textContent=info.band+' · '+info.line+'　/　#'+info.seed
  el('workspace').hidden=false
  note('原站位战报已核对，复原后重复计算结果一致。')
  lock(false);paint();report()
 }catch(e){if(id===iteration){shutdown();note(e.message,true);el('intro').hidden=false}}
 finally{if(id===iteration)lock(false);el('reset').textContent='更换存档'}
}
const own=i=>info.units.find(x=>x.uid===i),coord=k=>k.split(',').map(Number)
const pinned=u=>({dirs:[u.dir],cells:[u.at]})
const setting=u=>u.fixed?pinned(u):choices[u.uid]||{cells:[...u.legal],dirs:[...dirs]}
const button=(attr,text,active=false)=>'<button '+attr+' class="'+(active?'active':'')+'">'+esc(text)+'</button>'
function paint(){
 space=domain(info,choices)
 el('count').textContent=space.count.toLocaleString('zh-CN')
 el('run').disabled=!space.count
 if(space.count>10000n&&el('mode').value==='all')el('speed').textContent='完整枚举耗时很长。建议先锁定部分干员，或使用限量搜索。'
 el('free').textContent=space.all.filter(u=>u.cells.length*u.turns.length>1).length+' 人可调'
 const best=latest?.leaders[0],board=viewBest&&best?best.board:original(info)
 el('compare').firstElementChild.classList.toggle('active',!viewBest)
 el('compare').lastElementChild.classList.toggle('active',viewBest)
 const active=own(selected),settings=active&&setting(active),effective=space.all.find(x=>x.uid===selected)
 const tiles=[...new Set([...info.tiles,...info.units.map(x=>x.at)])],xy=tiles.map(coord)
 const minR=Math.min(...xy.map(x=>x[0])),maxR=Math.max(...xy.map(x=>x[0])),minC=Math.min(...xy.map(x=>x[1])),maxC=Math.max(...xy.map(x=>x[1]))
 const cols=Array.from({length:maxC-minC+1},(_,i)=>minC+i)
 let html='<span></span>'+cols.map(c=>'<span>'+c+'</span>').join('')
 for(let r=maxR;r>=minR;r--){
  html+='<span>'+r+'</span>'
  for(const c of cols){
   const k=r+','+c,p=board.find(x=>x[1]===k),unit=p&&own(p[0]),tile=info.map[k],can=active?.legal.includes(k)
   const changed=p&&(unit.at!==k||unit.dir!==p[2])
   const css=['tile',tile||'barred',can&&effective?.cells.includes(k)?'allowed':'',changed?'change':'',p&&p[0]===selected?'selected':''].join(' ')
   html+='<button class="'+css+'" data-cell="'+k+'" title="'+esc(k+' '+(tile==='ranged'?'高台':tile?'地面':'不可部署')+' '+(unit?.name||''))+'" '+(!can||working||viewBest?'disabled':'')+'>'+(unit?esc(unit.name)+'<i>'+(unit.fixed?'× ': '')+arrow[p[2]]+'</i>':!tile?'×':(tile==='ranged'?'⌃ ':'')+(can&&effective?.cells.includes(k)?'◆':''))+'</button>'
  }
 }
 el('board').style.gridTemplateColumns='22px repeat('+cols.length+',minmax(0,1fr))'
 el('board').innerHTML=html
 el('pieces').innerHTML=info.units.filter(x=>!x.fixed).map(u=>button('data-unit="'+u.uid+'"',u.name+(setting(u).cells.length*setting(u).dirs.length===1?' ×':''),u.uid===selected)).join('')
 if(!active){el('editor').textContent='当前阵容没有可调整单位';return}
 el('editor').innerHTML='<div><b>'+esc(active.name)+'</b><span>('+active.at+') '+arrow[active.dir]+'　'+esc(active.skill)+'　'+esc(active.items?.join('、'))+'</span></div><div>'+dirs.map(d=>button('data-dir="'+d+'"',arrow[d],settings.dirs.includes(d))).join('')+button('data-action="free"','全图')+button('data-action="turn"','原地转向')+button('data-action="pin"','锁定')+'</div><p>'+(effective?.cells.length||0)+' 格 · '+settings.dirs.length+' 个朝向。选择上方名字，再点棋盘增减允许格。锁定单位及其占格自动排除。</p>'
}
function edit(){
 if(!info||working)return
 discard();paint();report()
 if(!space.count)note('目标位置冲突或缺少朝向，请至少保留一个可行布局。',true)
 else note('已更新搜索范围。原位始终作为独立对照。')
}
el('workspace').addEventListener('click',e=>{
 const b=e.target.closest('button')
 if(!b||b.disabled||!info)return
 const {unit,cell,dir,action,set,layer}=b.dataset
 if(layer){if(!working){viewBest=layer==='best';paint()}return}
 if(working)return
 if(unit){selected=+unit;viewBest=false;paint();return}
 if(set){
  choices={}
  for(const u of info.units)if(set==='pin'||set==='single'&&u.uid!==selected)choices[u.uid]=pinned(u)
  else if(set==='turns')choices[u.uid]={cells:[u.at],dirs:[...dirs]}
  edit();return
 }
 const u=own(selected)
 if(!u)return
 if(action){
  if(action==='free')delete choices[selected]
  else choices[selected]=action==='pin'?pinned(u):{cells:[u.at],dirs:[...dirs]}
  edit()
 }else if(cell||dir){
  const a=choices[selected]=setting(u),arr=dir?a.dirs:a.cells,k=dir||cell
  if(arr.includes(k))arr.splice(arr.indexOf(k),1);else arr.push(k)
  edit()
 }
})
el('mode').onchange=()=>{el('cap').hidden=el('mode').value==='all';edit()}
for(const k of ['goal','strict','budget'])el(k).onchange=edit
function report(){
 const best=latest?.leaders[0],rows=[baseline,...latest?.leaders||[]]
 el('rows').innerHTML='<table><tr><th>方案</th><th>结局</th><th>首领剩余</th><th>帧数</th><th>队伍生命</th><th>阵亡 · 我 / 全队</th><th>我的首领伤害</th><th>开战 → 战后</th></tr>'+rows.map((r,i)=>{
  const m=r.metrics
  return '<tr class="'+(i===1?'win':'')+'"><td>'+(i?'#'+i:'原局')+'</td><td>'+(m.hidden?(info.round===14?'解锁隐秘':'隐秘通关'):m.kill?'击杀':'未击杀')+'</td><td>'+num(Math.ceil(m.left))+'</td><td>'+num(m.frames)+'</td><td>'+m.lp+'</td><td>'+m.deaths+' / '+m.teamDeaths+'</td><td>'+num(m.damage)+'</td><td>'+m.start+' → '+m.layers+'</td></tr>'
 }).join('')+'</table>'
 if(!best){el('actions').textContent='';return}
 el('compare').lastElementChild.disabled=false
 const moves=best.moves.map((a,i)=>(i+1)+'. '+esc(own(a.uid).name)+' → ('+a.to.row+','+a.to.col+') '+arrow[a.dir])
 el('actions').innerHTML='<b>第一名操作</b>　'+(moves.join('　')||'保持原站位')+'<p>战斗事件增层 '+best.metrics.battle+'，已计入结算。'+best.bonds.map(([k,n])=>esc(k)+' '+n).join('　')+'</p>'
}
function update(s){
 latest=s
 const target=Number(s.target),n=s.done+s.errors
 el('progress').value=Math.min(100,n*100/target)
 el('speed').textContent='完成 '+num(s.done)+' / '+num(target)+'　异常 '+s.errors+'　用时 '+Math.floor(s.ms/1000)+' 秒'+(n>0&&n<target?'　预计剩余 '+Math.ceil(s.ms*(target-n)/n/1000)+' 秒':'')
 report()
}
el('run').onclick=async()=>{
 if(working||!space.count)return
 const id=++iteration,job=control={stop:false,paused:false}
 discard();lock(true)
 const mode=el('mode').value,goal=el('goal').value,budget=Math.max(1,Math.min(999999,Math.trunc(+el('budget').value)||1))
 const n=Math.min(Number(space.count),mode==='fast'?budget:Infinity,Math.min(12,Math.max(1,Math.trunc(+el('threads').value)||1)))
 note('正在准备 '+n+' 个独立模拟线程…')
 el('resultTitle').textContent='试算中 · 暂无最优证明'
 try{
  const init=[]
  while(workers.length<n)init.push(spin(info.round))
  for(const x of await Promise.all(init))if(JSON.stringify(x.baseline)!==JSON.stringify(baseline))throw Error('不同线程的对照不一致')
  if(id!==iteration)return
  note('正在逐帧计算。可提前结束并复核当前第一名。')
  el('finish').disabled=false;el('pause').hidden=el('finish').hidden=false
  const result=await solve({space,goal,mode,budget,seed:info.seed,workers,strict:el('strict').checked,control:job,onTick:s=>{if(id===iteration)update(s)}})
  if(id!==iteration)return
  shutdown(1);el('pause').hidden=el('finish').hidden=true
  note('第一名正在从种子重新验证…')
  const checked=await workers[0].send('verify',{row:result.leaders[0]})
  if(id!==iteration)return
  verified=checked;latest=result;viewBest=true
  el('resultTitle').textContent=result.exhausted?'所选范围内最优 · 已全量核验':'本次搜索最佳 · 未穷尽'
  note('复核通过。'+(result.errors?'有 '+result.errors+' 个异常，不能证明最优。':'')+'仅适用于当前种子和回合。',!!result.errors)
  el('audit').disabled=el('export').disabled=false
 }catch(e){if(id===iteration){note(e.message,true);el('resultTitle').textContent='未通过复核';shutdown()}}
 finally{if(id===iteration){shutdown(1);lock(false);paint();report()}}
}
el('finish').onclick=()=>{control.stop=true;control.paused=false;el('finish').disabled=true;note('等待在算战斗结束…')}
el('pause').onclick=()=>{control.paused=!control.paused;el('pause').textContent=control.paused?'继续':'暂停'}
el('cancel').onclick=()=>{iteration++;if(control)control.stop=true;shutdown();lock(false);paint();el('resultTitle').textContent='已停止 · 未复核';note('线程已释放，可重新开始。')}
function download(name,data){
 const a=document.createElement('a')
 a.download='R'+info.round+'-'+info.seed+'-'+name+'.json'
 a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
el('export').onclick=()=>download('站位复核',verified.replay)
el('audit').onclick=()=>download('计算报告',{version:file.version,release:file.release,info,baseline,range:space.all,report:latest,verified:verified.key})
