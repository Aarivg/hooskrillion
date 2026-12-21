/* Per-player history kept on this device (local storage, never sent anywhere): games played,
 * streaks, average and best score, gems found. Built from the saved daily games (hk3:YYYY-MM-DD). */
function history(){
  const days={};
  try{
    for(let i=0;i<localStorage.length;i++){
      const k=localStorage.key(i);if(!/^hk3:\d{4}-\d{2}-\d{2}$/.test(k))continue;
      const s=JSON.parse(localStorage.getItem(k));
      if(s&&s.done&&!s.practice&&Array.isArray(s.picks))days[k.slice(4)]=s.picks.map(x=>x.tier|0);
    }
  }catch(e){}
  return days;
}
function playerStats(){
  const days=history(),keys=Object.keys(days).sort();
  const score=t=>t.reduce((a,x)=>a+(TIERS[x]?TIERS[x].p:0),0);
  const prevDay=d=>{const[y,m,dd]=d.split('-').map(Number);return dk(new Date(y,m-1,dd-1))};
  // current streak: consecutive days ending today (or yesterday, if today isn't played yet)
  let cur=0,d=days[TODAY]?TODAY:prevDay(TODAY);while(days[d]){cur++;d=prevDay(d)}
  let best=0,run=0,last=null;for(const k of keys){run=last&&prevDay(k)===last?run+1:1;best=Math.max(best,run);last=k}
  const scores=keys.map(k=>score(days[k]));
  return{played:keys.length,streak:cur,best,avg:scores.length?Math.round(scores.reduce((a,b)=>a+b,0)/scores.length):0,
    top:scores.length?Math.max(...scores):0,gems:keys.reduce((a,k)=>a+days[k].filter(t=>t===5).length,0),before:keys.filter(k=>k<TODAY).length};
}
function renderStats(){
  const s=playerStats(),box=$('pStats');if(!box)return;box.textContent='';
  [['Played',s.played],['Streak',s.streak],['Best streak',s.best],['Avg score',s.avg],['Best score',s.top],['Gems found',s.gems]].forEach(([l,v])=>{
    const d=document.createElement('div');const b=document.createElement('b');b.className='px';b.textContent=v;const sp=document.createElement('span');sp.textContent=l;d.append(b,sp);box.append(d)});
}
function renderHomeStreak(){
  const s=playerStats(),el=$('homeStreak');if(!el)return;
  el.textContent=s.streak>1?`${s.streak}-day streak. Keep it going.`:s.played?`${s.played} climb${s.played>1?'s':''} so far.`:'';
}
