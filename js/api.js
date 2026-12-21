/* Talks to the game server. Same-origin only; the device cookie is HttpOnly, so scripts never see it. */
const API=(()=>{
  async function call(method,path,body){
    let r;
    try{r=await fetch('/api/'+path,{method,credentials:'same-origin',cache:'no-store',
      headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined})}
    catch(e){const err=new Error('offline');err.code='offline';throw err}
    let data=null;try{data=await r.json()}catch(e){}
    if(!r.ok){const err=new Error((data&&data.error)||'http');err.code=(data&&data.error)||'http';err.status=r.status;err.data=data;throw err}
    return data;
  }
  return{get:p=>call('GET',p),post:(p,b)=>call('POST',p,b||{})};
})();
