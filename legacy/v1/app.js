(function(){
'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const nf=(n,d)=>new Intl.NumberFormat('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d}).format(n);
const brl=n=>'R$ '+nf(n,2);
const pctS=n=>(n>=0?'+':'−')+nf(Math.abs(n*100),1)+'%';
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dmy=d=>d?d.slice(8,10)+'/'+d.slice(5,7)+'/'+d.slice(0,4):'';
const dm=d=>d?d.slice(8,10)+'/'+d.slice(5,7):'';
const mLabel=k=>['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'][+k.slice(5,7)-1]+'/'+k.slice(2,4);
const todayISO=()=>new Date().toLocaleDateString('sv-SE');
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);

const S={tab:'reg',items:[],mode:'conectando',editing:null,fuel:'Álcool',full:true,loc:null,kmAuto:false,
  settings:Object.assign({},DEFAULTS),draftWarn:null,lastResult:null,confirmDel:false,showExport:false,showImport:false};
const store=createStore(Platform.prefsAdapter);
const SAVE_FAIL='Não consegui salvar no celular. Tente de novo.';
const syncItems=()=>{S.items=store.items();};
function setStatus(t){$('#status').textContent=t;}
function loadFail(){
  $('#loadFail').innerHTML='<div class="msg bad">Não consegui ler os dados salvos no celular. Nada será sobrescrito.<div style="margin-top:8px"><button class="btn sec sm" type="button" id="btnRetry">Tentar de novo</button></div></div>';
}
async function initStore(){
  try{
    await store.load();
  }catch(e){
    syncItems(); S.mode='erro'; setStatus('Não consegui ler os dados do celular'); loadFail(); renderAll(); return;
  }
  $('#loadFail').innerHTML=store.recoveredFromCorrupt()?'<div class="msg warn">Os dados salvos estavam danificados. Guardei uma cópia e comecei do zero. Se você tem um backup em CSV, importe em Histórico.</div>':'';
  syncItems(); S.mode='local';
  const st=await store.getJSON('cc_settings',null); if(st&&typeof st==='object')Object.assign(S.settings,st);
  const lf=await store.getJSON('cc_lastfuel',null); if(typeof lf==='string'&&FUELS.includes(lf)&&!S.editing){S.fuel=lf;renderFuelSeg();}
  setStatus('Salvo no celular'); renderAll();
}
function saveFail(){$('#warn').innerHTML='<div class="msg bad">'+esc(SAVE_FAIL)+'</div>';}

