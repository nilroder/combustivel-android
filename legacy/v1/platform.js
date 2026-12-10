(function(){
'use strict';
const TAIL=' Escolha o posto na lista de nomes ou digite.';
function geoMessage(reason){
  switch(reason){
    case 'denied':return 'A permissão de localização está bloqueada. Abra Configurações > Apps > Combustível > Permissões e ative Localização.'+TAIL;
    case 'approx':return 'Você permitiu só a localização aproximada, que não basta para reconhecer o posto. Em Configurações > Apps > Combustível > Permissões > Localização, ative "Usar localização precisa".'+TAIL;
    case 'off':return 'O GPS está desligado. Ligue a localização do aparelho e tente de novo.'+TAIL;
    case 'timeout':return 'Não consegui sinal de GPS a tempo. Tente num lugar mais aberto.'+TAIL;
    default:return 'Não consegui pegar a localização aqui.'+TAIL;
  }
}
const win=()=>typeof window!=='undefined'?window:null;
const cap=()=>{const w=win();return w&&w.Capacitor||null;};
const plug=n=>{const c=cap();return c&&c.Plugins&&c.Plugins[n]||null;};
const isNative=()=>{const c=cap();return !!(c&&c.isNativePlatform&&c.isNativePlatform());};

const prefsAdapter={
  async get(key){
    if(isNative()){const r=await plug('Preferences').get({key});return r&&r.value!=null?r.value:null;}
    try{return localStorage.getItem(key);}catch(e){return null;}
  },
  async set(key,value){
    if(isNative()){await plug('Preferences').set({key,value});return;}
    localStorage.setItem(key,value);
  }
};

function mapGeoError(e){
  const m=String(e&&(e.message||e)||'').toLowerCase();
  if(/location services|disabled|not enabled|turned off/.test(m))return 'off';
  if(/timeout|timed out/.test(m))return 'timeout';
  if(/denied|permission/.test(m))return 'denied';
  return 'unavailable';
}

async function getPosition(){
  if(isNative()){
    const G=plug('Geolocation');
    try{
      let pm=await G.checkPermissions();
      if(pm.location!=='granted'&&pm.coarseLocation!=='granted'){
        pm=await G.requestPermissions({permissions:['location','coarseLocation']});
      }
      if(pm.location!=='granted'){
        return {ok:false,reason:pm.coarseLocation==='granted'?'approx':'denied'};
      }
      const p=await G.getCurrentPosition({enableHighAccuracy:true,timeout:12000,maximumAge:30000});
      return {ok:true,lat:p.coords.latitude,lng:p.coords.longitude,acc:p.coords.accuracy};
    }catch(e){return {ok:false,reason:mapGeoError(e)};}
  }
  return new Promise(resolve=>{
    if(typeof navigator==='undefined'||!navigator.geolocation){resolve({ok:false,reason:'unavailable'});return;}
    navigator.geolocation.getCurrentPosition(
      p=>resolve({ok:true,lat:p.coords.latitude,lng:p.coords.longitude,acc:p.coords.accuracy}),
      e=>resolve({ok:false,reason:e&&e.code===1?'denied':e&&e.code===3?'timeout':'unavailable'}),
      {enableHighAccuracy:true,timeout:12000,maximumAge:30000});
  });
}

async function openExternal(url){
  if(isNative()){
    try{await plug('AppLauncher').openUrl({url});return;}
    catch(e){win().open(url,'_system');return;}
  }
  win().open(url,'_blank','noopener');
}

async function shareCSV(fileName,text){
  if(isNative()){
    try{
      const w=await plug('Filesystem').writeFile({path:fileName,data:text,directory:'CACHE',encoding:'utf8'});
      await plug('Share').share({title:'Backup Combustível',files:[w.uri]});
      return {ok:true};
    }catch(e){
      const m=String(e&&(e.message||e)||'');
      if(/cancel/i.test(m))return {ok:false,reason:'cancel'};
      return {ok:false,reason:m||'error'};
    }
  }
  try{
    const blob=new Blob([text],{type:'text/csv;charset=utf-8'});
    const url=URL.createObjectURL(blob);
    const a=document.createElement('a');
    a.href=url;a.download=fileName;
    document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
    return {ok:true};
  }catch(e){return {ok:false,reason:String(e&&e.message||e)};}
}

async function applyStatusBar(isDark){
  if(!isNative())return;
  const S=plug('StatusBar');if(!S)return;
  try{
    await S.setStyle({style:isDark?'DARK':'LIGHT'});
    await S.setBackgroundColor({color:isDark?'#101412':'#f4f6f4'});
  }catch(e){}
}

function onBack(handler){
  if(!isNative())return;
  const A=plug('App');if(A)A.addListener('backButton',handler);
}
function exitApp(){
  if(!isNative())return;
  const A=plug('App');if(A)A.exitApp();
}

const Platform={
  get isNative(){return isNative();},
  prefsAdapter,getPosition,openExternal,shareCSV,applyStatusBar,onBack,exitApp
};
Object.assign(typeof module!=='undefined'?module.exports:window,{Platform,geoMessage});
})();
