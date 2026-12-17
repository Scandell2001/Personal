/* ===== Envíos con hilos: un número de seguimiento y los artículos que cubre =====
   Cada envío (db.shipments) tiene tienda, número de seguimiento, estado (uno de ORDER) y la lista de artículos
   de una o varias facturas. Al cambiar el estado del envío se mueve cada artículo y el pedido avanza solo
   cuando todos sus artículos ya están en algún envío. El cliente ve el estado por artículo. */
const SHIP_ST=ORDER.slice(1,6);
const AGENCIA_IDX=ORDER.indexOf('En la agencia (Miami)');
ICONS.ships='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5z"/><path d="M3 7.5 12 12l9-4.5M12 12v9"/></svg>';
const shipAll=()=>db.shipments||(db.shipments=[]);
const orderLines=i=>(i.items||[]);
const shipOfItem=it=>it.sid?shipAll().find(s=>(s.items||[]).some(r=>r.sid===it.sid)):null;
const artText=x=>`${num(x.qty)} x ${x.desc||'Artículo'}`;
function shipArts(s){
 return (s.items||[]).map(r=>{const inv=db.invoices.find(i=>i.id===r.inv);const it=inv&&(inv.items||[]).find(x=>x.sid===r.sid);return it?{inv,it,r}:null}).filter(Boolean);
}
function shipFree(){
 return db.invoices.filter(i=>!isShip(i)&&!i.cancelled&&!isTestInv(i)&&stepOf(i)<6)
  .flatMap(i=>orderLines(i).filter(x=>!shipOfItem(x)).map(x=>({inv:i,it:x})));
}
/* el pedido avanza hasta el estado más atrasado de sus artículos, cuando todos ya tienen envío */
function syncShipOrders(s){
 for(const inv of new Set(shipArts(s).map(a=>a.inv))){
  const sts=orderLines(inv).map(x=>{const sh=shipOfItem(x);return sh?ORDER.indexOf(sh.status):-1});
  if(sts.length&&sts.every(v=>v>=0))setStep(inv,Math.min(...sts));
 }
}
/* lo que ve el cliente: estado de cada artículo que ya tiene envío */
function portalArts(i){
 if(isShip(i))return {};
 const ls=byStoreOrder(i.items||[]);
 const arts=ls.map(x=>{const sh=shipOfItem(x);return sh?{texto:artText(x),estado:sh.status,rastreo:sh.tracking||'',tienda:sh.store||''}:null}).filter(Boolean);
 return arts.length?{articulos:arts,articulosTodos:arts.length===ls.length}:{};
}
function shipInfoHtml(inv){
 if(isShip(inv))return '';
 const rows=orderLines(inv).map(x=>{const sh=shipOfItem(x);return `<div class="row"><div>${esc(artText(x))}</div><div>${sh?esc(sh.status)+(sh.tracking?' · '+esc(sh.tracking):''):'<span class="note">Sin envío</span>'}</div></div>`}).join('');
 return rows?`<details class="lk"><summary style="color:inherit">Envíos de los artículos</summary>${rows}<div class="actions"><button id="gships">Ir a Envíos</button></div></details>`:'';
}
const shipRank=s=>{const k=ORDER.indexOf(s.status);return k>=5?9:k};
let shipForm=null,shipAdd=null;
const shipStoreOf=it=>(storeLbl(it)||'').trim()||'Otra';
const sameStore=(a,b)=>String(a).toLowerCase()===String(b).toLowerCase();
/* tiendas para filtrar: las de siempre y los nombres que usaron los clientes en artículos sin enviar (se quitan solas cuando ya no quedan compras) */
const shipStoreList=free=>{const out=[...STORES];for(const f of free){const n=shipStoreOf(f.it);if(n!=='Otra'&&!out.some(x=>sameStore(x,n)))out.push(n)}if(free.some(f=>shipStoreOf(f.it)==='Otra'))out.push('Otra');return out};
const shipOpen=new Set();
V.ships=()=>{
 const list=shipAll().slice().sort((a,b)=>shipRank(a)-shipRank(b)||String(b.date).localeCompare(String(a.date)));
 const free=shipFree();
 const group=(arr0,attr,sel)=>{let arr=arr0;
  if(sel&&shipForm&&!shipForm.all){arr=arr.filter(f=>sel.has(f.it.sid||'')||sameStore(shipStoreOf(f.it),shipForm.store))}
  const by=new Map();for(const f of arr){if(!by.has(f.inv.id))by.set(f.inv.id,[]);by.get(f.inv.id).push(f)}
  return [...by.values()].map(g=>`<div class="line"><div class="row" style="align-items:center"><b style="flex:1;min-width:0">${esc(cli(g[0].inv).name)} · ${esc(g[0].inv.number)}</b><button type="button" data-vf="${esc(g[0].inv.id)}" style="min-height:34px;padding:0 12px">Ver factura</button></div>${g.map(f=>{const sid=f.it.sid||'n:'+g[0].inv.id+':'+g.indexOf(f);return `<label><input type="checkbox" ${attr}="${esc(sid)}" data-i="${esc(f.inv.id)}" data-k="${f.inv.items.indexOf(f.it)}" ${sel&&sel.has(sid)?'checked':''}>${esc(artText(f.it))}<span class="note stchip">${esc(shipStoreOf(f.it))}</span></label>`}).join('')}</div>`).join('')||'<p class="empty">No hay artículos sin envío.</p>';
 };
 const f=shipForm;
 const form=f?`<div class="line"><h3>Nuevo envío</h3>
  <div class="row"><div><label for="sf_s">Tienda</label><select id="sf_s">${(()=>{const l=shipStoreList(free);if(!l.some(x=>sameStore(x,f.store)))f.store=l[0];return l.map(x=>`<option ${sameStore(x,f.store)?'selected':''}>${esc(x)}</option>`).join('')})()}</select></div>
  <div><label for="sf_st">Estado</label><select id="sf_st">${SHIP_ST.map(x=>`<option ${x===f.status?'selected':''}>${x}</option>`).join('')}</select></div></div>
  <div id="sf_ow" ${f.store==='Otra'?'':'hidden'}><label for="sf_o">Nombre de la tienda</label><input id="sf_o" value="${esc(f.other)}"></div>
  <label for="sf_t">Número de seguimiento</label><input id="sf_t" value="${esc(f.tracking)}">
  <label class="chk" style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="sf_all" ${f.all?'checked':''}>Mostrar también artículos de otras tiendas</label>
  <h3>Artículos que cubre</h3>${group(free,'data-nf',f.sel)}
  <div class="actions"><button class="pri wide" id="sf_ok">Crear envío</button><button id="sf_no">Cancelar</button></div></div>`
  :`<div class="actions"><button class="pri wide" id="sf_new">Nuevo envío</button></div>`;
 const card=s=>{
  const arts=shipArts(s);
  const clients=new Set(arts.map(a=>a.inv.clientId)).size;
  const open=shipAdd===s.id,envOpen=open||shipOpen.has(s.id);
  const brief=arts.length?esc(String(arts[0].it.desc||'artículo').slice(0,40))+(arts.length>1?' +'+(arts.length-1):''):'Sin artículos';
  return `<details class="line envd" data-env="${esc(s.id)}" ${envOpen?'open':''}><summary class="envs"><span class="envt"><b>${esc(s.store)}</b> <span class="muted">· ${fdate(String(s.updated||s.date).slice(0,10))} · ${esc(s.status)}</span></span><span class="envb muted">${brief}</span></summary><div class="row"><div><b>${s.tracking?esc(s.tracking):'Sin número de seguimiento'}</b><small>${arts.length} ${arts.length===1?'artículo':'artículos'} · ${clients} ${clients===1?'cliente':'clientes'}${s.updated?' · '+fdate(String(s.updated).slice(0,10)):''}</small></div>${s.tracking?`<button data-cp="${esc(s.id)}">Copiar</button>`:''}</div>
  <div class="actions">${SHIP_ST.map(x=>`<button class="${s.status===x?'pri':''}" data-st="${esc(s.id)}|${esc(x)}">${esc(x)}</button>`).join('')}</div>
  ${ORDER.indexOf(s.status)>=AGENCIA_IDX?`<p class="note">📦 ${esc(s.status)}: ${arts.map(a=>esc(cli(a.inv).name.split(' ')[0])+' ('+esc(a.it.desc||'artículo')+')').join(', ')}</p>`:''}
  ${arts.map(a=>`<div class="envart"><div><span class="envn">${esc(cli(a.inv).name)} · ${esc(a.inv.number)}</span><small>${esc(artText(a.it))}</small></div><button class="del envq" data-rm="${esc(s.id)}|${esc(a.r.sid)}">Quitar</button></div>`).join('')||'<p class="empty">Sin artículos.</p>'}
  <details class="lk" data-add="${esc(s.id)}" ${open?'open':''}><summary style="color:inherit">Añadir artículos</summary>${group(free,'data-na',null)}<div class="actions"><button data-addok="${esc(s.id)}">Añadir los marcados</button></div></details>
  <label for="sn_${esc(s.id)}">Nota (opcional)</label><input id="sn_${esc(s.id)}" data-note="${esc(s.id)}" value="${esc(s.note||'')}">
  <div class="actions"><button class="del" data-del="${esc(s.id)}">Eliminar envío</button></div></details>`;
 };
 app.innerHTML=`<h2>Envíos</h2>
 <p>Cada envío tiene su número de seguimiento y los artículos que trae, de una o de varias facturas. Cuando cambias su estado, cambian todos sus artículos y el cliente lo ve.</p>
 ${form}
 ${free.length&&!f?`<p class="note">${free.length} ${free.length===1?'artículo todavía no está':'artículos todavía no están'} en ningún envío.</p>`:''}
 <h3>Envíos</h3>${list.map(card).join('')||'<p class="empty">Todavía no hay envíos.</p>'}
 ${(()=>{const w=shipWhy();return w.length?`<details class="lk"><summary style="color:inherit">¿No ves una factura o un artículo aquí?</summary><p class="muted">Estas facturas no ofrecen artículos para un envío nuevo:</p>${w.map(x=>`<div class="line">${esc(x.t)} <button type="button" data-vf="${esc(x.i.id)}" style="min-height:34px;padding:0 12px">Ver factura</button></div>`).join('')}</details>`:''})()}`;
 app.querySelectorAll('details[data-env]').forEach(d=>d.addEventListener('toggle',()=>{d.open?shipOpen.add(d.dataset.env):shipOpen.delete(d.dataset.env)}));
 if($('#sf_all'))$('#sf_all').onchange=e=>{f.all=e.target.checked;render()};
 app.querySelectorAll('[data-vf]').forEach(b=>b.onclick=()=>go('inv',b.dataset.vf));
 if($('#sf_new'))$('#sf_new').onclick=()=>{shipForm={store:STORES[0],status:SHIP_ST[0],other:'',tracking:'',sel:new Set()};render()};
 if($('#sf_no'))$('#sf_no').onclick=()=>{shipForm=null;render()};
 if(f){
  $('#sf_s').onchange=e=>{f.store=e.target.value;f.sel=new Set([...app.querySelectorAll('[data-nf]:checked')].map(c=>c.dataset.nf).filter(k=>false));render()};
  $('#sf_st').onchange=e=>f.status=e.target.value;
  $('#sf_o').oninput=e=>f.other=e.target.value;
  $('#sf_t').oninput=e=>f.tracking=e.target.value;
  app.querySelectorAll('[data-nf]').forEach(c=>c.onchange=()=>{c.checked?f.sel.add(c.dataset.nf):f.sel.delete(c.dataset.nf)});
  $('#sf_ok').onclick=()=>{
   const picks=[...app.querySelectorAll('[data-nf]:checked')];
   if(!picks.length)return toast('Marca al menos un artículo.');
   const store=f.store==='Otra'?(f.other.trim()||'Otra tienda'):f.store;
   const s={id:uid(),store,tracking:f.tracking.trim(),status:f.status,date:today(),updated:new Date().toISOString(),note:'',items:[]};
   for(const c of picks){const inv=db.invoices.find(i=>i.id===c.dataset.i),it=inv&&inv.items[+c.dataset.k];if(!it)continue;it.sid=it.sid||uid();s.items.push({inv:inv.id,sid:it.sid})}
   shipAll().push(s);syncShipOrders(s);
   if(save()){shipForm=null;render();toast('Envío creado.')}
  };
 }
 app.querySelectorAll('[data-cp]').forEach(b=>b.onclick=()=>{const s=shipAll().find(x=>x.id===b.dataset.cp);try{navigator.clipboard.writeText(s.tracking);toast('Número copiado.')}catch(e){toast(s.tracking)}});
 app.querySelectorAll('[data-st]').forEach(b=>b.onclick=()=>{
  const [id,st]=b.dataset.st.split('|'),s=shipAll().find(x=>x.id===id);
  if(!s||s.status===st)return;
  s.status=st;s.updated=new Date().toISOString();syncShipOrders(s);
  if(save()){render();const arts=shipArts(s);if(ORDER.indexOf(st)===AGENCIA_IDX)toast(`Llegó a la agencia: ${arts.length} ${arts.length===1?'artículo':'artículos'} de ${new Set(arts.map(a=>a.inv.clientId)).size} ${new Set(arts.map(a=>a.inv.clientId)).size===1?'cliente':'clientes'}.`);else toast('Estado actualizado.')}
 });
 app.querySelectorAll('[data-rm]').forEach(b=>b.onclick=()=>sure(b,()=>{
  const [id,sid]=b.dataset.rm.split('|'),s=shipAll().find(x=>x.id===id);if(!s)return;
  s.items=s.items.filter(r=>r.sid!==sid);save();render();
 }));
 app.querySelectorAll('[data-add]').forEach(d=>d.ontoggle=()=>{if(d.open)shipAdd=d.dataset.add});
 app.querySelectorAll('[data-addok]').forEach(b=>b.onclick=()=>{
  const s=shipAll().find(x=>x.id===b.dataset.addok),box=b.closest('details');
  const picks=[...box.querySelectorAll('[data-na]:checked')];
  if(!picks.length)return toast('Marca al menos un artículo.');
  for(const c of picks){const inv=db.invoices.find(i=>i.id===c.dataset.i),it=inv&&inv.items[+c.dataset.k];if(!it)continue;it.sid=it.sid||uid();if(!shipOfItem(it))s.items.push({inv:inv.id,sid:it.sid})}
  s.updated=new Date().toISOString();syncShipOrders(s);
  if(save()){shipAdd=null;render()}
 });
 app.querySelectorAll('[data-note]').forEach(i=>i.onchange=()=>{const s=shipAll().find(x=>x.id===i.dataset.note);if(s){s.note=i.value;save()}});
 app.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>sure(b,()=>{db.shipments=shipAll().filter(x=>x.id!==b.dataset.del);save();render()}));
};