/* ---------- form ---------- */
const val=id=>$('#'+id).value;
function readDraft(){
  const litres=parseNum(val('fLitres')),total=parseNum(val('fTotal')),km=parseNum(val('fKm')),odo=parseNum(val('fOdo'));
  return {id:S.editing||'__draft__',date:val('fDate')||todayISO(),createdAt:S.editing?(S.items.find(x=>x.id===S.editing)||{}).createdAt:Date.now(),
    station:val('fStation').trim(),fuel:S.fuel,litres,total,km:km==null?null:km,odo:odo==null?null:odo,full:S.full,
    lat:S.loc?S.loc.lat:null,lng:S.loc?S.loc.lng:null,acc:S.loc?S.loc.acc:null};
}
function lastOdo(excludeId){
  const l=analyze(S.items.filter(x=>x.id!==excludeId)).fills.filter(x=>x.odo>0); return l.length?l[l.length-1].odo:null;
}
function updateLive(){
  const l=parseNum(val('fLitres')),t=parseNum(val('fTotal'));
  $('#ppl').innerHTML=(l>0&&t>0)?'Preço: <b>'+brl(t/l)+'</b> por litro':'&nbsp;';
  const has=S.items.filter(x=>x.id!==S.editing).length>0;
  $('#kmHint').textContent=has?(S.kmAuto?'Calculado pelo odômetro.':'Pelo hodômetro parcial ou diferença do odômetro.'):'Primeiro registro: o km pode ficar em branco, ele serve só de ponto de partida.';
}
function renderFuelSeg(){
  $('#fFuel').innerHTML=FUELS.map(f=>'<button type="button" data-fuel="'+esc(f)+'" aria-pressed="'+(S.fuel===f)+'"><span class="dot" style="background:'+FUEL_VAR[f]+'"></span>'+esc(f)+'</button>').join('');
}
function renderChips(){
  const seen=new Map(); [...S.items].sort(byDate).reverse().forEach(x=>{const k=norm(x.station);if(k&&!seen.has(k))seen.set(k,x.station);});
  const names=[...seen.values()];
  $('#stList').innerHTML=names.map(n=>'<option value="'+esc(n)+'">').join('');
  const cur=norm(val('fStation'));
  $('#chips').innerHTML=names.slice(0,6).map(n=>'<button type="button" class="chip" data-station="'+esc(n)+'" aria-pressed="'+(norm(n)===cur)+'">'+esc(n)+'</button>').join('');
}
function renderBtns(){
  if(S.editing){
    $('#btns').innerHTML='<button class="btn" id="btnSave">Salvar alterações</button><div class="row" style="margin-top:10px"><button class="btn sec" id="btnCancel">Cancelar</button>'+
      (S.confirmDel?'<button class="btn danger" id="btnDel2">Confirmar exclusão</button>':'<button class="btn danger" id="btnDel">Excluir</button>')+'</div>';
    const it=S.items.find(x=>x.id===S.editing);
    $('#editBanner').innerHTML='<div class="card edit"><b>Editando o abastecimento de '+esc(it?dmy(it.date):'')+'</b><div class="hint">Mude o que precisar e salve. Os cálculos são refeitos na hora.</div></div>';
  } else {
    $('#btns').innerHTML='<button class="btn" id="btnSave">Salvar abastecimento</button>';
    $('#editBanner').innerHTML='';
  }
}
function showWarn(ws,force){
  if(!ws.length){$('#warn').innerHTML='';return;}
  $('#warn').innerHTML=ws.map(w=>'<div class="msg warn">'+esc(w)+'</div>').join('')+(force?'<div class="hint">Toque em salvar de novo se estiver tudo certo.</div>':'');
}
function resetForm(keepFuel){
  ['fStation','fLitres','fTotal','fKm','fOdo'].forEach(i=>$('#'+i).value='');
  $('#fDate').value=todayISO(); S.full=true; $('#fFull').setAttribute('aria-pressed','true');
  S.loc=null; S.kmAuto=false; S.editing=null; S.confirmDel=false; S.draftWarn=null;
  $('#locMsg').innerHTML=''; $('#warn').innerHTML=''; renderFuelSeg(); renderChips(); renderBtns(); updateLive();
}
async function onSave(){
  const d=readDraft(); const errs=[];
  if(!d.station)errs.push('Informe o posto.');
  if(!(d.litres>0))errs.push('Informe os litros da bomba.');
  if(!(d.total>0))errs.push('Informe o valor pago.');
  const others=S.items.filter(x=>x.id!==S.editing);
  if(others.length&&!(d.km>0))errs.push('Informe os km rodados (ou o odômetro).');
  if(errs.length){$('#warn').innerHTML=errs.map(e=>'<div class="msg bad">'+esc(e)+'</div>').join('');return;}
  if(d.km==null)d.km=0;
  const chk=checkDraft(S.items,d);
  const sig=JSON.stringify([d.station,d.litres,d.total,d.km,d.date,d.fuel,d.full]);
  if(chk.warnings.length&&S.draftWarn!==sig){S.draftWarn=sig;showWarn(chk.warnings,true);return;}
  $('#btnSave').disabled=true;
  const rec=Object.assign({},d); rec.id=S.editing||uid(); rec.createdAt=d.createdAt||Date.now();
  Object.keys(rec).forEach(k=>{if(rec[k]==null)delete rec[k];});
  const wasEdit=!!S.editing;
  const ok=await store.save(rec);
  if(!ok){$('#btnSave').disabled=false;saveFail();return;}
  syncItems();
  try{await store.setJSON('cc_lastfuel',rec.fuel);}catch(e){}
  S.lastResult=resultFor(rec.id,wasEdit);
  resetForm(true); renderAll(); window.scrollTo({top:0,behavior:'smooth'});
}
function resultFor(id,wasEdit){
  const a=analyze(S.items), f=a.fills.find(x=>x.id===id), fs=fuelStats(a.cycles);
  let h='<div class="card"><h2>'+(wasEdit?'Alterações salvas':'Abastecimento salvo')+'</h2>';
  if(f&&f.baseline)h+='<p style="margin:0">Primeiro tanque cheio: ponto de partida. No próximo abastecimento com tanque cheio eu calculo o km/L.</p>';
  else if(f&&f.pending)h+='<p style="margin:0">Abastecimento parcial. Ele soma no ciclo e fecha quando você encher o tanque de novo.</p>';
  else if(f&&f.cycle){
    const c=f.cycle;
    if(!c.ok)h+='<p style="margin:0">Faltam km em algum abastecimento deste ciclo, então não consegui calcular o km/L.</p>';
    else{
      h+='<div class="kpis" style="margin:0 0 8px"><div class="kpi"><small>Km/L deste tanque</small><b>'+nf(c.kmL,1)+'</b><span>'+nf(c.km,0)+' km · '+nf(c.litres,1)+' L</span></div><div class="kpi"><small>Custo por km</small><b>'+brl(c.rkm)+'</b><span>'+brl(c.cost/c.litres)+' por litro</span></div></div>';
      const st=fs[c.fuel];
      if(!c.pure)h+='<div class="msg">Houve troca de combustível neste ciclo, então ele não entra nas médias.</div>';
      else if(st&&st.n>1){const others=a.cycles.filter(x=>x.valid&&x.fuel===c.fuel&&x.id!==c.id);const r=sumC(others);
        if(r.kmL)h+='<div class="msg '+(c.kmL/r.kmL-1<=-0.06?'bad':c.kmL/r.kmL-1<=-0.03?'warn':'ok')+'">'+esc(c.fuel)+': '+pctS(c.kmL/r.kmL-1)+' em relação à sua média anterior ('+nf(r.kmL,1)+' km/L). Um tanque sozinho varia bastante; o veredito do posto vem de vários.</div>';}
    }
  }
  return h+'</div>';
}
async function useLocation(){
  const msg=$('#locMsg'); msg.innerHTML='<div class="msg">Buscando sua localização…</div>';
  const r=await Platform.getPosition();
  if(!r.ok){
    S.loc=null; msg.innerHTML='<div class="msg warn">'+esc(geoMessage(r.reason))+'</div>'; return;
  }
  S.loc={lat:r.lat,lng:r.lng,acc:Math.round(r.acc)};
  const near=nearestStation(S.items,S.loc.lat,S.loc.lng,150);
  if(near){$('#fStation').value=near.name;renderChips();msg.innerHTML='<div class="msg ok">Posto reconhecido: <b>'+esc(near.name)+'</b> (a '+Math.round(near.d)+' m). Confirme ou troque o nome.</div>';}
  else msg.innerHTML='<div class="msg ok">Local registrado (precisão de ~'+S.loc.acc+' m). Dê um nome ao posto: nas próximas vezes eu reconheço sozinho.</div>';
}

