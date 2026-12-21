/* localStorage wrapper that never throws (private mode, blocked storage, sandboxed frames). */
const LS={get(k){try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
let localId=LS.get('hk:id');if(!localId){localId=Math.random().toString(36).slice(2,10);LS.set('hk:id',localId)}
