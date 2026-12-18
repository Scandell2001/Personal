async function netCheck(manual){
 if(netBusy)return NET.on;netBusy=true;
 const bt=document.getElementById('netre');if(bt){bt.disabled=true;bt.textContent='Probando…'}
 let ok=navigator.onLine!==false;const url=NET_PING();
 if(url){try{const c=new AbortController(),t=setTimeout(()=>c.abort(),6000);const r=await fetch(url+(url.includes('?')?'&':'?')+'_='+Date.now(),{cache:'no-store',signal:c.signal});clearTimeout(t);ok=r.status<500}catch(e){ok=false}}
 netBusy=false;netSet(ok,manual);return ok;
}
window.addEventListener('offline',()=>netSet(false));
window.addEventListener('online',()=>netCheck());
window.addEventListener('hashchange',()=>{if(!NET.on||NET.back)netShow()});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&!NET.on)netCheck()});
setInterval(()=>{if(!NET.on&&document.visibilityState==='visible')netCheck()},20000);
if(!NET.on)netShow();
setInterval(()=>{const b=document.getElementById('netbar');if(b&&!b.hidden&&!document.hidden)netEl()},800);
/* una actualización borra la copia guardada: sin internet no se intenta, para no dejar la app sin abrir */
async function netCanUpdate(){
 try{
  if(navigator.onLine===false)throw 0;
  const c=new AbortController(),t=setTimeout(()=>c.abort(),6000),u=NET_PING();
  /* el service worker contesta desde su copia aunque no haya red: por eso se prueba contra el servidor (o con ?_net, que él deja pasar) */
  await fetch(u?u+'?_='+Date.now():location.pathname+'?_net=1&_='+Date.now(),{cache:'no-store',signal:c.signal});clearTimeout(t);return true}
 catch(e){NET_SAY('Sin conexión: no se puede actualizar ahora. La app sigue funcionando con lo guardado.');const h=document.getElementById('hup');if(h){h.classList.remove('ask');h.textContent='↻'}return false}
}
async function forceUpdate(){if(!(await netCanUpdate()))return;try{const r=await navigator.serviceWorker.getRegistrations();await Promise.all(r.map(x=>x.unregister()));const k=await caches.keys();await Promise.all(k.map(n=>caches.delete(n)))}catch(e){}try{localStorage.setItem('keep-place',JSON.stringify({t:Date.now(),v:view}))}catch(e){}location.reload()}
V.settings=()=>{
 const s=db.s;
 const rateBox=(k,label)=>`<div><label for="r_${k}">${label}</label><input id="r_${k}" data-r="${k}" inputmode="decimal" value="${esc(s[k])}"></div>`;
 const op=id=>setOpen.includes(id)?' open':'';
 app.innerHTML=`<h2>Ajustes</h2>
 <div class="actions" style="margin-top:4px"><button class="gold wide" id="goacc">Cuentas de pago</button><button class="wide" id="gotpl">Plantillas de mensajes</button><button id="gosuc">Sucursales</button><button id="goag">Agencias</button></div>
 <div style="margin-top:12px;background:#fff;border:1px solid var(--line);border-radius:16px;padding:12px 14px"><div class="row" style="align-items:center"><div><b>Versión ${APP_VER}</b><small style="display:block;color:var(--muted)">Si subiste una versión nueva y no la ves, actualiza.</small><small id="srvver" style="display:block;margin-top:4px;color:var(--muted)"></small><small style="display:block;margin-top:4px;color:var(--muted)">Espacio usado: ${((dbSize||JSON.stringify(db).length)/1048576).toFixed(1)} MB de unos 5 MB</small></div><button id="upd" class="gold" style="flex:none">Actualizar</button></div></div>
 <details data-o="neg"${op('neg')}><summary>Mi negocio</summary>
 <label for="n">Nombre del negocio</label><input id="n" value="${esc(s.name)}">
 <label for="p">Teléfono del negocio</label><input id="p" type="tel" value="${esc(s.phone)}">
 <label for="em">Correo del negocio (opcional, para que las sucursales te escriban)</label><input id="em" type="email" autocapitalize="none" value="${esc(s.email||'')}">
 <label for="lg">Logo</label><input id="lg" type="file" accept="image/*">
 <label for="r_rate">Tasa de cambio actual (CUP por 1 USD)</label><input id="r_rate" data-r="rate" inputmode="decimal" value="${esc(s.rate)}">
 <label class="chk" style="display:flex;gap:10px;align-items:flex-start;margin:8px 0"><input type="checkbox" id="r_rf" ${s.rateFloat===false?'':'checked'} style="width:auto;margin-top:3px"><span>Las facturas sin pagar siguen esta tasa<small style="display:block">Si el USD sube o baja, el cliente ve su factura más cara o más barata en CUP. Cuando se registra el primer pago, la factura se queda con la tasa de ese momento. Puedes fijar una factura concreta desde su editor.</small></span></label>
 <label for="r_rateNote">Aviso de la tasa en la factura (déjalo vacío para quitarlo)</label><input id="r_rateNote" data-r="rateNote" maxlength="60" value="${esc(s.rateNote)}">
 <label for="r_transferNote">Aviso en la cuenta de transferencia (déjalo vacío para quitarlo)</label><input id="r_transferNote" data-r="transferNote" maxlength="80" value="${esc(s.transferNote)}">
 <label for="r_groupLink">Enlace de tu grupo de WhatsApp (lo ven tus clientes directos en Cuenta; vacío = sin grupo)</label><input id="r_groupLink" data-r="groupLink" inputmode="url" autocapitalize="none" maxlength="80" placeholder="https://chat.whatsapp.com/…" value="${esc(s.groupLink)}">
 </details>
 <details data-o="tar"${op('tar')}><summary>Tarifas por libra</summary>
 <p class="muted">Lo que cobras a tus clientes por libra. Lo que te cobra cada agencia va en Ajustes > Agencias.</p>
 <p class="muted" style="margin:0 0 6px"><b>Cómo funcionan los niveles:</b> cada nivel usa su tarifa; si la dejas vacía usa la del nivel de abajo (Socio → VIP Pro → VIP → normal). Una tarifa propia puesta en la ficha del cliente manda sobre todas.</p>
 <h4 style="margin:12px 0 4px">Normal (todos los clientes)</h4>
 <div class="row">${rateBox('express','Aéreo Express')}${rateBox('air','Aéreo Carga')}</div>
 <div class="row">${rateBox('sea','Marítimo')}<div></div></div>
 <h4 style="margin:12px 0 4px">⭐ VIP</h4>
 <div class="row">${rateBox('vipExpress','Aéreo Express')}${rateBox('vipAir','Aéreo Carga')}</div>
 <div class="row">${rateBox('vipSea','Marítimo')}<div></div></div>
 <h4 style="margin:12px 0 4px">🌟 VIP Pro</h4>
 <div class="row">${rateBox('vipProExpress','Aéreo Express')}${rateBox('vipProAir','Aéreo Carga')}</div>
 <div class="row">${rateBox('vipProSea','Marítimo')}<div></div></div>
 <h4 style="margin:12px 0 4px">👑 Socio</h4>
 <div class="row">${rateBox('socioExpress','Aéreo Express')}${rateBox('socioAir','Aéreo Carga')}</div>
 <div class="row">${rateBox('socioSea','Marítimo')}<div></div></div>
 <h4 style="margin:12px 0 4px">Así queda (USD por libra)</h4>
 <div id="ratetbl"></div>
 <label for="r_socioPerks">Ventajas de los Socios (una por línea)</label><textarea id="r_socioPerks" data-r="socioPerks" rows="5">${esc(s.socioPerks)}</textarea>
 <label for="r_vipPerks">Ventajas VIP que verá el cliente (una por línea)</label><textarea id="r_vipPerks" data-r="vipPerks" rows="4">${esc(s.vipPerks)}</textarea>
 ${rateBox('deliveryCup','Tarifa habitual de Delivery (CUP)')}
 </details>
 <details data-o="tie"${op('tie')}><summary>Tiendas</summary>
 ${STORES.map(st=>`<div class="row">${rateBox('fee'+st,st+': envío'+(st==='Amazon'?'':' local'))}${rateBox('min'+st,st+': mínimo')}</div>`).join('')}
 </details>
 <div class="actions"><button class="pri wide" id="ok">Guardar ajustes</button></div>
 <details data-o="cli"${op('cli')}><summary>App de clientes</summary><div id="port"></div></details>
 <details data-o="seg"${op('seg')}><summary>Seguridad</summary><div id="sec"></div></details>
 ${window.Nativo&&Nativo.estado?`<details data-o="avt"${op('avt')}><summary>Avisos en el teléfono</summary><div id="avbox"></div></details>`:''}
 <details data-o="cop"${op('cop')}><summary>Copia de seguridad</summary>
 <p>Tus datos viven solo en este teléfono. Haz una copia cada semana y envíatela por WhatsApp.</p>
 <label class="tg" style="display:flex;justify-content:space-between;align-items:center;margin-top:10px"><span>Sonido en los avisos</span><input type="checkbox" id="sndck" ${db.s.snd!=='no'?'checked':''}></label>
 <p style="color:var(--muted);font-size:13px" id="space"></p>
 <div class="actions"><button id="exp">Compartir copia</button><button id="dl">Guardar copia</button></div>
 <label for="imp">Restaurar una copia (reemplaza los datos actuales)</label><input id="imp" type="file" accept=".json,.txt,application/json,text/plain">
 <div class="actions"><button class="del wide" id="restore" hidden>Reemplazar mis datos con esta copia</button></div></details>`;
 app.querySelectorAll('details[data-o]').forEach(d=>d.ontoggle=()=>{const k=d.dataset.o;setOpen=setOpen.filter(x=>x!==k);if(d.open)setOpen.push(k)});
 const drawRates=()=>{const g=k=>{const e=document.getElementById('r_'+k);return e?e.value.trim():String(s[k]||'')};const keep=db.s;const tmp={...s};app.querySelectorAll('[data-r]').forEach(e=>tmp[e.dataset.r]=e.value.trim());db.s=tmp;const rows=[['normal','Normal'],['vip','VIP'],['pro','VIP Pro'],['socio','Socio']].map(([lv,nm])=>`<tr><td>${nm}</td>${['express','air','sea'].map(m=>`<td>${esc(ratePriceLevel(lv,m)||'—')}</td>`).join('')}</tr>`).join('');db.s=keep;const t=document.getElementById('ratetbl');if(t)t.innerHTML=`<div style="overflow-x:auto"><table><tr><th></th><th>Express</th><th>Carga</th><th>Marítimo</th></tr>${rows}</table></div>`};drawRates();app.querySelectorAll('[data-r]').forEach(e=>e.addEventListener('input',drawRates));
 $('#ok').onclick=()=>{s.rateFloat=$('#r_rf').checked;s.name=$('#n').value.trim()||DEF.name;s.phone=$('#p').value.trim();s.email=$('#em').value.trim();app.querySelectorAll('[data-r]').forEach(e=>s[e.dataset.r]=e.value.trim());if(save()){render();toast('Ajustes guardados.')}};
 $('#lg').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;
  const url=URL.createObjectURL(f),img=await loadImg(url);URL.revokeObjectURL(url);
  if(!img)return toast('No se pudo leer esa imagen.');
  const k=Math.min(1,320/Math.max(img.width,img.height)),cv=document.createElement('canvas');
  cv.width=Math.round(img.width*k);cv.height=Math.round(img.height*k);cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height);
  const old=s.logo;s.logo=cv.toDataURL('image/png');
  if(save()){$('#hlogo').src=myLogo();toast('Logo guardado.')}else s.logo=old;
 };
 $('#upd').onclick=()=>{$('#upd').textContent='Actualizando…';forceUpdate()};
 $('#exp').onclick=async()=>{if(await makeBackup())securityBox()};
 $('#dl').onclick=()=>{download(new Blob([backupText()],{type:'application/json'}),backupName()+'.json');write(BACKUP_KEY,today());toast('Copia guardada en Descargas.')};
 securityBox();avisosBoxO();
 portalSettings();
 checkServer();
 $('#sndck').onchange=e=>{db.s.snd=e.target.checked?'':'no';save();if(e.target.checked)snd('aviso')};
 $('#space').textContent='Espacio usado en este teléfono: '+spaceTxt()+'.';
 $('#goacc').onclick=()=>go('accounts');
 $('#gotpl').onclick=()=>go('tpls');
 $('#gosuc').onclick=()=>go('branches');
 $('#goag').onclick=()=>{agD=null;go('ags')};
 $('#imp').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;
  try{
   const d=JSON.parse(await f.text());
   if(!d.s||!Array.isArray(d.clients)||!Array.isArray(d.invoices)||!d.invoices.every(i=>i&&Array.isArray(i.items)))throw 0;
   if(d.s.logo&&!String(d.s.logo).startsWith('data:image/'))d.s.logo='';
   const b=$('#restore');b.hidden=false;
   b.onclick=()=>{const pc=d.portalCfg;delete d.portalCfg;db={...blank(),...d,s:{...DEF,...d.s}};upgrade();if(pc&&typeof pc==='object'){const o={};for(const k of ['server','link','key'])if(typeof pc[k]==='string'&&pc[k])o[k]=pc[k].slice(0,300);if(Object.keys(o).length)setPortal(o)}if(save()){go('home');toast(pc&&pc.server?'Copia restaurada, con la conexión al servidor.':'Copia restaurada. Revisa la dirección del servidor y la clave en Ajustes.')}};
  }catch(err){toast('Ese archivo no es una copia válida.')}
 };
};