/* ---------- charts ---------- */
function nice(min,max,n){
  n=n||4; if(max-min<1e-9){min-=1;max+=1;} const raw=(max-min)/n,p=Math.pow(10,Math.floor(Math.log10(raw))),m=[1,2,2.5,5,10].find(m=>m*p>=raw),st=m*p;
  const lo=Math.floor(min/st)*st,hi=Math.ceil(max/st)*st,t=[]; for(let v=lo;v<=hi+1e-9;v+=st)t.push(+v.toFixed(6)); return t;
}
function chartKmL(cycles,fs){
  const W=360,H=230,l=34,r=10,t=12,b=28,n=cycles.length; if(!n)return '';
  const vals=cycles.map(c=>c.kmL).concat(Object.values(fs).filter(s=>s.kmL).map(s=>s.kmL)),ticks=nice(Math.min(...vals),Math.max(...vals)),lo=ticks[0],hi=ticks[ticks.length-1];
  const x=i=>l+(n<2?(W-l-r)/2:i*(W-l-r)/(n-1)), y=v=>t+(H-t-b)*(1-(v-lo)/((hi-lo)||1));
  let s='<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Km por litro de cada tanque">';
  ticks.forEach(v=>{s+='<line x1="'+l+'" x2="'+(W-r)+'" y1="'+y(v)+'" y2="'+y(v)+'" stroke="var(--grid)"/><text x="'+(l-6)+'" y="'+(y(v)+4)+'" text-anchor="end">'+nf(v,v%1?1:0)+'</text>';});
  FUELS.forEach(f=>{const a=fs[f]; if(a&&a.kmL&&a.n>1)s+='<line x1="'+l+'" x2="'+(W-r)+'" y1="'+y(a.kmL)+'" y2="'+y(a.kmL)+'" stroke="'+FUEL_VAR[f]+'" stroke-dasharray="4 4" stroke-width="1.5" opacity=".8"/>';});
  cycles.forEach((c,i)=>{s+='<circle cx="'+x(i)+'" cy="'+y(c.kmL)+'" r="4.5" fill="'+FUEL_VAR[c.fuel]+'" stroke="var(--card)" stroke-width="1.5"><title>'+esc(dmy(c.date)+' · '+c.station+' · '+nf(c.kmL,1)+' km/L')+'</title></circle>';});
  s+='<text x="'+l+'" y="'+(H-8)+'">'+dm(cycles[0].date)+'</text>'+(n>1?'<text x="'+(W-r)+'" y="'+(H-8)+'" text-anchor="end">'+dm(cycles[n-1].date)+'</text>':'')+'</svg>';
  return s;
}
function hbars(items,o){
  o=o||{}; if(!items.length)return '';
  const W=360,l=8,r=8,rowH=46,top=o.refs?18:4,H=top+items.length*rowH+4;
  let lo=0,hi=0; items.forEach(i=>{lo=Math.min(lo,i.value);hi=Math.max(hi,i.value);}); (o.refs||[]).forEach(v=>{lo=Math.min(lo,v);hi=Math.max(hi,v);});
  const span=(hi-lo)||1; lo-=lo<0?span*.3:0; hi+=hi>0?span*.3:0;
  const x=v=>l+(v-lo)/(hi-lo)*(W-l-r), z=x(0);
  let s='<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(o.aria||'Gráfico de barras')+'">';
  (o.refs||[]).forEach(v=>{s+='<line x1="'+x(v)+'" x2="'+x(v)+'" y1="'+top+'" y2="'+(H-2)+'" stroke="var(--grid)" stroke-dasharray="3 3"/><text x="'+x(v)+'" y="11" text-anchor="middle">'+esc(o.refLabel?o.refLabel(v):v)+'</text>';});
  s+='<line x1="'+z+'" x2="'+z+'" y1="'+top+'" y2="'+(H-2)+'" stroke="var(--grid)"/>';
  items.forEach((it,i)=>{
    const y0=top+i*rowH, x1=x(it.value), bx=Math.min(z,x1), bw=Math.max(2,Math.abs(x1-z)), pos=it.value>=0;
    s+='<text class="t" x="'+l+'" y="'+(y0+13)+'">'+esc(it.label.length>44?it.label.slice(0,43)+'…':it.label)+'</text>'+
      '<rect x="'+bx+'" y="'+(y0+19)+'" width="'+bw+'" height="16" rx="4" fill="'+it.color+'"><title>'+esc(it.label+': '+it.text)+'</title></rect>'+
      '<text class="v" x="'+(pos?bx+bw+6:bx-6)+'" y="'+(y0+31)+'" text-anchor="'+(pos?'start':'end')+'">'+esc(it.text)+'</text>';
  });
  return s+'</svg>';
}
function chartMonths(ms){
  const m=ms.slice(-8); if(!m.length)return ''; const W=360,H=200,l=44,r=8,t=14,b=26,ticks=nice(0,Math.max(...m.map(a=>a.total))),hi=ticks[ticks.length-1];
  const y=v=>t+(H-t-b)*(1-v/hi), bw=(W-l-r)/m.length;
  let s='<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Gasto por mês">';
  ticks.forEach(v=>{s+='<line x1="'+l+'" x2="'+(W-r)+'" y1="'+y(v)+'" y2="'+y(v)+'" stroke="var(--grid)"/><text x="'+(l-6)+'" y="'+(y(v)+4)+'" text-anchor="end">'+nf(v,0)+'</text>';});
  m.forEach((a,i)=>{const bx=l+i*bw+bw*.18,w=bw*.64;s+='<rect x="'+bx+'" y="'+y(a.total)+'" width="'+w+'" height="'+(y(0)-y(a.total))+'" rx="4" fill="var(--acc)"><title>'+esc(mLabel(a.month)+': '+brl(a.total))+'</title></rect><text x="'+(bx+w/2)+'" y="'+(H-8)+'" text-anchor="middle">'+mLabel(a.month)+'</text>';});
  return s+'</svg>';
}

