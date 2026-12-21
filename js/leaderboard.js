/* Shared daily leaderboard. One entry per signed-in person (db rule plays/{self});
 * every entry is re-scored from its saved answers before it shows, and the owner can remove entries. */
const TODAY_ORDER=pick7(hash('hoos'+TODAY));
const tierOf=(p,canon)=>{if(!canon)return 0;const e=p.list.find(x=>x.name===canon);return e?e.tier:-1};
function verify(doc){
  const x=doc.data();if(!x||x.d!==TODAY||x.uid!==doc.id||typeof x.score!=='number'||!x.a||typeof x.a!=='object')return null;
  const ids=TODAY_ORDER.map(i=>P[i].id);if(Object.keys(x.a).length!==7||!ids.every(id=>id in x.a))return null;
  let sum=0;for(const i of TODAY_ORDER){const p=P[i],c=x.a[p.id];if(typeof c!=='string')return null;const t=tierOf(p,c);if(t<0)return null;sum+=TIERS[t].p}
  return sum===x.score?{id:doc.id,name:SAFE.display(x.name),score:sum}:null;
}
let db=null,usr=null,uid=null,isOwner=false,todayDocs=[],dbReady=false,armed=null;
/* When this device can't post to the shared board, still show today's own climb so the player
 * sees their name and score, clearly marked as kept on this device. */
function renderLocalLB(note){
  const s=LS.get(SK),ol=$('lbList');ol.textContent='';
  if(s&&s.done&&s.d===TODAY){
    const li=document.createElement('li');li.className='me';
    const a=document.createElement('span');a.textContent='•';
    const b=document.createElement('span');b.className='nm';b.textContent=SAFE.display(s.name);
    const c=document.createElement('span');c.textContent=s.picks.reduce((t,x)=>t+TIERS[x.tier].p,0)+' pts';
    li.append(a,b,c);ol.append(li);
  }
  $('lbNote').textContent=note;
}
function renderLB(){
  const rows=todayDocs.map(verify).filter(Boolean).sort((a,b)=>b.score-a.score);
  const ol=$('lbList');ol.textContent='';
  let rank=0,prev=null;
  rows.slice(0,10).forEach((r,i)=>{if(r.score!==prev){rank=i+1;prev=r.score}
    const li=document.createElement('li');if(r.id===uid)li.className='me';
    const a=document.createElement('span');a.textContent=rank+'.';
    const b=document.createElement('span');b.className='nm';b.textContent=r.name;
    const c=document.createElement('span');c.textContent=r.score+' pts';
    li.append(a,b,c);
    if(isOwner&&db){const x=document.createElement('button');x.className='rm';x.type='button';x.textContent=armed===r.id?'Remove?':'×';x.setAttribute('aria-label','Remove '+r.name+' from the leaderboard');
      x.addEventListener('click',async()=>{if(armed!==r.id){armed=r.id;return renderLB()}armed=null;try{await db.doc('plays/'+r.id).delete()}catch(e){$('lbNote').textContent='Couldn’t remove that entry.'}});li.append(x)}
    ol.append(li)});
  $('lbNote').textContent=rows.length?`${rows.length} climber${rows.length>1?'s':''} today`:'No climbers yet today. Be the first.';
}
/* Firebase connection for hosts outside Claude: anonymous sign-in gives each browser a stable id,
 * and Firestore's compat API matches the calls this file already makes (collection, where,
 * onSnapshot, doc, get, set). The rules in firebase/firestore.rules allow one entry per id per day. */
const loadScript=src=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=no;document.head.append(s)});
async function connectFirebase(){
  try{
    const v='10.12.2',base=`https://www.gstatic.com/firebasejs/${v}/`;
    for(const f of ['firebase-app-compat.js','firebase-auth-compat.js','firebase-firestore-compat.js'])await loadScript(base+f);
    const app=firebase.apps.length?firebase.app():firebase.initializeApp(FIREBASE_CONFIG);
    const cred=await app.auth().signInAnonymously();
    uid=cred.user.uid;db=app.firestore();
  }catch(e){db=null;uid=null}
}
const ready=(async()=>{
  try{usr=await window.claude?.use?.('user')}catch(e){usr=null}
  if(usr){try{uid=await usr.id()}catch(e){uid=null}try{isOwner=!!(await usr.isOwner())}catch(e){}}
  try{db=await window.claude?.use?.('db')}catch(e){db=null}
  if(!db&&FIREBASE_CONFIG)await connectFirebase();
  if(!db){renderLocalLB('Your score is saved on this device. The shared leaderboard isn’t connected on this site yet.');return}
  const to=setTimeout(()=>{if(!dbReady)$('lbNote').textContent="Can't reach today's leaderboard yet…"},10000);
  try{
    db.collection('plays').where('d','==',TODAY).onSnapshot(s=>{todayDocs=s.docs;if(!s.metadata.fromCache){dbReady=true;clearTimeout(to)}renderLB()},
      e=>{clearTimeout(to);$('lbNote').textContent='Leaderboard unavailable right now.'});
  }catch(e){clearTimeout(to);$('lbNote').textContent='Leaderboard unavailable right now.'}
})();
