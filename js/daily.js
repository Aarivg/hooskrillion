/* Today's puzzle number and the seeded pick of 7 prompts (the same for everyone on a given day). */
const pad=n=>String(n).padStart(2,'0');
const dk=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const now=new Date(),TODAY=dk(now);
const DAYNUM=Math.round((new Date(now.getFullYear(),now.getMonth(),now.getDate())-new Date(2026,11,21))/864e5)+1;
const hash=s=>{let h=1779033703;for(const c of s)h=Math.imul(h^c.charCodeAt(0),3432918353),h=h<<13|h>>>19;return h>>>0};
const rng=seed=>()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const GRP={sport:'sp',title:'sp',dorm:'lawn',av:'lawn'};
function pick7(seed){const r=rng(seed),ix=P.map((_,i)=>i);for(let i=ix.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[ix[i],ix[j]]=[ix[j],ix[i]]}const out=[],g=new Set();for(const i of ix){const k=GRP[P[i].id];if(k&&g.has(k))continue;if(k)g.add(k);out.push(i);if(out.length===7)break}return out}
const fmtDate=now.toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'});
