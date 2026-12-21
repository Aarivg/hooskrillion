/* Night scene: stars, colonnades, portico columns and the climbing owl (700 pts = top of the 77 ft dome). */
{const g=$('stars'),r=rng(7);let h='';for(let i=0;i<120;i++){const x=(r()*1440)|0,y=(r()*470)|0,s=r()<.15?3:2;h+=`<rect x="${x}" y="${y}" width="${s}" height="${s}" fill="#fff" class="${r()<.4?'tw':''}" style="animation-delay:${(r()*3).toFixed(2)}s"/>`}g.innerHTML=h;
 let c='';for(let x=10;x<500;x+=26)c+=`<rect x="${x}" y="602" width="9" height="118" fill="#efebe2"/>`;for(let x=944;x<1432;x+=26)c+=`<rect x="${x}" y="602" width="9" height="118" fill="#efebe2"/>`;$('cols').innerHTML=c;
 let pc='';for(let i=0;i<6;i++)pc+=`<rect x="${600+i*46}" y="536" width="18" height="164"/><rect x="${596+i*46}" y="532" width="26" height="8"/>`;$('pcols').innerHTML=pc;}
function owlAt(f){f=Math.max(0,Math.min(1,f));const V=360,A=265,L=f*(V+A);let x,y;
  if(L<20){x=940-L;y=746}else if(L<V){x=922;y=746-(L-20)*(346/(V-20))}else{const t=(L-V)/A*Math.PI/2;x=720+202*Math.cos(t);y=400-162*Math.sin(t)}
  $('owl').setAttribute('transform',`translate(${x.toFixed(1)},${y.toFixed(1)})`);}
function meter(pts){const f=Math.min(1,pts/700);owlAt(f);$('mfill').style.height=(f*100)+'%';$('mft').textContent=(f*77).toFixed(f>=1?0:1);$('mpts').textContent=pts}
