const test=require('node:test'),assert=require('node:assert');
const {geoMessage}=require('../www/platform.js');
test('geoMessage covers denied, off and timeout',()=>{
  assert.ok(geoMessage('denied').includes('Configurações'));
  assert.ok(geoMessage('denied').includes('Localização'));
  assert.ok(geoMessage('off').includes('GPS'));
  assert.ok(geoMessage('timeout').includes('sinal'));
  for(const r of ['denied','off','timeout','unavailable'])
    assert.match(geoMessage(r),/(digite|escolha).*(lista|posto)|lista.*digite/i);
});
const {Platform}=require('../www/platform.js');
test('geoMessage approx explains precise location and keeps TAIL',()=>{
  const m=geoMessage('approx');
  assert.ok(m.includes('precisa'));
  assert.ok(m.endsWith(' Escolha o posto na lista de nomes ou digite.'));
});
function mockCap(perm,afterRequest,pos){
  const calls={req:0,get:0};
  global.window={Capacitor:{isNativePlatform:()=>true,Plugins:{Geolocation:{
    checkPermissions:async()=>perm,
    requestPermissions:async()=>{calls.req++;return afterRequest||perm;},
    getCurrentPosition:async()=>{calls.get++;return pos||{coords:{latitude:1,longitude:2,accuracy:5}};}
  }}}};
  return calls;
}
test('getPosition: approx only -> approx, no fetch',async()=>{
  try{
    const c=mockCap({location:'denied',coarseLocation:'granted'});
    const r=await Platform.getPosition();
    assert.deepStrictEqual(r,{ok:false,reason:'approx'});assert.strictEqual(c.get,0);
  }finally{delete global.window;}
});
test('getPosition: approx after request -> approx',async()=>{
  try{
    mockCap({location:'prompt',coarseLocation:'prompt'},{location:'denied',coarseLocation:'granted'});
    assert.strictEqual((await Platform.getPosition()).reason,'approx');
  }finally{delete global.window;}
});
test('getPosition: both denied -> denied',async()=>{
  try{
    mockCap({location:'denied',coarseLocation:'denied'});
    assert.strictEqual((await Platform.getPosition()).reason,'denied');
  }finally{delete global.window;}
});
test('getPosition: granted -> ok',async()=>{
  try{
    mockCap({location:'granted',coarseLocation:'granted'});
    assert.deepStrictEqual(await Platform.getPosition(),{ok:true,lat:1,lng:2,acc:5});
  }finally{delete global.window;}
});
