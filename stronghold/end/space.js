// SPDX-License-Identifier: GPL-3.0-or-later
export const dirs=['UP','RIGHT','DOWN','LEFT']
export const original=info=>info.units.map(u=>[u.uid,u.at,u.dir]).sort((a,b)=>a[0]-b[0])
export const encode=b=>b.map(([i,k,d])=>i+'@'+k+d[0]).join('|')
const prioritized=(a,v)=>[...new Set(a)].sort((x,y)=>Number(y===v)-Number(x===v))
export function domain(info,choices={}){
 const all=info.units.map(u=>{
  const override=u.fixed?{cells:[u.at],dirs:[u.dir]}:choices[u.uid]
  const cells=prioritized(u.legal.filter(k=>!override?.cells||override.cells.includes(k)),u.at)
  const turns=prioritized(dirs.filter(d=>!override?.dirs||override.dirs.includes(d)),u.dir)
  return {uid:u.uid,cells,turns}
 }).sort((u,v)=>u.cells.length-v.cells.length||u.uid-v.uid)
 const forced=all.filter(u=>u.cells.length===1).map(u=>u.cells[0])
 const start=original(info),zero={all,count:0n,start}
 if(new Set(forced).size!==forced.length||all.some(u=>!u.cells.length||!u.turns.length))return zero
 const slots=new Set(forced)
 for(const u of all)if(u.cells.length>1)u.cells=u.cells.filter(k=>!slots.has(k))
 const free=all.filter(u=>!slots.has(u.cells[0])||u.cells.length>1)
 // Count injective assignments by scanning tiles once. Descending masks prevent using a tile twice.
 const tiles=[...new Set(free.flatMap(u=>u.cells))]
 const size=2**free.length
 if(size>2**20)throw Error('可移动干员过多，请先锁定部分干员')
 const a=Array(size).fill(0n);a[0]=1n
 for(const tile of tiles){
  const available=free.map((u,i)=>u.cells.includes(tile)?2**i:0).filter(Boolean)
  for(let mask=size-1;mask>=0;mask--)if(a[mask])for(const bit of available)if(!(mask&bit))a[mask|bit]+=a[mask]
 }
 const count=all.reduce((x,u)=>x*BigInt(u.turns.length),a[size-1])
 return {all,start,count}
}
export function* enumerate(space){
 if(!space.count)return
 const used=new Set(),b=[]
 function* visit(i){
  if(i===space.all.length){yield b.slice().sort((a,b)=>a[0]-b[0]);return}
  const u=space.all[i]
  for(const k of u.cells)if(!used.has(k)){
   used.add(k)
   for(const d of u.turns){b[i]=[u.uid,k,d];yield* visit(i+1)}
   used.delete(k)
  }
 }
 yield* visit(0)
}
function valid(space,b){
 const placed=new Map(b.map(x=>[x[0],x]))
 return new Set(b.map(x=>x[1])).size===space.all.length&&space.all.every(u=>{
  const x=placed.get(u.uid)
  return x&&u.cells.includes(x[1])&&u.turns.includes(x[2])
 })
}
export function translate(info,target){
 const start=original(info),legal=new Map(info.units.map(u=>[u.uid,u.legal]))
 if(target.length!==start.length||new Set(target.map(x=>x[1])).size!==start.length||
  start.some(([uid],i)=>uid!==target[i][0]||!legal.get(uid).includes(target[i][1])||!dirs.includes(target[i][2])))throw Error('目标阵型不合法')
 const actions=[],move=(i,k,dir)=>{
  const x=start[i],v=start.find(y=>y[1]===k),[row,col]=k.split(',').map(Number)
  if(v&&v!==x)v[1]=x[1]
  x[1]=k;x[2]=dir
  actions.push({t:'move',uid:x[0],dir,to:{area:'board',row,col,dir},ui:'native'})
 }
 const indices=start.map((_,i)=>i)
 for(let step=0;step<start.length*3;step++){
  const left=indices.filter(i=>start[i][1]!==target[i][1])
  if(!left.length){
   for(const i of indices)if(start[i][2]!==target[i][2])move(i,start[i][1],target[i][2])
   return actions
  }
  const occ=new Map(start.map(([uid,k])=>[k,uid]))
  let i=left.find(j=>!occ.has(target[j][1]))
  if(i==null)i=left.find(j=>legal.get(occ.get(target[j][1])).includes(start[j][1]))
  if(i!=null){move(i,target[i][1],target[i][2]);continue}
  // A mixed-class cycle may need an empty legal buffer before a final move is possible.
  const tmp=left.find(j=>legal.get(start[j][0]).some(k=>!occ.has(k)))
  if(tmp==null)break
  move(tmp,legal.get(start[tmp][0]).find(k=>!occ.has(k)),target[tmp][2])
 }
 throw Error('未找到保持所有单位在场的移动顺序')
}
export function compare(a,b,goal='speed'){
 const x=a.metrics,y=b.metrics
 const r=Number(y.kill)-Number(x.kill)||Number(y.hidden)-Number(x.hidden)||x.left-y.left
 if(r)return r
 const safety=y.lp-x.lp||x.teamDeaths-y.teamDeaths||x.deaths-y.deaths
 return (goal==='safe'?safety:goal==='layers'?y.layers-x.layers:0)||x.frames-y.frames||safety||y.layers-x.layers||a.moves.length-b.moves.length||encode(a.board).localeCompare(encode(b.board))
}
// Deterministic, feedback-driven batches. Try rotations, moves, swaps and moving an occupant to a free tile.
export function* explore(space,limit,seed,leaders){
 if(space.count<=BigInt(limit)){yield* enumerate(space);return}
 let state=seed>>>0
 const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
 const pick=a=>a[Math.floor(rand()*a.length)]
 const domains=new Map(space.all.map(u=>[u.uid,u]))
 const seen=new Set(),emit=function*(b){
  if(!valid(space,b)||seen.has(encode(b)))return
  seen.add(encode(b));yield b
 }
 const first=valid(space,space.start)?space.start:enumerate(space).next().value
 if(!first)return
 yield* emit(first)
 let idle=0
 while(seen.size<limit&&idle<Math.max(300,limit*4)){
  idle++
  const list=leaders(),root=list.length&&rand()<0.84?pick(list.slice(0,4)).board:first
  const b=root.map(x=>x.slice())
  const steps=rand()<0.66?1:rand()<0.75?2:3
  for(let n=0;n<steps;n++){
   const u=pick(space.all.filter(u=>u.cells.length*u.turns.length>1))
   if(!u)break
   const i=b.findIndex(x=>x[0]===u.uid),x=b[i]
   const tile=rand()<0.18?x[1]:pick(u.cells)
   const v=b.find(y=>y[1]===tile),d=domains.get(v?.[0])
   if(v&&v!==x){
    const options=d.cells.filter(k=>k===x[1]||!b.some(y=>y[1]===k))
    if(!options.length)continue
    v[1]=options.includes(x[1])&&rand()<0.65?x[1]:pick(options)
    if(rand()<0.22)v[2]=pick(d.turns)
   }
   x[2]=tile===x[1]||rand()<0.52?pick(u.turns):x[2]
   x[1]=tile
  }
  const n=seen.size;yield* emit(b)
  if(seen.size>n)idle=0
 }
 // Restricted spaces can have disconnected regions. Enumeration fills any unused budget.
 if(seen.size<limit)for(const b of enumerate(space)){yield* emit(b);if(seen.size>=limit)return}
}