/* deslizar a los lados cambia de pestaña (solo en las pantallas principales) */
const TABS=[...document.querySelectorAll('nav button')].map(b=>b.dataset.go);
let sw=null;
const sideScroll=el=>{for(;el&&el!==document.body;el=el.parentElement){const o=getComputedStyle(el).overflowX;if((o==='auto'||o==='scroll')&&el.scrollWidth>el.clientWidth)return true}return false};
addEventListener('touchstart',e=>{
 sw=null;
 const t=e.touches[0];
 if(e.touches.length!==1||!TABS.includes(view[0])||$('#lock')&&!$('#lock').hidden&&getComputedStyle($('#lock')).display!=='none')return;
 if(t.clientX<28||t.clientX>innerWidth-28||e.target.closest('input,select,textarea,table,#preview')||sideScroll(e.target))return;
 sw={x:t.clientX,y:t.clientY,t:Date.now()};
},{passive:true});
addEventListener('touchend',e=>{
 if(!sw)return;
 const t=e.changedTouches[0],dx=t.clientX-sw.x,dy=t.clientY-sw.y,ok=Date.now()-sw.t<700;
 sw=null;
 if(!ok||Math.abs(dx)<90||Math.abs(dy)>45||Math.abs(dx)<Math.abs(dy)*2.5)return;
 const n=TABS.indexOf(view[0])+(dx<0?1:-1);
 if(n<0||n>=TABS.length)return;
 draft=null;nextDir=dx<0?1:-1;go(TABS[n]);
},{passive:true});
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{draft=null;go(b.dataset.go)});
$('#bk').onclick=back;
$('#hnov').onclick=()=>go('news');
$('#hset').onclick=()=>{draft=null;go('settings')};
(()=>{const b=document.getElementById('hup');let t;b.onclick=()=>{if(b.classList.contains('ask')){b.textContent='Actualizando…';forceUpdate();return}b.classList.add('ask');b.textContent='¿Actualizar?';clearTimeout(t);t=setTimeout(()=>{b.classList.remove('ask');b.textContent='↻'},3500)}})();

