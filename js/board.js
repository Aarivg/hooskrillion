/* Today's shared leaderboard, built and ranked by the server. Refreshes every 60 s while the tab is
 * visible, and right away when the player comes back to the tab. */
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
  $('lbNote').textContent=b.count?`${b.count} climber${b.count>1?'s':''} today`:'No climbers yet today. Be the first.';
}
async function refreshBoard(){
  try{renderBoard(await API.get('board'))}
  catch(e){$('lbNote').textContent=e.code==='offline'?'Can’t reach today’s leaderboard.':'Leaderboard unavailable right now.'}
}
setInterval(()=>{if(!document.hidden)refreshBoard()},60000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshBoard()});
