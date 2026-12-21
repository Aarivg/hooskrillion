/* Game loop: 25-second clock that survives reloads, retries until time runs out,
 * per-answer reveal (no spoilers), and the full answer key after prompt 7. */
const main=$('main'),SK='hk3:'+TODAY;
let S=null,timer=null,cool=0;
const total=()=>S.picks.reduce((t,x)=>t+TIERS[x.tier].p,0);
function save(){LS.set(SK,S)}
function show(id){for(const el of main.children)el.style.display=el.id===id?'block':'none'}
function mount(tpl,id){if(!$(id))main.append($(tpl).content.cloneNode(true))}

async function begin(){
  const chk=SAFE.check($('nameIn').value);
  if(!chk.ok){$('nameErr').textContent=chk.why;$('nameIn').focus();return}
  LS.set('hk:name',chk.name);
  S=LS.get(SK);
  if(!S||S.v!==3||S.practice){
    S=null;
    // already played today on another device or after clearing this browser? the server copy wins
    await Promise.race([ready,new Promise(r=>setTimeout(r,4000))]);
    if(db&&uid){try{const snap=await db.doc('plays/'+uid).get();const v=snap.exists?verify(snap):null;
      if(v){const x=snap.data();S={v:3,d:TODAY,name:x.name,order:TODAY_ORDER,picks:TODAY_ORDER.map(i=>{const p=P[i],c=x.a[p.id];return{raw:c,canon:c,tier:tierOf(p,c),how:'exact'}}),done:true,posted:true};save();return finish()}}catch(e){}}
  }
  if(S&&S.done)return finish();
  // one game a day: everyone gets today's 7 prompts, and nothing else
  if(!S){S={v:3,d:TODAY,name:chk.name,order:TODAY_ORDER,picks:[],done:false,endAt:0};save()}
  if(!S.picks.length){track('climb-start','Started today’s climb');track(playerStats().before?'player-returning':'player-new',playerStats().before?'Returning player':'First-time player')}
  mount('tplPlay','play');wirePlay();show('play');meter(total());ask();
}
function wirePlay(){
  if($('play').dataset.w)return;$('play').dataset.w=1;
  $('af').addEventListener('submit',e=>{e.preventDefault();submit(false)});
  $('nextBtn').addEventListener('click',next);
}
function ask(){
  const i=S.picks.length;if(i>=7)return finish();
  const p=P[S.order[i]];
  $('pnum').textContent=`Prompt ${i+1} of 7`;
  $('dots').innerHTML=S.order.map((_,k)=>{const x=S.picks[k];return `<i class="${k===i?'on':''}" style="${x?'background:'+TIERS[x.tier].c:''}"></i>`}).join('');
  $('q').textContent=p.q;
  $('ans').style.display='none';$('af').style.display='flex';$('rej').textContent='';$('tbar').style.visibility='visible';
  const inp=$('ansIn');inp.value='';inp.disabled=false;$('subBtn').disabled=false;inp.focus();
  // the clock survives a reload, so refreshing can't buy extra time
  if(!S.endAt||S.endIdx!==i){S.endAt=Date.now()+25000;S.endIdx=i;save()}
  $('tfill').className='';
  clearInterval(timer);const tick=()=>{const ms=Math.max(0,S.endAt-Date.now());$('clock').textContent=Math.ceil(ms/1000);$('tfill').style.width=(ms/250)+'%';$('ringF').style.strokeDashoffset=(119.4*(1-ms/25000)).toFixed(1);$('ringF').classList.toggle('low',ms<6000);if(ms<6000)$('tfill').className='low';if(!ms)submit(true)};tick();timer=setInterval(tick,100);
}
function reject(msg){const r=$('rej');r.textContent=msg;r.classList.remove('shake');void r.offsetWidth;r.classList.add('shake');$('ansIn').select()}
function submit(timeUp){
  if(!S||S.picks.length>=7||$('ansIn').disabled)return;
  if(!timeUp&&Date.now()<cool)return;            // brief cooldown so answers can't be machine-gunned
  const p=P[S.order[S.picks.length]],raw=SAFE.clean($('ansIn').value).slice(0,60);
  const m=raw?match(p,raw):null;
  if(m&&m.e){clearInterval(timer);return lock({raw,canon:m.e.name,tier:m.e.tier,how:m.how})}
  if(!timeUp){
    if(!raw)return;
    cool=Date.now()+700;
    return reject(m&&m.amb?`“${raw}” could be more than one answer. Be more specific.`:`“${raw}” isn’t on today’s list. Try again.`);
  }
  clearInterval(timer);lock({raw,canon:'',tier:0,how:'miss'});
}
function lock(r){
  $('ansIn').disabled=true;$('subBtn').disabled=true;
  S.picks.push(r);S.endAt=0;save();reveal(r);meter(total());
}
function reveal(r){
  $('af').style.display='none';$('rej').textContent='';$('tbar').style.visibility='hidden';
  const T=TIERS[r.tier];const b=$('badge');b.textContent=T.n;b.style.setProperty('--tc',T.c);
  $('ptsBig').textContent='';{const s=document.createElement('b');s.textContent=`+${T.p} PTS`;s.style.color=T.c;$('ptsBig').append(s,` · climb ${(T.p/700*77).toFixed(1)} ft`)}
  $('canon').textContent=r.canon?`“${r.canon}”`:'No answer';
  $('typed').textContent=r.how==='fuzzy'||r.how==='partial'?`Autocorrected from “${r.raw}”`:'';
  $('why').textContent=T.t;
  $('nextBtn').textContent=S.picks.length>=7?'See your climb ▲':'Climb ▲';
  $('ans').style.display='block';$('nextBtn').focus();
}
function next(){if(S.picks.length>=7)finish();else ask()}

