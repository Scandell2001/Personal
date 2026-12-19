let brSt={},lstOpen=false;
/* compensación por demora: ofrezco un bono, el cliente elige cómo recibirlo y yo lo aplico */
const COMP_K={efectivo:'En efectivo (sale de la Caja)',fondo:'A su fondo (no toca la Caja)',regalo:'Un regalo (se anota como gasto)',propina:'Propina para el negocio (sin gasto)'};
function compBox(ord){
 const t=agTime(ord),c=(ord.order||{}).comp;
 if(!c&&!(t&&t.late))return '';
 if(!c)return `<div class="line" id="cmpb"><b>Compensación por demora</b><small style="display:block;margin:4px 0 8px">Lleva ${t.late} día${t.late===1?'':'s'} de retraso. Ofrécele un bono: el cliente elige cómo recibirlo en su app.</small><label for="cmv">Bono (USD)</label><input id="cmv" inputmode="decimal" placeholder="Ej: 2.00"><div class="actions"><button class="gold" id="cmo">Ofrecer al cliente</button></div></div>`;
 const m=usd(Math.round(num(c.usd)*100));
 if(c.state==='aplicada')return `<div class="line" id="cmpb"><b>Compensación por demora: ${m}</b><small style="display:block">Aplicada${c.applied?': '+esc(COMP_K[c.applied]):''}${c.date?' · '+fdate(c.date):''}.</small></div>`;
 const k=c.choice||'efectivo';
 return `<div class="line" id="cmpb"><b>Compensación por demora: ${m}</b><small style="display:block;margin:4px 0 8px">${c.choice?'El cliente eligió: <b>'+esc(COMP_K[c.choice])+'</b>.':'Esperando que el cliente elija (puedes aplicarla tú sin esperar).'}</small>
 <label for="cmk">Cómo se aplica</label><select id="cmk">${Object.entries(COMP_K).map(([v,t])=>`<option value="${v}" ${v===k?'selected':''}>${t}</option>`).join('')}</select>
 <div id="cmwb"><label for="cmw">Sale de</label><select id="cmw">${walletOptions('Efectivo USD',WALLETS.filter(w=>!inCup(w)))}</select></div>
 <div class="actions"><button class="gold" id="cmap">Aplicar</button><button id="cmq">Quitar oferta</button></div></div>`;
}
function compBind(ord){
 const o=ord.order||{};
 if($('#cmo'))$('#cmo').onclick=()=>{
  const v=num($('#cmv').value);if(!(v>0))return toast('Escribe el bono en USD.');
  o.comp={usd:String(v),state:'propuesta',date:today()};save();render();toast('Oferta publicada: el cliente la verá en su app.');
 };
 if($('#cmq'))$('#cmq').onclick=e=>sure(e.target,()=>{delete o.comp;save();render()});
 if(!$('#cmap'))return;
 const sw=()=>$('#cmwb').hidden=$('#cmk').value!=='efectivo';sw();$('#cmk').onchange=sw;
 $('#cmap').onclick=e=>sure(e.target,()=>{
  const c=o.comp,k=$('#cmk').value,v=num(c.usd),base={id:uid(),clientId:ord.clientId,type:'Compensación por demora',desc:'Pedido '+ord.number,date:today(),usdCents:Math.round(v*100)};
  if(k==='efectivo')db.expenses.push({...base,account:$('#cmw').value,amount:v});
  else if(k==='fondo'){db.expenses.push({...base,account:'',amount:0});db.fund.push({id:uid(),clientId:ord.clientId,cur:'USD',amount:v,kind:'compensacion',date:today(),note:'Compensación por demora '+ord.number})}
  else if(k==='regalo')db.expenses.push({...base,account:'',amount:0,desc:'Regalo por demora · pedido '+ord.number});
  c.state='aplicada';c.applied=k;c.date=today();
  if(save()){render();toast('Compensación aplicada.');
   if(portal().server&&portal().key)reqCall('/api/dueno/compensacion',{cliente:ord.clientId,numero:ord.number}).catch(()=>{})}
 });
}
/* trae lo que los clientes eligieron */
let cmAt=0;
async function syncComps(force){
 const p=portal();
 if(!p.server||!p.key||navigator.onLine===false||!db.invoices.some(i=>(i.order||{}).comp))return;
 if(!force&&Date.now()-cmAt<45000)return;
 try{
  const d=await reqCall('/api/dueno/compensaciones');cmAt=Date.now();let ch=false;
  for(const x of d.compensaciones){
   const i=db.invoices.find(k=>k.clientId===x.cliente&&k.number===x.numero&&!isShip(k)),c=i&&i.order&&i.order.comp;
   if(c&&c.state==='propuesta'&&x.opcion&&c.choice!==x.opcion){c.choice=x.opcion;ch=true}
  }
  if(ch){save();novScan();if(view[0]==='inv')render()}
 }catch(e){}
}
/* comentarios y reportes de clientes y sucursales */
const REP_ST={recibido:'Recibido',revision:'En revisión',resuelto:'Resuelto'};
V.reports=()=>{
 syncReps();
 const f=repF,l=reps.filter(r=>(f.st==='todos'||(f.st==='nuevos'?r.estado==='recibido':r.estado===f.st))&&(f.cat==='todas'||r.categoria===f.cat)&&(f.org==='todos'||r.tipo===f.org));
 const n=s=>reps.filter(r=>s==='todos'||(s==='nuevos'?r.estado==='recibido':r.estado===s)).length;
 app.innerHTML=`<h2>Comentarios</h2>
 <div class="seg">${[['nuevos','Nuevos'],['revision','En revisión'],['resuelto','Resueltos'],['todos','Todos']].map(([k,t])=>`<button data-rs="${k}" class="${f.st===k?'on':''}">${t} (${n(k)})</button>`).join('')}</div>
 <div class="row"><div><label for="rfc">Tipo</label><select id="rfc"><option value="todas">Todos</option>${['Error','Sugerencia','Queja','Pregunta','Otra'].map(c=>`<option ${f.cat===c?'selected':''}>${c}</option>`).join('')}</select></div><div><label for="rfo">De</label><select id="rfo"><option value="todos">Todos</option><option value="cliente" ${f.org==='cliente'?'selected':''}>Clientes</option><option value="sucursal" ${f.org==='sucursal'?'selected':''}>Sucursales</option></select></div></div>
 ${l.map(r=>`<button class="item" data-rp="${esc(r.id)}"><div><b>${esc(r.categoria)} · ${esc(r.nombre||'Sin nombre')}${r.tipo==='sucursal'?' (sucursal)':''}</b><small>${esc(fdate(r.fecha.slice(0,10)))} · ${esc(REP_ST[r.estado])}${r.captura?' · con captura':''}${r.valor?' · '+(r.valor==='up'?'👍':'👎'):''}</small><small>${esc(r.texto.slice(0,110))}</small></div></button>`).join('')||'<p class="empty">No hay comentarios en esta lista.</p>'}
 <div class="actions"><button id="back">Volver</button></div>`;
 app.querySelectorAll('[data-rs]').forEach(b=>b.onclick=()=>{repF.st=b.dataset.rs;render()});
 $('#rfc').onchange=e=>{repF.cat=e.target.value;render()};$('#rfo').onchange=e=>{repF.org=e.target.value;render()};
 app.querySelectorAll('[data-rp]').forEach(b=>b.onclick=()=>{backTo=['reports'];go('report',b.dataset.rp)});
 $('#back').onclick=back;
};
let repAt=0;
async function syncReps(){
 const p=portal();if(!p.server||!p.key||navigator.onLine===false||Date.now()-repAt<20000)return;
 try{const d=await reqCall('/api/dueno/reportes');repAt=Date.now();const a=JSON.stringify(reps.map(r=>[r.id,r.estado,r.valor,r.resp]));reps=d.reportes;novScan();if(a!==JSON.stringify(reps.map(r=>[r.id,r.estado,r.valor,r.resp]))&&view[0]==='reports')render()}catch(e){}
}
V.report=id=>{
 const r=reps.find(x=>x.id===id);if(!r)return swap('reports');
 app.innerHTML=`<h2>${esc(r.categoria)}</h2>
 <p class="cname">${esc(r.nombre||'Sin nombre')} <small>(${r.tipo==='sucursal'?'sucursal':'cliente'} · ${esc(r.telefono)})</small></p>
 <div class="line"><span style="white-space:pre-wrap">${esc(r.texto)}</span><small style="display:block;margin-top:8px">${esc(fdate(r.fecha.slice(0,10)))} · ${esc(REP_ST[r.estado])}</small></div>
 <div class="line"><small style="display:block">App: ${esc(r.ver||'—')}</small><small style="display:block">Dispositivo: ${esc(r.dispositivo||'—')}</small><small style="display:block">Pantalla donde estaba: ${esc(r.pantalla||'—')}</small></div>
 ${r.captura?'<div id="rcap"><button id="rcb">Ver captura</button></div>':''}
 ${r.valor?`<p class="note">El usuario valoró tu respuesta: ${r.valor==='up'?'👍 le sirvió':'👎 no le sirvió'}.</p>`:''}
 <label for="rrs">Tu respuesta (el usuario la ve en su app)</label><textarea id="rrs" rows="4" maxlength="600">${esc(r.resp)}</textarea>
 <div class="actions"><button class="gold" id="rok">Responder y marcar resuelto</button><button id="rrv">${r.estado==='revision'?'Ya está en revisión':'Marcar en revisión'}</button></div>
 <div class="actions"><button id="rwa">Responder por WhatsApp</button><button id="back">Volver</button></div>`;
 const send=async(estado,resp)=>{try{await reqCall('/api/dueno/reporte/responder',{id,estado,resp});r.estado=estado;if(resp)r.resp=resp;r.visto=true;novScan();toast('Listo.');render()}catch(e){toast(e instanceof TypeError?'No hubo conexión con el servidor.':e.message)}};
 $('#rok').onclick=()=>{const t=$('#rrs').value.trim();if(!t)return toast('Escribe la respuesta.');send('resuelto',t)};
 $('#rrv').onclick=()=>send('revision',$('#rrs').value.trim());
 $('#rwa').onclick=()=>openWa(r.telefono,`Hola ${(r.nombre||'').split(' ')[0]}, te escribo de ${db.s.name} sobre tu comentario: "${r.texto.slice(0,80)}"\n\n${$('#rrs').value.trim()}`);
 if($('#rcb'))$('#rcb').onclick=async()=>{$('#rcb').disabled=true;try{const d=await reqCall('/api/dueno/reporte/captura',{id});$('#rcap').innerHTML=d.captura?`<img src="${esc(d.captura)}" alt="Captura" style="max-width:100%;border-radius:10px">`:'<p class="empty">No hay captura.</p>'}catch(e){toast('No se pudo cargar la captura.');$('#rcb').disabled=false}};
 $('#back').onclick=back;
 if(!r.visto){r.visto=true;novScan();reqCall('/api/dueno/reporte/visto',{id}).catch(()=>{})}
};
/* petición de anulación: busca la factura aquí y ofrece revisarla o eliminarla directo */
const petInv=(p,x)=>{const l=db.invoices.filter(i=>i.number===p.numero);return l.find(i=>{const c=client(i.clientId);return c&&c.branch&&c.branch.id===x.id})||(l.length===1?l[0]:null)};
const petClean=i=>!(i.payments||[]).length&&!db.invoices.some(o=>o.orderId===i.id)&&!ledger().some(e=>e.src.inv===i||e.src.o===i);
function petActs(p,x){
 const i=petInv(p,x),id=esc(p.id);
 if(!i)return `<small style="display:block;margin-top:6px">Ya no encuentro esa factura en tu app: probablemente ya la eliminaste.</small><div class="actions"><button class="gold" data-pd="${id}">Avisar que ya está eliminada</button><button data-px="${id}">Rechazar</button></div>`;
 return `<div class="actions"><button data-pv="${esc(i.id)}">Ver factura</button>${petClean(i)?`<button class="del" data-pe="${id}" data-pi="${esc(i.id)}">Eliminar y avisar</button>`:`<button class="gold" data-pd="${id}">${i.cancelled?'Avisar: ya está anulada':'Ya la anulé'}</button>`}<button data-px="${id}">Rechazar</button></div>${petClean(i)?'':'<small style="display:block;margin-top:6px">Tiene pagos o un envío ligado: revísala primero con "Ver factura" para decidir qué pasa con el dinero.</small>'}`;
}
V.branch=id=>{
 const x=id?sucs.find(k=>k.id===id):null;
 if(id&&!x)return swap('branches');
 const m=(x&&x.marca)||{},p=portal();
 const bd=(k,t,body)=>`<details data-bb="${k}"${(k in brSt?brSt[k]:(x?k==='bc':true))?' open':''}><summary>${t}</summary>${body}</details>`;
 const pin=sucPin&&sucPin.id===(id||'')?sucPin:null;
 app.innerHTML=`<h2>${x?esc(x.nombre):'Nueva sucursal'}</h2>
 ${pin?`<div class="line"><b>PIN de acceso de la sucursal (se muestra solo ahora)</b><p style="font:700 30px ui-monospace,monospace;letter-spacing:.2em;text-align:center;user-select:all">${esc(pin.pin)}</p><div class="actions"><button class="gold wide" id="spw">Enviarle su acceso por WhatsApp</button></div></div>`:''}
 ${x&&(x.peticiones||[]).length?`<div class="line" id="pets"><b>Peticiones de anulación</b><small style="display:block;margin:4px 0 8px">Elige qué hacer con cada factura. Eliminarla en tu app no cambia el saldo de la sucursal.</small>${x.peticiones.map(p=>`<div style="padding:9px 0;border-top:1px solid var(--line)"><b>Factura ${esc(p.numero)}${p.cliente?' · '+esc(p.cliente):''}</b><small style="display:block">${esc(fdate(p.fecha))} · "${esc(p.motivo)}"</small><input data-pr="${esc(p.id)}" maxlength="200" placeholder="Respuesta para la sucursal (opcional)" aria-label="Respuesta">${petActs(p,x)}</div>`).join('')}</div>`:''}
 ${x?bd('bc','Cuenta con esta sucursal','<div id="cta" class="line"><p class="muted">Cargando…</p></div>'):''}
 ${bd('bd','Datos y marca',`
 <label for="bn">Nombre de la sucursal</label><input id="bn" value="${esc(x?x.nombre:'')}" placeholder="Nombre de la sucursal">
 <label for="bre">Nombre de la persona responsable</label><input id="bre" maxlength="60" autocomplete="off" value="${esc(m.responsable||'')}" placeholder="Nombre y apellido">
 ${telBox('bp','Teléfono de la persona responsable',x?x.telefono:'')}
 <h3>📍 Punto de atención (lo ven sus clientes)</h3>
 <small class="muted">Municipio y contacto de la sucursal. La dirección exacta la decide la sucursal en su propia app: solo se muestra si ella lo activa. Si cambias de lugar o de persona, marca el aviso de abajo y los clientes lo verán en su app, con el motivo.</small>
 <label for="bpm">Municipio</label><input id="bpm" maxlength="60" value="${esc((x&&x.punto&&x.punto.municipio)||'')}" placeholder="Ej.: Marianao">
 ${x&&x.punto&&x.punto.mostrar&&x.punto.direccion?`<small>📍 Dirección que la sucursal decidió mostrar: <b>${esc(x.punto.direccion)}</b></small>`:`<small class="muted">🔒 Esta sucursal no muestra su dirección exacta.</small>`}
 ${telBox('bpt','Teléfono de contacto para los clientes (si lo dejas vacío, el de la persona responsable)',(x&&x.punto&&x.punto.telefono)||'')}
 <label for="bph">Horario (opcional)</label><input id="bph" maxlength="80" value="${esc((x&&x.punto&&x.punto.horario)||'')}">
 ${x?`<label style="display:flex;gap:10px;align-items:flex-start;margin:12px 0"><input type="checkbox" id="bav" style="width:19px;flex:none;margin-top:2px"><span><b>Avisar a los clientes de este cambio</b><small style="display:block">Les llega una novedad y ven el contacto y la ubicación nuevos en «Mi sucursal».</small></span></label>
 <div id="bavb" hidden><label for="bmo">Motivo (lo leen los clientes)</label><textarea id="bmo" rows="2" maxlength="240" placeholder="Ej.: Nuestra responsable se mudó de provincia; ahora te atiende Dean desde Marianao."></textarea></div>`:''}
 <label for="bco">Correo de la persona responsable (opcional)</label><input id="bco" type="email" autocapitalize="none" value="${esc(m.correo||'')}">
 <label style="display:flex;gap:10px;align-items:flex-start;margin:12px 0"><input type="checkbox" id="bpr" ${x&&x.prueba?'checked':''} style="width:19px;flex:none;margin-top:2px"><span><b>Sucursal de prueba</b><small style="display:block">Para probar mejoras sin afectar el negocio: sus envíos, cobros y remesas no entran a tu Caja ni a tus ganancias ni a lo que te deben, y sus facturas llevan la marca PRUEBA.</small></span></label>
 <label for="bl">Lema o frase corta (opcional)</label><input id="bl" maxlength="80" value="${esc(m.lema||'')}">
 <label for="blg">Logo de la sucursal (opcional)</label><div class="row" style="align-items:center"><img id="blp" alt="" style="width:64px;height:64px;object-fit:contain;border-radius:14px;background:#fff;border:1px solid #ddd;${m.logo?'':'display:none'}" src="${m.logo?esc(m.logo):''}"><input id="blg" type="file" accept="image/*"><button id="blx" ${m.logo?'':'hidden'}>Quitar logo</button></div>
 <label for="bc">Color de su app y de sus facturas</label><div class="row" style="align-items:center"><input id="bc" type="color" value="${esc(m.color||'#d6336c')}" style="height:46px;padding:4px;flex:none;width:76px"><input id="bhx" aria-label="Código del color" maxlength="7" autocapitalize="characters" autocomplete="off" spellcheck="false" value="${esc((m.color||'#d6336c').toUpperCase())}" style="flex:1;font-family:ui-monospace,monospace;letter-spacing:.06em"></div>
 <div class="actions"><button class="wide" type="button" id="bcg" ${m.logo?'':'hidden'}>Tomar el color del logo</button></div>
 <label>Icono de la app instalada</label><div class="row" style="align-items:center"><img id="bip" alt="" style="width:64px;height:64px;border-radius:16px;border:1px solid #ddd;background:#eee"><small class="muted" style="flex:1">Se crea solo con su logo y su color. Así lo verán sus clientes en su teléfono.</small></div>
 <label for="be">Enlace de la app de clientes que usará</label><input id="be" inputmode="url" autocapitalize="none" value="${esc(m.enlace||p.link||'')}">
 ${x?`<label for="bcl">Enlace para sus clientes (con su código)</label><div class="row" style="align-items:center"><input id="bcl" readonly value="${esc(sucClientLink(x,m.enlace||p.link||''))}"><button id="bcc" style="flex:none;width:auto">Copiar</button></div><p class="muted">Con este enlace sus clientes instalan la app con el nombre y el icono de la sucursal.</p>`:''}
`)}
 ${bd('bt','Tarifas por libra',`
 <p class="muted">"Cobra al cliente" es lo que la sucursal le cobra a su cliente. "Te debe" es lo que te debe a ti por cada libra. Lo que queda es su ganancia.</p>
 <div class="two"><div><label for="ta1">Aéreo: cobra al cliente (USD)</label><input id="ta1" inputmode="decimal" value="${(((x&&x.tarifas&&x.tarifas.air||{}).cliente)||600)/100}"></div>
 <div><label for="ta2">Aéreo: te debe (USD)</label><input id="ta2" inputmode="decimal" value="${(((x&&x.tarifas&&x.tarifas.air||{}).deuda)??400)/100}"></div>
 <div><label for="tm1">Marítimo: cobra al cliente (USD)</label><input id="tm1" inputmode="decimal" value="${(((x&&x.tarifas&&x.tarifas.sea||{}).cliente)||350)/100}"></div>
 <div><label for="tm2">Marítimo: te debe (USD)</label><input id="tm2" inputmode="decimal" value="${(((x&&x.tarifas&&x.tarifas.sea||{}).deuda)??250)/100}"></div></div>
`)}
 ${x?bd('bz','Puntos y clientes por punto',(()=>{
  const pts=[x.punto,...(x.puntos||[])].filter(q=>q&&q.municipio),cl=db.clients.filter(c=>c.branch&&c.branch.id===x.id),usados=new Set();
  const same=(a,b)=>String(a||'').trim().toLowerCase()===String(b||'').trim().toLowerCase();
  const lista=a=>a.length?`<ul style="margin:6px 0 10px;padding-left:18px">${a.map(c=>`<li><label style="display:inline-flex;gap:8px;align-items:center"><input type="checkbox" data-zm="${esc(c.id)}" aria-label="Elegir a ${esc(c.name)}" style="width:18px;height:18px;flex:none"><button type="button" data-zc="${esc(c.id)}" style="background:none;border:0;box-shadow:none;padding:2px 0;color:inherit;font:inherit;text-decoration:underline;min-height:0;width:auto">${esc(c.name)}</button></label></li>`).join('')}</ul>`:'<small class="muted">Ningún cliente por ahora.</small>';
  const bloques=pts.map(q=>{const m=cl.filter(c=>same(c.municipio,q.municipio)&&(!c.prov||!q.provincia||same(c.prov,q.provincia)));m.forEach(c=>usados.add(c.id));return `<div class="line"><b>📍 ${esc(q.municipio)}${q.provincia?', '+esc(q.provincia):''}</b><small style="display:block">${q.telefono?'Tel. '+esc(q.telefono):''}${q.horario?' · '+esc(q.horario):''}</small><small>${m.length} cliente${m.length===1?'':'s'}</small>${lista(m)}</div>`}).join('');
  const resto=cl.filter(c=>!usados.has(c.id));
  return (pts.length?bloques:'<p class="muted">Esta sucursal todavía no tiene punto de atención con municipio.</p>')+`<div class="line"><b>Sin punto asignado</b><small style="display:block">Clientes cuyo municipio no coincide con ninguno de sus puntos, o que no lo tienen anotado.</small><small>${resto.length} cliente${resto.length===1?'':'s'}</small>${lista(resto)}</div>`+`<small class="muted">Total: ${cl.length} cliente${cl.length===1?'':'s'}.</small>`+(cl.length?`<div class="line" id="zmv"><b>Mover clientes</b><small style="display:block">Marca clientes arriba y elige a dónde van. Lo ya hecho (envíos, cobros, facturas) se queda con esta sucursal; lo nuevo va a la que elijas. Las dos sucursales reciben un aviso.</small><label for="zmd">Mover a</label><select id="zmd"><option value="">— Elige —</option>${sucs.filter(q=>q.id!==x.id).map(q=>`<option value="${esc(q.id)}">${esc(q.nombre)}</option>`).join('')}<option value="__directo">Atención directa mía</option></select><div class="actions"><button type="button" class="wide" id="zmb">Mover los marcados</button></div></div>`:'')})()):''}
 ${bd('bp','Provincias que atiende',`
 <div id="bpv">${PROVS.map(v=>`<label style="display:block;margin:6px 0"><input type="checkbox" value="${esc(v)}" ${x&&x.provincias.includes(v)?'checked':''}>${esc(v)}</label>`).join('')}</div>
 <p class="muted">Los clientes que elijan esas provincias al hacer un pedido pasan primero por la sucursal. Varias sucursales pueden atender la misma provincia: el cliente va a la que tenga un punto de atención en su municipio; si no hay una, a la más antigua de esa provincia.</p>
`)}
 <div class="actions"><button id="sbk">Volver</button><button class="pri" id="bs">${x?'Guardar':'Crear sucursal'}</button>${x?'<button class="wide" id="bnp">Generar PIN nuevo</button><button class="del wide" id="bdel">Eliminar sucursal</button>':''}</div><div id="bmsg"></div>`;
 app.querySelectorAll('details[data-bb]').forEach(d=>d.ontoggle=()=>{brSt[d.dataset.bb]=d.open});
 $('#sbk').onclick=()=>{sucPin=null;back()};
 const ctaLoad=async()=>{
  const box=$('#cta');if(!box)return;
  let d;try{d=await reqCall('/api/dueno/cuenta-sucursal',{id:x.id})}catch(e){if($('#cta'))$('#cta').innerHTML=`<p class="note">${esc(e instanceof TypeError?'No hubo conexión con el servidor.':e.message)}</p>`;return}
  let ap={nr:0,nc:0};try{ap=await aplicarRemesas(x,d);if(ap.nc){d=await reqCall('/api/dueno/cuenta-sucursal',{id:x.id})}}catch(e){}
  if(ap.nr||ap.nc)toast(`Listo: ${ap.nr?ap.nr+' remesa'+(ap.nr>1?'s':'')+' sumada'+(ap.nr>1?'s':'')+' a la Caja':''}${ap.nr&&ap.nc?' y ':''}${ap.nc?ap.nc+' cobro'+(ap.nc>1?'s':'')+' aplicado'+(ap.nc>1?'s':'')+' a tus facturas':''}.`);
  if(!$('#cta'))return;
  const pend=d.remesas.filter(r=>r.estado==='pendiente'),ya=d.remesas.filter(r=>r.estado!=='pendiente').slice(0,6);
  const mt=r=>r.metodo==='Transferencia CUP'?`${Math.round(r.monto).toLocaleString('en-US')} CUP a ${r.tasa} = ${usd(r.usd)}`:usd(r.usd);
  const porAplicar=d.cobros.filter(c=>!c.anulado&&!c.aplicado);
  const fila=(t,v,cls='')=>`<div style="display:flex;justify-content:space-between;align-items:baseline;gap:12px;padding:9px 0;border-top:1px solid var(--line)"><span style="color:var(--muted)">${t}</span><b class="${cls}" style="font-variant-numeric:tabular-nums;white-space:nowrap">${v}</b></div>`;
  $('#cta').innerHTML=`<div style="background:linear-gradient(145deg,#222026,#111014);color:#fff;border-radius:14px;padding:16px;text-align:center"><span style="display:block;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#e6c875">Saldo que debe al dueño</span><b style="display:block;font:700 32px Georgia,serif;margin-top:4px">${usd(d.saldo)}</b>${d.remesasPendientes?`<span style="display:block;font-size:13px;color:#ddd;margin-top:4px">${usd(d.remesasPendientes)} en remesas por confirmar</span>`:''}</div>
  <h4 style="margin:16px 0 2px">De dónde sale</h4>
  ${fila('Envíos ('+Math.round((d.air+d.sea)*100)/100+' lb)','+ '+usd(d.debe))}
  ${fila('Pedidos que cobró a sus clientes','+ '+usd(d.cobrosPedido))}
  ${fila('Remesas confirmadas','− '+usd(d.remesasConfirmadas))}
  ${fila('Saldo','= '+usd(d.saldo))}
  <h4 style="margin:16px 0 2px">Ganancia de la sucursal</h4>
  ${fila('Ganancia en envíos',usd(d.ganancia))}
  ${d.absorbido?fila('Cargos por cambio que absorbió',usd(d.absorbido)):''}
  ${pend.length?`<h4 style="margin:14px 0 6px">Remesas por confirmar</h4>${pend.map(r=>`<div class="item" style="display:block"><b>${esc(r.metodo)}: ${esc(mt(r))}</b><small>${esc(fdate(r.fecha))}${r.nota?' · '+esc(r.nota):''}</small>
   <small style="white-space:pre-wrap;overflow-wrap:anywhere">${r.destino?'Enviada a: '+esc(r.destino):'No indicó a qué cuenta la envió.'}</small>
   <div class="actions"><button class="gold" data-rc="${esc(r.id)}">Me llegó</button><button data-rr="${esc(r.id)}">No me llegó</button></div></div>`).join('')}`:''}
  ${porAplicar.length?`<h4 style="margin:14px 0 6px">Cobros de pedidos esperando remesa</h4><p class="muted">El cliente ya figura como pagado en su app. Se aplicarán solos a tu factura cuando confirmes una remesa que los cubra. Cuando la sucursal registre su remesa te aparecerá aquí con "Me llegó" y "No me llegó". Si ya los registraste tú a mano, toca "Ya lo apliqué".</p>${porAplicar.map(c=>`<div class="item" style="display:block"><b>${esc(c.nombre||'Cliente')} · pedido ${esc(c.pedido)}</b><small>${usd(c.usd)} · ${esc(c.metodo)} · ${esc(fdate(c.fecha))}</small><div class="actions"><button data-ca="${esc(c.id)}">Ya lo apliqué</button></div></div>`).join('')}`:''}
  ${ya.length?`<h4 style="margin:14px 0 6px">Remesas anteriores</h4>${ya.map(r=>`<div class="row"><span>${esc(fdate(r.fecha))} · ${esc(r.metodo)} · ${esc(r.estado)}${r.destino?`<small>A: ${esc(r.destino)}</small>`:''}</span><span>${esc(mt(r))}</span></div>`).join('')}`:''}
  <details data-lst${lstOpen?' open':''} style="margin-top:14px"><summary><b>Envíos y cobros registrados</b>${(d.envios||[]).length+d.cobros.length?` (${(d.envios||[]).length+d.cobros.length})`:''}</summary>
  <p class="muted">Si algo se registró por error o fue una prueba, anúlalo y el saldo se corrige. Lo anulado se puede restaurar o eliminar para siempre.</p>
  ${(d.envios||[]).slice(0,12).map(e=>`<div class="lrow"><span class="lt" style="${e.anulado?'text-decoration:line-through;opacity:.6':''}">Envío ${esc(e.numero||'')} · ${esc(e.nombre||'cliente')}<small>${Math.round(e.libras*100)/100} lb ${e.metodo==='sea'?'marítimo':'aéreo'} · ${usd(e.usd)} · ${esc(fdate(e.fecha))}</small></span><span class="acts"><button data-ae="${esc(e.id)}" data-an="${e.anulado?0:1}">${e.anulado?'Restaurar':'Anular'}</button>${e.anulado?`<button class="del" data-de="${esc(e.id)}">Eliminar</button>`:''}</span></div>`).join('')||'<p class="empty">Todavía no hay envíos.</p>'}
  ${d.cobros.slice(0,12).map(c=>`<div class="lrow"><span class="lt" style="${c.anulado?'text-decoration:line-through;opacity:.6':''}">Cobro ${esc(c.pedido||'')} · ${esc(c.nombre||'cliente')}<small>${usd(c.usd)} · ${esc(c.metodo)}${c.aplicado?' · ya aplicado a tu factura':''}</small></span><span class="acts"><button data-ac="${esc(c.id)}" data-an="${c.anulado?0:1}">${c.anulado?'Restaurar':'Anular'}</button>${c.anulado?`<button class="del" data-dc="${esc(c.id)}">Eliminar</button>`:''}</span></div>`).join('')}
  </details>
  ${d.prueba?`<div class="line" style="background:#f1eefc;border-radius:12px;padding:12px;margin-top:14px"><b>Sucursal de prueba</b><p class="muted">Lo que se haga aquí no entra a tu Caja ni a tus ganancias. Puedes dejarla en cero cuando quieras. Sus clientes y su acceso se conservan.</p><button class="del wide" id="bclr">Borrar todo lo de prueba</button></div>`:''}
  <p class="muted">Solo se aceptan remesas por Zelle, PayPal o una transferencia CUP acordada.</p>`;
  const two=(b,txt,fn)=>{if(!b.dataset.s){b.dataset.s=1;const o=b.textContent;b.textContent=txt;setTimeout(()=>{if(b.isConnected){delete b.dataset.s;b.textContent=o}},3000);return}fn()};
  const dl=app.querySelector('details[data-lst]');if(dl)dl.ontoggle=()=>{lstOpen=dl.open};
  app.querySelectorAll('[data-de]').forEach(b=>b.onclick=()=>two(b,'¿Seguro?',async()=>{try{await reqCall('/api/dueno/envio/eliminar',{id:b.dataset.de});toast('Envío eliminado para siempre.');await loadSucs();ctaLoad()}catch(e){toast(e.message)}}));
  app.querySelectorAll('[data-dc]').forEach(b=>b.onclick=()=>two(b,'¿Seguro?',async()=>{try{await reqCall('/api/dueno/cobro/eliminar',{id:b.dataset.dc});toast('Cobro eliminado para siempre.');await loadSucs();ctaLoad()}catch(e){toast(e.message)}}));
  app.querySelectorAll('[data-ae]').forEach(b=>b.onclick=()=>{const an=b.dataset.an==='1',go_=async()=>{try{await reqCall('/api/dueno/envio/anular',{id:b.dataset.ae,anular:an});toast(an?'Envío anulado: el saldo bajó.':'Envío restaurado.');await loadSucs();ctaLoad()}catch(e){toast(e.message)}};an?two(b,'¿Seguro?',go_):go_()});
  app.querySelectorAll('[data-ac]').forEach(b=>b.onclick=()=>{const an=b.dataset.an==='1',id=b.dataset.ac,go_=async()=>{try{
   const r=await reqCall('/api/dueno/cobro/anular',{id,anular:an});let quit=false;
   if(an){db.sucCred=db.sucCred||{};
    for(const i of db.invoices){const ps=(i.payments||[]).filter(p=>p.cobroId===id);if(!ps.length)continue;unlinkPays(ps,{});i.payments=i.payments.filter(p=>p.cobroId!==id);quit=true}
    if(quit||r.estabaAplicado){const c=d.cobros.find(k=>k.id===id);if(c)db.sucCred[x.id]=(db.sucCred[x.id]||0)+c.usd;save()}}
   toast(an?(quit?'Cobro anulado y quitado de tu factura.':'Cobro anulado: el saldo bajó.'):'Cobro restaurado.');await loadSucs();ctaLoad()}catch(e){toast(e.message)}};an?two(b,'¿Seguro?',go_):go_()});
  if($('#bclr'))$('#bclr').onclick=()=>two($('#bclr'),'¿Seguro? Se borra todo lo de prueba',async()=>{try{await reqCall('/api/dueno/sucursal/limpiar',{id:x.id});toast('Sucursal de prueba en cero.');await loadSucs();ctaLoad()}catch(e){toast(e.message)}});
  app.querySelectorAll('[data-rc]').forEach(b=>b.onclick=async()=>{try{await reqCall('/api/dueno/remesa',{id:b.dataset.rc,accion:'confirmar'});toast('Remesa confirmada.');await loadSucs();ctaLoad()}catch(e){toast(e.message)}});
  app.querySelectorAll('[data-rr]').forEach(b=>b.onclick=()=>{
   if(!b.dataset.s){b.dataset.s=1;b.textContent='¿Seguro? Toca otra vez';setTimeout(()=>{if(b.isConnected){delete b.dataset.s;b.textContent='No me llegó'}},3000);return}
   reqCall('/api/dueno/remesa',{id:b.dataset.rr,accion:'rechazar',motivo:'No la recibí.'}).then(async()=>{toast('Remesa rechazada.');await loadSucs();ctaLoad()}).catch(e=>toast(e.message));
  });
  app.querySelectorAll('[data-ca]').forEach(b=>b.onclick=async()=>{try{await reqCall('/api/dueno/cobro-aplicado',{id:b.dataset.ca});toast('Listo.');ctaLoad()}catch(e){toast(e.message)}});
 };
 if(x)ctaLoad();
 let curLogo=m.logo||'',curRound=!!m.redondo,curBig='';
 $('#blg').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;
  const u=URL.createObjectURL(f),img=await loadImg(u);URL.revokeObjectURL(u);
  if(!img)return toast('No se pudo leer esa imagen.');
  let src=img,round=false;
  try{const c=cleanLogo(img);if(c){src=c.cv;round=c.redondo}}catch(er){}
  let out='';
  for(const mx of [256,208,160,128]){
   const k=Math.min(1,mx/Math.max(src.width,src.height)),cv=document.createElement('canvas');
   cv.width=Math.max(1,Math.round(src.width*k));cv.height=Math.max(1,Math.round(src.height*k));cv.getContext('2d').drawImage(src,0,0,cv.width,cv.height);
   out=cv.toDataURL('image/png');
   if(out.length>70000){const w2=document.createElement('canvas');w2.width=cv.width;w2.height=cv.height;const q=w2.getContext('2d');q.fillStyle='#fff';q.fillRect(0,0,cv.width,cv.height);q.drawImage(cv,0,0);out=w2.toDataURL('image/jpeg',.85)}
   if(out.length<=70000)break;out='';
  }
  if(!out)return toast('Esa imagen es muy pesada. Prueba con una más sencilla.');
  curLogo=out;curRound=round;curBig=round?src.toDataURL('image/png'):'';
  $('#blp').src=curLogo;$('#blp').style.display='';$('#blx').hidden=false;$('#bcg').hidden=false;iconPreview();
  toast(round?'Logo listo: le quité el fondo. Toca «Tomar el color del logo» si quieres su color.':'Logo listo. Toca «Tomar el color del logo» si quieres su color.');
 };
 $('#blx').onclick=()=>{curLogo='';curRound=false;curBig='';$('#blp').style.display='none';$('#blx').hidden=true;$('#bcg').hidden=true;$('#blg').value='';iconPreview()};
 let ipT;
 const iconPreview=()=>{clearTimeout(ipT);ipT=setTimeout(async()=>{const u=await makeIcon($('#bn').value,$('#bc').value,curBig||curLogo,curRound);if($('#bip'))$('#bip').src=u},120)};
 ['#bn','#bc'].forEach(k=>$(k).addEventListener('input',iconPreview));
 const hexNorm=v=>{v=String(v||'').trim();if(v[0]!=='#')v='#'+v;return /^#[0-9a-f]{6}$/i.test(v)?v.toLowerCase():''};
 $('#bc').addEventListener('input',()=>{$('#bhx').value=$('#bc').value.toUpperCase()});
 $('#bhx').addEventListener('input',()=>{const h=hexNorm($('#bhx').value);if(h){$('#bc').value=h;iconPreview()}});
 $('#bcg').onclick=async()=>{
  const img=await loadImg(curBig||curLogo),c=img?colorFromLogo(img):'';
  if(!c)return toast('Este logo casi no tiene color. Elígelo tú con el selector.');
  $('#bc').value=c;$('#bhx').value=c.toUpperCase();iconPreview();toast('Color tomado del logo. Toca Guardar para aplicarlo.');
 };
 iconPreview();
 if(x){
  $('#bav').onchange=()=>{$('#bavb').hidden=!$('#bav').checked};
  const cl=()=>{$('#bcl').value=sucClientLink(x,webAddress($('#be').value))};
  $('#be').addEventListener('input',cl);
  $('#bcc').onclick=()=>{cl();copyTxt($('#bcl').value,'Enlace copiado.')};
 }
 const send=(pn,tel,name,sid)=>{const link=sid?sucPanelLink({id:sid},portal().sucLink||''):'';openWa(tel,`Hola, ya está lista tu app de ${name}.\n${link?'Entra aquí: '+link+'\n':''}Teléfono: ${tel}\nPIN: ${pn}\nCuando entres puedes cambiar el PIN en la pestaña Cuenta.`)};
 if(pin)$('#spw').onclick=()=>send(pin.pin,pin.tel,pin.name,pin.id);
 const tarifasForm=()=>{const c=v=>Math.round(num($(v).value)*100);return {air:{cliente:c('#ta1'),deuda:c('#ta2')},sea:{cliente:c('#tm1'),deuda:c('#tm2')}}};
 const save_=async reset=>{
  const nombre=$('#bn').value.trim(),telefono=telVal('bp');
  if(!nombre)return toast('Escribe el nombre de la sucursal.');
  if(telefono.replace(/\D/g,'').length<8)return toast('Escribe el teléfono completo de la responsable.');
  {const t=tarifasForm();if(t.air.cliente<=0||t.sea.cliente<=0||t.air.deuda>t.air.cliente||t.sea.deuda>t.sea.cliente)return toast('Revisa las tarifas: lo que te debe no puede pasar de lo que cobra al cliente.')}
  const body={id:x?x.id:uid(),nombre,telefono,provincias:[...app.querySelectorAll('#bpv input:checked')].map(i=>i.value),
   marca:{responsable:$('#bre').value.trim(),color:$('#bc').value,correo:$('#bco').value.trim(),lema:$('#bl').value.trim(),enlace:webAddress($('#be').value),logo:curLogo,redondo:curRound&&!!curLogo},tarifas:tarifasForm(),prueba:$('#bpr').checked};
  {const pm=$('#bpm').value.trim(),pt=telVal('bpt'),ph=$('#bph').value.trim();
   if(pm||pt||ph){if(!pm)return toast('En el punto de atención escribe el municipio.');body.punto={municipio:pm,telefono:pt||telefono,horario:ph,provincia:(x&&x.punto&&x.punto.provincia)||body.provincias[0]||''}}
   if(x&&$('#bav').checked){if($('#bmo').value.trim().length<3)return toast('Cuéntales a los clientes el motivo del cambio.');body.mudanza={avisar:true,motivo:$('#bmo').value.trim()}}}
  const np=!x||reset?newPin().pin:'';
  if(np)body.pin=np;
  $('#bs').disabled=true;
  try{
   if(!x||!x.iconoN||curLogo!==(m.logo||'')||curRound!==!!m.redondo||$('#bc').value!==(m.color||'#d6336c')||nombre!==x.nombre)body.icono=await makeIcon(nombre,$('#bc').value,curBig||curLogo,curRound);
   await reqCall('/api/dueno/sucursal',body);
   await loadSucs();
   if(np){sucPin={id:body.id,pin:np,tel:telefono,name:nombre};toast(x?'PIN nuevo generado.':'Sucursal creada.');swap('branch',body.id)}
   else{toast('Guardado.');back()}
  }catch(e){$('#bs').disabled=false;$('#bmsg').innerHTML=`<p class="note">${esc(e instanceof TypeError?'No hubo conexión con el servidor.':e.message)}</p>`}
 };
 $('#bs').onclick=()=>save_(false);
 app.querySelectorAll('[data-pv]').forEach(b=>b.onclick=()=>{backTo=['branch',x.id];go('inv',b.dataset.pv)});
 app.querySelectorAll('[data-pe]').forEach(b=>b.onclick=ev=>sure(ev.target,async()=>{
  const p=(x.peticiones||[]).find(k=>k.id===b.dataset.pe),inv=db.invoices.find(k=>k.id===b.dataset.pi),r=app.querySelector(`[data-pr="${b.dataset.pe}"]`);
  if(!p||!inv||!petClean(inv))return toast('Esa factura cambió. Revísala con "Ver factura".');
  try{await reqCall('/api/dueno/peticion',{id:p.id,estado:'hecha',respuesta:r?r.value:''})}catch(e){return toast(e instanceof TypeError?'No hubo conexión con el servidor.':e.message)}
  db.invoices.splice(db.invoices.indexOf(inv),1);save();if(!isShip(inv))reqClean(inv.reqId);toast('Factura eliminada y sucursal avisada.');await loadSucs();go('branch',x.id);
 }));
 if($('#zmb'))$('#zmb').onclick=async()=>{
  const ids=[...app.querySelectorAll('[data-zm]:checked')].map(i=>i.dataset.zm),d=$('#zmd').value;
  if(!ids.length)return toast('Marca al menos un cliente.');
  if(!d)return toast('Elige a dónde moverlos.');
  const nom=d==='__directo'?'tu atención directa':(sucs.find(q=>q.id===d)||{}).nombre;
  const b=$('#zmb');
  if(b.dataset.ok!==ids.join()+'|'+d){b.dataset.ok=ids.join()+'|'+d;b.textContent=`Confirmar: mover ${ids.length} a ${nom}`;return}
  b.disabled=true;
  try{const r=await reqCall('/api/dueno/clientes/mover',{ids,destino:d==='__directo'?'':d});await loadSucs();await syncBranchClients(true);toast(`Se movieron ${r.movidos} cliente${r.movidos>1?'s':''}.`);go('branch',x.id)}
  catch(e){toast(e.message);b.disabled=false}
 };
 app.querySelectorAll('[data-zc]').forEach(b=>b.onclick=()=>go('client',b.dataset.zc));
 app.querySelectorAll('[data-pd],[data-px]').forEach(b=>b.onclick=async()=>{const id=b.dataset.pd||b.dataset.px,r=app.querySelector(`[data-pr="${id}"]`);b.disabled=true;try{await reqCall('/api/dueno/peticion',{id,estado:b.dataset.pd?'hecha':'rechazada',respuesta:r?r.value:''});toast('Respuesta enviada a la sucursal.');await loadSucs();go('branch',x.id)}catch(e){b.disabled=false;toast(e instanceof TypeError?'No hubo conexión con el servidor.':e.message)}});
 if(x){
  $('#bnp').onclick=()=>{
   if(!$('#bnp').dataset.s){$('#bnp').dataset.s=1;$('#bnp').textContent='¿Seguro? El PIN anterior dejará de servir';setTimeout(()=>{if($('#bnp')){delete $('#bnp').dataset.s;$('#bnp').textContent='Generar PIN nuevo'}},3500);return}
   save_(true);
  };
  $('#bdel').onclick=async()=>{
   if(!$('#bdel').dataset.s){$('#bdel').dataset.s=1;$('#bdel').textContent='Toca otra vez para eliminarla';setTimeout(()=>{if($('#bdel')){delete $('#bdel').dataset.s;$('#bdel').textContent='Eliminar sucursal'}},3500);return}
   try{await reqCall('/api/dueno/sucursal/borrar',{id:x.id});await loadSucs();toast('Sucursal eliminada.');back()}
   catch(e){
    if(e instanceof TypeError)return $('#bmsg').innerHTML='<p class="note">No hubo conexión con el servidor.</p>';
    if(!/todavía tiene/.test(e.message))return $('#bmsg').innerHTML=`<p class="note">${esc(e.message)}</p>`;
    delClientsPanel(x);
   }
  };
 }
};
/* marca de la sucursal que atiende al cliente: nombre, teléfono, color y logo */
const brImgs={};
/* al eliminar una sucursal con clientes: pasarlos a otra sucursal de su provincia, volverlos tuyos o eliminarlos */
function delClientsPanel(x){
 const mine=db.clients.filter(c=>c.branch&&c.branch.id===x.id);
 const cand=sucs.filter(o=>o.id!==x.id&&!o.prueba===!x.prueba).sort((a,b)=>((b.provincias||[]).some(p=>(x.provincias||[]).includes(p))?1:0)-((a.provincias||[]).some(p=>(x.provincias||[]).includes(p))?1:0));
 const n=mine.length;
 $('#bmsg').innerHTML=`<div class="line"><b>Esta sucursal todavía tiene ${n||'varios'} cliente${n===1?'':'s'}</b><p class="note">Elige qué pasa con ellos. Sus facturas y su historial se conservan (salvo si eliges eliminarlos).</p>
  ${cand.length?`<label for="dcd">Pasarlos a otra sucursal</label><select id="dcd">${cand.map(o=>`<option value="${esc(o.id)}">${esc(o.nombre)} · ${esc((o.provincias||[]).join(', '))}</option>`).join('')}</select><div class="actions"><button class="wide" id="dcm">Pasarlos a esa sucursal y eliminar ${esc(x.nombre)}</button></div>`:'<p class="note">No hay otra sucursal a la que pasarlos.</p>'}
  <div class="actions"><button class="wide" id="dcp">Pasarlos a mí (clientes directos) y eliminar la sucursal</button></div>
  <p class="note" style="margin:0 0 8px">Al pasarlos a ti se les crea un PIN nuevo y tienes que enviárselo (ficha del cliente > App de clientes).</p>
  <div class="actions"><button class="del wide" id="dce">Eliminar a los clientes y la sucursal</button><button class="wide" id="dcc">Cancelar</button></div></div>`;
 $('#bmsg').scrollIntoView({block:'center'});
 $('#dcc').onclick=()=>$('#bmsg').innerHTML='';
 const run=(modo,extra,msg,after)=>async ev=>{
  const b=ev.target;if(!b.dataset.s){b.dataset.s=1;const t=b.textContent;b.textContent='¿Seguro? Toca otra vez';setTimeout(()=>{delete b.dataset.s;b.textContent=t},3500);return}
  b.disabled=true;
  try{await reqCall('/api/dueno/sucursal/borrar',{id:x.id,clientes:modo,...extra});after();save();await loadSucs();await syncBranchClients(true);toast(msg);back()}
  catch(e){b.disabled=false;$('#bmsg').insertAdjacentHTML('beforeend',`<p class="note">${esc(e instanceof TypeError?'No hubo conexión con el servidor.':e.message)}</p>`)}
 };
 if($('#dcm'))$('#dcm').onclick=ev=>{const d=$('#dcd').value,o=sucs.find(s=>s.id===d);run('migrar',{destino:d},'Clientes pasados a '+(o?o.nombre:'la otra sucursal')+'. Sucursal eliminada.',()=>{for(const c of mine)c.branch={id:d,name:o?o.nombre:''};for(const i of db.invoices)if(i.via===x.id)i.via=d})(ev)};
 $('#dcp').onclick=run('directos',{},'Los clientes ahora son tuyos. Envíales su PIN nuevo.',()=>{for(const c of mine){delete c.branch;c.portal=newPin()}for(const i of db.invoices)if(i.via===x.id)delete i.via});
 $('#dce').onclick=run('eliminar',{},'Sucursal y clientes eliminados.',()=>{});
}
const branchOf=c=>{const b=c&&c.branch&&sucs.find(x=>x.id===c.branch.id);return b||null};
function brandOf(c){
 const b=branchOf(c),m=b&&b.marca||{};
 if(!b)return {name:db.s.name,phone:db.s.phone,dark:'#9a7a22',head:['#37343f','#141318'],edge:'rgba(230,200,117,.55)',accent:'#e6c875',contact:null};
 const col=/^#[0-9a-f]{6}$/i.test(m.color)?m.color:'#d6336c',sh=(h,k)=>'#'+[1,3,5].map(i=>Math.round(parseInt(h.substr(i,2),16)*k).toString(16).padStart(2,'0')).join('');
 return {name:b.nombre,phone:b.telefono,dark:sh(col,.78),head:[sh(col,1),sh(col,.55)],edge:col+'99',accent:'#fff',contact:{name:b.nombre,phone:b.telefono}};
}
async function brandLogo(c){
 const b=branchOf(c);
 if(!b)return loadImg(myLogo());
 const m=b.marca||{};
 if(m.logo&&!brImgs[b.id+m.logo.length])brImgs[b.id+m.logo.length]=await loadImg(m.logo);
 return (m.logo&&brImgs[b.id+m.logo.length])||null;
}
const PAYSEL=['Zelle','PayPal','Efectivo USD','Efectivo CUP','Transferencia CUP'];
const payKeep=(m,sel)=>!sel||!sel.length||sel.some(s=>m===s||m.startsWith(s));
const transferPct=inv=>{if(inv&&inv.sinCargoT)return 0;if(inv&&inv.clientId){const c=db.clients.find(x=>x.id===inv.clientId),b=c&&c.branch&&(typeof sucs!=='undefined'?sucs:[]).find(x=>x.id===c.branch.id);if(b&&b.sinCargoT)return 0;if(b&&typeof b.cargoT==='number')return b.cargoT}const v=num(db.s.transferPct);return v>0&&v<=100?v:0};
function accountLines(c,sel,cup,inv){
 const ct=brandOf(c).contact;
 return METHODS.map(m=>({m,info:((db.accounts[m]||'').trim()+(((db.s.holders||{})[m]||'').trim()?'\nTitular: '+db.s.holders[m].trim():'')).trim()})).filter(a=>a.info&&payKeep(a.m,sel)).map(a=>{
  a=m_note(a);
  if(a.m.startsWith('Transferencia')&&transferPct(inv)){const p=transferPct(inv);a={...a,info:a.info+`\nCargo extra por transferencia: ${String(p).replace('.',',')}%`+(cup>0?`. Pagas ${cupText(cup*(1+p/100))} (${cupText(cup)} + ${cupText(cup*p/100)})`:'')}}
  return ct&&a.m.startsWith('Transferencia')?{...a,info:a.info+`\nDespués de transferir, avisa a ${ct.name}: ${ct.phone}`}:a;
 });
}
function m_note(a){const n=(db.s.transferNote||'').trim();return a.m.startsWith('Transferencia')&&n&&!a.info.includes(n)?{...a,info:a.info+'\n'+n}:a}


