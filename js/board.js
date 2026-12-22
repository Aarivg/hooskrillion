/* Today's shared leaderboard, built and ranked by the server. Refreshes every 60 s while the tab is
 * visible, and right away when the player comes back to the tab. If a refresh fails, the last good
 * board stays on screen and it quietly retries a few seconds later. */
let boardOk=false,boardRetry=null,boardFails=0;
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
  clearTimeout(boardRetry);
  try{renderBoard(await API.get('board'));boardOk=true;boardFails=0}
  catch(e){
    boardFails++;
    // keep the last board up; only say something if there's nothing to show or it keeps failing
    if(!boardOk||boardFails>=3)$('lbNote').textContent=boardOk?'Reconnecting…':'Loading today’s climbers…';
    boardRetry=setTimeout(refreshBoard,Math.min(30000,3000*boardFails));
  }
}
setInterval(()=>{if(!document.hidden)refreshBoard()},60000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshBoard()});
