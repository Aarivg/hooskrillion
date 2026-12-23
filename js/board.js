/* Leaderboards, built and ranked by the server: today's board for everyone, plus private group boards
 * (a hall, a club, a group chat) that anyone can start and share with a join link. Refreshes every 60 s
 * while the tab is visible, and right away when the player comes back. If a refresh fails, the last
 * good board stays on screen and it quietly retries a few seconds later. */
let boardOk=false,boardRetry=null,boardFails=0,GROUPS_MINE=[],curGroup=LS.get('hk:group')||null,panelOpen=false;
const groupSay=c=>({name:'',bad_code:'That code doesn’t look right. Codes are 6 letters and numbers.',no_group:'No group has that code.',
  too_many_groups:'You’re in as many groups as one browser can join. Leave one first.',full:'That group is full.',slow:'Too many tries from your network. Wait a minute.',
  blocked:'This browser can’t join groups.',offline:'Can’t reach the server. Try again.'})[c]||'Something went wrong. Try again.';
const inviteUrl=code=>`${location.origin}/g/${code}`;

function renderTabs(){
  const t=$('lbTabs');t.textContent='';
  const tab=(label,code,cls)=>{const b=document.createElement('button');b.type='button';b.className='tab'+(cls?' '+cls:'');b.textContent=label;
    const on=code==='+'?panelOpen:!panelOpen&&code===curGroup;b.setAttribute('aria-pressed',on);if(on)b.classList.add('on');
    b.addEventListener('click',()=>{if(code==='+'){panelOpen=!panelOpen}else{panelOpen=false;curGroup=code;LS.set('hk:group',code)}renderTabs();refreshBoard()});t.append(b)};
  tab('Everyone',null);
  for(const g of GROUPS_MINE)tab(g.name,g.code);
  tab(GROUPS_MINE.length?'+':'+ Start a group','+','add');
  $('grpPanel').hidden=!panelOpen;
  $('lbList').hidden=panelOpen;$('lbNote').hidden=panelOpen;
  const g=GROUPS_MINE.find(x=>x.code===curGroup);
  $('grpTools').hidden=panelOpen||!g;
  if(g)$('grpCode').textContent=g.code;
}
function renderBoard(b){
  $('lbNum').textContent='#'+b.num;
  const ol=$('lbList');ol.textContent='';
  for(const r of b.rows){
    const li=document.createElement('li');if(r.me)li.className='me';
    const a=document.createElement('span');a.textContent=r.rank+'.';
    const n=document.createElement('span');n.className='nm';n.textContent=r.name;
    const c=document.createElement('span');c.textContent=r.score+' pts';
    li.append(a,n,c);ol.append(li);
  }
  if(b.code)$('lbNote').textContent=b.count?`${b.count} of ${b.members} member${b.members>1?'s':''} climbed today`:`No one in ${b.name} has climbed today. Be the first.`;
  else $('lbNote').textContent=b.count?`${b.count} climber${b.count>1?'s':''} today`:'No climbers yet today. Be the first.';
}
async function loadGroups(){
  try{const r=await API.get('groups');GROUPS_MINE=r.groups||[]}catch(e){}
  if(curGroup&&!GROUPS_MINE.some(g=>g.code===curGroup)){curGroup=null;LS.set('hk:group',null)}
  renderTabs();
}
async function refreshBoard(){
  clearTimeout(boardRetry);
  if(panelOpen)return;
  try{renderBoard(await API.get(curGroup?'group?code='+curGroup:'board'));boardOk=true;boardFails=0}
  catch(e){
    if(e.code==='not_member'||e.code==='no_group'){curGroup=null;LS.set('hk:group',null);await loadGroups();return refreshBoard()}
    boardFails++;
    // keep the last board up; only say something if there's nothing to show or it keeps failing
    if(!boardOk||boardFails>=3)$('lbNote').textContent=boardOk?'Reconnecting…':'Loading today’s climbers…';
    boardRetry=setTimeout(refreshBoard,Math.min(30000,3000*boardFails));
  }
}
function showGroup(r){GROUPS_MINE=r.groups||GROUPS_MINE;curGroup=r.code;LS.set('hk:group',r.code);panelOpen=false;renderTabs();refreshBoard()}
async function joinGroup(code,msgEl){
  try{const r=await API.post('group/join',{code});showGroup(r);track('group-join','Joined a group');return true}
  catch(e){if(msgEl)msgEl.textContent=groupSay(e.code);return false}
}
async function shareInvite(){
  const g=GROUPS_MINE.find(x=>x.code===curGroup);if(!g)return;
  const text=`Join “${g.name}” on HOOSKRILLION, the daily UVA trivia climb. Code ${g.code}`,url=inviteUrl(g.code);
  if(canShare){try{await navigator.share({text,url});return}catch(e){if(e&&e.name==='AbortError')return}}
  try{await navigator.clipboard.writeText(`${text}\n${url}`);$('grpMsg').textContent='Invite link copied. Paste it in the group chat.'}
  catch(e){$('grpMsg').textContent=url}
}
function wireGroups(){
  $('grpNew').addEventListener('submit',async e=>{e.preventDefault();const m=$('grpNewMsg'),b=$('grpNew').querySelector('button');
    const chk=SAFE.check($('grpName').value);
    if(!chk.ok){m.textContent=chk.why;return}if(!chk.name){m.textContent='Give your group a name.';return}
    b.disabled=true;
    try{const r=await API.post('group/create',{name:chk.name});$('grpName').value='';m.textContent='';showGroup(r);track('group-create','Started a group');
      $('grpMsg').textContent='Group started. Send the invite link so people can join.';setTimeout(()=>{$('grpMsg').textContent=''},10000)}
    catch(err){m.textContent=err.code==='name'&&err.data?err.data.why:groupSay(err.code)}
    finally{b.disabled=false}});
  $('grpJoin').addEventListener('submit',async e=>{e.preventDefault();const m=$('grpJoinMsg'),v=$('grpJoinCode').value.trim();
    if(!/^[A-Za-z2-9]{6}$/.test(v)){m.textContent=groupSay('bad_code');return}
    if(await joinGroup(v,m)){$('grpJoinCode').value='';m.textContent=''}});
  $('grpInvite').addEventListener('click',shareInvite);
  $('grpLeave').addEventListener('click',async()=>{
    const g=GROUPS_MINE.find(x=>x.code===curGroup);if(!g)return;
    if($('grpLeave').dataset.sure!=='1'){$('grpLeave').dataset.sure='1';$('grpLeave').textContent='Tap again to leave';setTimeout(()=>{$('grpLeave').dataset.sure='';$('grpLeave').textContent='Leave'},4000);return}
    try{const r=await API.post('group/leave',{code:g.code});GROUPS_MINE=r.groups||[];curGroup=null;LS.set('hk:group',null);$('grpMsg').textContent='';renderTabs();refreshBoard()}
    catch(e){$('grpMsg').textContent=groupSay(e.code)}});
}
/* a join link (/?g=CODE) shows a small invite card above the name box */
async function checkInvite(){
  const code=new URLSearchParams(location.search).get('g');
  if(!code)return;
  history.replaceState(null,'',location.pathname);
  if(!/^[A-Za-z2-9]{6}$/.test(code))return;
  try{
    const g=await API.get('group?peek=1&code='+encodeURIComponent(code));
    if(g.member){showGroup({code:g.code});return}
    const box=$('invite');box.textContent='';
    const p=document.createElement('p');p.textContent=`You’re invited to “${g.name}” · ${g.members} member${g.members>1?'s':''}`;
    const s=document.createElement('p');s.className='hint';s.textContent='Join to see how you stack up against them every day.';
    const msg=document.createElement('p');msg.className='sugmsg';
    const yes=document.createElement('button');yes.className='mini px';yes.textContent='Join group';
    const no=document.createElement('button');no.className='mini px';no.textContent='No thanks';
    yes.addEventListener('click',async()=>{yes.disabled=true;if(await joinGroup(g.code,msg))box.hidden=true;yes.disabled=false});
    no.addEventListener('click',()=>{box.hidden=true});
    const row=document.createElement('div');row.className='irow';row.append(yes,no);
    box.append(p,s,row,msg);box.hidden=false;
  }catch(e){}
}
setInterval(()=>{if(!document.hidden)refreshBoard()},60000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshBoard()});