/* ---------- mensajes para confirmar y comprobar pagos (WhatsApp, SMS, correo, app) ---------- */
const TPL_DEF={
 wa:{hi:'Hola {nombre} 👋\nSoy de *{tienda}*.',bye:'Gracias por tu confianza 🙏',note:'📲 _No olvides actualizar tus movimientos en tu aplicación._'},
 sms:{hi:'Hola {nombre}, soy de {tienda}.',bye:'Gracias.',note:'Actualiza tus movimientos en la app.'},
 mail:{hi:'Hola {nombre},',bye:'Un saludo,\n{tienda}',note:'Por favor, no olvides actualizar tus movimientos en tu aplicación.'}
};
const TPL_NAME={wa:'WhatsApp y mensaje en la app',sms:'SMS',mail:'Correo'};
const tplGet=(ch,k)=>{const t=((db.s.tpl||{})[ch]||{})[k];return typeof t==='string'&&t.trim()?t.trim():TPL_DEF[ch][k]};
const tplFill=(t,inv)=>t.replace(/\{nombre\}/g,firstName(callName(cli(inv)))||cli(inv).name||'').replace(/\{tienda\}/g,db.s.name||'');
const chOf=ch=>ch==='app'?'wa':ch;
const plain=t=>t.replace(/```/g,'').replace(/[*_~]/g,'');
const mNice=m=>m.replace(' (Transfermóvil)','');
const M_EMO={'Zelle':'💸','PayPal':'🅿️','Efectivo USD':'💵','Efectivo CUP':'💵','Transferencia CUP (Transfermóvil)':'💳'};
/* los métodos de esta factura: los que eligió el cliente (o, si no eligió, los que tienen cuenta) */
function payInfo(inv){
 const t=calc(inv),rate=num(inv.rate),sel=inv.payMethods||[];
 const ms=METHODS.filter(m=>sel.length?payKeep(m,sel):!!(db.accounts[m]||'').trim());
 return ms.map(m=>{
  const cup=m.includes('CUP'),pct=m.startsWith('Transferencia')?transferPct(inv):0;
  let monto='',baseT='',cargoT='';
  if(cup){if(rate){const base=dueCup(inv),tot=base*(1+pct/100);baseT=cupText(base);cargoT=pct?cupText(base*pct/100):'';monto=pct?`${baseT} + ${String(pct).replace('.',',')}% de cargo = ${cupText(tot)}`:baseT;var total=cupText(tot)}else monto='(falta la tasa)'}
  else{monto=usd(t.due);var total=usd(t.due)}
  return {m,nombre:mNice(m),emo:M_EMO[m]||'💰',addr:(db.accounts[m]||'').trim(),holder:((db.s.holders||{})[m]||'').trim(),monto,total,baseT,cargoT,pct,efectivo:m.startsWith('Efectivo'),cup};
 });
}
function payMsg(inv,ch){
 const c0=chOf(ch),t=calc(inv),rate=num(inv.rate),ps=payInfo(inv),ct=brandOf(cli(inv)).contact;
 const hi=tplFill(tplGet(c0,'hi'),inv),bye=tplFill(tplGet(c0,'bye'),inv),note=tplFill(tplGet(c0,'note'),inv);
 const tot=usd(t.due)+(rate?' ('+cupText(dueCup(inv))+', tasa '+rate+')':'');
 let out;
 if(c0==='wa'){
  const L=[hi,'',`🧾 *FACTURA ${inv.number}*`,`Total a pagar: *${tot}*`,''];
  L.push(ps.length>1?`Elegiste pagar con ${ps.length} métodos. Aquí van los datos de cada uno 👇`:ps.length?'Aquí van los datos para tu pago 👇':'Escríbeme y coordinamos tu pago.');
  ps.forEach((p,n)=>{
   L.push('','━━━━━━━━━━━━━━',`${p.emo} *${ps.length>1?'PAGO '+(n+1)+' · ':''}${p.nombre.toUpperCase()}*`);
   if(p.efectivo)L.push(p.addr?p.addr:'Pagas en efectivo al entregar.',`Monto: \`\`\`${p.monto}\`\`\``);
   else{
    if(p.cargoT)L.push(`Monto: \`\`\`${p.baseT}\`\`\``,`Cargo extra (${String(p.pct).replace('.',',')}%): \`\`\`${p.cargoT}\`\`\``,`Total a transferir: *${p.total}*`);
    else L.push(`Monto: \`\`\`${p.monto}\`\`\``);
    if(p.addr)L.push(`${p.m==='Zelle'||p.m==='PayPal'?'Enviar a':'Cuenta'}: \`\`\`${p.addr.replace(/\n+/g,' · ')}\`\`\``);
    if(p.holder)L.push(`Titular: \`\`\`${p.holder}\`\`\``);
   }
  });
  L.push('','━━━━━━━━━━━━━━','✅ Cuando pagues, envíame el *comprobante* y te confirmo.','_Avísame después de hacer cada pago._','',note,'',bye);
  out=L.join('\n');
 }else if(c0==='sms'){
  const L=[hi,`Factura ${inv.number}: ${tot}.`];
  ps.forEach(p=>{if(p.efectivo)L.push(`${p.nombre}: ${p.monto}.`);else L.push(`${p.nombre}: ${p.cup&&p.monto.includes('=')?p.total:p.monto}${p.addr?' a '+p.addr.replace(/\n+/g,' '):''}${p.holder?' (titular '+p.holder+')':''}.`)});
  L.push('Envía el comprobante al pagar.',note,bye);
  out=L.join('\n');
 }else{
  const L=[hi,'',`Te escribo por tu factura ${inv.number}. Total a pagar: ${tot}.`,''];
  L.push(ps.length>1?`Elegiste pagar con ${ps.length} métodos:`:ps.length?'Datos para tu pago:':'Escríbeme y coordinamos tu pago.');
  ps.forEach((p,n)=>{
   L.push('',(ps.length>1?`PAGO ${n+1} · `:'')+p.nombre.toUpperCase(),`  Monto: ${p.monto}`);
   if(p.cup&&p.total&&p.monto.includes('cargo'))L.push(`  Total a transferir: ${p.total}`);
   if(p.addr)L.push(`  ${p.efectivo?'Nota':p.m==='Zelle'||p.m==='PayPal'?'Enviar a':'Cuenta'}: ${p.addr.replace(/\n+/g,' · ')}`);
   if(p.holder)L.push(`  Titular: ${p.holder}`);
  });
  L.push('','Cuando pagues, envíame el comprobante y te confirmo. Avísame después de hacer cada pago.','',note,'',bye);
  out=L.join('\n');
 }
 if(ch==='app')out=plain(out).replace(/━+/g,'──────────');
 return {text:out,subject:`Tu factura ${inv.number} · ${db.s.name}`};
}
/* comprobante de pago recibido */
function rcptMsg(inv,ch,pay){
 const c0=chOf(ch),t=calc(inv),p=pay||(inv.payments||[]).slice(-1)[0];
 if(!p)return null;
 const hi=tplFill(tplGet(c0,'hi'),inv),bye=tplFill(tplGet(c0,'bye'),inv),note=tplFill(tplGet(c0,'note'),inv);
 const got=p.cur==='CUP'?`${Math.round(p.amount).toLocaleString('en-US')} CUP`:usd(p.usdCents);
 const full=!t.due,st=full?'Pagada':'Pago parcial';
 let out;
 if(c0==='wa')out=[ '✅ *PAGO RECIBIDO*',hi,'',`🧾 Factura: *${inv.number}*`,`${M_EMO[p.method]||'💰'} Método: ${mNice(p.method)}`,`Monto recibido: \`\`\`${got}\`\`\``,`📅 Fecha: ${fdate(p.date)}`,'',`*Estado de la factura:* ${st}${full?' ✅':''}`,full?'_Sin saldo pendiente._':`_Saldo pendiente: ${usd(t.due)}${num(inv.rate)?' ('+cupText(dueCup(inv))+')':''}_`,'',note,'',bye].join('\n');
 else if(c0==='sms')out=[hi,`Recibimos tu pago de ${got} (${mNice(p.method)}) de la factura ${inv.number}.`,full?'Quedó pagada.':`Saldo pendiente: ${usd(t.due)}.`,note,bye].join('\n');
 else out=[hi,'',`Confirmo que recibí tu pago de la factura ${inv.number}.`,'',`  Método: ${mNice(p.method)}`,`  Monto recibido: ${got}`,`  Fecha: ${fdate(p.date)}`,`  Estado de la factura: ${st}`,full?'':`  Saldo pendiente: ${usd(t.due)}`,'',note,'',bye].filter((x,i,a)=>x!==''||a[i-1]!=='').join('\n');
 if(ch==='app')out=plain(out);
 return {text:out,subject:`Pago recibido · factura ${inv.number}`};
}
/* mensaje dentro de su app: se publica con sus datos y le sale en Novedades */
function sendAppMsg(clientId,text,numero){
 const c=client(clientId);if(!c||!c.id)return false;
 c.appMsgs=(c.appMsgs||[]).concat({id:uid(),t:String(text).slice(0,1500),f:new Date().toISOString(),...(numero?{n:String(numero).slice(0,20)}:{})}).slice(-10);
 save();syncSoon(500);return true;
}
const whenTxt=s=>{const d=new Date(s);return /^\d{4}-\d\d-\d\dT/.test(s)&&!isNaN(d)?d.toLocaleString('es',{weekday:'short',day:'numeric',month:'short',hour:'numeric',minute:'2-digit'}):s};
/* lo que el cliente dijo en "Resumen de mi pago": tabla por método, diferencia y qué quiere hacer con ella */
const CL_SOBRA={propina:'dejarlo como propina',fondo:'añadirlo a su fondo',devolver:'que se lo devuelvas',otra:'otra cosa (mira la nota)'};
const CL_FALTA={despues:'pagará el resto después',fondo:'completar con su fondo',ahora:'pagará la diferencia ahora',ajuste:'pide un ajuste (mira la nota)'};
function claimCard(inv){
 const c=inv.payClaim;
 if(inv.cancelled&&c&&c.motivo!=='cancelar'||!c||c.estado!=='pendiente')return '';
 const nm=esc(firstName(cli(inv).name)||'El cliente'),d=c.detalle||{},ls=d.lineas||[],mt=c.motivo||'pagado';
 const title=mt==='cancelar'?`🗑️ ${nm} pide cancelar esta factura`:mt==='propina'?`🎁 ${nm} quiere dejar una propina`:`💰 ${nm} avisó que ya pagó${c.metodo?' con '+esc(c.metodo):''}`;
 const money=l=>l.cur==='CUP'?Math.round(l.monto).toLocaleString('en-US')+' CUP':l.monto.toFixed(2)+' USD';
 const tab=ls.length&&mt!=='cancelar'?`<div style="margin:8px 0">${ls.map((l,i)=>{const hecha=(c.hechas||[]).includes(i);return `<div class="row" style="align-items:center"><span>${esc(l.metodo)}${hecha?' ✅':''}</span><b>${money(l)}</b>${mt!=='propina'&&ls.length>1&&!hecha?`<button data-cl="${i}" style="flex:0 0 auto;margin:0 0 0 8px;padding:6px 10px">Confirmar</button>`:''}</div>`+(l.cur==='CUP'&&l.base&&l.base!==l.monto?`<div class="row"><small>Sin el cargo extra</small><small>${Math.round(l.base).toLocaleString('en-US')} CUP</small></div>`:'')}).join('')}
  ${mt!=='propina'?`<div class="row"><span>Declara ≈</span><b>${(d.usd||0).toFixed(2)} USD</b></div><div class="row"><span>Debe</span><b>${usd(calc(inv).due)}</b></div>${d.dif>=0.01?`<div class="row"><span>Le sobra</span><b>${d.dif.toFixed(2)} USD</b></div><small>Quiere: ${esc(CL_SOBRA[d.destino]||'—')}</small>`:d.dif<=-0.01?`<div class="row"><span>Le falta</span><b>${(-d.dif).toFixed(2)} USD</b></div><small>Quiere: ${esc(CL_FALTA[d.destino]||'—')}${d.destino==='despues'&&d.fechaResto?' ('+esc(whenTxt(d.fechaResto))+')':''}</small>`:'<small>✅ Justo lo que debe</small>'}`:`<div class="row"><span>Propina ≈</span><b>${(d.usd||0).toFixed(2)} USD</b></div>`}</div>`:'';
 const acts=mt==='cancelar'?`<button class="del" id="cfc">Aprobar cancelación</button><button id="cfr">Rechazar</button><button id="cfa">Responder</button>`
  :ls.length?`<button class="pri" id="${mt==='propina'?'cfp':'cfr2'}">${mt==='propina'?'Registrar propina':'Confirmar y registrar'}</button>${mt==='propina'?'':'<button id="cfx">Corregir montos</button>'}<button id="cfa">Pedir aclaración</button>`:`<button id="cfa">Pedir aclaración</button>`;
 return `<div class="card" id="pclaim" style="border:2px solid var(--gold)"><b>${title}</b><small>${fdate(String(c.fecha).slice(0,10))}${c.nota?' · «'+esc(c.nota)+'»':''}. ${mt==='cancelar'?'Si el pedido ya está en marcha, mejor rechazar.':'Verifica que te llegó antes de registrarlo.'}</small>${tab}<div class="actions">${acts}</div><div id="cfbox" hidden><label for="cft">Mensaje para el cliente</label><textarea id="cft" rows="3" maxlength="400" placeholder="Ej.: ¿Vas a enviar la transferencia mañana?"></textarea><small>Si la mandas por la app, le llega un aviso anclado a esta factura y puede responder ahí mismo.</small>${sendRow('cfm',inv)}</div></div>`;
}
/* botones: WhatsApp, app, SMS, correo y llamada */
function sendRow(prefix,inv,mk){
 const c=cli(inv),has=!!c.phone;
 const o=[];
 if(has)o.push(['app','En su app (recomendado)']);
 if(has)o.push(['wa','WhatsApp']);
 if(has)o.push(['sms','SMS']);
 if(c.email)o.push(['mail','Correo']);
 if(has)o.push(['call','Llamar']);
 if(!o.length)return '';
 return `<details class="sendmenu"><summary>Cómo enviarlo</summary><div class="sendopts">${o.map(([k,t])=>`<button type="button" data-${prefix}="${k}">${t}</button>`).join('')}</div></details>`;
}
function sendBind(prefix,inv,mk){
 const c=cli(inv),n='+'+waPhone(c.phone);
 app.querySelectorAll('[data-'+prefix+']').forEach(b=>b.onclick=()=>{
  const ch=b.dataset[prefix];const dt=b.closest('details');if(dt)dt.open=false;
  if(ch==='call')return void(location.href='tel:'+n);
  const m=mk(ch);if(m===null)return;if(!m)return toast('Aún no hay un pago registrado.');
  if(ch==='wa')openWa(c.phone,m.text);
  else if(ch==='sms')location.href='sms:'+n+'?body='+encodeURIComponent(m.text);
  else if(ch==='mail')location.href='mailto:'+c.email+'?subject='+encodeURIComponent(m.subject)+'&body='+encodeURIComponent(m.text);
  else if(ch==='app'){if(sendAppMsg(inv.clientId,m.text))toast('Mensaje enviado a su app.');else toast('Este cliente no tiene la app.')}
 });
}

