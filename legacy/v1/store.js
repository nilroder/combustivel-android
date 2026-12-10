(function(){
'use strict';
const KEY='cc_fills_v1';
function createStore(adapter){
  let fills=[],loaded=false,recovered=false,queue=Promise.resolve();
  function enqueue(fn){
    const p=queue.then(fn);
    queue=p.catch(()=>{});
    return p;
  }
  function load(){return enqueue(async()=>{
    const raw=await adapter.get(KEY); // read error: reject, stay unloaded
    if(raw==null){fills=[];loaded=true;return fills;}
    let v=null;
    try{v=JSON.parse(raw);if(!Array.isArray(v))v=null;}catch(e){v=null;}
    if(v===null){
      let bk=KEY+'_corrupt';
      if(await adapter.get(bk)!=null)bk=bk+'_'+Date.now();
      await adapter.set(bk,raw); // failure rejects: stay unloaded
      fills=[];loaded=true;recovered=true;return fills;
    }
    fills=v;loaded=true;return fills;
  });}
  function persist(build){return enqueue(async()=>{
    if(!loaded)return false;
    const list=build(fills);
    try{await adapter.set(KEY,JSON.stringify(list));}catch(e){return false;}
    fills=list;return true;
  });}
  function save(fill){
    return persist(cur=>{
      const list=cur.slice(),i=list.findIndex(f=>f.id===fill.id);
      if(i>=0)list[i]=fill;else list.push(fill);
      return list;
    });
  }
  function del(id){return persist(cur=>cur.filter(f=>f.id!==id));}
  function items(){return fills;}
  function recoveredFromCorrupt(){return recovered;}
  async function getJSON(key,fallback){
    try{const raw=await adapter.get(key);return raw==null?fallback:JSON.parse(raw);}
    catch(e){return fallback;}
  }
  async function setJSON(key,value){await adapter.set(key,JSON.stringify(value));}
  return {load,save,del,items,recoveredFromCorrupt,getJSON,setJSON};
}
Object.assign(typeof module!=='undefined'?module.exports:window,{createStore});
})();
