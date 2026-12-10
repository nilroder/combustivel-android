(function(){
const FUELS=['Álcool','Gasolina','Gasolina Aditivada'];
const FUEL_VAR={'Álcool':'var(--f1)','Gasolina':'var(--f2)','Gasolina Aditivada':'var(--f3)'};
function norm(s){return String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/\s+/g,' ').trim();}
function byDate(a,b){return a.date<b.date?-1:a.date>b.date?1:(a.createdAt||0)-(b.createdAt||0);}
function parseNum(s){
  if(s==null)return null; s=String(s).trim().replace(/\s|R\$/g,''); if(!s)return null;
  if(s.indexOf(',')>=0) s=s.replace(/\./g,'').replace(',','.');
  const n=parseFloat(s); return isFinite(n)?n:null;
}
function emptyAcc(){return {km:0,L:0,R:0,n:0,fuels:new Set(),ok:true};}
function analyze(list){
  const fills=list.slice().sort(byDate).map(x=>Object.assign({},x,{cycle:null,pending:false,baseline:false}));
  const cycles=[]; let started=false,prevFuel=null,acc=emptyAcc();
  for(const x of fills){
    if(!started){ if(x.full){started=true;prevFuel=x.fuel;acc=emptyAcc();x.baseline=true;} continue; }
    acc.n++; acc.L+=x.litres; acc.R+=x.total; acc.fuels.add(x.fuel);
    if(x.km>0) acc.km+=x.km; else acc.ok=false;
    if(x.full){
      const pure=acc.fuels.size===1&&acc.fuels.has(prevFuel);
      const ok=acc.ok&&acc.km>0&&acc.L>0;
      const c={id:x.id,date:x.date,station:x.station||'',key:norm(x.station),fuel:x.fuel,km:acc.km,litres:acc.L,cost:acc.R,n:acc.n,ok,pure,single:acc.n===1,
        kmL:ok?acc.km/acc.L:null,rkm:ok?acc.R/acc.km:null,valid:ok&&pure};
      x.cycle=c; cycles.push(c); prevFuel=x.fuel; acc=emptyAcc();
    } else x.pending=true;
  }
  return {fills,cycles};
}
function sumC(cs){
  let km=0,L=0,R=0; for(const c of cs){km+=c.km;L+=c.litres;R+=c.cost;}
  return {n:cs.length,km,L,R,kmL:L>0?km/L:null,rkm:km>0?R/km:null};
}
function cvOf(cs){
  if(cs.length<3)return null; const v=cs.map(c=>c.kmL), m=v.reduce((a,b)=>a+b,0)/v.length;
  const sd=Math.sqrt(v.reduce((a,b)=>a+(b-m)*(b-m),0)/(v.length-1)); return m>0?sd/m:null;
}
function fuelStats(cycles){
  const out={}; for(const f of FUELS){const cs=cycles.filter(c=>c.valid&&c.fuel===f); out[f]=Object.assign(sumC(cs),{cv:cvOf(cs)});}
  return out;
}
const DEFAULTS={minCycles:3,suspect:6,warn:3};
function stationStats(fills,cycles,opts){
  const o=Object.assign({},DEFAULTS,opts||{}), map=new Map();
  for(const x of fills){
    const key=norm(x.station); if(!key)continue; const k=key+'|'+x.fuel;
    let g=map.get(k); if(!g){g={key,fuel:x.fuel,name:x.station,visits:0,litres:0,total:0,last:'',lat:null,lng:null};map.set(k,g);}
    g.visits++; g.litres+=x.litres; g.total+=x.total;
    if(x.date>=g.last){g.last=x.date;g.name=x.station;}
    if(x.lat!=null&&x.lng!=null){g.lat=x.lat;g.lng=x.lng;}
  }
  const res=[];
  for(const g of map.values()){
    const mine=cycles.filter(c=>c.valid&&c.single&&c.key===g.key&&c.fuel===g.fuel);
    const others=cycles.filter(c=>c.valid&&c.fuel===g.fuel&&c.key!==g.key);
    const s=sumC(mine), ref=sumC(others), all=cycles.filter(c=>c.valid&&c.fuel===g.fuel);
    const diff=(s.kmL&&ref.n>=2&&ref.kmL)?s.kmL/ref.kmL-1:null;
    const cv=cvOf(all)||0.05, margin=s.n>0?1.96*cv/Math.sqrt(s.n):null;
    let verdict;
    if(s.n<o.minCycles)verdict='poucos';
    else if(diff==null)verdict='semref';
    else if(diff*100<=-o.suspect)verdict='suspeito';
    else if(diff*100<=-o.warn)verdict='atencao';
    else verdict='ok';
    res.push(Object.assign(g,{cyc:s.n,kmL:s.kmL,refKmL:ref.kmL,refN:ref.n,rkm:s.rkm,diff,margin,verdict,pricePerL:g.litres>0?g.total/g.litres:null}));
  }
  const rank={suspeito:0,atencao:1,ok:2,poucos:3,semref:4};
  res.sort((a,b)=>(rank[a.verdict]-rank[b.verdict])||(b.last<a.last?-1:1));
  return res;
}
function monthly(fills){
  const m=new Map(); for(const x of fills){const k=(x.date||'').slice(0,7); if(k)m.set(k,(m.get(k)||0)+x.total);}
  return [...m.entries()].sort((a,b)=>a[0]<b[0]?-1:1).map(([k,v])=>({month:k,total:v}));
}
function distM(a,b,c,d){
  const R=6371000,t=Math.PI/180,dl=(c-a)*t,dn=(d-b)*t;
  const h=Math.sin(dl/2)**2+Math.cos(a*t)*Math.cos(c*t)*Math.sin(dn/2)**2; return 2*R*Math.asin(Math.sqrt(h));
}
function nearestStation(fills,lat,lng,maxM){
  let best=null; const seen=new Set();
  for(const x of fills){ if(x.lat==null||x.lng==null)continue; const d=distM(lat,lng,x.lat,x.lng);
    if(d<=maxM&&(!best||d<best.d))best={name:x.station,d}; seen.add(x.station); }
  return best;
}
function checkDraft(existing,draft){
  const w=[];
  if(draft.litres>0&&draft.total>0){const p=draft.total/draft.litres; if(p<2||p>15)w.push('R$ '+p.toFixed(2).replace('.',',')+' por litro parece fora do normal. Confira valor e litros.');}
  if(draft.litres>120)w.push('Mais de 120 litros num abastecimento? Confira o valor digitado.');
  if(draft.km>1500)w.push('Mais de 1.500 km num tanque? Confira os km rodados.');
  const a=analyze(existing.filter(x=>x.id!==draft.id).concat([draft]));
  const me=a.fills.find(x=>x.id===draft.id);
  if(me&&me.cycle&&me.cycle.ok&&me.cycle.kmL!=null&&(me.cycle.kmL<4||me.cycle.kmL>25))w.push('Deu '+me.cycle.kmL.toFixed(1).replace('.',',')+' km/L, o que é pouco provável. Confira km e litros.');
  return {warnings:w,fill:me,all:a};
}

/* ---------- CSV, importação e botão voltar ---------- */
function toCSV(items){
  const q=s=>'"'+String(s==null?'':s).replace(/"/g,'""')+'"';
  return 'data,posto,combustivel,litros,valor,km,tanque_cheio,lat,lng\n'+[...items].sort(byDate).map(x=>[x.date,q(x.station),q(x.fuel),x.litres,x.total,x.km||'',x.full?'sim':'nao',x.lat!=null?x.lat:'',x.lng!=null?x.lng:''].join(',')).join('\n');
}
function splitCSV(line){const out=[];let cur='',q=false;for(let i=0;i<line.length;i++){const c=line[i];if(q){if(c=='"'){if(line[i+1]=='"'){cur+='"';i++;}else q=false;}else cur+=c;}else if(c=='"')q=true;else if(c==','){out.push(cur);cur='';}else cur+=c;}out.push(cur);return out;}
function fillKey(f){return [f.date,norm(f.station),f.fuel,f.litres,f.total].join('|');}
function parseCSV(text,existing,makeId,now){
  const lines=String(text).replace(/^\uFEFF/,'').split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
  const seen=new Set(existing.map(fillKey)); const records=[]; let bad=0,dup=0;
  for(const ln of lines){
    if(/^data\s*,/i.test(ln))continue; const p=splitCSV(ln);
    const f=FUELS.find(x=>norm(x)===norm(p[2])), litres=parseNum(p[3]), total=parseNum(p[4]);
    if(!/^\d{4}-\d{2}-\d{2}$/.test(p[0]||'')||!f||!(litres>0)||!(total>0)){bad++;continue;}
    const rec={id:makeId(),date:p[0],createdAt:now+records.length,station:(p[1]||'').trim(),fuel:f,litres,total,km:parseNum(p[5])||0,full:!/^(n|não|nao|0|false)/i.test(p[6]||'sim')};
    const la=parseNum(p[7]),lo=parseNum(p[8]); if(la!=null&&lo!=null){rec.lat=la;rec.lng=lo;}
    const k=fillKey(rec); if(seen.has(k)){dup++;continue;}
    seen.add(k); records.push(rec);
  }
  return {records,bad,dup};
}
function csvFileName(isoDate){return 'combustivel-'+isoDate+'.csv';}
function backAction(s){return s.editing?'cancelEdit':s.tab!=='reg'?'toReg':'exit';}

Object.assign(typeof module!=='undefined'?module.exports:window,{FUELS,FUEL_VAR,DEFAULTS,norm,byDate,parseNum,analyze,sumC,cvOf,fuelStats,stationStats,monthly,distM,nearestStation,checkDraft,toCSV,splitCSV,fillKey,parseCSV,csvFileName,backAction});
})();