function drawInvoice(inv,logo,S=1){
 const W=1080,M=36,L=76,R=W-76,t=calc(inv),c=cli(inv),st=status(inv),ship=isShip(inv),B=brandOf(c);
 const cv=document.createElement('canvas');cv.width=W*S;
 const x=cv.getContext('2d');let H=1;
 const F=(size,w=400,serif)=>`${w} ${size}px ${serif?'Georgia,serif':'system-ui,Roboto,sans-serif'}`;
 const ends={};
 function paint(){
  let y=0;
  const text=(s,px,py,size=30,w=400,color='#16151a',align='left',serif)=>{x.font=F(size,w,serif);x.fillStyle=color;x.textAlign=align;x.fillText(s,px,py)};
  const wrap=(s,max,size,w=400)=>{
   x.font=F(size,w);const out=[];
   for(const para of String(s).slice(0,2000).split('\n')){
    let line='';
    for(let word of para.split(/\s+/)){
     const test=line?line+' '+word:word;
     if(x.measureText(test).width<=max){line=test;continue}
     if(line)out.push(line);
     while(x.measureText(word).width>max){let lo=1,hi=word.length-1;while(lo<hi){const m=(lo+hi+1)>>1;if(x.measureText(word.slice(0,m)).width>max)hi=m-1;else lo=m}out.push(word.slice(0,lo));word=word.slice(lo)}
     line=word;
    }
    out.push(line);
   }
   return out;
  };
  const block=(s,px,max,size=28,color='#16151a',w=400,lh=size*1.4)=>{for(const l of wrap(s,max,size,w)){y+=lh;text(l,px,y,size,w,color)}};
  const box=(px,py,w,h,r)=>{x.beginPath();x.roundRect?x.roundRect(px,py,w,h,r):x.rect(px,py,w,h)};
  const grad=(px,py,qx,qy,a,b)=>{const g=x.createLinearGradient(px,py,qx,qy);g.addColorStop(0,a);g.addColorStop(1,b);return g};
  /* tarjeta con sombra suave y borde claro */
  const panel=(py,h,fill,edge='rgba(255,255,255,.95)',r=30)=>{
   x.save();x.shadowColor='rgba(60,46,10,.16)';x.shadowBlur=30;x.shadowOffsetY=12;box(M,py,W-M*2,h,r);x.fillStyle=fill;x.fill();x.restore();
   box(M+1,py+1,W-M*2-2,h-2,r-1);x.strokeStyle=edge;x.lineWidth=2;x.stroke();
  };
  /* la primera pasada mide cada tarjeta; la segunda la dibuja */
  const card=(key,body,fill='rgba(255,255,255,.88)',edge)=>{
   const top=y;
   if(ends[key])panel(top,ends[key]-top,fill,edge);
   body(top);
   ends[key]=y;y+=26;
  };
  const rule=()=>{x.fillStyle='rgba(22,21,26,.09)';x.fillRect(L,y,R-L,2)};
  const glow=(px,py,r,a)=>{const g=x.createRadialGradient(px,py,0,px,py,r);g.addColorStop(0,`rgba(226,192,102,${a})`);g.addColorStop(1,'rgba(226,192,102,0)');x.fillStyle=g;x.fillRect(px-r,py-r,r*2,r*2)};

  x.fillStyle=grad(0,0,0,H,'#ffffff','#f4f1ea');x.fillRect(0,0,W,H);
  glow(W,330,620,.38);glow(0,H*.66,640,.28);glow(W,H,520,.22);

  panel(M,200,grad(M,M,W-M,M+200,B.head[0],B.head[1]),B.edge,36);
  let tx=L;
  if(logo){const s=Math.min(116/logo.width,116/logo.height),w=logo.width*s,h=logo.height*s;box(L,M+42,128,128,28);x.fillStyle='#fff';x.fill();x.drawImage(logo,L+(128-w)/2,M+42+(128-h)/2,w,h);tx=L+154}
  let size=48;x.font=F(size,700,true);while(x.measureText(B.name).width>R-tx-330&&size>24){size-=2;x.font=F(size,700,true)}
  text(B.name,tx,M+(B.phone?100:118),size,700,'#fff','left',true);
  if(B.phone)text(B.phone,tx,M+146,26,400,'#e9e6ee');
  text(ship?'FACTURA DE ENVÍO':'FACTURA DE PEDIDO',R,M+70,24,700,B.accent,'right');
  text(inv.number,R,M+126,46,700,'#fff','right');
  text(fdate(inv.date),R,M+166,24,400,'#d6d3dc','right');
  y=M+200+28;

  card('client',top=>{
   y=top+18;
   block(c.name,L,590,36,'#16151a',700);
   for(const v of [c.phone,c.address,c.email])if(v)block(v,L,590,26,'#66646b');
   const label=st==='Parcial'?'PAGO PARCIAL':st.toUpperCase();
   const [fg,bg]={Pagada:['#216b3a','#e3f0e7'],Vencida:['#a32d22','#f8e6e3'],Parcial:['#1d4f91','#e4ecf7'],Cancelada:['#66646b','#ececee']}[st]||['#7a5a00','#f8eecb'];
   x.font=F(24,700);const w=x.measureText(label).width+48;
   box(R-w,top+30,w,50,25);x.fillStyle=bg;x.fill();
   text(label,R-w/2,top+64,24,700,fg,'center');
   if(inv.dueDate&&st!=='Pagada')text('Vence: '+fdate(inv.dueDate),R,top+118,24,400,'#66646b','right');
   y=Math.max(y,top+(inv.dueDate&&st!=='Pagada'?120:84))+30;
  });

  const head=(cols,top)=>{y=top+52;text(cols[0],L,y,22,700,'#7d6420');text(cols[1],690,y,22,700,'#7d6420','right');text(cols[2],850,y,22,700,'#7d6420','right');text(cols[3],R,y,22,700,'#7d6420','right');y+=20;rule()};
  card('items',top=>{
   if(ship){
    head(['ENVÍO','PESO','POR LB','IMPORTE'],top);y+=48;
    text(shipLabel(inv),L,y,30,700);text(num(inv.weight)+' lb',690,y,28,400,'#16151a','right');text((cents(inv.priceLb)/100).toFixed(2),850,y,28,400,'#16151a','right');text((t.sub/100).toFixed(2),R,y,28,700,'#16151a','right');
    y+=26;
    if(wBreak(inv).length){block('Peso por artículo: '+wBreak(inv).map(x=>`${x.n}: ${x.w}`).join(' · '),L,R-L,25,'#66646b');y+=6}
    const o=orderOf(inv);
    if(o){
     rule();y+=8;
     block('Productos del pedido '+o.number+': '+o.items.map(i=>`${num(i.qty)} x ${i.desc}`).join(', '),L,R-L,25,'#66646b');
     const got=o.order&&o.order.arrived,n=days(o.date,got);
     if(n!==null&&n>=0){
      block(`Pedido: ${fdate(o.date)}  ·  Recibido: ${fdate(got)}`,L,R-L,25,'#66646b');
      y+=18;box(L,y,R-L,62,18);x.fillStyle='#f8eecb';x.fill();
      text(`Tu pedido demoró ${dayText(n)}.`,W/2,y+41,28,700,'#5f4806','center');y+=62;
     }
    }
    y+=28;
   }else{
    head(['ARTÍCULO','CANT.','PRECIO','IMPORTE'],top);
    const items=byStoreOrder(inv.items),many=true;
    items.forEach((it,n)=>{
     if(many&&(n===0||storeLbl(items[n-1])!==storeLbl(it))){y+=36;text((storeLbl(it)||'Otra').toUpperCase(),L,y,21,700,B.dark);y+=8}
     const first=y+48;
     text(String(num(it.qty)),690,first,28,400,'#16151a','right');
     text((cents(it.price)/100).toFixed(2),850,first,28,400,'#16151a','right');
     text((Math.round(num(it.qty)*cents(it.price))/100).toFixed(2),R,first,28,700,'#16151a','right');
     y+=6;block(it.desc,L,520,28,'#16151a',400,42);
     y+=22;if(n<items.length-1)rule();
    });
    y+=10;
   }
  });

  const row=(a,b,size=28,w=400,color='#16151a')=>{y+=size*1.65;text(a,L,y,size,w,w===400?'#66646b':color);text(b,R,y,size,w,color,'right')};
  card('sums',top=>{
   y=top+10;
   row('Subtotal',usd(t.sub));
   if(t.disc)row('Descuento','-'+usd(t.disc));
   if(!ship)row('Taxes',usd(t.tax));
   if(t.ship)row(ship?'Delivery':'Envío local',feeText(inv));
   for(const f of t.fees){row(f.label,usd(f.cents));y+=4;block('Por: '+f.detail,L,R-L-240,23,'#8b8990')}
   y+=28;
  });

  const tt=y;
  panel(tt,160,grad(M,tt,W-M,tt+160,'#37343f','#141318'),'rgba(230,200,117,.7)');
  text('TOTAL',L,tt+94,34,700,'#fff');
  text(usd(t.total),R,tt+84,58,700,'#e6c875','right');
  text(cupText(totalCup(inv)),R,tt+132,30,400,'#d6d3dc','right');
  y=tt+160+26;

  if(t.paid&&!inv.cancelled)card('paid',top=>{
   y=top+10;row('Pagado',usd(t.paid));
   const fi=((inv.payments||[]).find(x=>x.fundInfo)||{}).fundInfo;
   if(fi){row('Fondo antes',fi.before);row('Fondo aplicado',fi.applied);row('Fondo restante',fi.after)}
   row('Resta',usd(t.due),32,700);
   if(t.due){y+=40;text(cupText(dueCup(inv)),R,y,26,400,'#66646b','right')}
   y+=28;
  });
  y+=14;text('Tasa de cambio: 1 USD = '+num(inv.rate)+' CUP',W/2,y,24,400,'#66646b','center');
  if(db.s.rateNote&&t.due&&!inv.cancelled){y+=34;text(db.s.rateNote,W/2,y,22,400,'#8b8990','center')}
  y+=34;

  const acc=inv.showAccounts&&t.due&&!inv.cancelled?accountLines(c,inv.payMethods,num(inv.rate)?dueCup(inv):0,inv):[];
  if(acc.length)card('accounts',top=>{
   y=top+16;block('Formas de pago',L,R-L,30,'#7d6420',700);
   for(const a of acc){y+=14;block(a.m,L,R-L,27,'#16151a',700);block(a.info,L,R-L,27,'#55535a')}
   y+=30;
  },'rgba(255,249,230,.92)','rgba(214,178,84,.55)');
  if(inv.note)card('note',top=>{y=top+14;block(inv.note,L,R-L,26,'#55535a');y+=28});

  y+=44;let ts=36;x.font=F(ts,700,true);while(x.measureText(thanks(c.name)).width>R-L&&ts>20)x.font=F(--ts,700,true);
  text(thanks(c.name),W/2,y,ts,700,'#8a6a12','center',true);
  y+=26;x.fillStyle=grad(W/2-70,y,W/2+70,y,'#eed38a','#c79d37');box(W/2-70,y,140,6,3);x.fill();
  return y+52;
 }
 cv.height=S;x.setTransform(S,0,0,S,0,0);const h=Math.ceil(paint());
 H=h;cv.height=h*S;x.setTransform(S,0,0,S,0,0);x.imageSmoothingQuality='high';paint();
 return cv;
}