if(fixLinks(atNew()))setTimeout(()=>toast('Enlaces de las apps actualizados a los nombres nuevos.'),1800);
/* tras «Actualizar» se queda en la misma pantalla y sin pedir el PIN (solo si se acaba de pedir) */
let kept=null;try{const k=JSON.parse(localStorage.getItem('keep-place')||'null');localStorage.removeItem('keep-place');if(k&&Date.now()-k.t<90000&&Date.now()>=k.t&&Array.isArray(k.v))kept=k}catch(e){}
if(kept){view=kept.v}
history.replaceState({v:view,n:0},'');
render();
if(!kept)lock();
if(damaged)setTimeout(()=>toast('Tus datos guardados estaban dañados y la app abrió vacía. Dejé una copia aparte para intentar recuperarlos.'),1200);
addEventListener('online',()=>syncSoon(500));
document.addEventListener('visibilitychange',()=>{if(!document.hidden){syncSoon(500);loadReqs()}});

/* ---- avisos del teléfono (solo dentro de la APK de Android): revisa cada 2 a 5 minutos aunque la app esté cerrada y suena ---- */
const BG=/[?&]bg=1/.test(location.search);
function avisosBoxO(){
 const b=$('#avbox');if(!b||!(window.Nativo&&Nativo.estado))return;
 const e=Nativo.estado();
 b.innerHTML=`<p>${e==='si'?'Activados ✓ Te avisamos con sonido aunque la app esté cerrada. Se revisa cada 2 a 5 minutos.':e==='permiso'?'Android no deja mostrar avisos. Actívalos en Ajustes del teléfono › Aplicaciones › Panel Dueño › Notificaciones.':'Apagados. Actívalos para recibir un aviso con sonido cuando llegue algo nuevo (pedidos de clientes, pagos, sucursales…).'}</p>
 <div class="actions"><button class="${e==='si'?'':'gold'}" id="avt">${e==='si'?'Apagar los avisos':'Activar los avisos'}</button></div>
 ${e==='si'?`<p style="color:var(--muted);font-size:13px">${esc(Nativo.ultima?Nativo.ultima():'')}</p><div class="actions"><button id="avp">Probar un aviso ahora</button><button id="avr">Revisar ahora</button><button id="avb">Evitar que Android los retrase</button></div><p style="color:var(--muted);font-size:13px">En algunos teléfonos hay que elegir «Sin restricciones» en la batería para que lleguen a tiempo.</p>`:''}`;
 const re=()=>setTimeout(avisosBoxO,1500);
 $('#avt').onclick=()=>{if(Nativo.estado()==='si')Nativo.apagar();else Nativo.activar();re()};
 if($('#avp'))$('#avp').onclick=()=>{Nativo.probar();toast('Debe salir un aviso con sonido en la barra del teléfono.')};
 if($('#avr'))$('#avr').onclick=()=>{Nativo.revisarYa();toast('Revisando… si hay algo nuevo saldrá un aviso.');setTimeout(avisosBoxO,6000)};
 if($('#avb'))$('#avb').onclick=()=>Nativo.bateria();
}
/* revisión sin pantalla: mira si hay algo nuevo y lo manda como aviso del teléfono */
async function bgCheck(){
 try{
  const t0=Date.now();
  await loadReqs(true);try{await loadSucs()}catch(e){}novScan();
  const nu=novs.filter(n=>n.ts>=t0&&!n.leido&&!n.arch&&n.t!=='app');
  nu.slice(0,4).forEach(n=>Nativo.aviso(String(n.titulo||'').slice(0,160),String(n.det||'').slice(0,200),String(n.id||'').replace(/[^A-Za-z0-9:._,-]/g,'').slice(0,120)));
  if(nu.length>4)Nativo.aviso('Panel Dueño','Y '+(nu.length-4)+' novedades más en la app','_news');
 }catch(e){}
 try{Nativo.listo()}catch(e){}
}
if(BG&&window.Nativo&&Nativo.aviso)setTimeout(bgCheck,1800);
/* al tocar un aviso del teléfono: tras el PIN, abre justo esa novedad (o la lista si no la encuentra) */
(()=>{
 let q='';try{q=(new URLSearchParams(location.search).get('n')||'').slice(0,120)}catch(e){}
 if(!q||BG)return;
 let tries=0;const t=setInterval(()=>{
  const l=document.getElementById('lock');if(l&&!l.hidden)return;
  tries++;
  const n=q==='_news'?null:novs.find(x=>x.id===q);
  if(n&&Array.isArray(n.go)){clearInterval(t);n.leido=true;n.arch=true;try{novSave();novBell()}catch(e){}backTo=['news'];try{history.replaceState(null,'',location.pathname+location.hash)}catch(e){}go(...n.go);return}
  if(tries>=14||q==='_news'){clearInterval(t);try{history.replaceState(null,'',location.pathname+location.hash)}catch(e){}go('news')}
 },600);
})();
setTimeout(loadReqs,1200);setTimeout(()=>{novScan();loadSucs().then(novScan)},2500);setInterval(()=>{if(!document.hidden)novScan()},120000);
setInterval(()=>{if(!document.hidden)sync()},120000);
syncSoon(1500);
if(navigator.storage&&navigator.storage.persist)navigator.storage.persist();
if('serviceWorker' in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js');

/* Primera letra en mayúscula en los textos de la pantalla */
(()=>{
 const LIM='input:not([maxlength]):not([type=number]):not([type=date]):not([type=file]):not([type=color]):not([type=checkbox]):not([type=radio]):not([type=range]):not([type=password]),textarea:not([maxlength])';
 const lim=root=>{const l=root.matches&&root.matches(LIM)?[root,...root.querySelectorAll(LIM)]:[...(root.querySelectorAll?root.querySelectorAll(LIM):[])];for(const e of l)e.maxLength=e.tagName==='TEXTAREA'?2000:1000};
 lim(document.body);
 const SKIP=/^\s*([a-z]\d|lb\b|kg\b|cm\b|usd\b|cup\b|https?:|www\.)/,TAGS='h2,h3,h4,h5,small,span,b,strong,label,button,summary,li,p,em,i';
 const cap=root=>{
  const list=root.matches&&root.matches(TAGS)?[root,...root.querySelectorAll(TAGS)]:[...(root.querySelectorAll?root.querySelectorAll(TAGS):[])];
  for(const e of list){
   let n=e.firstChild;while(n&&n.nodeType===3&&!n.nodeValue.trim())n=n.nextSibling;
   if(!n||n.nodeType!==3)continue;
   const t=n.nodeValue;if(SKIP.test(t)||/^\s*\S*@/.test(t))continue;
   n.nodeValue=t.replace(/^(\s*)([a-záéíóúñ])/,(m,a,b)=>a+b.toUpperCase());
  }
 };
 new MutationObserver(ms=>{for(const m of ms)for(const n of m.addedNodes)if(n.nodeType===1){cap(n);lim(n)}}).observe(document.body,{childList:true,subtree:true});
})();
