const test=require('node:test'),assert=require('node:assert');
const {createStore}=require('../www/store.js');
const mem=()=>{const m=new Map();return {m,get:async k=>m.has(k)?m.get(k):null,set:async(k,v)=>{m.set(k,v);}};};
const K='cc_fills_v1';
test('save persists before resolving',async()=>{
  const a=mem(),s=createStore(a),f={id:'a',total:10};
  assert.strictEqual(await s.save(f),true);
  assert.deepStrictEqual(JSON.parse(a.m.get(K)),[f]);
  assert.deepStrictEqual(await createStore(a).load(),[f]);
});
test('save upserts by id',async()=>{
  const s=createStore(mem());
  await s.save({id:'a',total:1});await s.save({id:'a',total:2});
  assert.strictEqual(s.items().length,1);assert.strictEqual(s.items()[0].total,2);
});
test('del removes',async()=>{
  const a=mem(),s=createStore(a);
  await s.save({id:'a'});await s.save({id:'b'});
  assert.strictEqual(await s.del('a'),true);
  assert.deepStrictEqual(s.items().map(x=>x.id),['b']);
  assert.deepStrictEqual(JSON.parse(a.m.get(K)).map(x=>x.id),['b']);
});
test('adapter failure keeps memory unchanged',async()=>{
  const a=mem(),s=createStore(a);
  await s.save({id:'a',total:1});
  a.set=async()=>{throw new Error('x');};
  assert.strictEqual(await s.save({id:'b'}),false);
  assert.strictEqual(await s.save({id:'a',total:9}),false);
  assert.strictEqual(await s.del('a'),false);
  assert.deepStrictEqual(s.items(),[{id:'a',total:1}]);
});
test('corrupt storage is preserved and load returns []',async()=>{
  const a=mem();a.m.set(K,'{oops');
  const s=createStore(a);
  assert.deepStrictEqual(await s.load(),[]);
  assert.strictEqual(a.m.get(K+'_corrupt'),'{oops');
  assert.strictEqual(a.m.get(K),'{oops');
  await s.save({id:'a'});
  assert.deepStrictEqual(JSON.parse(a.m.get(K)),[{id:'a'}]);
});
test('getJSON fallback',async()=>{
  const a=mem(),s=createStore(a);
  assert.deepStrictEqual(await s.getJSON('k',{z:1}),{z:1});
  a.m.set('k','{bad');
  assert.deepStrictEqual(await s.getJSON('k',[1]),[1]);
  await s.setJSON('k',{q:2});
  assert.deepStrictEqual(await s.getJSON('k',null),{q:2});
});
