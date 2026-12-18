// Only for replaying old openings with the previous twelve-unit roster.
export function legacyOptionsFor(m,p,line,fire=true){
  const off=new Set([...m.disabledBonds,...m.staticInactiveBonds]),slots=[];
  for(const [k,n] of Object.entries(m.gd.diyBringLimits)){
    const list=Object.keys(p.diy).flatMap(id=>{
      if(m.gd.raw.backups.diy.slots[id]?.tier!==+k)return [];
      const c=p.gd.chess(id);
      if(!c?.diyFor||p.gd.bondsExclude(c,off))return [];
      if(c.name==='赤刃明霄陈'&&(!fire||line.id!=='yanShip'))return [];
      const fit=c.bonds.includes(line.id)?40:c.bonds.some(b=>line.minor.includes(b))?9:0;
      return [{id,score:fit+(({赤刃明霄陈:100,维什戴尔:14,澄闪:11,提丰:9,新约能天使:12,凯尔希:10,银灰:7})[c.name]??0)}];
    }).sort((a,b)=>b.score-a.score);
    slots.push(...list.slice(0,n).map(x=>x.id));
  }
  return slots;
}
