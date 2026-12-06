const test=require('node:test'),assert=require('node:assert');
const {createStore}=require('../www/store.js');
const mem=()=>{const m=new Map();return {m,get:async k=>m.has(k)?m.get(k):null,set:async(k,v)=>{m.set(k,v);}};};
const K='cc_fills_v1';
test('save persists before resolving',async()=>{
  const a=mem(),s=createStore(a),f={id:'a',total:10};await s.load();
  assert.strictEqual(await s.save(f),true);
  assert.deepStrictEqual(JSON.parse(a.m.get(K)),[f]);
  assert.deepStrictEqual(await createStore(a).load(),[f]);
});
test('save upserts by id',async()=>{
  const s=createStore(mem());await s.load();
  await s.save({id:'a',total:1});await s.save({id:'a',total:2});
  assert.strictEqual(s.items().length,1);assert.strictEqual(s.items()[0].total,2);
});
test('del removes',async()=>{
  const a=mem(),s=createStore(a);await s.load();
  await s.save({id:'a'});await s.save({id:'b'});
  assert.strictEqual(await s.del('a'),true);
  assert.deepStrictEqual(s.items().map(x=>x.id),['b']);
  assert.deepStrictEqual(JSON.parse(a.m.get(K)).map(x=>x.id),['b']);
});
test('adapter failure keeps memory unchanged',async()=>{
  const a=mem(),s=createStore(a);await s.load();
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
test('adapter.get throws: load rejects, save returns false, storage unchanged',async()=>{
  const a=mem();a.m.set(K,JSON.stringify([{id:'a'}]));
  const orig=a.get;a.get=async()=>{throw new Error('r');};
  const s=createStore(a);
  await assert.rejects(s.load());
  assert.strictEqual(await s.save({id:'b'}),false);
  assert.strictEqual(await s.del('a'),false);
  assert.strictEqual(a.m.get(K),JSON.stringify([{id:'a'}]));
  a.get=orig;await s.load();
  assert.strictEqual(await s.save({id:'b'}),true);
  assert.strictEqual(s.items().length,2);
});
test('save before load returns false',async()=>{
  const a=mem();a.m.set(K,JSON.stringify([{id:'a'}]));
  const s=createStore(a);
  assert.strictEqual(await s.save({id:'b'}),false);
  assert.strictEqual(a.m.get(K),JSON.stringify([{id:'a'}]));
});
test('concurrent saves of different ids both persist',async()=>{
  const a=mem(),s=createStore(a);await s.load();
  const slow=a.set;a.set=async(k,v)=>{await new Promise(r=>setTimeout(r,5));return slow(k,v);};
  const r=await Promise.all([s.save({id:'a'}),s.save({id:'b'}),s.del('zzz')]);
  assert.deepStrictEqual(r,[true,true,true]);
  assert.deepStrictEqual(JSON.parse(a.m.get(K)).map(x=>x.id),['a','b']);
  assert.deepStrictEqual(s.items().map(x=>x.id),['a','b']);
});
test('backup write throws: load rejects and save returns false',async()=>{
  const a=mem();a.m.set(K,'{oops');
  const set=a.set;a.set=async(k,v)=>{if(k!==K)throw new Error('w');return set(k,v);};
  const s=createStore(a);
  await assert.rejects(s.load());
  assert.strictEqual(await s.save({id:'a'}),false);
  assert.strictEqual(a.m.get(K),'{oops');
});
test('existing backup is preserved; timestamped key written',async()=>{
  const a=mem();a.m.set(K,'{second');a.m.set(K+'_corrupt','{first');
  const s=createStore(a);
  assert.deepStrictEqual(await s.load(),[]);
  assert.strictEqual(a.m.get(K+'_corrupt'),'{first');
  const ks=[...a.m.keys()].filter(k=>/^cc_fills_v1_corrupt_\d+$/.test(k));
  assert.strictEqual(ks.length,1);assert.strictEqual(a.m.get(ks[0]),'{second');
});
test('recoveredFromCorrupt reflects a corrupt load',async()=>{
  const a=mem(),s=createStore(a);
  assert.strictEqual(s.recoveredFromCorrupt(),false);
  a.m.set(K,'{oops');
  await s.load();
  assert.strictEqual(s.recoveredFromCorrupt(),true);
  const ok=createStore(mem());await ok.load();
  assert.strictEqual(ok.recoveredFromCorrupt(),false);
});
