/* Answer matching: exact names and aliases first, then a conservative autocorrect,
 * then unique partial names ("usher" -> The Fall of the House of Usher). */

const norm=s=>String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/&/g,' and ').replace(/['’`.]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
const stripW=(s,ws)=>{const t=s.split(' ').filter(w=>!ws.includes(w)&&!['the','a','an'].includes(w)).join(' ');return t||s};
function lev(a,b){if(a===b)return 0;const m=a.length,n=b.length;if(!m||!n)return m||n;let p=Array.from({length:n+1},(_,i)=>i);for(let i=1;i<=m;i++){const c=[i];for(let j=1;j<=n;j++)c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));p=c}return p[n]}
const digits=s=>(s.match(/\d+/g)||[]).join(',');
/* parse one raw prompt {id,q,strip,a,tight?,no?} into its answer list and match keys */
function prepPrompt(raw){
  const p={...raw,strip:raw.strip||[]};
  p.list=p.a.split(';').map(r=>{const f=r.split('|');return{name:f[0],tier:TMAP[+f[1]],al:f.slice(2)}});
  p.keys=[];
  for(const e of p.list)for(const k of [e.name,...e.al]){const n=norm(k);if(!n)continue;p.keys.push([n,e]);const s=stripW(n,p.strip);if(s!==n)p.keys.push([s,e])}
  return p;
}
/* a prompt is usable only if every tier is 1-6 and exactly one answer is the daily gem (6) */
function validPrompt(raw){
  if(!raw||typeof raw.id!=='string'||typeof raw.q!=='string'||typeof raw.a!=='string')return false;
  const t=raw.a.split(';').map(r=>+r.split('|')[1]);
  return t.every(x=>x>=1&&x<=6)&&t.filter(x=>x===6).length===1;
}
/* load the bank (an ordered list of raw prompts) into P, skipping any malformed prompt */
function setBank(list){P.length=0;for(const raw of list)if(validPrompt(raw))P.push(prepPrompt(raw));return P}
/* returns {e,how} | {amb:true} | null */
function match(p,raw){
  const n=norm(raw);if(!n||(p.no&&p.no.includes(n)))return null;const s=stripW(n,p.strip);
  for(const [k,e] of p.keys)if(k===n||k===s)return{e,how:'exact'};
  // fuzzy: closest spelling, only if clearly closest
  const L=Math.max(s.length,n.length>=10?n.length-2:0),tol=p.tight?(L>=8?1:0):(L>=16?3:L>=10?2:L>=6?1:0);
  if(tol){
    const best=new Map();
    for(const [k,e] of p.keys){if(Math.abs(k.length-s.length)>tol||digits(k)!==digits(s))continue;const d=Math.min(lev(k,s),lev(k,n));if(!best.has(e)||d<best.get(e))best.set(e,d)}
    const r=[...best].sort((a,b)=>a[1]-b[1]);
    if(r.length&&r[0][1]<=tol){if(r.length>1&&r[1][1]===r[0][1])return{amb:true};return{e:r[0][0],how:'fuzzy'}}
  }
  // partial: every word typed is a whole word (or start of the last word) of exactly one answer
  if(s.length>=4){
    const tw=s.split(' '),hits=new Set();
    for(const [k,e] of p.keys){const kw=k.split(' ');if(tw.every((w,i)=>kw.includes(w)||(w.length>=(i===tw.length-1?4:3)&&kw.some(x=>x.startsWith(w)))))hits.add(e)}
    if(hits.size===1)return{e:[...hits][0],how:'partial'};
    if(hits.size>1)return{amb:true};
  }
  return null;
}
