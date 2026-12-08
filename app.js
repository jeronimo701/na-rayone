(()=>{"use strict";
const $=id=>document.getElementById(id), make=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt)e.textContent=txt;return e};
const C={coffee:["Кофе","☕","#ff91c2"],shop:["Покупки","◇","#ffcc88"],pickup:["Забрать / отвезти","↗","#98e7d4"],other:["Другое","✦","#c7bbff"],gift:["Подарок","◇","#ff9abd"],food:["Еда","⊙","#ffc479"],home:["Дом","⌂","#b8c8fa"],date:["Свидание","♡","#ff98ad"]};
const ICON={coffee:'<path d="M4 8h12v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4zm12 1h2a3 3 0 0 1 0 6h-2M3 21h15M8 3v2m4-2v2"/>',shop:'<path d="M5 8h14l2 13H3zM9 9V6a3 3 0 0 1 6 0v3"/>',pickup:'<path d="m3 7 9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4m-9 4v10m-5-16 9 4"/>',other:'<path d="m12 2 2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6z"/>'};
Object.assign(ICON,{gift:'<path d="M3 9h18v4H3zm2 4h14v8H5zm7-4v12m0-12C3 9 6 1 10 5l2 4c9 0 6-8 2-4z"/>',food:'<path d="M5 3v7m3-7v7m3-7v7M5 7h6M8 10v11m10 0V3c-3 2-4 5-4 8h4"/>',home:'<path d="m3 11 9-8 9 8M5 10v11h14V10m-9 11v-7h4v7"/>',date:'<path d="M12 20c-3-2-8-6-8-10a4.5 4.5 0 0 1 8-3 4.5 4.5 0 0 1 8 3c0 4-5 8-8 10Z"/>'});
const glyph=k=>'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">'+ICON[k]+'</svg>';
const THEMES={zelda:["Зельда","АТЛАС РАЙОНА"],vice:["Vice City","НОЧНОЙ РАЙОН"],vi:["GTA VI","КАРТА РАЙОНА"]};
const CENTER=[55.6803,37.8972], LIMIT=8, MAXCODE=6500, KEY="district-missions-v1";
const field=(v,n)=>typeof v==="string"?v.trim().slice(0,n):"";
const uid=()=>globalThis.crypto?.randomUUID?.()||Math.random().toString(36).slice(2)+Date.now().toString(36);
const validPoint=(p)=>Array.isArray(p)&&p.length===2&&Number.isFinite(p[0])&&Number.isFinite(p[1])&&Math.abs(p[0])<=85&&Math.abs(p[1])<=180;
function clean(v){
 if(!v||typeof v!=="object")return null;
 const title=field(v.title,60),id=field(v.id,48);
 if(!title||!/^[\w-]{1,48}$/.test(id))return null;
 return {id,title,kind:Object.hasOwn(C,v.kind)?v.kind:"other",note:field(v.note,200),place:field(v.place,70),point:validPoint(v.point)?v.point.map(n=>+n.toFixed(5)):null};
}
const read=(k,f)=>{try{return JSON.parse(localStorage.getItem(k))??f}catch{return f}};
const write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}};
function token(rows){
 const value=new TextEncoder().encode(JSON.stringify({v:1,t:rows.map(clean)}));
 return btoa(String.fromCharCode(...value)).replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"");
}
function decode(code){
 if(!/^[A-Za-z0-9_-]{1,6500}$/.test(code))throw Error();
 const value=Uint8Array.from(atob(code.replaceAll("-","+").replaceAll("_","/")),x=>x.charCodeAt(0));
 const o=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(value));
 if(o?.v!==1||!Array.isArray(o.t)||o.t.length<1||o.t.length>LIMIT)throw Error();
 const cleaned=o.t.map(clean);if(cleaned.some(x=>!x)||new Set(cleaned.map(x=>x.id)).size!==cleaned.length)throw Error();return cleaned;
}
function scopeKey(str){let a=2166136261,b=0x9e3779b9;for(let i=0;i<str.length;i++){a=Math.imul(a^str.charCodeAt(i),16777619);b=Math.imul(b+str.charCodeAt(i),31)}return (a>>>0).toString(36)+(b>>>0).toString(36)}
function ping(msg){$("toast").textContent=msg;$("toast").hidden=false;clearTimeout(ping.timer);ping.timer=setTimeout(()=>$("toast").hidden=true,4500)}
let theme=read(KEY+":theme",null);
function setTheme(t,remember){
 if(!Object.hasOwn(THEMES,t))return;
 theme=t;
 document.documentElement.dataset.theme=t;
 $("theme-button").textContent="◈ "+THEMES[t][0];
 document.querySelector(".map-hud b").textContent=THEMES[t][1];
 document.querySelectorAll("[data-style]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.style===t)));
 if(remember&&map)styleMap(t);
 if(remember)write(KEY+":theme",t);
}
const firstTheme=!Object.hasOwn(THEMES,theme);
setTheme(firstTheme?"vi":theme,false);
$("theme-button").onclick=()=>$("theme-picker").showModal();
document.querySelectorAll("[data-style]").forEach(b=>b.onclick=()=>{
 setTheme(b.dataset.style,true);
 $("theme-picker").close();
});
const raw=location.hash.slice(1), isShared=raw.startsWith("missions=");
let rows=[], invalid=false;
if(isShared){try{rows=decode(raw.slice(9))}catch{invalid=true}}
else{const arr=read(KEY,[]);if(Array.isArray(arr))rows=arr.map(clean).filter(Boolean).slice(0,60)}
const ns=isShared?"recv-"+scopeKey(raw):"owner";
let done=new Set(read(KEY+":"+ns+":done",[])), focus=null, editId=null, point=null, picking=false, photoId=null, bell=0;
const photoUrl=new Map();
let dbPromise;
function db(){
 if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{const q=indexedDB.open("district-local-media",1);q.onupgradeneeded=()=>q.result.createObjectStore("photos");q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);q.onblocked=()=>reject(Error("Хранилище занято"))});
 return dbPromise;
}
async function media(method,id,value){
 const d=await db();return new Promise((ok,fail)=>{const tx=d.transaction("photos",method==="get"?"readonly":"readwrite"),s=tx.objectStore("photos"),key=ns+":"+id;
 const q=method==="put"?s.put(value,key):s[method](key);tx.oncomplete=()=>ok(q.result);tx.onerror=()=>fail(tx.error);tx.onabort=()=>fail(tx.error)});
}
async function readPhoto(r,img,del){
 if(photoUrl.has(r.id)){img.src=photoUrl.get(r.id);img.hidden=false;del.hidden=false;return}
 try{const blob=await media("get",r.id);if(!blob||!img.isConnected)return;
 if(!photoUrl.has(r.id))photoUrl.set(r.id,URL.createObjectURL(blob));
 img.src=photoUrl.get(r.id);img.hidden=false;del.hidden=false}catch{}
}
async function imageBlob(f){
 if(!["image/jpeg","image/png","image/webp"].includes(f.type)||f.size>15*1024*1024)throw Error();
 const i=await createImageBitmap(f);
 try{const c=document.createElement("canvas"),sc=Math.min(1,1280/Math.max(i.width,i.height));
 c.width=Math.max(1,Math.round(i.width*sc));c.height=Math.max(1,Math.round(i.height*sc));c.getContext("2d").drawImage(i,0,0,c.width,c.height);
 const blob=await new Promise(ok=>c.toBlob(ok,"image/webp",.83));if(!blob)throw Error();return blob
 }finally{i.close()}
}
function forgetPhoto(id){if(photoUrl.has(id)){URL.revokeObjectURL(photoUrl.get(id));photoUrl.delete(id)}}
const map=window.L?L.map("map",{zoomControl:false,scrollWheelZoom:true}).setView(CENTER,14):null;
const markers=map?L.layerGroup().addTo(map):null;
const draftMarker=map?L.layerGroup().addTo(map):null;
const MAP_PALETTES={
 zelda:{paper:"#e8d8b4",land:"#dacaa5",park:"#b5ba85",water:"#8bafb1",major:"#faf0d2",road:"#f1e5c6",casing:"#b9a67c",building:"#cbb891",name:"#393022",halo:"#f8edce"},
 vice:{paper:"#242044",land:"#302954",park:"#385258",water:"#21437a",major:"#f18bb3",road:"#a3a4d4",casing:"#49406a",building:"#494270",name:"#f3dfff",halo:"#211b40"},
 vi:{paper:"#c9c9db",land:"#bcbdd3",park:"#8eaf80",water:"#288fb0",major:"#ffebbd",road:"#eef1f9",casing:"#9ca7bc",building:"#acaec8",name:"#20293d",halo:"#f5f7ff"}
};
let vector=null,raster=null,styleRevision=0,styleRaw=null,startTimer=0;
function colourStyle(raw,t){
 const spec=structuredClone(raw),p=MAP_PALETTES[t];
 // OpenFreeMap supplies real vector layers; re-colour the layers independently.
 for(const l of spec.layers){
  const id=l.id, k=l["source-layer"], paint=l.paint||(l.paint={});
  if(l.type==="background")paint["background-color"]=p.paper;
  if(l.type==="fill"){
   if(id==="water"||k==="water")paint["fill-color"]=p.water;
   else if(k==="park"||k==="landcover"||/pitch|cemetery/.test(id))paint["fill-color"]=p.park;
   else if(k==="building")paint["fill-color"]=p.building;
   else if(k==="landuse")paint["fill-color"]=p.land;
  }
  if(l.type==="line"&&k==="waterway")paint["line-color"]=p.water;
  if(l.type==="line"&&k==="transportation"&&/^(road|bridge|tunnel)_/.test(id)&&!/rail|hatching|path/.test(id))
   paint["line-color"]=id.endsWith("_casing")?p.casing:/motorway|trunk|primary/.test(id)?p.major:p.road;
  if(l.type==="symbol"&&l.layout?.["text-field"]&&!/shield|highway/.test(id)){
   paint["text-color"]=p.name;paint["text-halo-color"]=p.halo;paint["text-halo-width"]=1.4;
   if(["place","water_name","poi"].includes(k))l.layout["text-field"]=["coalesce",["get","name:ru"],["get","name"],["get","name:en"],""];
  }
 }
 return spec;
}
function useRaster(){
 clearTimeout(startTimer);
 if(vector){map.removeLayer(vector);vector=null}
 $("map").classList.remove("vector-map");
 if(raster)return;
 let received=false;
 raster=L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(map);
 raster.on("tileload",()=>{received=true;$("map-error").hidden=true});
 raster.on("tileerror",()=>{if(!received)$("map-error").hidden=false});
}
async function styleMap(t){
 const revision=++styleRevision;
 if(!L.maplibreGL){useRaster();return}
 try{
  styleRaw??=fetch("https://tiles.openfreemap.org/styles/liberty",{signal:AbortSignal.timeout(6500)}).then(r=>{if(!r.ok)throw Error();return r.json()}).catch(e=>{styleRaw=null;throw e});
  const variant=colourStyle(await styleRaw,t);if(revision!==styleRevision)return;
  if(vector){vector.getMaplibreMap().setStyle(variant,{diff:false});return}
  vector=L.maplibreGL({style:variant,interactive:false,attribution:'<a href="https://openfreemap.org/">OpenFreeMap</a> · <a href="https://www.openmaptiles.org/">© OpenMapTiles</a> · <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>'}).addTo(map);
  startTimer=setTimeout(()=>{if(!$("map").classList.contains("vector-map"))useRaster()},11000);
  vector.getMaplibreMap().once("load",()=>{
   if(!vector)return;clearTimeout(startTimer);
   if(raster){map.removeLayer(raster);raster=null}
   $("map").classList.add("vector-map");$("map-error").hidden=true;
  });
 }catch{if(revision===styleRevision)useRaster()}
}
if(map){
 map.attributionControl.setPrefix(false);
 L.control.zoom({position:"bottomleft",zoomInTitle:"Приблизить",zoomOutTitle:"Отдалить"}).addTo(map);
 map.on("click",e=>useMapPoint(e.latlng));
 styleMap(theme);
}else{$("map-error").hidden=false}
function fit(){if(!map)return;const points=rows.filter(x=>x.point).map(x=>x.point);if(points.length===1)map.setView(points[0],15);else if(points.length)map.fitBounds(points,{padding:[48,48],maxZoom:16});else map.setView(CENTER,14)}
function drawMap(){if(!map)return;markers.clearLayers();
 for(const r of rows){if(!r.point)continue;
 const [,sign,color]=C[r.kind];
 const icon=L.divIcon({className:"mission-pin",html:'<span class="pin'+(r.id===focus?' focused':'')+'" style="--pin:'+color+'">'+glyph(r.kind)+'</span>',iconSize:[35,35]});
 const pin=L.marker(r.point,{icon,title:r.title}).addTo(markers);
 pin.on("click",e=>{if($("editor").open)useMapPoint(e.latlng);else activate(r,true)});
 }}
