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
 * Prompts used in the last few days are skipped (as many days as the bank allows), prompts unseen
 * the longest go first, and no two prompts from the same group share a day. */
function planDay(day,recent){
  if(day<=LAUNCH_DAY)return pick7(hash('hoos'+day)).map(i=>P[i].id);
  const r=rng(hash('hoos'+day)),ids=P.map(p=>p.id);
  const gap=Math.max(1,Math.floor((ids.length-14)/7));            // days a prompt sits out after use
  const blocked=new Set(recent.slice(0,gap).flat());
  const last=new Map();recent.forEach((d,k)=>d.forEach(id=>{if(!last.has(id))last.set(id,k)}));
  const score=new Map(ids.map(id=>[id,(last.has(id)?last.get(id):recent.length+6)+r()*2.5]));
  let pool=ids.filter(id=>!blocked.has(id));
  if(pool.length<10)pool=ids.slice();
  pool.sort((a,b)=>score.get(b)-score.get(a));
  const out=[],g=new Set();
  for(const id of pool){const k=GROUPS[id];if(k&&g.has(k))continue;if(k)g.add(k);out.push(id);if(out.length===7)break}
  for(let i=out.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[out[i],out[j]]=[out[j],out[i]]}
  return out;
}
