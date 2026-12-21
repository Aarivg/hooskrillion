/* Daily page views and climbs, via GoatCounter: no cookies and no personal data.
 * Dashboard: https://hooskrillion.goatcounter.com (views, unique visitors, and the climb-start /
 * climb-finish events per day). It only loads on the public site, so local runs and the Claude
 * artifact are never counted. */
const ANALYTICS={code:'hooskrillion',host:SITE.host};
const track=(()=>{
  const on=!!ANALYTICS.host&&location.hostname===ANALYTICS.host;
  if(on){
    const s=document.createElement('script');
    s.async=true;s.src='https://gc.zgo.at/count.js';
    s.dataset.goatcounter=`https://${ANALYTICS.code}.goatcounter.com/count`;
    document.head.append(s);
  }
  // events wait (up to ~10 s) for count.js to load; failures are silent and never affect the game
  return(path,title)=>{
    if(!on)return;
    let tries=0;
    const send=()=>{try{if(window.goatcounter&&window.goatcounter.count){window.goatcounter.count({path,title,event:true});return}}catch(e){return}
      if(++tries<20)setTimeout(send,500)};
    send();
  };
})();
