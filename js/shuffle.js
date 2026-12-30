/* Which 7 prompts each day gets. Runs on the server only; the server saves each day's pick the first time
 * it is asked for, so a day never changes once it has started, even if prompts are added later. */
const hash=s=>{let h=1779033703;for(const c of s)h=Math.imul(h^c.charCodeAt(0),3432918353),h=h<<13|h>>>19;return h>>>0};
const rng=seed=>()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const LAUNCH_DAY='2026-12-21',LEGACY_COUNT=19;
// launch-day pairs that never share a day (kept exactly as they were so Dec 21 stays the same)
const GRP={sport:'sp',title:'sp',dorm:'lawn',av:'lawn'};
// pairs that never share a day from Dec 22 on: prompts whose answers overlap or give each other away
const GROUPS={...GRP,tcoach:'sp',champs:'champ',t19:'champ',vapub:'col',vapriv:'col',vanick:'col',pubivy:'col',
  vapark:'park',nps:'park',skyline:'park',county:'cty',albe:'cty',dmb:'dmb',dmbm:'dmb',pres:'pres',preshome:'pres',
  signers:'gov',gov:'gov',river:'water',lake:'water',hoopcoach:'hoops',nba:'hoops',school:'sch',orig:'sch',region:'reg',city:'reg'};

/* launch-day shuffle over the first 19 prompts (returns indexes into P) */
function pick7(seed,list=P.slice(0,LEGACY_COUNT),grp=GRP){const r=rng(seed),ix=list.map((_,i)=>i);for(let i=ix.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[ix[i],ix[j]]=[ix[j],ix[i]]}const out=[],g=new Set();for(const i of ix){const k=grp[list[i].id];if(k&&g.has(k))continue;if(k)g.add(k);out.push(i);if(out.length===7)break}return out}

/* A day's 7 prompt ids. recent = the ids of the days before it, newest first.
 * Prompts used in the last several days are skipped, prompts unseen the longest go first, and no two
 * prompts from the same group share a day (a prompt's group is its g field, or GROUPS above).
 * Every day gets at least 4 easy prompts (lvl 1) and at most 1 hard one (lvl 3), and opens with an
 * easy one, so nobody's climb starts on a wall. Prompts marked off stay in the bank (past days and practice
 * still use them) but are never scheduled again. */
const LEVEL=p=>p&&p.lvl||2;
function planDay(day,recent){
  if(day<=LAUNCH_DAY)return pick7(hash('hoos'+day)).map(i=>P[i].id);
  const r=rng(hash('hoos'+day)),byId=new Map(P.map(p=>[p.id,p])),ids=P.filter(p=>!p.off).map(p=>p.id);
  const grp=id=>(byId.get(id).g)||GROUPS[id],lv=id=>LEVEL(byId.get(id));
  const gap=Math.max(1,Math.min(10,Math.floor((ids.length-21)/7)));   // days a prompt sits out after use
  const blocked=new Set(recent.slice(0,gap).flat());
  const last=new Map();recent.forEach((d,k)=>d.forEach(id=>{if(!last.has(id))last.set(id,k)}));
  const score=new Map(ids.map(id=>[id,(last.has(id)?last.get(id):recent.length+6)+r()*2.5]));
  let pool=ids.filter(id=>!blocked.has(id));
  if(pool.length<10)pool=ids.slice();
  pool.sort((a,b)=>score.get(b)-score.get(a));
  const out=[],g=new Set();
  const take=id=>{const k=grp(id);if(out.includes(id)||(k&&g.has(k)))return false;if(k)g.add(k);out.push(id);return true};
  for(const id of pool){if(out.filter(x=>lv(x)===1).length>=4)break;if(lv(id)===1)take(id)}
  for(const id of pool){if(out.length===7)break;if(lv(id)===3&&out.some(x=>lv(x)===3))continue;take(id)}
  for(const id of pool){if(out.length===7)break;take(id)}                 // only if the rules above left a gap
  const first=out.find(id=>lv(id)===1),rest=out.filter(id=>id!==first);
  for(let i=rest.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[rest[i],rest[j]]=[rest[j],rest[i]]}
  return first?[first,...rest]:rest;
}