function activate(r,scroll=false){focus=r.id;if(map&&r.point)map.setView(r.point,Math.max(map.getZoom(),15));render();if(scroll){document.querySelector(".card.active")?.scrollIntoView({block:"nearest",behavior:"smooth"})}}
function action(t,fn,group){const b=make("button","",t);b.type="button";b.addEventListener("click",fn);if(group)group.append(b);return b}
function render(){
 $("count").textContent=rows.length+" МИССИЙ · "+rows.filter(r=>done.has(r.id)).length+" ГОТОВО";
 $("share").disabled=!rows.length;
 $("list").replaceChildren();
 if(!rows.length){$("list").append(make("p","empty",invalid?"Ссылка повреждена или не поддерживается.":"Пока пусто. Добавь поручение или открой пример."));}
 for(const r of rows){
 const [label,sign,color]=C[r.kind],card=make("article","card"+(focus===r.id?" active":"")+(done.has(r.id)?" done":""));card.style.setProperty("--tag",color);
 const open=action("",()=>activate(r));open.className="card-open";const b=make("span","badge");b.innerHTML=glyph(r.kind);b.setAttribute("aria-hidden","true");
 const name=make("div");name.append(make("span","type",label),make("h3","",r.title));open.append(b,name);card.append(open);
 if(r.note)card.append(make("p","",r.note));if(r.place||r.point)card.append(make("div","place",r.place||(r.point.join(", "))));
 const ops=make("div","card-ops");card.append(ops);
 action(done.has(r.id)?"Вернуть в список":"Готово",()=>{if(done.has(r.id))done.delete(r.id);else done.add(r.id);if(!write(KEY+":"+ns+":done",[...done]))ping("Отметка не сохранилась");render()},ops);
 action("Фото",()=>{photoId=r.id;$("photo").click()},ops);
 const del=action("Убрать фото",async()=>{try{await media("delete",r.id);forgetPhoto(r.id);render()}catch{ping("Не удалось удалить фото")}},ops);
 del.hidden=true;
 if(!isShared){
  action("Править",()=>openEditor(r),ops);
  action("Удалить",()=>{deleteId=r.id;$("delete-info").textContent="«"+r.title+"» и её метка исчезнут с этой доски. Уже отправленные копии не изменятся.";$("deletion").showModal()},ops).classList.add("remove-mission");
 }
 const img=make("img");img.hidden=true;img.alt="Фото к миссии";card.append(img);
 $("list").append(card);readPhoto(r,img,del);
 }
 drawMap();
}
function saveRows(next){if(!write(KEY,next)){ping("Браузер не сохранил изменения");return false}rows=next;return true}
let deleteId=null;
$("delete-confirm").onclick=()=>{
 if(!deleteId||!rows.some(r=>r.id===deleteId)){$("deletion").close();return}
 const id=deleteId;
 if(!saveRows(rows.filter(r=>r.id!==id)))return;
 if(focus===id)focus=null;
 done.delete(id);write(KEY+":"+ns+":done",[...done]);
 media("delete",id).catch(()=>{});forgetPhoto(id);
 $("deletion").close();render();ping("Миссия удалена");
};
function icons(k){
 $("mission-form").elements.kind.value=k;
 $("icon-grid").querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.kind===k)));
 paintPoint();
}
for(const [k,[name,,color]] of Object.entries(C)){
 const b=action("",()=>icons(k),$("icon-grid"));b.dataset.kind=k;b.style.setProperty("--icon-tone",color);
 const symbol=make("span","icon-symbol");symbol.innerHTML=glyph(k);b.append(symbol,make("span","",name));b.setAttribute("aria-pressed","false");
}
function openEditor(r){const m=$("mission-form").elements;r=r||{title:"",kind:"other",note:"",place:"",point:null};
 editId=r.id??null;point=r.point;m.title.value=r.title;m.note.value=r.note;m.place.value=r.place;
 $("edit-title").textContent=editId?"Правка миссии":"Новая миссия";
 if(!$("editor").open)$("editor").show();icons(r.kind);m.title.focus({preventScroll:true})}
