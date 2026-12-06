(function(){
'use strict';
const KEY='cc_fills_v1';
function createStore(adapter){
  let fills=[];
  async function load(){
    let raw=null;
    try{raw=await adapter.get(KEY);}catch(e){fills=[];return fills;}
    if(raw==null){fills=[];return fills;}
    try{
      const v=JSON.parse(raw);
      if(!Array.isArray(v))throw new Error('not array');
      fills=v;
    }catch(e){
      try{await adapter.set(KEY+'_corrupt',raw);}catch(e2){}
      fills=[];
    }
    return fills;
  }
  async function persist(list){
    try{await adapter.set(KEY,JSON.stringify(list));}catch(e){return false;}
    fills=list;return true;
  }
  function save(fill){
    const i=fills.findIndex(f=>f.id===fill.id);
    const list=fills.slice();
    if(i>=0)list[i]=fill;else list.push(fill);
    return persist(list);
  }
  function del(id){return persist(fills.filter(f=>f.id!==id));}
  function items(){return fills;}
  async function getJSON(key,fallback){
    try{const raw=await adapter.get(key);return raw==null?fallback:JSON.parse(raw);}
    catch(e){return fallback;}
  }
  async function setJSON(key,value){await adapter.set(key,JSON.stringify(value));}
  return {load,save,del,items,getJSON,setJSON};
}
Object.assign(typeof module!=='undefined'?module.exports:window,{createStore});
})();
