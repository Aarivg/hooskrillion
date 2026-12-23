/* Game screens. The server holds the answers, the clock and the score; this file shows what the
 * server says and sends what the player types. Nothing here can change a score. */
const main=$('main');
let V=null,timer=null,busy=false,cool=0,dayEndsAt=0,nextTimer=null,nudged=false;
function show(id){for(const el of main.children)el.style.display=el.id===id?'block':'none'}
function mount(tpl,id){if(!$(id))main.append($(tpl).content.cloneNode(true))}
const fmtDay=d=>{const[y,m,dd]=d.split('-').map(Number);return new Date(y,m-1,dd).toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'})};
const say=c=>({slow:'Too many tries from your network right now. Wait a minute, then try again.',
  blocked:'This browser can’t start a climb.',pow:'Couldn’t check your browser. Try again.',
  offline:'Can’t reach the server. Check your connection and try again.'})[c]||'Something went wrong. Try again.';
function setView(v){V=v;if(v&&typeof v.nextIn==='number')dayEndsAt=Date.now()+v.nextIn}

/* ---------- home ---------- */
/* yesterday at a glance: top climbers, then its hidden gems behind a tap */
async function loadRecap(){
  try{
    const r=await API.get('recap');if(!r||!r.climbers||r.num<1)return;
    const el=$('recap');el.textContent='';
    const h=document.createElement('p');h.className='rh';h.textContent=`Yesterday · #${r.num} · ${r.climbers} climber${r.climbers>1?'s':''}`;
    const top=document.createElement('div');top.className='rtop';
    r.top.forEach((t,i)=>{const s=document.createElement('span');s.textContent=`${['🥇','🥈','🥉'][i]} ${t.name} · ${t.score}`;top.append(s)});
    const d=document.createElement('details');const s=document.createElement('summary');s.textContent='Yesterday’s hidden gems';
    const ul=document.createElement('ul');
    r.gems.forEach(x=>{const li=document.createElement('li');const b=document.createElement('b');b.textContent=x.gem;const q=document.createElement('span');q.textContent=x.q;li.append(b,q);ul.append(li)});
    d.append(s,ul);el.append(h,top,d);el.hidden=false;
  }catch(e){}
}
function home(){
  $('lbNum').textContent='#'+V.num;
  $('stamp').textContent=`Climb #${V.num} · Streak ${V.stats.streak}`;
  const st=V.stats,sn=$('streakNote');
  // a streak that today's climb would extend gets a nudge; a finished day shows where things stand
  if(st.streak&&V.status!=='done')sn.textContent=`🔥 ${st.streak}-day streak. Climb today to keep it going.`;
  else if(st.played)sn.textContent=`${st.played} climb${st.played>1?'s':''} · best ${st.top} pts · ${st.gems} hidden gem${st.gems===1?'':'s'} found`;
  else sn.textContent='';
  const b=$('startBtn');
  if(V.status==='done'){b.textContent='▲ See today’s climb ▲';meter(V.score)}
  else if(V.status==='play'){b.textContent='▲ Resume climb ▲';meter(V.score)}
  else{b.textContent='▲ Begin climb ▲';owlAt(0)}
  if(V.name)$('nameIn').value=V.name;
  $('nameIn').disabled=V.status!=='new';
}
async function begin(){
  if(busy||!V)return;
  const chk=SAFE.check($('nameIn').value);
  if(!chk.ok){$('nameErr').className='';$('nameErr').textContent=chk.why;$('nameIn').focus();return}
  // a blank name gets one friendly nudge: named climbers make the board worth checking
  if(V.status==='new'&&!chk.name&&!nudged){nudged=true;$('nameErr').className='nudge';$('nameErr').textContent='Add a name to claim your spot on the leaderboard, or tap Begin again to climb as Anonymous Hoo.';$('nameIn').focus();return}
  LS.set('hk:name',chk.name);
  busy=true;const btn=$('startBtn'),label=btn.textContent;btn.disabled=true;$('nameErr').textContent='';
  try{
    if(V.status==='new'){
      btn.textContent='Warming up…';
      const ch=await API.post('challenge');
      const nonce=await POW.solve(ch.salt,ch.bits);
      setView(await API.post('start',{name:chk.name,ch:ch.id,nonce}));
      if(V.status==='play'&&!V.picks.length){track('climb-start','Started today’s climb');track(V.stats.played?'player-returning':'player-new',V.stats.played?'Returning player':'First-time player')}
    }else setView(await API.get('state'));
    route();
  }catch(e){$('nameErr').textContent=e.code==='name'&&e.data?e.data.why:say(e.code)}
  finally{busy=false;btn.disabled=false;if(btn.textContent==='Warming up…')btn.textContent=label}
}
function route(){
  if(V.status==='done')return finish();
  if(V.status!=='play')return home();
  mount('tplPlay','play');wirePlay();show('play');meter(V.score);
  if(V.prompt)return ask();
  if(!V.picks.length)return nextPrompt();
  reveal(V.picks[V.picks.length-1]);     // between prompts after a reload: show the last answer again
}
async function resync(){try{setView(await API.get('state'));route()}catch(e){setTimeout(resync,2000)}}

/* ---------- a prompt ---------- */
function wirePlay(){
  if($('play').dataset.w)return;$('play').dataset.w=1;
  $('af').addEventListener('submit',e=>{e.preventDefault();submit(false)});
  $('nextBtn').addEventListener('click',next);
}
function dots(){
  const d=$('dots');d.textContent='';
  for(let k=0;k<7;k++){const x=V.picks[k],el=document.createElement('i');if(k===V.picks.length&&V.status==='play')el.className='on';if(x)el.style.background=TIERS[x.tier].c;d.append(el)}
}
function ask(){
  const i=V.i,P0=V.prompt;
  $('pnum').textContent=`Prompt ${i+1} of 7`;dots();
  $('q').textContent=P0.q;
  $('ans').style.display='none';$('af').style.display='flex';$('rej').textContent='';$('tbar').style.visibility='visible';
  const inp=$('ansIn');inp.value='';inp.disabled=false;$('subBtn').disabled=false;inp.focus();
  const endAt=Date.now()+P0.left,full=P0.clock||25000;let fired=false;
  $('tfill').className='';clearInterval(timer);
  const tick=()=>{const ms=Math.max(0,endAt-Date.now());$('clock').textContent=Math.ceil(ms/1000);$('tfill').style.width=(ms/full*100)+'%';
    $('ringF').style.strokeDashoffset=(119.4*(1-ms/full)).toFixed(1);$('ringF').classList.toggle('low',ms<6000);if(ms<6000)$('tfill').className='low';
    if(!ms&&!fired){fired=true;clearInterval(timer);submit(true)}};
  tick();timer=setInterval(tick,100);
}
function reject(msg){const r=$('rej');r.textContent=msg;r.classList.remove('shake');void r.offsetWidth;r.classList.add('shake');$('ansIn').select()}
async function submit(final){
  if(!V||V.status!=='play'||!V.prompt)return;
  if(!final&&(busy||Date.now()<cool))return;
  const i=V.i,guess=SAFE.clean($('ansIn').value).slice(0,60);
  if(!final&&!guess)return;
  busy=true;$('subBtn').disabled=true;
  if(final)$('ansIn').disabled=true;
  try{
    const r=await API.post('answer',{i,guess,final});
    if(r.ok||r.why==='stale'){clearInterval(timer);setView(r.view);const x=V.picks[i];if(x)reveal(x);else route();return}
    if(r.why==='cool')return;
    cool=Date.now()+700;
    if(r.why!=='empty')reject(r.why==='amb'?`“${r.raw}” could be more than one answer. Be more specific.`:`“${r.raw}” isn’t on today’s list. Try again.`);
  }catch(e){if(final)setTimeout(resync,800);else reject(say(e.code))}
  finally{busy=false;if($('subBtn')&&V.prompt)$('subBtn').disabled=false}
}
function reveal(x){
  clearInterval(timer);dots();meter(V.score);
  $('ansIn').disabled=true;$('subBtn').disabled=true;
  $('af').style.display='none';$('rej').textContent='';$('tbar').style.visibility='hidden';
  const T=TIERS[x.tier];const b=$('badge');b.textContent=T.n;b.style.setProperty('--tc',T.c);
  $('ptsBig').textContent='';{const s=document.createElement('b');s.textContent=`+${T.p} PTS`;s.style.color=T.c;$('ptsBig').append(s,` · climb ${(T.p/700*77).toFixed(1)} ft`)}
  $('canon').textContent=x.canon?`“${x.canon}”`:'No answer';
  $('typed').textContent=x.how==='fuzzy'||x.how==='partial'?`Autocorrected from “${x.raw}”`:'';
  $('why').textContent=T.t;
  $('nextBtn').textContent=V.status==='done'?'See your climb ▲':'Climb ▲';
  $('ans').style.display='block';$('nextBtn').focus();
}
function next(){if(busy)return;if(V.status==='done')finish();else nextPrompt()}
async function nextPrompt(){
  busy=true;
  try{setView(await API.post('next',{i:V.i}));if(V.status==='play'&&V.prompt)ask();else if(V.status==='done')finish();else setTimeout(resync,1000)}
  catch(e){$('rej').textContent=say(e.code);setTimeout(resync,1500)}
  finally{busy=false}
}

/* ---------- results ---------- */
const pctOf=(i,name)=>V.climbers&&V.said&&V.said[i]&&V.said[i][name]?Math.max(1,Math.round(100*V.said[i][name]/V.climbers)):0;
function answerKey(k,mine,i,pct=pctOf){
  const wrap=document.createElement('div');wrap.className='key';
  for(const g of k.tiers){
    const row=document.createElement('div');row.className='krow';
    const h=document.createElement('span');h.className='kt';h.style.color=TIERS[g.t].c;h.textContent=TIERS[g.t].n+' · '+TIERS[g.t].p;
    const v=document.createElement('span');
    g.names.forEach((n,j)=>{if(j)v.append(' · ');if(n===mine){const m=document.createElement('mark');m.textContent=n;v.append(m)}else v.append(n);
      const p=pct(i,n);if(p){const s=document.createElement('span');s.className='kpct';s.textContent=p+'%';v.append(s)}});
    row.append(h,v);wrap.append(row);
  }
  return wrap;
}
function renderStats(s){
  const box=$('pStats');box.textContent='';
  [['Played',s.played],['Streak',s.streak],['Best streak',s.best],['Avg score',s.avg],['Best score',s.top],['Gems found',s.gems]].forEach(([l,v])=>{
    const d=document.createElement('div');const b=document.createElement('b');b.className='px';b.textContent=v;const sp=document.createElement('span');sp.textContent=l;d.append(b,sp);box.append(d)});
}
let finishedOnce=false;
function finish(){
  clearInterval(timer);
  if(!finishedOnce&&V.picks.length===7&&!sessionStorageSeen()){track('climb-finish','Finished today’s climb');const st=V.stats.streak;if([2,3,5,7,14,30,50,100].includes(st))track('streak-'+st,st+'-day streak')}
  finishedOnce=true;
  mount('tplDone','done');wireDone();show('done');meter(V.score);
  $('dTitle').textContent=`Hooskrillion #${V.num} · ${fmtDay(V.day)}`;
  $('dMode').textContent=V.rank?`#${V.rank} on today’s leaderboard`:'Not on today’s leaderboard';
  $('dTotal').textContent=V.score+' pts';
  $('dFt').textContent=`Your Hoo climbed ${(Math.min(1,V.score/700)*77).toFixed(1)} of 77 ft up the Rotunda.`;
  renderStats(V.stats);
  const ul=$('dList');ul.textContent='';
  V.picks.forEach((x,i)=>{const T=TIERS[x.tier];
    const li=document.createElement('li');const det=document.createElement('details');const sm=document.createElement('summary');
    const sw=document.createElement('span');sw.className='sw';sw.style.background=T.c;
    const mid=document.createElement('span');const q=document.createElement('span');q.className='qq';q.textContent=V.key[i].q;mid.append(q,x.canon||'No answer');
    if(x.canon){const p=pctOf(i,x.canon),s=document.createElement('span');s.className='pct';s.textContent=V.climbers<=1?'You’re the first to finish today':p+'% of today’s climbers said this';mid.append(s)}
    const pt=document.createElement('span');pt.className='px';pt.style.color=T.c;pt.textContent=T.p;
    sm.append(sw,mid,pt);det.append(sm,answerKey(V.key[i],x.canon,i),suggestForm(i));li.append(det);ul.append(li)});
  nextIn();clearInterval(nextTimer);nextTimer=setInterval(nextIn,30000);
  homeScreenTip();
  refreshBoard();
}

/* ---------- home screen + moving between browsers ---------- */
const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const isIOS=/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
let installEvt=null;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvt=e;if($('a2hs'))homeScreenTip()});
/* after a climb: suggest adding the game to the home screen, once, until dismissed */
function homeScreenTip(){
  const box=$('a2hs');if(!box)return;
  box.hidden=standalone||LS.get('hk:a2hs-x')||!(isIOS||installEvt);
  if(box.hidden)return;
  $('a2hsIOS').hidden=!isIOS;$('a2hsBtn').hidden=isIOS||!installEvt;
}
async function getMoveCode(out){
  out.textContent='Getting a code…';
  try{const r=await API.post('transfer');out.textContent='';
    const b=document.createElement('b');b.className='px code';b.textContent=r.code;
    out.append(b,` Works once, for ${r.minutes} minutes. On the other device, open HOOSKRILLION and enter it under “Have a transfer code?”.`)}
  catch(e){out.textContent=e.code==='nothing_yet'?'Play a climb first, then you’ll have something to move.':say(e.code)}
}
async function claimMove(e){
  e.preventDefault();const m=$('moveMsg'),v=$('moveCode').value;
  if(v.replace(/[^A-Za-z2-9]/g,'').length!==8){m.textContent='Codes look like ABCD-2345.';return}
  try{await API.post('transfer/claim',{code:v});m.textContent='Moved. Loading your climbs…';setTimeout(()=>location.reload(),600)}
  catch(err){m.textContent=err.code==='no_code'?'That code didn’t work. Codes work once, for 15 minutes.':say(err.code)}
}
/* "Missing an answer?" under each prompt's answer key; reports go to the owner for review */
function suggestForm(i){
  const f=document.createElement('form');f.className='sug';
  const inp=document.createElement('input');inp.className='in';inp.maxLength=60;inp.placeholder='Missing an answer? Suggest it';inp.setAttribute('aria-label','Suggest a missing answer');
  const b=document.createElement('button');b.className='mini px';b.textContent='Send';
  const msg=document.createElement('span');msg.className='sugmsg';msg.setAttribute('role','status');
  f.addEventListener('submit',async e=>{
    e.preventDefault();const t=SAFE.clean(inp.value).slice(0,60);if(t.length<2)return;
    b.disabled=true;
    try{const r=await API.post('suggest',{i,text:t});
      if(r.ok){msg.textContent='Thanks! Sent for review.';inp.value=''}
      else if(r.why==='listed')msg.textContent=`That one already counts, as “${r.canon}”.`}
    catch(err){msg.textContent=err.code==='slow'?'That’s plenty of suggestions for today. Thanks!':'Couldn’t send that. Try again.'}
    finally{b.disabled=false}
  });
  f.append(inp,b,msg);return f;
}
/* count a finish once per browser per day, even across reloads */
function sessionStorageSeen(){const k='hk:fin:'+V.day;const seen=LS.get(k);if(!seen)LS.set(k,1);return!!seen}
function nextIn(){
  const ms=Math.max(0,dayEndsAt-Date.now()),h=Math.floor(ms/36e5),min=Math.ceil(ms%36e5/6e4);
  $('nextGame').textContent=`Next climb in ${h?h+'h ':''}${min===60?59:min}m. One set of 7 prompts a day.`;
}
/* the link in a shared result opens a page whose preview shows the day and score (see server pages()) */
function shareText(){
  return `HOOSKRILLION #${V.num} · ${V.score} pts\n${V.picks.map(x=>TIERS[x.tier].sq).join('')}\n${(Math.min(1,V.score/700)*77).toFixed(1)} of 77 ft up the Rotunda\n${location.origin}/s/${V.num}-${V.picks.map(x=>x.tier).join('')}`;
}
const canShare=!!navigator.share&&matchMedia('(pointer:coarse)').matches;
function wireDone(){
  if($('done').dataset.w)return;$('done').dataset.w=1;
  $('dPrac').addEventListener('click',pracOpen);
  $('a2hsX').addEventListener('click',()=>{LS.set('hk:a2hs-x',1);$('a2hs').hidden=true});
  $('a2hsCode').addEventListener('click',()=>getMoveCode($('a2hsOut')));
  $('a2hsBtn').addEventListener('click',async()=>{if(!installEvt)return;installEvt.prompt();try{await installEvt.userChoice}catch(e){}installEvt=null;$('a2hs').hidden=true});
  $('moveGet').addEventListener('click',()=>getMoveCode($('moveOut')));
  if(canShare)$('shareBtn').textContent='Share result';
  $('shareBtn').addEventListener('click',async()=>{const t=shareText();
    // phones get the share sheet (Messages, Instagram, group chats); everyone else copies
    if(canShare){try{await navigator.share({text:t});return}catch(e){if(e&&e.name==='AbortError')return}}
    try{await navigator.clipboard.writeText(t);$('copied').textContent='Copied. Send it to the group chat.';$('shareBox').style.display='none'}catch(e){$('shareBox').textContent=t;$('shareBox').style.display='block';$('copied').textContent='Copy it from the box below.'}});
}
