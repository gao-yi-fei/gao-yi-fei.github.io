const picks={
  5:[['char_1050_chen3',2],['char_1020_reed2',1],['char_377_gdglow',2],['char_1035_wisdel',2],
     ['char_134_ifrit',2],['char_2012_typhon',2]],
  6:[['char_1041_angel2',2],['char_1015_aglna2',2],['char_4138_narant',2],['char_172_svrash',2],
     ['char_003_kalts',2],['char_2013_cerber',1]],
};
export const playerSupportPreset=Object.fromEntries(Object.entries(picks).flatMap(([tier,x])=>
  x.map(([charId,skillIndex],i)=>['chess_char_'+tier+'_diy'+(i+1)+'_a',{charId,skillIndex}])));

export function chooseSupports(m,p){
  const banned=new Set([...m.disabledBonds,...m.staticInactiveBonds]),boss=p.gd.boss(m.bossId)?.name;
  const movable=['矩兽','假想敌：茧','假想敌：械','假想敌：管'].includes(boss);
  const slots=[];
  for(const [tier,limit] of Object.entries(m.gd.diyBringLimits)){
    const ranked=Object.keys(p.diy).flatMap(slot=>{
      if(m.gd.raw.backups.diy.slots[slot]?.tier!==Number(tier))return [];
      const c=p.gd.chess(slot);if(!c?.diyFor||m.gd.bondsExclude(c,banned))return [];
      const name=c.name,weights={'赤刃明霄陈':19,'焰影苇草':21,'澄闪':movable?29:15,'维什戴尔':25,
        '伊芙利特':movable?9:20,'提丰':movable?21:27,'新约能天使':25,'予愿安洁莉娜':24,
        '娜仁图亚':19,'银灰':17,'凯尔希':22,'刻俄柏':movable?17:24};
      const score=(weights[name]??12)+c.bonds.filter(id=>id!=='emptyShip'&&!banned.has(id)).length*5;
      return [{slot,score}];
    }).sort((a,b)=>b.score-a.score);
    slots.push(...ranked.slice(0,limit).map(x=>x.slot));
  }
  return slots;
}
