/* Night scene as true pixel art: drawn once at 640x400 on a canvas, then scaled up with crisp pixels.
 * The Rotunda and Lawn at night, dithered sky and dome shading, lit windows, lamps, and the owl that
 * climbs the drum and dome as points come in (700 pts = top of the 77 ft dome). */
const SCN={f:0,shown:0};
{
  const cv=$('scene'),ctx=cv.getContext('2d'),bg=document.createElement('canvas'),g=bg.getContext('2d');
  // whole-number scale so every art pixel is the same size on screen; the scene widens to fill
  let W=640,H=400,S=2,OX=0,OY=0;
  const cx=320,dr=76,dh=58;                                           // Rotunda center and dome radii on the 640x400 frame
  const build=()=>{
  const vw=innerWidth,vh=innerHeight;S=Math.max(1,Math.floor(vh/360));
  W=Math.ceil(vw/S);H=Math.ceil(vh/S);bg.width=cv.width=W;bg.height=cv.height=H;
  cv.style.width=W*S+'px';cv.style.height=H*S+'px';
  OX=Math.round(W/2)-320;OY=H-400;
  const r=rng(1819);
  const B=[[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]];           // 4x4 ordered dither
  const dith=(x,y,t)=>t*16>B[y&3][x&3]+.5;
  // draw into a raw pixel buffer (fast on phones), then blit once
  const img=g.createImageData(W,H),buf=new Uint32Array(img.data.buffer),CC={};
  const col=c=>CC[c]??(CC[c]=(255<<24|parseInt(c.slice(5,7),16)<<16|parseInt(c.slice(3,5),16)<<8|parseInt(c.slice(1,3),16))>>>0);
  let dx=0,dy=0;                                                      // offset for parts laid out on the 640x400 frame
  const P=(x,y,c)=>{x=(x+dx)|0;y=(y+dy)|0;if(x>=0&&y>=0&&x<W&&y<H)buf[y*W+x]=col(c)};
  const R=(x,y,w,h,c)=>{x=(x+dx)|0;y=(y+dy)|0;w|=0;h|=0;const v=col(c);for(let j=Math.max(0,y);j<Math.min(H,y+h);j++)for(let i=Math.max(0,x);i<Math.min(W,x+w);i++)buf[j*W+i]=v};
  // dithered blend between palette steps: t in [0,1] across the palette
  const ramp=(pal,t,x,y)=>{t=Math.max(0,Math.min(.9999,t))*(pal.length-1);const i=t|0;return pal[dith(x,y,t-i)?i+1:i]};

  /* sky */
  const sky=['#050a1c','#08102a','#0c1636','#111d44','#172552','#1e2e60','#28396c'];
  const hz=300+OY;for(let y=0;y<hz;y++)for(let x=0;x<W;x++)P(x,y,ramp(sky,Math.max(0,(y-OY*.4)/(hz-OY*.4)),x,y));
  /* stars (some twinkle later) */
  SCN.stars=[];
  for(let i=0;i<(W*(230+OY))/870;i++){const x=(r()*W)|0,y=(r()*(230+OY))|0,b=r();
    if(b>.93){P(x,y,'#fff');P(x-1,y,'#8fa0d0');P(x+1,y,'#8fa0d0');P(x,y-1,'#8fa0d0');P(x,y+1,'#8fa0d0')}
    else P(x,y,b>.6?'#e9ecff':'#7d8bc0');
    if(b>.55&&b<=.93)SCN.stars.push([x,y,r()*6.28])}
  /* moon with dithered halo, terminator and craters */
  const narrow=W<360,mx=narrow?W-12:Math.min(W-40,Math.round(W/2)+228),my=narrow?12:Math.max(22,OY+58);
  for(let y=-34;y<=34;y++)for(let x=-34;x<=34;x++){const d=Math.hypot(x,y);if(d>18&&d<34&&dith(mx+x,my+y,(1-(d-18)/16)*.5))P(mx+x,my+y,'#2c3c74')}
  for(let y=-15;y<=15;y++)for(let x=-15;x<=15;x++){const d=Math.hypot(x,y);if(d<=15.2){
    const lit=(x+15)/30;P(mx+x,my+y,dith(mx+x,my+y,lit*1.4-.2)?'#f4efd8':'#d9d2b4')}}
  [[-5,-4,3],[4,3,2],[6,-6,1.5],[-3,6,1.5],[-8,2,1]].forEach(([cx,cy,cr])=>{for(let y=-3;y<=3;y++)for(let x=-3;x<=3;x++)if(Math.hypot(x,y)<=cr)P(mx+cx+x,my+cy+y,'#c9c1a2')});

  /* Blue Ridge: two dithered ridgelines */
  const ridge=(base,amp,seed,c1,c2)=>{const rr=rng(seed);let h=base;const hs=[];for(let x=0;x<W;x++){h+=(rr()-.5)*amp;h=Math.max(base-28,Math.min(base+10,h));hs.push(h)}
    for(let x=0;x<W;x++){const t=hs[x]|0;for(let y=t;y<330+OY;y++)P(x,y,y<t+3&&dith(x,y,.5)?c2:c1)}};
  ridge(232+OY,3.2,7,'#16214d','#243270');
  ridge(258+OY,2.6,11,'#111a40','#1c2858');

  /* lawn terraces with mowing stripes */
  for(let y=296+OY;y<H;y++)for(let x=0;x<W;x++){
    const t=(y-296-OY)/104,stripe=((x+(y>>1))>>4)&1;
    P(x,y,ramp(['#0d2418','#12301f','#173a26','#1c442d','#21502f'],t+(stripe?.04:0),x,y))}
  for(let x=0;x<W;x++){P(x,312+OY,'#0b1f15');P(x,344+OY,'#0f2a1b')}
  dx=OX;dy=OY;                                                          // everything below sits on the 640x400 frame                 // terrace edges
  /* brick path down the Lawn */
  for(let y=318;y<400;y++){const w=24+((y-318)*.55|0);for(let x=320-w/2|0;x<320+w/2;x++)P(x,y,dith(x,y,.35)?'#6f6a60':'#857f72')}

  /* colonnades + pavilions (left, then mirrored) */
  const L0=-OX;                                                       // left screen edge in frame coords
  const side=(m)=>{const X=x=>m?639-x:x,Rm=(x,y,w,h,c)=>R(m?640-x-w:x,y,w,h,c);
    const span=236-L0;Rm(L0,250,span,58,'#4f231c');
    for(let y=252;y<306;y+=4)for(let x=L0;x<236;x++)if(((x+(y>>2)*3)&7)===0)P(X(x),y,'#3f1b15');   // mortar
    for(let y=254;y<306;y+=4)Rm(L0,y,span,1,'#45201a');
    // lit dorm windows (Lawn rooms) behind the colonnade
    for(let x=14-Math.ceil((14-L0)/22)*22;x<230;x+=22){Rm(x,272,6,9,'#2a120e');if(((x*7)%3)!==0){Rm(x+1,273,4,7,'#ffb35c');Rm(x+1,273,4,2,'#ffd38f')}}
    Rm(L0,258,span,4,'#e8e4da');Rm(L0,262,span,1,'#b9b3a6');                                        // roofline
    for(let x=3-Math.ceil((3-L0)/9)*9;x<236;x+=9){Rm(x,263,3,46,'#f1eee6');Rm(x+2,263,1,46,'#bdb7aa');Rm(x-1,263,5,2,'#ffffff')}
    Rm(L0,308,span,3,'#cfc9bb');
    // pavilions
    const pav=[[18,70,206],[132,58,218]];for(let x=18-114;x>L0-80;x-=114)pav.push([x,x%228===0?58:70,x%228===0?218:206]);
    pav.forEach(([x,w,top])=>{
      Rm(x,top,w,250-top,'#6a2f25');
      for(let y=top+3;y<250;y+=4)Rm(x,y,w,1,'#5a271f');
      const ap=top-18;
      for(let i=0;i<=18;i++){const half=((w+6)/2)*(i/18)|0;Rm(x+w/2-half,ap+i,half*2,1,i===18?'#c8c2b4':'#eeeae0')}
      Rm(x-3,top,w+6,3,'#eeeae0');
      Rm(x+w/2-3,ap+8,6,6,'#d8d3c6');
      for(let wx=x+8;wx<x+w-8;wx+=14){Rm(wx,top+14,7,11,'#2a120e');Rm(wx+1,top+15,5,9,'#ffc070');Rm(wx+1,top+15,5,3,'#ffe0a8');Rm(wx,top+30,7,11,'#2a120e');Rm(wx+1,top+31,5,9,'#e89a45')}
      Rm(x+w-14,top-26,5,14,'#4a201a');Rm(x+w-15,top-27,7,2,'#e8e4da')});
  };
  side(0);side(1);

  /* the Rotunda */
  // drum: brick with mortar, cylinder shading
  for(let y=166;y<300;y++)for(let x=246;x<394;x++){
    const u=(x-246)/148,sh=Math.abs(u-.42)*1.7;
    let c=dith(x,y,sh-.35)?'#5f281f':'#7d3629';if(dith(x,y,sh-.85))c='#4a1f18';
    if(y%5===0)c='#56241c';else if(((x+((y/5|0)&1)*5)%10)===0)c='#5a261e';
    P(x,y,c)}
  // drum windows
  [[254,176],[376,176],[254,236],[376,236]].forEach(([x,y])=>{R(x-1,y-1,12,22,'#e8e4da');R(x,y,10,20,'#2a120e');R(x+1,y+1,8,18,'#ffb35c');R(x+1,y+1,8,6,'#ffd89a');R(x+5,y+1,1,18,'#c97d33')});
  // cornice with dentils
  R(240,160,160,6,'#eeeae0');R(240,165,160,1,'#b9b3a6');for(let x=242;x<398;x+=3)P(x,166,'#d5cfc2');
  // dome: dithered light-to-shadow, with stepped rings at its base
  
  for(let y=0;y<=dh;y++){const half=Math.sqrt(1-(y/dh)**2)*dr;for(let x=-half|0;x<=half;x++){
    const u=(x/dr+1)/2,lit=1-Math.abs(u-.36)*1.9,v=y/dh;
    {const pal=['#6f778c','#848ca0','#99a1b3','#b0b6c5','#c6cbd6','#d9dde5','#eaedf2','#f8f9fb'],tt=Math.max(0,Math.min(.999,lit*.85+v*.12))*(pal.length-1),i=tt|0,fr=tt-i;P(cx+x,160-y,pal[fr>.62&&dith(cx+x,160-y,(fr-.62)/.38)?i+1:i])}}}
  [[6,'#9198a9'],[12,'#a2a9b8'],[18,'#b4bac6']].forEach(([dy,c])=>{const y=160-dy,half=Math.sqrt(1-(dy/dh)**2)*dr|0;for(let x=-half;x<=half;x++)if(dith(cx+x,y,.75))P(cx+x,y,c)});
  // oculus lantern
  R(cx-9,98,18,4,'#eeeae0');R(cx-6,94,12,4,'#dcd7cb');R(cx-4,95,8,2,'#ffe2a0');
  // portico: pediment, entablature, columns, dark interior with lit doorway
  R(264,214,112,86,'#2b120d');
  R(cx-9,252,18,48,'#7a3a14');R(cx-8,254,16,46,'#ffb35c');R(cx-8,254,16,10,'#ffd89a');R(cx-1,254,2,46,'#d98b3d');
  for(let i=0;i<=26;i++){const half=(62*(i/26))|0;R(cx-half,184+i,half*2,1,'#f2eee6');if(i>3){const ih=(48*((i-4)/22))|0;R(cx-ih,184+i,ih*2,1,'#ddd8cc')}}
  R(256,210,128,6,'#f2eee6');R(256,215,128,1,'#b9b3a6');R(258,216,124,3,'#e6e1d6');
  for(let i=0;i<6;i++){const x=270+i*19;R(x-2,219,11,3,'#ffffff');R(x,222,7,74,'#f3f0e8');R(x+5,222,2,74,'#c2bcae');R(x,222,1,74,'#ffffff');R(x-2,294,11,3,'#e6e1d6')}
  // steps
  [[256,298,128],[248,302,144],[240,306,160],[232,310,176]].forEach(([x,y,w],i)=>{R(x,y,w,4,i%2?'#cbc5b6':'#d8d2c4');R(x,y+3,w,1,'#a59f92')});
  // Jefferson statue silhouette on the north plaza
  R(cx-3,326,6,4,'#2a2f3a');R(cx-2,316,4,10,'#3a4050');R(cx-1,313,2,3,'#3a4050');

  /* trees and lamps in front */
  const tree=(x,y,s)=>{const tr=rng(x*7+y);for(let i=0;i<s*9;i++){const a=tr()*6.28,d=tr()*s,bx=x+Math.cos(a)*d|0,by=y+Math.sin(a)*d*.8|0,br=3+tr()*5|0;
      for(let yy=-br;yy<=br;yy++)for(let xx=-br;xx<=br;xx++)if(xx*xx+yy*yy<=br*br){const l=(xx+yy)<-br*.6;P(bx+xx,by+yy,l&&dith(bx+xx,by+yy,.5)?'#1d4a2c':'#0f2a1a')}}
    R(x-2,y+s*.6|0,4,14,'#1a120c')};
  tree(52,330,26);tree(102,320,18);tree(588,330,26);tree(538,320,18);
  const lamp=(x)=>{for(let y=-26;y<=26;y++)for(let xx=-26;xx<=26;xx++){const d=Math.hypot(xx,y);if(d<26&&dith(x+xx,288+y,(1-d/26)*.45))P(x+xx,288+y,'#d7a352')}
    R(x-1,288,3,40,'#0e1119');R(x-4,280,9,9,'#0e1119');R(x-3,281,7,7,'#ffd48a');R(x-2,282,3,3,'#fff1c9');R(x-5,279,11,2,'#0e1119');R(x-3,327,7,2,'#0e1119')};
  lamp(214);lamp(426);

  g.putImageData(img,0,0);
  };
  build();

  /* owl sprite (12x14), drawn per frame */
  const OWL=['..b......b..','.bbb....bbb.','.bbbbbbbbbb.','bwwwbbbbwwwb','bwkwbbbbwkwb','bwwwbbbbwwwb','.bbbbyybbbb.','.bcccbbcccb.','.bcccccccb..','oooooooooooo','.bccccccooo.','.bbccccbbob.','..bbbbbbbo..','...yy..yy...'];
  const OC={b:'#8a6a4a',w:'#ffffff',k:'#141d3a',y:'#f0a020',c:'#d9c3a0',o:'#f07a12'};
  SCN.owl=(f)=>{f=Math.max(0,Math.min(1,f));const V=134,A=Math.PI*80*.5,L=f*(V+A);let x,y;
    if(L<12){x=404-L;y=316}else if(L<V){x=398;y=316-(L-12)*(150/(V-12))}else{const t=(L-V)/A*Math.PI/2;x=cx+(dr+4)*Math.cos(t);y=160-(dh+4)*Math.sin(t)}
    return[(x+OX)|0,(y+OY)|0]};
  SCN.draw=(t)=>{
    ctx.drawImage(bg,0,0);
    for(const[x,y,ph]of SCN.stars){const v=Math.sin(t/700+ph);if(v>.6)ctx.fillStyle='#ffffff',ctx.fillRect(x,y,1,1);else if(v<-.6)ctx.fillStyle='#2a3566',ctx.fillRect(x,y,1,1)}
    // ease the owl toward its target
    SCN.shown+=(SCN.f-SCN.shown)*.12;if(Math.abs(SCN.f-SCN.shown)<.001)SCN.shown=SCN.f;
    const[ox,oy]=SCN.owl(SCN.shown);
    OWL.forEach((row,j)=>{for(let i=0;i<row.length;i++){const c=OC[row[i]];if(c){ctx.fillStyle=c;ctx.fillRect(ox-6+i,oy-14+j,1,1)}}});
  };
  const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let last=0;const loop=(t)=>{if(t-last>60){last=t;SCN.draw(still?0:t)}requestAnimationFrame(loop)};
  let rt=0;addEventListener('resize',()=>{clearTimeout(rt);rt=setTimeout(()=>{build();SCN.draw(0)},120)});
  SCN.draw(0);requestAnimationFrame(loop);
}
function owlAt(f){SCN.f=Math.max(0,Math.min(1,f))}
function meter(pts){const f=Math.min(1,pts/700);owlAt(f);$('mfill').style.height=(f*100)+'%';$('mft').textContent=(f*77).toFixed(f>=1?0:1);$('mpts').textContent=pts}