/* ---------- panels ---------- */
function vlabel(v){return {suspeito:'Suspeito',atencao:'Atenção',ok:'OK',poucos:'Poucos dados',semref:'Sem comparação'}[v];}
const vcolor={suspeito:'var(--bad)',atencao:'var(--f2)',ok:'var(--ok)',poucos:'var(--mute)',semref:'var(--mute)'};
function renderPan(){
  const a=analyze(S.items), valid=a.cycles.filter(c=>c.valid), fs=fuelStats(a.cycles), tot=sumC(valid);
  const spent=S.items.reduce((s,x)=>s+x.total,0), litres=S.items.reduce((s,x)=>s+x.litres,0);
  if(!S.items.length){$('#s-pan').innerHTML='<div class="card empty"><b>Ainda sem abastecimentos</b>Registre o primeiro na aba Registrar. Com dois tanques cheios eu já calculo o km/L.</div>';return;}
  let h='<div class="kpis">'+
   '<div class="kpi"><small>Km/L (média)</small><b>'+(tot.kmL?nf(tot.kmL,1):'—')+'</b><span>'+valid.length+' tanque'+(valid.length===1?'':'s')+' medido'+(valid.length===1?'':'s')+'</span></div>'+
   '<div class="kpi"><small>Custo por km</small><b>'+(tot.rkm?brl(tot.rkm):'—')+'</b><span>todos os combustíveis</span></div>'+
   '<div class="kpi"><small>Gasto total</small><b>'+brl(spent)+'</b><span>'+S.items.length+' abastecimento'+(S.items.length===1?'':'s')+'</span></div>'+
   '<div class="kpi"><small>Litros</small><b>'+nf(litres,1)+'</b><span>'+nf(valid.reduce((s,c)=>s+c.km,0),0)+' km medidos</span></div></div>';
  if(!valid.length){
    h+='<div class="card"><h2>Faltam dados para o km/L</h2><ol class="steps"><li>Encha o tanque até desarmar e marque "tanque cheio".</li><li>Rode até a reserva e encha de novo, informando os km rodados.</li><li>Aí o km/L aparece aqui. Depois de uns 3 tanques por posto, o veredito dos postos fica confiável.</li></ol></div>';
  } else {
    const present=FUELS.filter(f=>fs[f].n>0);
    h+='<div class="card"><h2>Km/L de cada tanque</h2>'+chartKmL(valid,fs)+'<div class="legend">'+present.map(f=>'<span><span class="dot" style="background:'+FUEL_VAR[f]+'"></span>'+esc(f)+(fs[f].n>1?' · média '+nf(fs[f].kmL,1):'')+'</span>').join('')+'</div>'+(present.some(f=>fs[f].n>1)?'<div class="hint">Linhas tracejadas = média do combustível.</div>':'')+'</div>';
    h+='<div class="card"><h2>Rendimento por combustível (km/L)</h2>'+hbars(present.map(f=>({label:f+' · '+fs[f].n+' tanque'+(fs[f].n===1?'':'s'),value:fs[f].kmL,text:nf(fs[f].kmL,1)+' km/L',color:FUEL_VAR[f]})),{aria:'Km por litro por combustível'})+'</div>';
    h+='<div class="card"><h2>Custo por km (R$)</h2>'+hbars(present.map(f=>({label:f,value:fs[f].rkm,text:brl(fs[f].rkm)+'/km',color:FUEL_VAR[f]})),{aria:'Custo por km por combustível'})+'<div class="hint">Mostra qual combustível sai mais barato por quilômetro, já considerando o rendimento de cada um.</div></div>';
  }
  const ms=monthly(S.items); if(ms.length)h+='<div class="card"><h2>Gasto por mês (R$)</h2>'+chartMonths(ms)+'</div>';
  const ex=a.cycles.filter(c=>!c.valid).length; if(ex)h+='<div class="hint" style="padding:0 4px">'+ex+' ciclo'+(ex===1?'':'s')+' ficou'+(ex===1?'':'ram')+' de fora das médias (troca de combustível ou km faltando).</div>';
  $('#s-pan').innerHTML=h;
}
function renderPos(){
  const a=analyze(S.items), ss=stationStats(a.fills,a.cycles,S.settings), o=S.settings;
  let h='';
  if(!ss.length){h='<div class="card empty"><b>Nenhum posto ainda</b>Registre abastecimentos com o nome do posto. Cada posto é comparado com os outros do mesmo combustível.</div>';}
  else{
    const withDiff=ss.filter(s=>s.diff!=null);
    if(withDiff.length)h+='<div class="card"><h2>Km/L de cada posto vs. os outros</h2>'+hbars(withDiff.map(s=>({label:s.name+' · '+s.fuel,value:s.diff,text:pctS(s.diff),color:vcolor[s.verdict]})),{refs:[-o.warn/100,-o.suspect/100],refLabel:v=>nf(v*100,0)+'%',aria:'Diferença de rendimento por posto'})+
      '<div class="hint">Barra para a esquerda = o carro rendeu menos nesse posto do que nos demais. Linhas tracejadas: limites de Atenção e Suspeito.</div></div>';
    h+=ss.map(s=>{
      const pr=Math.min(100,s.cyc/o.minCycles*100);
      return '<div class="card"><div class="sc-head"><div><b>'+esc(s.name)+'</b><div class="hint" style="margin:0"><span class="dot" style="background:'+FUEL_VAR[s.fuel]+'"></span>'+esc(s.fuel)+' · última visita '+dm(s.last)+'</div></div><span class="badge b-'+s.verdict+'">'+vlabel(s.verdict)+'</span></div>'+
        '<div class="sc-nums"><div><small>Km/L no posto</small><b>'+(s.kmL?nf(s.kmL,1):'—')+'</b></div><div><small>vs. outros postos</small><b>'+(s.diff!=null?pctS(s.diff):'—')+'</b></div><div><small>Preço médio</small><b>'+(s.pricePerL?brl(s.pricePerL):'—')+'</b></div></div>'+
        (s.cyc<o.minCycles?'<div class="bar"><i style="width:'+pr+'%"></i></div><div class="hint">'+s.cyc+' de '+o.minCycles+' tanques cheios medidos para opinar.</div>':'')+
        (s.verdict==='semref'?'<div class="hint">Preciso de pelo menos 2 tanques medidos em outro posto com o mesmo combustível para comparar.</div>':'')+
        (s.margin!=null&&s.diff!=null&&s.cyc>=o.minCycles?'<div class="hint">Margem de erro estimada: ±'+nf(s.margin*100,1)+'%. '+(Math.abs(s.diff)<s.margin?'A diferença está dentro da margem, pode ser acaso.':'A diferença é maior que a margem.')+'</div>':'')+
        (s.lat!=null?'<div class="hint"><a href="https://www.google.com/maps?q='+s.lat+','+s.lng+'" data-ext target="_blank" rel="noopener">Ver no mapa</a></div>':'')+'</div>';
    }).join('');
  }
  h+='<div class="card"><h2>Como o veredito é calculado</h2><p style="margin:0;font-size:14px">Para cada posto uso só tanques cheios seguidos (da reserva até a reserva) com o mesmo combustível. O km/L do posto é comparado com o km/L dos outros postos no mesmo combustível. Se o posto estiver '+o.warn+'% abaixo, fica em Atenção; '+o.suspect+'% abaixo, Suspeito. Só opino com '+o.minCycles+' tanques ou mais.</p>'+
    '<details><summary>Ajustar critérios</summary><div class="row" style="margin-top:10px"><div><label class="l" for="cMin">Tanques mínimos</label><input type="text" id="cMin" inputmode="numeric" value="'+o.minCycles+'"></div><div><label class="l" for="cWarn">Atenção (%)</label><input type="text" id="cWarn" inputmode="decimal" value="'+o.warn+'"></div><div><label class="l" for="cSus">Suspeito (%)</label><input type="text" id="cSus" inputmode="decimal" value="'+o.suspect+'"></div></div><div style="margin-top:10px"><button class="btn sec sm" id="btnCrit">Aplicar</button></div></details></div>';
  $('#s-pos').innerHTML=h;
}
function renderHis(){
  const a=analyze(S.items); let h='';
  if(!a.fills.length)h='<div class="card empty"><b>Histórico vazio</b>Os abastecimentos que você registrar aparecem aqui.</div>';
  else{
    h+='<div class="card">'+[...a.fills].reverse().map(f=>{
      let kml='';
      if(f.cycle&&f.cycle.ok)kml='<small>'+nf(f.cycle.kmL,1)+' km/L'+(f.cycle.valid?'':' ⚠')+'</small>'; else if(f.baseline)kml='<small>ponto de partida</small>'; else if(f.pending)kml='<small>parcial</small>';
      return '<div class="item" data-edit="'+esc(f.id)+'" role="button" tabindex="0"><div class="a"><b>'+esc(f.station||'Sem posto')+'</b><small><span class="dot" style="background:'+FUEL_VAR[f.fuel]+'"></span>'+esc(f.fuel)+' · '+dmy(f.date)+' · '+nf(f.litres,1)+' L'+(f.km>0?' · '+nf(f.km,0)+' km':'')+(f.lat!=null?' · 📍':'')+'</small></div><div class="r"><b>'+brl(f.total)+'</b>'+kml+'</div></div>';
    }).join('')+'</div><div class="hint" style="padding:0 4px">Toque em um item para editar ou excluir. ⚠ = ciclo fora das médias (troca de combustível ou km faltando).</div>';
  }
  h+='<div class="card"><h2>Seus dados</h2><div class="row"><button class="btn sec sm" id="btnExp">Exportar (CSV)</button><button class="btn sec sm" id="btnImp">Importar</button></div>';
  if(S.showExport)h+='<p class="hint">Copie o texto abaixo e guarde onde quiser.</p><textarea id="taExp" readonly>'+esc(toCSV(S.items))+'</textarea><div style="margin-top:8px"><button class="btn sm" id="btnCopy">Copiar</button> <button class="btn sm" id="btnShare">Salvar / compartilhar arquivo</button> <span id="copyMsg" class="hint"></span></div>';
  if(S.showImport)h+='<p class="hint">Cole linhas no formato do CSV exportado (data,posto,combustível,litros,valor,km,tanque cheio). Cada linha vira um abastecimento.</p><textarea id="taImp" placeholder="2026-11-12,Posto X,Álcool,42.5,198.90,410,sim"></textarea><div style="margin-top:8px"><label class="btn sec sm" for="fImp" style="display:inline-block;cursor:pointer">Escolher arquivo .csv</label><input type="file" id="fImp" accept=".csv,text/csv,text/plain" style="display:none"></div><div style="margin-top:8px"><button class="btn sm" id="btnDoImp">Importar</button> <span id="impMsg" class="hint"></span></div>';
  h+='</div>';
  $('#s-his').innerHTML=h;
}
let importing=false;
async function doImport(){
  if(importing)return; importing=true;
  const b=$('#btnDoImp'); if(b)b.disabled=true;
  try{ await runImport(); } finally{ importing=false; const b2=$('#btnDoImp'); if(b2)b2.disabled=false; }
}
async function runImport(){
  const r=parseCSV(val('taImp'),store.items(),uid,Date.now()); let ok=0,fail=false;
  for(const rec of r.records){
    const k=fillKey(rec); if(store.items().some(x=>fillKey(x)===k)){r.dup++;continue;}
    if(await store.save(rec))ok++; else {fail=true;break;}
  }
  syncItems(); renderAll(); const m=$('#impMsg'); if(!m)return;
  if(fail){m.textContent=SAVE_FAIL;return;}
  const parts=[]; if(ok)parts.push(ok+' importado'+(ok===1?'':'s')); if(r.dup)parts.push(r.dup+' repetido'+(r.dup===1?'':'s')+' pulado'+(r.dup===1?'':'s')); if(r.bad)parts.push(r.bad+' linha(s) ignorada(s)');
  m.textContent=(parts.length?parts.join(', '):'0 importados')+'.';
}
function startEdit(id){
  const x=S.items.find(i=>i.id===id); if(!x)return;
  S.editing=id; S.fuel=x.fuel; S.full=!!x.full; S.confirmDel=false; S.draftWarn=null; S.kmAuto=false;
  S.loc=x.lat!=null?{lat:x.lat,lng:x.lng,acc:x.acc||0}:null;
  $('#fStation').value=x.station||''; $('#fLitres').value=String(x.litres).replace('.',','); $('#fTotal').value=String(x.total).replace('.',',');
  $('#fKm').value=x.km>0?String(x.km).replace('.',','):''; $('#fOdo').value=x.odo!=null?x.odo:''; $('#fDate').value=x.date;
  $('#fFull').setAttribute('aria-pressed',String(S.full)); $('#locMsg').innerHTML=''; $('#warn').innerHTML='';
  renderFuelSeg(); renderChips(); renderBtns(); updateLive(); setTab('reg'); window.scrollTo({top:0});
}