/* resumen para el cliente: sus pedidos y lo que debe; sin costos */
function summaryData(id){
 const p=purchases(id);
 const open=o=>stepOf(o)<7||calc(o).due||(shipOf(o)&&calc(shipOf(o)).due);
 let done=0;
 const orders=p.list.filter(o=>open(o)||done++<3);
 const owing=p.all.filter(i=>calc(i).due);
 return {orders,owing,due:owing.reduce((a,i)=>a+calc(i).due,0),cup:owing.reduce((a,i)=>a+dueCup(i),0)};
}

/* respuestas del cliente a las aclaraciones que pediste por la app */
const aclIsSeen=id=>(db.aclSeen||[]).includes(id);
function aclSeen(id){db.aclSeen=[...new Set([...(db.aclSeen||[]),id])].slice(-300)}
function aclBox(inv){
 const rs=aclars.filter(x=>x.cliente===inv.clientId&&x.numero===inv.number).sort((a,b)=>String(b.fecha).localeCompare(String(a.fecha))).slice(0,5);
 if(!rs.length)return '';
 const c=client(inv.clientId),ms=new Map(((c&&c.appMsgs)||[]).map(m=>[m.id,m.t]));
 return `<div class="card" id="aclbox" style="border:2px solid var(--gold)"><b>💬 Respuesta${rs.length>1?'s':''} a tu aclaración</b>${rs.map(x=>`<div style="margin:10px 0 0"><small>${esc(fdate(String(x.fecha).slice(0,10)))} · Factura ${esc(inv.number)}</small>${ms.get(x.msg)?`<div class="note"><b>Pediste:</b> ${esc(ms.get(x.msg))}</div>`:''}<p style="margin:6px 0;white-space:pre-wrap"><b>Respondió:</b> ${esc(x.texto)}</p>${aclIsSeen(x.id)?'<small>✓ Visto</small>':`<button data-aclv="${esc(x.id)}">Marcar como visto</button>`}</div>`).join('')}</div>`;
}