/* solo para ti: de qué tienda es cada artículo de la factura, agrupados por tienda (no sale en la imagen del cliente) */
function storeBreak(inv){
 const ls=(inv.items||[]).filter(x=>x&&x.desc);
 if(!ls.length||isShip(inv))return '';
 const by=new Map();for(const x of ls){const k=x.store==='Otra'?(x.storeName||'').trim()||'Otra tienda':(x.store||'Sin tienda');if(!by.has(k))by.set(k,[]);by.get(k).push(x)}
 return `<div class="pvstores"><h3>Artículos por tienda</h3>${[...by].map(([k,a])=>`<div class="line"><b>${esc(k)}</b>${a.map(x=>`<div>${esc(artText(x))}</div>`).join('')}</div>`).join('')}</div>`;
}

/* por qué una factura o artículo no sale en la lista de Envíos (para encontrar lo que "falta") */
function shipWhy(){
 const out=[];
 for(const i of db.invoices){
  if(isShip(i))continue;
  const why=i.cancelled?'está cancelada':isTestInv(i)?'es de una sucursal de prueba':stepOf(i)>=6?'ya figura como «'+ORDER[stepOf(i)]+'»':'';
  if(why){out.push({i,t:`${cli(i).name} · ${i.number}: ${why}`});continue}
  const en=(i.items||[]).filter(x=>shipOfItem(x)).length;
  if(en&&en===(i.items||[]).length)out.push({i,t:`${cli(i).name} · ${i.number}: todos sus artículos ya están en un envío`});
 }
 return out.slice(0,25);
}
