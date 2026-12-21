/* Wire up the static page and start. */
$('ladder').innerHTML=TIERS.slice(1).reverse().map(t=>`<div><b style="color:${t.c}">${t.n}</b><span>${t.p} pts</span></div>`).join('');
$('htpBtn').addEventListener('click',e=>{const r=$('rules'),o=r.hidden;r.hidden=!o;e.currentTarget.setAttribute('aria-expanded',o);e.currentTarget.textContent=(o?'▾':'▸')+' How to play'});
$('lbNum').textContent='#'+DAYNUM;
$('stamp').textContent=`Hooskrillion #${DAYNUM} · ${fmtDate}`;
$('nameIn').value=LS.get('hk:name')||'';
$('nameIn').addEventListener('input',()=>{$('nameErr').textContent=''});

$('startBtn').addEventListener('click',()=>begin(false));
$('nameIn').addEventListener('keydown',e=>{if(e.key==='Enter')begin(false)});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&$('ans')&&$('ans').style.display==='block'&&document.activeElement!==$('nextBtn')){e.preventDefault();next()}});
const prev=LS.get(SK);
if(prev&&prev.v===3&&prev.done){$('startBtn').firstChild.textContent='See today’s climb ';meter(prev.picks.reduce((t,x)=>t+TIERS[x.tier].p,0))}
else if(prev&&prev.v===3&&prev.picks&&prev.picks.length){$('startBtn').firstChild.textContent='Resume today’s climb '}
else owlAt(0);

renderHomeStreak();

// New day, new set: a page left open past midnight reloads into the new puzzle (never mid-climb).
setInterval(()=>{
  const playing=$('play')&&$('play').style.display==='block';
  if(dk(new Date())!==TODAY&&!playing)location.reload();
},60000);
