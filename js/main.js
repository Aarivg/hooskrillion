/* Wire up the static page and start. */
$('ladder').innerHTML=TIERS.slice(1).reverse().map(t=>`<div><b style="color:${t.c}">${t.n}</b><span>${t.p} pts</span></div>`).join('');
$('htpBtn').addEventListener('click',e=>{const r=$('rules'),o=r.hidden;r.hidden=!o;e.currentTarget.setAttribute('aria-expanded',o);e.currentTarget.textContent=(o?'▾':'▸')+' How to play'});
$('nameIn').value=LS.get('hk:name')||'';
$('nameIn').addEventListener('input',()=>{$('nameErr').textContent='';$('nameErr').className=''});
$('startBtn').addEventListener('click',begin);
$('nameIn').addEventListener('keydown',e=>{if(e.key==='Enter')begin()});
document.addEventListener('keydown',e=>{
  if(e.key!=='Enter')return;
  if($('prac')&&$('prac').style.display==='block'){if($('xans')&&$('xans').style.display==='block'&&document.activeElement!==$('xNext')){e.preventDefault();pracNext()}return}
  if($('ans')&&$('ans').style.display==='block'&&document.activeElement!==$('nextBtn')){e.preventDefault();next()}});
$('pracBtn').addEventListener('click',pracOpen);
$('moveForm').addEventListener('submit',claimMove);
wireGroups();
owlAt(0);
$('startBtn').disabled=true;
(async function boot(){
  try{setView(await API.get('state'));home();$('startBtn').disabled=false}
  catch(e){$('nameErr').textContent=say(e.code);setTimeout(boot,4000)}
})();
loadGroups().then(refreshBoard);
checkInvite();
loadRecap();

// New day, new set: a page left open past midnight (Charlottesville time) reloads into the new puzzle, never mid-prompt.
setInterval(()=>{
  const playing=$('play')&&$('play').style.display==='block'&&V&&V.prompt;
  if(dayEndsAt&&Date.now()>dayEndsAt+2000&&!playing)location.reload();
},60000);
