import {runtimeModule} from './release.mjs'
const {Grid}=await runtimeModule('server/sim/grid.js')
const {GEO}=await runtimeModule('shared/constants.js')
const {SELF_BOUND,REGULATION_SELF_BOUND}=await runtimeModule('server/sim/content/bosses.js')
const {HOVER_KEYS}=await runtimeModule('server/sim/content/enemies.js')
const {fieldTile,boardTileOf}=await runtimeModule('server/match/board.js')
const {attackRangeGrid,loadoutRecord,resolveRecordLoadout}=await runtimeModule('shared/loadoutRecord.js')
export function bodyOf(p,c){
 const body=p.fieldRecord(c)||c
 return loadoutRecord(body,resolveRecordLoadout(body,p.loadoutFor(c)))
}
export {attackRangeGrid}
export function terrain(m,p){
 const group=m.bossGroupOf(p),field=group?(group.side==='L'?'bossL':'bossR'):'normal',stage=m.stage
 const rect=group?GEO.BOSS_RECT:GEO.NORMAL_RECT
 const grid=new Grid({...stage,legend:stage.tiles},rect)
 const obstacles=new Map(),effects=[]
 for(const d of stage.devices||[]){
   if(!d.pos||!(p.deviceOverrides?.[d.alias]??d.active??!d.hidden))continue
   const [r,c]=d.pos
   if(['crate','platform','mound'].includes(d.role))grid.setObstacle(r,c,true,d.role==='crate'?'crate':undefined)
   if(r>=rect.r0&&r<=rect.r1&&c>=rect.c0&&c<=rect.c1)
     obstacles.set(r+','+c,{role:d.role,name:d.name,desc:d.desc||d.skill?.desc})
   else if(d.role==='coldWind'&&!effects.includes(d.name))effects.push(d.name)
 }
 const cells=[]
 for(let r=rect.r1;r>=rect.r0;r--)for(let c=rect.c0;c<=rect.c1;c++){
   const tile=stage.tiles[stage.rows[r][c]]
   const [br,bc]=boardTileOf(field,r,c)
   const key=br+','+bc
   const device=obstacles.get(r+','+c)
   cells.push({r,c,br,bc,kind:tile.tileKey.replace('tile_',''),height:tile.height,pass:tile.groundPassable&&!['crate','mound','platform'].includes(device?.role),device,deploy:p.deployMap().get(key)})
 }
 function route(rt,s){
   if(!rt?.start||!rt.end)return {path:[]}
   const fixed=s.tag==='boss'&&(SELF_BOUND.includes(s.enemyKey)||Object.hasOwn(REGULATION_SELF_BOUND,s.enemyKey))
   const fly=rt.motion==='FLY',hover=HOVER_KEYS.includes(s.enemyKey)
   const checkpoints=(rt.checkpoints||[]).filter(Array.isArray)
   const patrol=checkpoints.length&&rt.steps?.some(x=>x?.t==='patrol')
   const pts=fixed?[rt.start]:[rt.start,...checkpoints,patrol?checkpoints[0]:rt.end]
   const path=[pts[0]]
   let approximate=false
   for(let i=1;i<pts.length;i++){
     const a=pts[i-1],b=pts[i]
     if(fly){path.push(b);continue}
     const segment=grid.findPath(...a,...b)
     if(!segment){approximate=true;path.push(b);continue}
     for(const xy of segment)if(String(xy)!==String(path.at(-1)))path.push(xy)
   }
   return {path,fly,hover,fixed,patrol:!!patrol,approximate}
 }
 const mate=m.bossMateView(p)
 const allies=(mate?.units||[]).filter(x=>x.area==='board'||x.area==null).map(x=>({r:x.y,c:x.x,name:x.name,dir:x.dir}))
 const marks=m.prepMapChars(p).map(x=>{const [r,c]=fieldTile(field,x.y,x.x);return {r,c,name:x.name}})
 return {route,info:{rect,field,name:stage.name,effects,cells,allies,marks}}
}
