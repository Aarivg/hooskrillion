/* Practice: replay a past day's seven prompts on a 25-second clock. The server checks each answer the
 * same way as a real climb but saves nothing: no score on any leaderboard, no effect on the streak. */
let PR=null,prTimer=null,prBusy=false,prCool=0;
function pracOpen(){mount('tplPrac','prac');wirePrac();show('prac');pracList();window.scrollTo({top:0,behavior:'smooth'})}
function pracShow(part){for(const id of ['xList','xPlay','xDone'])$(id).hidden=id!==part}
async function pracList(){
  pracShow('xList');clearInterval(prTimer);
  const box=$('xDays');box.textContent='Loading past climbs…';
  try{
    const r=await API.get('practice');box.textContent='';
    if(!r.days.length){box.textContent='No past climbs yet. Come back tomorrow.';return}
    for(const d of r.days){
      const b=document.createElement('button');b.type='button';b.className='day';
      const n=document.createElement('b');n.className='px';n.textContent='#'+d.num;
      const t=document.createElement('span');t.textContent=fmtDay(d.day);
      b.append(n,t);
      const best=LS.get('hk:prac:'+d.day);if(typeof best==='number'){const s=document.createElement('span');s.className='best';s.textContent='Best '+best;b.append(s)}
      b.addEventListener('click',()=>pracStart(d.day));box.append(b);
    }
  }catch(e){box.textContent=say(e.code)}
}
async function pracStart(day){
  if(prBusy)return;prBusy=true;
  try{const r=await API.get('practice?day='+day);PR={...r,i:0,picks:[],score:0};meter(0);pracShow('xPlay');pracAsk()}
  catch(e){$('xDays').textContent=say(e.code)}
  finally{prBusy=false}
}
function pracDots(){const d=$('xdots');d.textContent='';for(let k=0;k<7;k++){const x=PR.picks[k],el=document.createElement('i');if(k===PR.picks.length&&k<7)el.className='on';if(x)el.style.background=TIERS[x.tier].c;d.append(el)}}
function pracAsk(){
  $('xnum').textContent=`Prompt ${PR.i+1} of 7 · #${PR.num}`;pracDots();
  $('xq').textContent=PR.prompts[PR.i];
  $('xans').style.display='none';$('xf').style.display='flex';$('xrej').textContent='';$('xbar').style.visibility='visible';
  const inp=$('xIn');inp.value='';inp.disabled=false;$('xSub').disabled=false;inp.focus();
  const endAt=Date.now()+25000,full=25000;let fired=false;
  clearInterval(prTimer);$('xfill').className='';
  const tick=()=>{const ms=Math.max(0,endAt-Date.now());$('xclock').textContent=Math.ceil(ms/1000);$('xfill').style.width=(ms/full*100)+'%';
    $('xringF').style.strokeDashoffset=(119.4*(1-ms/full)).toFixed(1);$('xringF').classList.toggle('low',ms<6000);if(ms<6000)$('xfill').className='low';
    if(!ms&&!fired){fired=true;clearInterval(prTimer);pracReveal({canon:'',tier:0,how:'miss',raw:''})}};
  tick();prTimer=setInterval(tick,100);
}
function pracReject(msg){const r=$('xrej');r.textContent=msg;r.classList.remove('shake');void r.offsetWidth;r.classList.add('shake');$('xIn').select()}
async function pracSubmit(){
  if(!PR||prBusy||Date.now()<prCool||$('xIn').disabled)return;
  const guess=SAFE.clean($('xIn').value).slice(0,60);if(!guess)return;
  prBusy=true;$('xSub').disabled=true;const i=PR.i;
  try{
    const r=await API.post('practice',{day:PR.day,i,guess});
    if(PR.i!==i||PR.picks.length>i)return;            // the clock ran out while this was in flight
    if(r.ok){clearInterval(prTimer);pracReveal(r.pick);return}
    prCool=Date.now()+700;
    if(r.why!=='empty')pracReject(r.why==='amb'?`“${r.raw}” could be more than one answer. Be more specific.`:`“${r.raw}” isn’t on that day’s list. Try again.`);
  }catch(e){pracReject(say(e.code))}
  finally{prBusy=false;if($('xSub'))$('xSub').disabled=false}
}
function pracReveal(x){
  clearInterval(prTimer);
  PR.picks.push(x);PR.score+=TIERS[x.tier].p;meter(PR.score);pracDots();
  $('xIn').disabled=true;$('xf').style.display='none';$('xrej').textContent='';$('xbar').style.visibility='hidden';
  const T=TIERS[x.tier];const b=$('xbadge');b.textContent=T.n;b.style.setProperty('--tc',T.c);
  $('xpts').textContent='';{const s=document.createElement('b');s.textContent=`+${T.p} PTS`;s.style.color=T.c;$('xpts').append(s,' · practice')}
  $('xcanon').textContent=x.canon?`“${x.canon}”`:'No answer';
  $('xtyped').textContent=x.how==='fuzzy'||x.how==='partial'?`Autocorrected from “${x.raw}”`:'';
  $('xwhy').textContent=T.t;
  $('xNext').textContent=PR.picks.length===7?'See your practice climb ▲':'Next ▲';
  $('xans').style.display='block';$('xNext').focus();
}
function pracNext(){if(!PR)return;if(PR.picks.length>=7)return pracFinish();PR.i++;pracAsk()}
function pracFinish(){
  pracShow('xDone');
  const best=LS.get('hk:prac:'+PR.day);if(typeof best!=='number'||PR.score>best)LS.set('hk:prac:'+PR.day,PR.score);
  $('xTitle').textContent=`Practice · Hooskrillion #${PR.num} · ${fmtDay(PR.day)}`;
  $('xTotal').textContent=PR.score+' pts';
  $('xFt').textContent=`Your Hoo would have climbed ${(Math.min(1,PR.score/700)*77).toFixed(1)} of 77 ft. Practice climbs aren’t scored.`;
  const ul=$('xRes');ul.textContent='';
  PR.picks.forEach((x,i)=>{const T=TIERS[x.tier];
    const li=document.createElement('li');const det=document.createElement('details');const sm=document.createElement('summary');
    const sw=document.createElement('span');sw.className='sw';sw.style.background=T.c;
    const mid=document.createElement('span');const q=document.createElement('span');q.className='qq';q.textContent=PR.key[i].q;mid.append(q,x.canon||'No answer');
    const pt=document.createElement('span');pt.className='px';pt.style.color=T.c;pt.textContent=T.p;
    sm.append(sw,mid,pt);det.append(sm,answerKey(PR.key[i],x.canon,i,()=>0));li.append(det);ul.append(li)});
  track('practice-finish','Finished a practice climb');
}
function pracExit(){
  clearInterval(prTimer);PR=null;
  if(V&&(V.status==='done'||V.status==='play'))meter(V.score);else{meter(0);owlAt(0)}
  if(V&&V.status==='done')return finish();
  show('home');
}
function wirePrac(){
  if($('prac').dataset.w)return;$('prac').dataset.w=1;
  $('xf').addEventListener('submit',e=>{e.preventDefault();pracSubmit()});
  $('xNext').addEventListener('click',pracNext);
  $('xExit').addEventListener('click',pracExit);
  $('xAgain').addEventListener('click',pracList);
}