/* every accepted answer, gem first, then rarest to most common */
function answerKey(p,mine){
  const wrap=document.createElement('div');wrap.className='key';
  for(let t=5;t>=1;t--){
    const list=p.list.filter(e=>e.tier===t);if(!list.length)continue;
    const row=document.createElement('div');row.className='krow';
    const h=document.createElement('span');h.className='kt';h.style.color=TIERS[t].c;h.textContent=TIERS[t].n+' · '+TIERS[t].p;
    const v=document.createElement('span');
    list.forEach((e,i)=>{if(i)v.append(' · ');if(e.name===mine){const m=document.createElement('mark');m.textContent=e.name;v.append(m)}else v.append(e.name)});
    row.append(h,v);wrap.append(row);
  }
  return wrap;
}
async function finish(){
  const fresh=!S.done;
  clearInterval(timer);S.done=true;save();
  if(fresh){track('climb-finish','Finished today’s climb');const st=playerStats().streak;if([2,3,5,7,14,30,50,100].includes(st))track('streak-'+st,st+'-day streak')}
  mount('tplDone','done');wireDone();show('done');
  const pts=total();meter(pts);
  $('dTitle').textContent=`Hooskrillion #${DAYNUM} · ${fmtDate}`;
  nextIn();clearInterval(nextTimer);nextTimer=setInterval(nextIn,30000);
  $('dTotal').textContent=pts+' pts';
  $('dFt').textContent=`Your Hoo climbed ${(Math.min(1,pts/700)*77).toFixed(1)} of 77 ft up the Rotunda.`;
  renderStats();
  const ul=$('dList');ul.textContent='';
  S.picks.forEach((x,i)=>{const p=P[S.order[i]],T=TIERS[x.tier];
    const li=document.createElement('li');const det=document.createElement('details');const sm=document.createElement('summary');
    const sw=document.createElement('span');sw.className='sw';sw.style.background=T.c;
    const mid=document.createElement('span');const q=document.createElement('span');q.className='qq';q.textContent=p.q;mid.append(q,x.canon||'No answer');
    const pt=document.createElement('span');pt.className='px';pt.style.color=T.c;pt.textContent=T.p;
    sm.append(sw,mid,pt);det.append(sm,answerKey(p,x.canon));li.append(det);ul.append(li)});
  $('dMode').textContent='';
  if(!S.posted){
    await Promise.race([ready,new Promise(r=>setTimeout(r,4000))]);
    if(!db||!uid){$('dMode').textContent='Saved on this device';renderLocalLB('Your score is saved on this device. The shared leaderboard isn’t connected on this site yet.')}
    else{
      const a={};S.picks.forEach((x,i)=>{a[P[S.order[i]].id]=x.canon||''});
      try{await db.doc('plays/'+uid).set({d:TODAY,uid,name:S.name||'',score:pts,a,t:Date.now()});S.posted=true;save();$('dMode').textContent='Posted to the leaderboard'}
      catch(e){$('dMode').textContent=e&&e.code==='invalid_argument'?'View-only here, so your score stays on this device':'Couldn’t post your score';renderLocalLB('Your score couldn’t be posted, so it’s saved on this device only.')}
    }
  }else if(S.posted)$('dMode').textContent='Posted to the leaderboard';
}
/* countdown to the next daily set; reload at local midnight so a new day never shows yesterday's game */
let nextTimer=null;
function nextIn(){
  const n=new Date(),m=new Date(n.getFullYear(),n.getMonth(),n.getDate()+1),ms=m-n;
  if(dk(n)!==TODAY)return;
  const h=Math.floor(ms/36e5),min=Math.ceil(ms%36e5/6e4);
  $('nextGame').textContent=`Next climb in ${h?h+'h ':''}${min===60?59:min}m. One set of 7 prompts a day.`;
}
function shareText(){
  const pts=total();
  return `HOOSKRILLION #${DAYNUM} · ${pts} pts\n${S.picks.map(x=>TIERS[x.tier].sq).join('')}\n${(Math.min(1,pts/700)*77).toFixed(1)} of 77 ft up the Rotunda`;
}
function wireDone(){
  if($('done').dataset.w)return;$('done').dataset.w=1;
  $('shareBtn').addEventListener('click',async()=>{const t=shareText();try{await navigator.clipboard.writeText(t);$('copied').textContent='Copied. Send it to the group chat.';$('shareBox').style.display='none'}catch(e){$('shareBox').textContent=t;$('shareBox').style.display='block';$('copied').textContent='Copy it from the box below.'}});
}