/* ---------- tabs / render ---------- */
function setTab(t){
  S.tab=t; $$('section').forEach(s=>s.classList.toggle('on',s.id==='s-'+t));
  $$('nav button').forEach(b=>b.toggleAttribute('aria-current',b.dataset.tab===t)); $$('nav button').forEach(b=>{if(b.dataset.tab===t)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
  renderAll(); window.scrollTo({top:0});
}
function renderAll(){
  $('#result').innerHTML=S.tab==='reg'&&S.lastResult?S.lastResult:'';
  renderChips(); updateLive();
  if(S.tab==='pan')renderPan(); if(S.tab==='pos')renderPos(); if(S.tab==='his')renderHis();
}

/* ---------- events ---------- */
document.addEventListener('click',async e=>{
  const t=e.target.closest('button,[data-edit],a'); if(!t)return;
  if(t.matches('a[data-ext]')){e.preventDefault();Platform.openExternal(t.href);return;}
  if(t.dataset.tab){S.lastResult=t.dataset.tab==='reg'?S.lastResult:null; setTab(t.dataset.tab);return;}
  if(t.dataset.fuel){S.fuel=t.dataset.fuel;renderFuelSeg();return;}
  if(t.dataset.station!=null){$('#fStation').value=t.dataset.station;renderChips();return;}
  if(t.dataset.edit){startEdit(t.dataset.edit);return;}
  switch(t.id){
    case 'fFull':S.full=!S.full;t.setAttribute('aria-pressed',String(S.full));return;
    case 'btnLoc':useLocation();return;
    case 'btnSave':onSave();return;
    case 'btnCancel':resetForm(true);renderAll();return;
    case 'btnDel':S.confirmDel=true;renderBtns();return;
    case 'btnDel2':{const id=S.editing;if(!await store.del(id)){saveFail();return;}syncItems();S.lastResult='<div class="card"><h2>Abastecimento excluído</h2></div>';resetForm(true);renderAll();return;}
    case 'btnCrit':{const m=parseNum(val('cMin')),w=parseNum(val('cWarn')),s=parseNum(val('cSus'));
      if(m>=1&&w>0&&s>=w){S.settings={minCycles:Math.round(m),warn:w,suspect:s};try{await store.setJSON('cc_settings',S.settings);}catch(x){} renderPos();}return;}
    case 'btnExp':S.showExport=!S.showExport;S.showImport=false;renderHis();return;
    case 'btnImp':S.showImport=!S.showImport;S.showExport=false;renderHis();return;
    case 'btnDoImp':doImport();return;
    case 'btnRetry':initStore();return;
    case 'btnShare':{const m=$('#copyMsg');const r=await Platform.shareCSV(csvFileName(todayISO()),toCSV(store.items()));
      if(r.ok)m.textContent='Backup pronto.'; else if(r.reason!=='cancel')m.textContent='Não consegui gerar o arquivo. Use Copiar.'; else m.textContent='';return;}
    case 'btnCopy':{const m=$('#copyMsg');try{await navigator.clipboard.writeText($('#taExp').value);m.textContent='Copiado.';}catch(x){$('#taExp').select();m.textContent='Selecione e copie o texto manualmente.';}return;}
  }
});
document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.dataset&&e.target.dataset.edit){e.preventDefault();startEdit(e.target.dataset.edit);}});
['fLitres','fTotal','fKm','fOdo','fStation','fDate'].forEach(id=>$('#'+id).addEventListener('input',()=>{
  S.draftWarn=null;
  if(id==='fKm')S.kmAuto=false;
  if(id==='fOdo'){const o=parseNum(val('fOdo')),lo=lastOdo(S.editing); if(o>0&&lo!=null&&o>lo&&(!val('fKm')||S.kmAuto)){$('#fKm').value=String(o-lo).replace('.',',');S.kmAuto=true;}}
  if(id==='fStation')renderChips();
  updateLive();
}));

document.addEventListener('change',async e=>{
  if(e.target.id!=='fImp')return;
  const f=e.target.files&&e.target.files[0]; if(!f)return;
  let txt; try{txt=await f.text();}catch(x){const m=$('#impMsg'); if(m)m.textContent='Não consegui ler o arquivo.'; return;}
  $('#taImp').value=txt; e.target.value=''; doImport();
});
Platform.onBack(()=>{
  const a=backAction({editing:S.editing,tab:S.tab});
  if(a==='cancelEdit'){resetForm(true);renderAll();}
  else if(a==='toReg')setTab('reg');
  else Platform.exitApp();
});
Platform.applyStatusBar(matchMedia('(prefers-color-scheme: dark)').matches);
matchMedia('(prefers-color-scheme: dark)').addEventListener('change',e=>Platform.applyStatusBar(e.matches));

resetForm(true); initStore();
})();
