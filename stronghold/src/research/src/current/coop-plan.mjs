/** Four seat intentions are assigned only once the shared bans are known.
 * No reroll of bans. Distinct opening factions are a team preference, not an engine constraint. */
export const cards=[
 ['siracusaShip','叙拉古',40,'伺夜 忍冬 安洁莉娜 荒芜拉普兰德 贝洛内 铃兰 复奏 奥斯塔 拉普兰德 斥罪','preciShip swiftShip arcaneShip miraShip','band_bond'],
 ['yanShip','炎',39,'赤刃明霄陈 风絮 夕 余 黍 仇白 烛煌 截云 诗怀雅 拜松','docShip arcaneShip skillfulShip preciShip','band_yan'],
 ['lethaniaShip','莱塔尼亚',33,'艾雅法拉 折光 黑键 纯烬艾雅法拉 车尔尼 复奏','arcaneShip preciShip steadShip','band_amiya'],
 ['ursusShip','乌萨斯',31,'塔露拉 赫拉格 维伊 乌啾 烈夏 真理 折桠','docShip arcaneShip raidShip','band_amiya'],
 ['kjeragShip','谢拉格',29,'圣聆初雪 凛御银灰 灵知 初雪 雪猎 哈洛德 耶拉','preciShip arcaneShip skillfulShip','band_emperor'],
 ['egirShip','阿戈尔',27,'克莱门莎 乌尔比安 幽灵鲨 水月 歌蕾蒂娅 安哲拉','skillfulShip swiftShip preciShip','band_amiya'],
 ['victoriaShip','维多利亚',28,'烛煌 涤火杰西卡 维娜·维多利亚 水灯心 白铁 罗比菈塔','steadShip preciShip swiftShip','band_price'],
 ['iberiaShip','伊比利亚',26,'棘刺 引星棘刺 旅骨 流明 温蒂 灰喉 蓝毒','swiftShip preciShip skillfulShip','band_amiya'],
 ['kazimierzShip','卡西米尔',24,'耀骑士临光 玛恩纳 远牙 焰尾 瑕光 砾','indomShip preciShip steadShip','band_emperor'],
 ['sargonShip','萨尔贡',24,'鸿雪 森蚺 艾丝黛尔 泡泡 斥罪','skillfulShip miraShip steadShip','band_price']
].map(([id,name,w,main,minor,band])=>({id,name,w,main:main.split(' '),minor:minor.split(' '),band}));
const prefs=[
 ['lethaniaShip','ursusShip','kjeragShip','iberiaShip','siracusaShip'],
 ['victoriaShip','egirShip','kazimierzShip','sargonShip','kjeragShip'],
 ['siracusaShip','iberiaShip','kazimierzShip','ursusShip','lethaniaShip'],
 ['yanShip','kjeragShip','sargonShip','victoriaShip','egirShip']
];
export function chooseSeats(off,roster,{independent=false}={}){
  const live=cards.filter(x=>!off.has(x.id)).map(c=>({...c,minor:c.minor.filter(k=>!off.has(k)),
    main:c.main.filter(n=>roster.has(n)||n==='赤刃明霄陈')}));
  const rows=prefs.map(order=>live.map(c=>{
    const rank=order.indexOf(c.id),fit=rank>=0?Math.max(1,16-3*rank):0;
    const points=c.w+fit+c.minor.reduce((s,k,i)=>s+Math.max(1,4-i),0)+Math.min(7,c.main.length);
    return {...c,points};
  }).sort((a,b)=>b.points-a.points));
  if(independent)return rows.map(q=>q[0]);
  let best=-Infinity,picks;
  function pick(i,score,team){
    if(i===4){if(score>best){picks=team;best=score;}return;}
    for(const c of rows[i]){
      if(team.some(t=>t.id===c.id))continue;
      const contested=team.reduce((s,t)=>s+c.main.filter(n=>t.main.includes(n)).length*1.5,0);
      pick(i+1,score+c.points-contested,team.concat(c));
    }
  }
  pick(0,0,[]);if(!picks)throw Error('Less than four available factions');
  return picks;
}
export function chooseBands(m,lines,team){
  const used=new Set(),all=m.gd.bandIds();
  return lines.map((l,i)=>{
    const fixed=i===0?'band_bonus':i===1?team:null;
    const bid=[fixed,l.band,'band_amiya','band_price','band_emperor','band_lmlee'].find(k=>k&&all.includes(k)&&!used.has(k)&&
      !m.gd.band(k).inactiveModeIds?.includes(m.modeId)&&!(m.gd.band(k).bondIds??[]).some(n=>m.disabledBonds.includes(n)));
    if(!bid||fixed&&bid!==fixed)throw Error('Unavailable band '+fixed);
    used.add(bid);return bid;
  });
}
// Slots are a menu. Only a confirmed slot becomes individual shop / promotion stock.
// Keep the three options at tier 5 so they are available before an upgrade to tier 6.
export const supportByLine=Object.freeze({
  yanShip:      {slot:'chess_char_5_diy1_a',charId:'char_1050_chen3',skillIndex:2,uniEquipId:'uniequip_002_chen3'},
  victoriaShip: {slot:'chess_char_5_diy2_a',charId:'char_4152_morphs',skillIndex:2,uniEquipId:'uniequip_002_morphs'},
  siracusaShip: {slot:'chess_char_5_diy3_a',charId:'char_1015_aglna2',skillIndex:1}
});
export const playerSupportPreset=Object.fromEntries(Object.values(supportByLine).map(({slot,...pick})=>[slot,pick]));
export function optionsFor(m,p,line,fire=true){
  const pick=supportByLine[line.id];
  if(!pick||(!fire&&line.id==='yanShip'))return [];
  const off=new Set([...m.disabledBonds,...m.staticInactiveBonds]);
  const {slot,charId,skillIndex}=pick;
  const configured=p.diy?.[slot];
  if(off.has(line.id)||configured?.charId!==charId||configured.skillIndex!==skillIndex)return [];
  const tier=m.gd.raw.backups.diy.slots[slot]?.tier;
  const card=p.gd.chess(slot);
  if(!(m.gd.diyBringLimits?.[tier]>0)||!card?.diyFor||!card.bonds.includes(line.id)||p.gd.bondsExclude(card,off))return [];
  return [slot];
}
export function advise(m,p,line,slots,legacy=false){
  const ids=p.gd.visibleChess.concat(slots).filter(id=>{
    const c=p.gd.chess(id);
    return c&&!c.isGolden&&!m.chessExcluded(c)&&(!c.isDiy||slots.includes(id));
  });
  const candidates=ids.filter(id=>line.main.includes(p.gd.chess(id).name));
  const comp=ids.filter(id=>['空弦','霍尔海雅','罗比菈塔','承曦格雷伊','折光','角峰','华法琳'].includes(p.gd.chess(id).name)&&
    p.gd.chess(id).bonds.some(k=>line.minor.slice(0,2).includes(k)));
  const support=legacy?[]:slots.filter(id=>id===supportByLine[line.id]?.slot&&ids.includes(id));
  const want=Array.from(new Set([...support,...candidates,...comp.slice(0,2)]));
  const tier=levelTarget(p,m.round);
  return {bonds:[{id:line.id,priority:5},...line.minor.slice(0,2).map((id,i)=>({id,priority:3-i}))],
    keep:want.slice(0,10),buy:want.slice(0,10),economy:{level:tier,holdLevel:true,reserve:0}};
}
export function levelTarget(p,r){
  if(r<5)return p.bandId==='band_bonus'?1:r<3?1:2;
  return r<8?3:r<10?4:5;
}

// Shared by the four-seat evaluator and the website. Skill numbers here are one-based.
export const communitySelection={'贝洛内':[1],'空弦':[2],'凛御银灰':[2],'灵知':[2,'uniequip_003_gnosis'],
  '霍尔海雅':[1,'uniequip_003_heyak'],'逻各斯':[3,'uniequip_003_logos'],'砾':[1,'none']};
export function communityLoadout(data,original){
  const result={...original};
  for(const [name,[number,module]] of Object.entries(communitySelection)){
    const c=Object.values(data.chess).find(x=>x.visible&&!x.isGolden&&!x.isDiy&&x.name===name);
    if(!c)throw Error('Missing loadout operator '+name);
    result[c.chessId]={skill:number-1,...(module?{module}:{})};
  }
  return Object.freeze(result);
}