function paintPoint(){
 $("coords").textContent=point?"Метка: "+point.join(", ")+" · кликни карту, чтобы перенести":"Кликни по карте. Метка появится сразу.";
 if(!draftMarker)return;
 draftMarker.clearLayers();
 if(point&&$("editor").open){
 const k=$("mission-form").elements.kind.value||"other";
 const icon=L.divIcon({className:"pending-pin",html:'<span class="pin drafting" style="--pin:'+C[k][2]+'">'+glyph(k)+'</span>',iconSize:[35,35]});
 L.marker(point,{icon,interactive:false,keyboard:false}).addTo(draftMarker);
 }
}
$("add").onclick=()=>openEditor();
$("fit").onclick=fit;
$("pick").onclick=()=>{if(!map){ping("Карта не загрузилась");return}picking=true;map.getContainer().classList.add("choosing-point");$("map-mode").textContent="КЛИК ПО КАРТЕ · ПОСТАВИТЬ МЕТКУ";$("map").scrollIntoView({block:"nearest"})};
function stopPicking(){picking=false;map?.getContainer().classList.remove("choosing-point");$("map-mode").textContent=isShared?"ОТКРОЙ МИССИЮ":"КЛИК ПО КАРТЕ · НОВАЯ МИССИЯ";paintPoint()}
function useMapPoint(latlng){
 if(isShared||$("theme-picker").open||$("sharing").open||$("deletion").open)return;
 const p=map.wrapLatLng(latlng);
 if(!validPoint([p.lat,p.lng])){ping("Выбери точку ближе к городу");return}
 const selected=[+p.lat.toFixed(5),+p.lng.toFixed(5)];
 if($("editor").open){point=selected;stopPicking()}
 else openEditor({point:selected,title:"",kind:"other",note:"",place:""});
}
$("editor").addEventListener("close",()=>{point=null;stopPicking()});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&$("editor").open&&!$("theme-picker").open&&!$("sharing").open&&!$("deletion").open){e.preventDefault();$("editor").close()}});
document.querySelectorAll("[data-close]").forEach(b=>b.addEventListener("click",()=>$(b.dataset.close).close()));
$("mission-form").onsubmit=e=>{
 e.preventDefault();const m=e.currentTarget.elements,r=clean({id:editId||uid(),title:m.title.value,kind:m.kind.value,note:m.note.value,place:m.place.value,point});
 if(!r){ping("Добавь название");return}
 if(!editId&&rows.length>=60){ping("В доске помещается до 60 миссий");return}
 if(saveRows(editId?rows.map(x=>x.id===editId?r:x):[...rows,r])){$("editor").close();activate(r)}
};
$("sample").onclick=()=>{
 if(rows.length+3>60){ping("В доске помещается до 60 миссий");return}
 const demo=[
 {kind:"coffee",title:"Кофе на двоих",note:"Два капучино. Себе тоже возьми.",place:"Рядом со станцией",point:[55.6816,37.8965]},
 {kind:"shop",title:"Снабжение штаба",note:"Забрать что-нибудь к чаю.",place:"Магазин у сквера",point:[55.6777,37.8926]},
 {kind:"pickup",title:"Встретиться после работы",note:"Отметь как выполнено, когда будете на месте.",place:"Точка встречи",point:[55.684,37.901]}].map(x=>({...x,id:uid()}));
 if(saveRows([...rows,...demo])){render();fit()}
};
$("photo").onchange=async e=>{
 const f=e.target.files?.[0],id=photoId;e.target.value="";if(!f||!id)return;
 try{const b=await imageBlob(f);await media("put",id,b);forgetPhoto(id);render();ping("Фото сохранено только в этом браузере")}catch{ping("Фото не сохранилось. Нужен JPG, PNG или WebP до 15 МБ и доступное хранилище.")}
};
function updateURL(){
 const checked=[...$("share-list").querySelectorAll("input:checked")].map(x=>x.value),selection=rows.filter(x=>checked.includes(x.id));let msg="",url="";
 if(!selection.length)msg="Выбери хотя бы одну миссию.";
 else if(selection.length>LIMIT)msg="На одну ссылку можно выбрать до восьми миссий.";
 else{const code=token(selection);if(code.length>MAXCODE)msg="Ссылка слишком длинная. Выбери меньше миссий или сократи описания.";
 else{const u=new URL(location.href);u.search="";u.hash="missions="+code;url=u.href;msg="Фото не попадут в ссылку. На localhost и при открытии файлом ссылка доступна только на этом компьютере."}}
 $("share-url").value=url;$("share-note").textContent=msg;$("copy").disabled=!url;
}
$("share").onclick=()=>{
 $("share-list").replaceChildren();
 for(const r of rows){const l=make("label"),i=document.createElement("input");i.type="checkbox";i.value=r.id;i.checked=focus?focus===r.id:rows.length===1;i.addEventListener("change",updateURL);l.append(i,document.createTextNode(r.title));$("share-list").append(l)}
 updateURL();$("sharing").showModal();
};
$("copy").onclick=async()=>{
 const u=$("share-url");u.focus();u.select();
 try{await navigator.clipboard.writeText(u.value);$("share-note").textContent="Ссылка скопирована. Фото и отметки не передаются."}catch{$("share-note").textContent="Ссылка выделена. Нажми Ctrl+C, чтобы её скопировать."}
};
if(isShared){$("mode").textContent="ПОЛУЧЕННЫЕ ПОРУЧЕНИЯ";$("title").textContent=invalid?"Нет миссий":"Твои миссии";$("lede").textContent="Это копия из ссылки. Отметки и фотографии остаются у тебя.";["add","share","sample"].forEach(k=>$(k).hidden=true);$("home").hidden=false}
window.addEventListener("hashchange",()=>location.reload());
stopPicking();render();fit();
if(firstTheme)$("theme-picker").showModal();
})();
