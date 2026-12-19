V.new=()=>{
 const open=db.invoices.filter(i=>!isShip(i)&&!i.cancelled&&!shipOf(i)).reverse();
 app.innerHTML=`<h2>Nueva factura</h2>
 <button class="gold wide" id="np">Factura de Pedido</button>
 <p>Artículos y taxes, al tomar el pedido.</p>
 <h3>Factura de Envío</h3><p>Se cobra por el peso. Elige el pedido que llegó:</p>
 ${open.map(i=>`<button class="item" data-o="${esc(i.id)}"><div>${esc(cli(i).name)}${brTag(client(i.clientId))}<small>${esc(i.number)}, ${fdate(i.date)}</small></div><div class="r">${usd(calc(i).total)}</div></button>`).join('')||'<p class="empty">No hay pedidos pendientes de factura de envío.</p>'}`;
 $('#np').onclick=()=>{draft=null;swap('edit')};
 app.querySelectorAll('[data-o]').forEach(b=>b.onclick=()=>newShip(b.dataset.o));
};
function newShip(orderId){draft=null;(view[0]==='new'?swap:go)('shipedit',{orderId})}

V.shipedit=({orderId,id})=>{
 const old=db.invoices.find(i=>i.id===id);
 const order=db.invoices.find(i=>i.id===(old?old.orderId:orderId));
 if(!order&&!old)return swap('home');
 const c=order?(db.clients.find(x=>x.id===order.clientId)||cli(order)):cli(old);
 const price=m=>ratePrice(c,m);
 const oo=(order&&order.order)||{};
 const svc0=SVC.includes(oo.service)?oo.service:'air',ag0=(agById(oo.agencyId)||agDefault()||{}).id||'';
 const key='ship:'+(id||orderId);
 if(!draft||draft._for!==key){
  draft=old?JSON.parse(JSON.stringify(old)):{kind:'envio',orderId,clientId:order.clientId,date:today(),dueDate:'',method:svc0,svcName:SVC_NAME[svc0],agencyId:ag0,weight:'',priceLb:price(svc0),costLb:agCostFor(ag0,svc0),delivery:false,deliveryFeeCup:db.s.deliveryCup,deliveryCostCup:'',discount:'',rate:db.s.rate,note:'',showAccounts:true,items:[],payments:[]};
  draft._for=key;edStep=1;
  if(!old){draft.perItem=!!oo.pesoDet;}
  if(!Array.isArray(draft.itemW))draft.itemW=((order&&order.items)||[]).map(x=>({d:String(x.desc||'').slice(0,120),q:String(num(x.qty)||1),w:''}));
  if(!old)draft.payMethods=((order&&order.payMethods)||[]).slice();
  /* convierte a CUP el Delivery de facturas antiguas */
  for(const k of ['deliveryFee','deliveryCost'])if(draft[k+'Cup']===undefined){draft[k+'Cup']=num(draft[k])?String(Math.round(num(draft[k])*num(draft.rate))):'';delete draft[k]}
  draft.arrived=(order&&order.order&&order.order.arrived)||today();
 }
 const d=draft,cc=db.clients.find(x=>x.id===(order?order.clientId:old.clientId));
 const f=(k,label,type='text')=>`<div><label for="${k}">${label}</label><input id="${k}" data-k="${k}" type="${type}" ${type==='text'?'inputmode="decimal"':''} value="${esc(d[k])}"></div>`;
 app.innerHTML=`<h2>${old?'Editar '+esc(old.number):'Factura de Envío'}</h2>
 ${stepHead(['Paquete','Cargos','Pago'])}
 <section class="stp" data-s="1">
 <p>${esc(c.name)}${c.vip?(c.socio?' (Socio)':c.vipPro?' (VIP Pro)':' (VIP)'):''}${order?`, pedido ${esc(order.number)} del ${fdate(order.date)}`:''}</p>
 ${c&&c.nick?`<label><input type="checkbox" id="un" ${(d.useNick??c.useNick)?'checked':''}>Usar su apodo (${esc(c.nick)}) en la factura</label>`:''}
 <div class="row">${f('date','Fecha','date')}${f('arrived','Recibido el','date')}</div>
 <p class="note" id="delay"></p>
 <div class="row"><div><label for="mt">Servicio</label><select id="mt">${SVC.map(k=>`<option value="${k}" ${k===d.method?'selected':''}>${SVC_NAME[k]}</option>`).join('')}</select></div><div><label for="mag">Agencia</label><select id="mag">${agList().filter(a=>!a.off||a.id===d.agencyId).map(a=>`<option value="${esc(a.id)}" ${a.id===d.agencyId?'selected':''}>${esc(a.name)}</option>`).join('')||'<option value="">Sin agencias</option>'}</select></div></div>
 <p class="note" id="agnote" hidden></p>
 ${oo.pesoDet&&!old?'<p class="note">El cliente pidió el peso detallado de cada artículo.</p>':''}
 ${(d.itemW||[]).length?`<label><input type="checkbox" id="pi" ${d.perItem?'checked':''}>Detallar el peso de cada artículo en la factura</label>`:''}
 <div id="pibox" ${d.perItem?'':'hidden'}>${(d.itemW||[]).map((x,i)=>`<div><label for="iw${i}">${esc(x.q)} x ${esc(x.d)} (lb)</label><input id="iw${i}" data-iw="${i}" type="text" inputmode="decimal" value="${esc(x.w)}"></div>`).join('')}<p class="muted" id="wsum">Total: ${d.perItem?esc(d.weight||'0'):''} lb</p></div>
 <div id="wtbox" ${d.perItem?'hidden':''}>${f('weight','Peso total del paquete (lb)')}</div>
 <div class="row">${f('priceLb','Cobras por lb (USD)')}${f('costLb','Agencia cobra por lb')}</div>
 </section><section class="stp" data-s="2">
 <label><input type="checkbox" id="dv" ${d.delivery?'checked':''}>El cliente pide Delivery</label>
 <div class="row" id="dvbox"><div>${f('deliveryFeeCup','Tarifa al cliente (CUP)')}<small class="eq" id="eqf"></small></div><div>${f('deliveryCostCup','Pagas al mensajero (CUP)')}<small class="eq" id="eqc"></small></div></div>
 <div class="row">${f('discount','Descuento o cupón')}${f('rate','Tasa CUP por USD')}</div>
 ${branchNote(d)}${rfixBox(d)}
 <div id="rdbox">${refBoxHtml(d,'envio',old&&old.id)}</div>
 ${f('dueDate','Vence (opcional)','date')}
 </section><section class="stp" data-s="3">
 ${cc&&(cc.portal||cc.branch)?`<label><input type="checkbox" id="rvw" ${(d.review??!old)?'checked':''}>Que el cliente la acepte, rechace o pida cambios (y diga cómo pagará)</label>`:''}
 <label for="note">Nota para el cliente (opcional)</label><textarea id="note" data-k="note" rows="2">${esc(d.note)}</textarea>
 <label><input type="checkbox" id="sa" ${d.showAccounts?'checked':''}>Incluir mis datos de pago en la factura</label>
 <label>Métodos de pago que aceptas <small>(el cliente solo podrá elegir entre los que marques; si no marcas ninguno, podrá elegir cualquiera)</small></label>
 <div class="paysel">${PAYSEL.map(m=>`<label><input type="checkbox" data-pm="${m}" ${(d.payMethods||[]).includes(m)?'checked':''}>${m}</label>`).join('')}</div>
 </section>
 <div class="sum" id="sum"></div>
 ${stepBar()}`;
 const sum=()=>{
  const t=calc(d),m=money(d),n=days(order&&order.date,d.arrived);
  $('#delay').textContent=n===null?'Sin fecha de recibido.':n<0?'La fecha de recibido es anterior al pedido.':`El pedido demoró ${dayText(n)}.`;
  $('#dvbox').hidden=!d.delivery;
  const ga=agById(d.agencyId),gn=$('#agnote');gn.hidden=!(ga&&!agOffers(ga,d.method));gn.textContent=`${ga?ga.name:'La agencia'} no tiene tarifa para ${SVC_NAME[d.method]}. Escribe lo que te cobra por libra o ponla en Ajustes > Agencias.`;
  const eq=v=>cupNum(v)&&num(d.rate)?'≈ '+usd(toUsd(v,d.rate)):'';
  $('#eqf').textContent=eq(d.deliveryFeeCup);$('#eqc').textContent=eq(d.deliveryCostCup);
  $('#sum').innerHTML=`<div><b>Total</b><b>${usd(t.total)}</b></div>${num(d.rate)?`<div><span>En CUP</span><span>${cupText(totalCup(d))}</span></div>`:''}<div><span>Tu ganancia (solo tú la ves)</span><span>${signed(m.profit)}</span></div>`;
 };
 sum();
 app.querySelectorAll('[data-k]').forEach(e=>e.oninput=()=>{d[e.dataset.k]=e.value;sum()});
 if($('#rfix'))$('#rfix').onchange=()=>{d.rateFija=$('#rfix').checked};if($('#snt'))$('#snt').onchange=()=>{d.sinCargoT=$('#snt').checked};
 const wsync=()=>{if(!d.perItem)return;const t=Math.round((d.itemW||[]).reduce((a,x)=>a+Math.round(num(x.w)*100),0))/100;d.weight=t?String(t):'';if($('#wsum'))$('#wsum').textContent='Total: '+(t||0)+' lb';sum()};
 app.querySelectorAll('[data-iw]').forEach(e=>e.oninput=()=>{d.itemW[+e.dataset.iw].w=e.value;wsync()});
 if($('#pi'))$('#pi').onchange=e=>{d.perItem=e.target.checked;$('#pibox').hidden=!d.perItem;$('#wtbox').hidden=d.perItem;if(d.perItem)wsync();else sum()};
 const rdWire=()=>app.querySelectorAll('[data-rd]').forEach(b=>b.onclick=()=>{refApply(d,'envio',b.dataset.rd,old&&old.id);if($('#discount'))$('#discount').value=d.discount||'';if($('#dv'))$('#dv').checked=!!d.delivery;if($('#deliveryFeeCup'))$('#deliveryFeeCup').value=d.deliveryFeeCup||'';$('#rdbox').innerHTML=refBoxHtml(d,'envio',old&&old.id);rdWire();sum()});rdWire();
 $('#mt').onchange=e=>{d.method=e.target.value;d.svcName=SVC_NAME[d.method];d.priceLb=price(d.method);d.costLb=agCostFor(d.agencyId,d.method);render()};
 if($('#mag'))$('#mag').onchange=e=>{d.agencyId=e.target.value;d.costLb=agCostFor(d.agencyId,d.method);render()};
 $('#dv').onchange=e=>{d.delivery=e.target.checked;sum()};
 $('#sa').onchange=e=>d.showAccounts=e.target.checked;
 app.querySelectorAll('[data-pm]').forEach(b=>b.onchange=()=>{d.payMethods=[...app.querySelectorAll('[data-pm]')].filter(x=>x.checked).map(x=>x.dataset.pm)});
 if($('#un'))$('#un').onchange=e=>d.useNick=e.target.checked;
 if($('#rvw'))$('#rvw').onchange=e=>d.review=e.target.checked;
 stepsRun(3,null,()=>{draft=null;back()});
 $('#ok').onclick=()=>{
  refClean(d);
  if(d.perItem&&(d.itemW||[]).length){const bad=d.itemW.findIndex(x=>!num(x.w)||!/^\d*([.,]\d{0,2})?$/.test(String(x.w).trim()));if(bad>=0)return toast('Escribe el peso de cada artículo (máx. 2 decimales): falta «'+d.itemW[bad].d.slice(0,30)+'».');wsync()}
  if(!num(d.weight))return toast('Escribe el peso del paquete.');
  if(!/^\d*([.,]\d{0,2})?$/.test(String(d.weight).trim()))return toast('El peso admite hasta dos decimales, por ejemplo 3.25.');
  if(!num(d.priceLb)||!num(d.costLb))return toast('Faltan las tarifas por libra.');
  if(d.delivery&&!cupNum(d.deliveryFeeCup))return toast('Escribe la tarifa del Delivery.');
  if(!num(d.rate))return toast('Escribe la tasa de cambio de hoy.');
  if(old&&calc(d).total<calc(d).paid)return toast('El total no puede ser menor que lo ya pagado.');
  const inv={...d};delete inv._for;delete inv.arrived;if(!inv.perItem)delete inv.itemW;
  if(!old&&inv.review===undefined&&cc&&(cc.portal||cc.branch))inv.review=true;
  if(inv.review&&!(cc&&(cc.portal||cc.branch)))inv.review=false;
  inv.client={name:c.name,nick:c.nick,phone:c.phone,address:c.address,email:c.email};
  inv.useNick=d.useNick??!!(c.useNick&&c.nick);
  if(order){
   const o=order.order||(order.order={status:ORDER[0],tracking:'',note:''});
   o.arrived=d.arrived;
   if(d.arrived&&ORDER.indexOf(o.status)<5)o.status=ORDER[5];
   if(d.agencyId)o.agencyId=d.agencyId;
   o.service=d.method;
   if(d.arrived){delete o.pMin;delete o.pMax;freezeProm(order)}
  }
  if(!d.rateFija){const bt=branchRate(d.clientId);if(bt){if(!(d.payments&&d.payments.length))d.rate=String(bt)}else db.s.rate=d.rate}if(d.delivery)db.s.deliveryCup=d.deliveryFeeCup;
  if(old)db.invoices[db.invoices.indexOf(old)]=inv;
  else{inv.id=uid();inv.number='E-'+String(db.s.nextShip++).padStart(4,'0');db.invoices.push(inv)}
  if(save()){const ask=!old&&order&&d.arrived;draft=null;if(ask)giftAsk={invId:order.id};old?back():swap('inv',inv.id)}
 };
};

let draft=null,previewUrl='',edStep=1;
/* pasos del editor de facturas: muestra una sección a la vez; los datos viven en 'draft', así que no se pierde nada al moverse */
const stepHead=names=>`<ol class="stepper" aria-label="Pasos">${names.map((t,i)=>`<li><button type="button" data-gs="${i+1}">${i+1} · ${t}</button></li>`).join('')}</ol>`;
const stepBar=()=>`<div class="stepbar"><button id="sbk">Atrás</button><button class="pri" id="nx">Siguiente</button><button class="pri" id="ok" hidden>Guardar factura</button></div>`;
function stepsRun(total,check,cancel){
 const show=()=>{app.querySelectorAll('.stp').forEach(x=>x.hidden=+x.dataset.s!==edStep);app.querySelectorAll('[data-gs]').forEach(b=>{const n=+b.dataset.gs;b.parentNode.className=n<edStep?'done':n===edStep?'now':'';b.setAttribute('aria-current',n===edStep?'step':'false')});$('#sbk').textContent=edStep>1?'Atrás':'Cancelar';$('#nx').hidden=edStep>=total;$('#ok').hidden=edStep<total;window.scrollTo(0,0)};
 const to=n=>{if(n>edStep&&check){const e=check(edStep);if(e)return toast(e)}edStep=Math.max(1,Math.min(total,n));show()};
 app.querySelectorAll('[data-gs]').forEach(b=>b.onclick=()=>to(+b.dataset.gs));
 $('#nx').onclick=()=>to(edStep+1);
 $('#sbk').onclick=()=>edStep>1?to(edStep-1):cancel();
 show();
}
V.edit=id=>{
 const old=db.invoices.find(i=>i.id===id);
 if(!draft||draft._for!==(id||'new')){
  draft=old?JSON.parse(JSON.stringify(old)):{kind:'pedido',taxManual:false,costStore:'',date:today(),dueDate:'',clientId:'',items:[{desc:'',qty:'1',price:''}],discount:'',tax:'',ship:'',rate:db.s.rate,note:'',showAccounts:true,payments:[],order:{status:ORDER[0],tracking:'',note:''}};
  draft._for=id||'new';edStep=old?2:1;
 }
 const d=draft;
 const cc=db.clients.find(x=>x.id===d.clientId);
 const field=(k,label,type='text',extra='')=>`<div><label for="${k}">${label}</label><input id="${k}" data-k="${k}" type="${type}" ${extra} value="${esc(d[k])}"></div>`;
 const dec='inputmode="decimal"';
 app.innerHTML=`
 <h2>${old?'Editar '+esc(old.number):'Factura de Pedido'}</h2>
 ${stepHead(['Cliente','Artículos','Cargos','Pago'])}
 <section class="stp" data-s="1">
 <label for="cl">Cliente</label>
 <div class="row"><select id="cl" style="flex:3"><option value="">Elegir cliente</option>${db.clients.map(c=>`<option value="${esc(c.id)}" ${c.id===d.clientId?'selected':''}>${esc(c.name)}</option>`).join('')}</select><button id="addc">Nuevo</button></div>
 ${cc&&cc.nick?`<label><input type="checkbox" id="un" ${(d.useNick??cc.useNick)?'checked':''}>Usar su apodo (${esc(cc.nick)}) en la factura</label>`:''}
 ${cc&&(cc.portal||cc.branch)?`<label><input type="checkbox" id="rvw" ${(d.review??true)?'checked':''}>Que el cliente la acepte, rechace o pida cambios</label>`:''}
 <div class="row">${field('date','Fecha','date')}${field('dueDate','Vence (opcional)','date')}</div>
 </section><section class="stp" data-s="2">
 <h3>Artículos</h3>
 <div id="items">${d.items.map((it,n)=>`<div class="line" data-n="${n}">
  <input data-i="desc" aria-label="Artículo" placeholder="Artículo" value="${esc(it.desc)}">
  ${specChips(it,n)}
  <div class="row spadd" style="margin-top:6px;align-items:stretch"><select data-spk="${n}" aria-label="Tipo de especificación" style="flex:1.2">${['Talla','Color','Modelo','Medida','Tamaño','Nota'].map(k=>`<option>${k}</option>`).join('')}</select><input data-spv="${n}" aria-label="Especificación" placeholder="Especificación" maxlength="60" style="flex:2"><button class="plus" data-spok="${n}" aria-label="Añadir especificación" style="flex:0 0 46px;padding:0;margin:0"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button></div>
  ${it.link?`<details class="lk"><summary>Enlace del cliente</summary><div>${safeUrl(it.link)?`<a href="${esc(it.link)}" target="_blank" rel="noopener noreferrer">${esc(it.link)}</a>`:esc(it.link)}</div></details>`:''}
  ${/^data:image\/jpeg;base64,/.test(it.foto||'')?`<div class="ph"><img src="${it.foto}" alt="Foto del artículo" data-zoom><small>Foto que envió el cliente (toca para ampliar)</small></div>`:''}
  <div class="row" style="margin-top:8px;align-items:center">
   <select data-i="store" aria-label="Tienda">${['',...STORES,'Otra'].map(st=>`<option value="${st}" ${st===(it.store||'')?'selected':''}>${st||'Tienda'}</option>`).join('')}</select>
   ${it.store==='Otra'?`<input data-i="storeName" aria-label="Nombre de la tienda" maxlength="30" placeholder="Nombre de la tienda (opcional)" value="${esc(it.storeName||'')}">`:''}
  </div>
  ${it.store?`<div class="row" style="margin-top:6px;gap:16px;flex-wrap:wrap;justify-content:flex-start"><label class="chk"><input type="checkbox" data-i="local" ${it.local?'checked':''}>${it.store==='Amazon'?'Cobra envío':'Envío local'}</label>${!it.local&&d.items.some(x=>x!==it&&x.local&&storeKey(x)===storeKey(it))?`<label class="chk"><input type="checkbox" data-i="joint" ${it.joint?'checked':''}>Envío conjunto (sin cobro)</label>`:''}</div>`:''}
  <div class="row" style="margin-top:8px">
   <input data-i="qty" aria-label="Cantidad" placeholder="Cant." inputmode="decimal" value="${esc(it.qty)}">
   <input data-i="price" aria-label="Precio unitario en USD" placeholder="Precio USD" inputmode="decimal" value="${esc(it.price)}" style="flex:2">
   <button class="del" data-rm="${n}" aria-label="Quitar artículo" style="flex:0">✕</button>
  </div></div>`).join('')}</div>
 <button id="addi">+ Añadir artículo</button>
 <div id="fees"></div>
 </section><section class="stp" data-s="3">
 <h3>Cargos y descuento (USD)</h3>
 <label for="tax">Taxes (0.50 hasta 5 USD, 10% por encima)</label>
 <div class="row"><input id="tax" inputmode="decimal" value="${esc(d.taxManual?d.tax:'')}"><button id="auto" style="flex:0 0 auto">Automático</button></div>
 <div class="row">${field('discount','Descuento o cupón','text',dec)}${num(d.ship)?field('ship','Envío local','text',dec):''}</div>
 <div id="rdbox">${refBoxHtml(d,'pedido',old&&old.id)}</div>
 ${field('rate','Tasa de cambio (CUP por 1 USD)','text',dec)}
 ${branchNote(d)}${rfixBox(d)}
 ${old&&storeCost(old).shared?'':field('costStore','Lo que te cobra la tienda (privado; o regístralo en Compras en tienda)','text',dec)}
 </section><section class="stp" data-s="4">
 <label for="note">Nota para el cliente (opcional)</label><textarea id="note" data-k="note" rows="2">${esc(d.note)}</textarea>
 <label><input type="checkbox" id="sa" ${d.showAccounts?'checked':''}>Incluir mis datos de pago en la factura</label>
 <label>Métodos de pago que muestra la factura <small>(los que eligió el cliente; si no marcas ninguno se muestran todos)</small></label>
 <div class="paysel">${PAYSEL.map(m=>`<label><input type="checkbox" data-pm="${m}" ${(d.payMethods||[]).includes(m)?'checked':''}>${m}</label>`).join('')}</div>
 </section>
 <div class="sum" id="sum"></div>
 ${stepBar()}`;
 const sum=()=>{const t=calc(d);if(!d.taxManual)$('#tax').value=(t.tax/100).toFixed(2);$('#sum').innerHTML=`<div><span>Subtotal</span><span>${usd(t.sub)}</span></div><div><span>Taxes${d.taxManual?' (ajustado)':''}</span><span>${usd(t.tax)}</span></div>${t.fees.map(f=>`<div><span>${f.label}</span><span>${usd(f.cents)}</span></div>`).join('')}<div><b>Total</b><b>${usd(t.total)}</b></div>${num(d.rate)?`<div><span>En CUP</span><span>${cup(t.total,d.rate)}</span></div>`:''}`};
 sum();
 if($('#rvw'))$('#rvw').onchange=e=>d.review=e.target.checked;
 if($('#un'))$('#un').onchange=e=>d.useNick=e.target.checked;
 app.querySelectorAll('[data-k]').forEach(e=>e.oninput=()=>{d[e.dataset.k]=e.value;sum()});
 if($('#rfix'))$('#rfix').onchange=()=>{d.rateFija=$('#rfix').checked};if($('#snt'))$('#snt').onchange=()=>{d.sinCargoT=$('#snt').checked};
 const rdWire=()=>app.querySelectorAll('[data-rd]').forEach(b=>b.onclick=()=>{refApply(d,'pedido',b.dataset.rd,old&&old.id);if($('#discount'))$('#discount').value=d.discount||'';if($('#dv'))$('#dv').checked=!!d.delivery;if($('#deliveryFeeCup'))$('#deliveryFeeCup').value=d.deliveryFeeCup||'';$('#rdbox').innerHTML=refBoxHtml(d,'pedido',old&&old.id);rdWire();sum()});rdWire();
 const fees=()=>{
  const rows=[];let n=0;
  for(const st of storeKeys(d.items)){
   n++;
   const mine=d.items.filter(i=>storeKey(i)===st),base=STORES.includes(st);
   const v=(d.storeFees||{})[st]||{},locals=mine.filter(i=>i.local),rest=mine.filter(i=>!i.local&&!(i.joint&&locals.length)),joint=mine.filter(i=>i.joint&&!i.local&&locals.length);
   const min=base?cents(db.s['min'+st]):0,got=lineSum(rest);
   rows.push(`<div class="line"><b>${esc(storeShow(st))}</b>
    ${locals.length?`<label for="fl_${n}">Envío local por artículo (USD)</label><input id="fl_${n}" data-fee="${esc(st)}:local" inputmode="decimal" placeholder="${base?'':'Escribe cuánto cobras'}" value="${esc(v.local??(base?db.s['fee'+st]:''))}">${!base&&!cents(v.local)?'<small class="eq">Sin valor no se cobra envío local.</small>':''}`:''}
    ${joint.length?`<small class="eq">Envío conjunto (sin cobro): ${esc(names(joint))}.</small>`:''}
    ${base&&rest.length?`<label for="fm_${n}">Envío por no llegar al mínimo (solo si compras este pedido solo)</label><input id="fm_${n}" data-fee="${esc(st)}:min" inputmode="decimal" value="${esc(v.min)}">`:''}
    ${base&&rest.length&&min&&got<min?`<small class="eq">Este cliente lleva ${usd(got)}; el mínimo es ${usd(min)}.</small>`:''}</div>`);
  }
  $('#fees').innerHTML=rows.length?'<h3>Envío de las tiendas</h3>'+rows.join(''):'';
  app.querySelectorAll('[data-fee]').forEach(e=>e.oninput=()=>{const s=e.dataset.fee,i=s.lastIndexOf(':'),st=s.slice(0,i),k=s.slice(i+1);d.storeFees=d.storeFees||{};(d.storeFees[st]=d.storeFees[st]||{})[k]=e.value;sum()});
 };
 fees();
 app.querySelectorAll('[data-i]').forEach(e=>e.oninput=()=>{
  const k=e.dataset.i,it=d.items[e.closest('.line').dataset.n];
  it[k]=e.type==='checkbox'?e.checked:e.value;
  if(k==='store'){it.joint=false;if(!it.store)it.local=false;if(it.store!=='Otra')delete it.storeName;return render()}
  if(k==='local'||k==='joint'){if(it[k])it[k==='local'?'joint':'local']=false;return render()}
  fees();sum();
 });
 app.querySelectorAll('[data-spx]').forEach(b=>b.onclick=()=>{const [n,j]=b.dataset.spx.split(':').map(Number),it=d.items[n],p=specParts(it.desc);p.specs.splice(j,1);it.desc=specJoin(p.base,p.specs);render()});
 app.querySelectorAll('[data-spe]').forEach(b=>b.onclick=()=>{const [n,j]=b.dataset.spe.split(':').map(Number),it=d.items[n],p=specParts(it.desc),t=p.specs[j]||'',m=t.match(/^(Talla|Color|Modelo|Medida|Tamaño): (.*)$/),k=m?m[1]:'Nota',v=m?m[2]:t;p.specs.splice(j,1);it.desc=specJoin(p.base,p.specs);render();const ks=app.querySelector('[data-spk="'+n+'"]'),vs=app.querySelector('[data-spv="'+n+'"]');if(ks&&vs){ks.value=k;vs.value=v;vs.focus()}});
 const specAdd=n=>{const v=app.querySelector('[data-spv="'+n+'"]').value.trim(),k=app.querySelector('[data-spk="'+n+'"]').value,it=d.items[n];if(!v)return toast('Escribe la especificación primero.');
  const t=(k==='Nota'?'':k+': ')+v;it.desc=String(it.desc||'').trim()+(/ - /.test(it.desc||'')?' · ':(it.desc?' - ':''))+t;render();toast('Añadida: '+t)};
 app.querySelectorAll('[data-spok]').forEach(b=>b.onclick=()=>specAdd(+b.dataset.spok));
 app.querySelectorAll('[data-spv]').forEach(e=>e.onkeydown=ev=>{if(ev.key==='Enter'){ev.preventDefault();specAdd(+e.dataset.spv)}});
 app.querySelectorAll('[data-i="storeName"]').forEach(e=>e.onchange=()=>render());
 app.querySelectorAll('[data-rm]').forEach(b=>b.onclick=()=>{d.items.splice(+b.dataset.rm,1);if(!d.items.length)d.items.push({desc:'',qty:'1',price:''});render()});
 app.querySelectorAll('[data-zoom]').forEach(im=>im.onclick=()=>im.classList.toggle('big'));
 $('#addi').onclick=()=>{const last=d.items[d.items.length-1]||{};d.items.push({desc:'',qty:'1',price:'',store:last.store||'',...(last.store==='Otra'&&last.storeName?{storeName:last.storeName}:{})});render()};
 $('#tax').oninput=e=>{d.taxManual=true;d.tax=e.target.value;sum()};
 $('#auto').onclick=()=>{d.taxManual=false;d.tax='';sum()};
 $('#cl').onchange=e=>{d.clientId=e.target.value;d.refDisc=null;$('#rdbox').innerHTML=refBoxHtml(d,'pedido',old&&old.id);rdWire()};
 $('#sa').onchange=e=>d.showAccounts=e.target.checked;
 app.querySelectorAll('[data-pm]').forEach(b=>b.onchange=()=>{d.payMethods=[...app.querySelectorAll('[data-pm]')].filter(x=>x.checked).map(x=>x.dataset.pm)});
 $('#addc').onclick=()=>{backTo=view.slice();go('client')};
 stepsRun(4,n=>n===1&&!d.clientId?'Elige el cliente.':'',()=>{draft=null;back()});
 $('#ok').onclick=()=>{
  refClean(d);
  const items=d.items.filter(i=>i.desc.trim()||num(i.price));
  if(!d.clientId)return toast('Elige un cliente.');
  if(!items.length)return toast('Añade al menos un artículo con precio.');
  if(items.some(i=>!i.desc.trim()||!num(i.qty)||!num(i.price)))return toast('Cada artículo necesita nombre, cantidad y precio.');
  if(!num(d.rate))return toast('Escribe la tasa de cambio de hoy.');
  if(old&&calc({...d,items}).total<calc(d).paid)return toast('El total no puede ser menor que lo ya pagado.');
  const inv={...d,items};delete inv._for;delete inv._req;if(d._req)inv.reqId=d._req;
  if(!inv.taxManual)inv.tax=(autoTax(items)/100).toFixed(2);
  /* fija la tarifa usada para que cambiar Ajustes no altere facturas hechas */
  const used={};
  for(const st of storeKeys(items)){const v=(d.storeFees||{})[st]||{};used[st]={local:v.local??(STORES.includes(st)?db.s['fee'+st]:''),min:v.min||''}}
  inv.storeFees=used;
  const c=db.clients.find(c=>c.id===d.clientId);
  /* pedidos de clientes de una sucursal: la factura pasa primero por la sucursal para que aplique sus cargos */
  if(!old&&!inv.via&&inv.kind==='pedido'&&c&&c.branch&&c.branch.id)inv.via=c.branch.id;
  if(!old&&inv.kind==='pedido'&&inv.review===undefined&&c&&(c.portal||c.branch))inv.review=true;
  if(inv.review&&!(c&&(c.portal||c.branch)))inv.review=false;
  if(c){inv.client={name:c.name,nick:c.nick,phone:c.phone,address:c.address,email:c.email};inv.useNick=d.useNick??!!(c.useNick&&c.nick)}
  if(!d.rateFija){const bt=branchRate(d.clientId);if(bt){if(!(d.payments&&d.payments.length))d.rate=String(bt)}else db.s.rate=d.rate}
  if(old)db.invoices[db.invoices.indexOf(old)]=inv;
  else{inv.id=uid();inv.number='F-'+String(db.s.next++).padStart(4,'0');db.invoices.push(inv)}
  if(save()){if(d._req)resolveReq(d._req,'aprobada','');draft=null;old?back():swap('inv',inv.id)}
 };
};

/* solicitudes de pedido que envían los clientes desde su app */
const REQQ='scandell-reqq';
let revs=new Map();
const revOf=i=>revs.get(i.clientId+'|'+i.number);
/* estado de la revisión del cliente: null = no aplica */
function revInfo(i){
 if(!i.review||i.cancelled&&!revOf(i))return null;
 const r=revOf(i);if(!r)return {k:'esp',t:'⏳ Sin revisar'};
 if(r.ver!==curVer(i))return {k:'old',t:'🔄 Cambió: que la revise otra vez',r};
 return r.estado==='aceptada'?{k:'ok',t:'✅ Aceptada',r}:r.estado==='cambios'?{k:'cam',t:'✏️ Pide cambios',r}:{k:'rej',t:'⛔ Rechazada',r};
}
async function loadRevs(){
 const d=await reqCall('/api/dueno/revisiones');
 revs=new Map((d.revisiones||[]).map(r=>[r.cliente+'|'+r.numero,r]));
 let ch=false;
 /* envío aceptado: el cliente dice cómo pagará y la factura muestra solo esos métodos */
 for(const r of revs.values()){
  if(r.estado!=='aceptada'||!(r.metodos||[]).length)continue;
  const iv=db.invoices.find(i=>i.clientId===r.cliente&&i.number===r.numero);
  if(iv&&isShip(iv)&&r.ver===curVer(iv)&&iv.payFromRev!==r.id){iv.payMethods=r.metodos.slice();iv.payFromRev=r.id;ch=true}
 }
 for(const r of revs.values()){
  if(r.estado!=='rechazada'||r.aplicada)continue;
  const inv=db.invoices.find(i=>i.clientId===r.cliente&&i.number===r.numero);
  if(!inv||inv.cancelled||r.ver!==curVer(inv))continue;
  /* factura de envío rechazada: no se cancela nada solo, decide el dueño */
  if(isShip(inv)){if(!inv.revAlert){inv.revAlert=true;ch=true}continue}
  /* rechazo: se cancela el pedido solo, salvo que ya haya pagos o compra */
  if((inv.payments||[]).length||stepOf(inv)>=1){inv.revAlert=true;ch=true;continue}
  inv.cancelled=true;inv.revNote='Rechazada por el cliente'+(r.mensaje?': «'+String(r.mensaje).slice(0,120)+'»':'');ch=true;
  try{await reqCall('/api/dueno/revision',{id:r.id,visto:false,aplicada:true})}catch(e){}
 }
 if(ch)save();
}
/* "Ya hice el pago": avisos del cliente que el dueño verifica y confirma */
let pagosAv=[],aclars=[],regsD=[],refsD=[];
/* clientes que se registraron solos: el servidor ya les dio su cuenta; aquí los recibimos en tu lista con la etiqueta «Nuevo» */
const NEW_DAYS=3;
const isNewC=c=>!!(c.alta&&(Date.now()-new Date(c.alta).getTime())<NEW_DAYS*864e5);
const ORIG_TXT={referido:'por el enlace de un cliente',enlace:'por el enlace de la tienda',app:'desde la app',sucursal:'por el enlace de una sucursal'};
async function importAutoRegs(){
 const autos=regsD.filter(r=>r.estado==='auto');let n=0;
 for(const r of autos){
  const dup=db.clients.some(c=>c.id===r.cliente||portalPhone(c.phone)===portalPhone(r.telefono));
  if(!dup&&r.cliente){
   db.clients.push({id:r.cliente,name:r.nombre,nick:r.apodo||'',useNick:!!r.apodo,phone:r.telefono,address:r.direccion,email:r.correo||'',province:r.provincia,birthday:r.cumple||'',portal:{ver:Date.now()},referredBy:r.ref||'',alta:r.fecha||new Date().toISOString(),origin:r.origen||'enlace'});n++;
  }
  try{await reqCall('/api/dueno/registro/resolver',{id:r.id,aprobar:true,cliente:r.cliente});regsD=regsD.filter(x=>x.id!==r.id)}catch(e){}
 }
 if(n){save();toast(n===1?'Se registró un cliente nuevo.':'Se registraron '+n+' clientes nuevos.')}
 regsD=regsD.filter(r=>r.estado!=='auto');
}
async function loadPagos(){
 const d=await reqCall('/api/dueno/pagos-aviso');pagosAv=d.pagos||[];
 let ch=false;const ult=new Map();
 for(const x of pagosAv){const k=x.cliente+'|'+x.numero;if(!ult.has(k))ult.set(k,x)}
 for(const x of ult.values()){
  const iv=db.invoices.find(i=>i.clientId===x.cliente&&i.number===x.numero);
  if(!iv)continue;
  const nv={id:x.id,metodo:x.metodo,fecha:x.fecha,nota:x.nota,estado:x.estado,motivo:x.motivo||'pagado',detalle:x.detalle||null};
  if(iv.payClaim&&iv.payClaim.id===nv.id&&iv.payClaim.hechas)nv.hechas=iv.payClaim.hechas;
  if(JSON.stringify(iv.payClaim)!==JSON.stringify(nv)){iv.payClaim=nv;ch=true}
 }
 if(ch)save();
}
/* el cambio que pidió el cliente, ordenado, y cómo aplicarlo con un toque */
const CAMBIO_T={pago:'💳 Cambiar el pago',articulo:'🛍️ Artículo',cantidad:'🔢 Cantidad',otro:'💬 Otro'};
function cambioResumen(c){
 if(!c)return '';
 const li=[];
 if(c.tipo==='pago')li.push(['Métodos de pago',c.metodos.join(', ')]);
 else if(c.tipo==='cantidad')li.push(['Artículo',c.articulo],['Cantidad nueva',String(c.cantidad)]);
 else if(c.tipo==='articulo'&&c.accion==='anadir')li.push(['Añadir','Artículo nuevo'],['Nombre',c.nombre],['Cantidad',String(c.cantidad)],...(c.especificaciones?[['Especificaciones',c.especificaciones]]:[]),...(c.enlace?[['Enlace',c.enlace]]:[]));
 else if(c.tipo==='articulo')li.push(['Artículo',c.articulo],...(c.nombre?[['Nombre nuevo',c.nombre]]:[]),...(c.especificaciones?[['Especificaciones nuevas',c.especificaciones]]:[]),...(c.enlace?[['Enlace nuevo',c.enlace]]:[]));
 else li.push(['Pide',c.texto]);
 return `<div class="cmb"><b>${CAMBIO_T[c.tipo]||'Cambio'}${c.tipo==='articulo'?' · '+(c.accion==='anadir'?'añadir uno nuevo':'cambiar uno'):''}</b>${li.map(([k,v])=>`<div class="row"><small>${esc(k)}</small><span>${esc(v)}</span></div>`).join('')}</div>`;
}
/* aplica el cambio a la factura; devuelve un texto con lo que hizo o null si no pudo */
function aplicarCambio(inv,c){
 const find=a=>inv.items.find(it=>it.desc===a)||inv.items.find(it=>a&&(it.desc||'').indexOf(a)===0);
 if(c.tipo==='pago'){inv.payMethods=c.metodos.slice();return 'Los métodos de pago quedaron como los pidió.'}
 if(c.tipo==='cantidad'){const it=find(c.articulo);if(!it)return null;it.qty=String(c.cantidad);return 'Cantidad cambiada a '+c.cantidad+'.'}
 if(c.tipo==='articulo'&&c.accion==='anadir'){inv.items.push({desc:[c.nombre,c.especificaciones].filter(Boolean).join(' - '),qty:String(c.cantidad||1),price:'',store:'Otra',link:c.enlace||''});return 'Artículo añadido: ponle el precio.'}
 if(c.tipo==='articulo'){const it=find(c.articulo);if(!it)return null;const p=String(it.desc||'').split(' - '),name=c.nombre||p[0],det=c.especificaciones||p.slice(1).join(' - ');it.desc=[name,det].filter(Boolean).join(' - ');if(c.enlace)it.link=c.enlace;return 'Artículo actualizado.'}
 return '';
}
function revPanel(inv){
 const x=revInfo(inv);if(!x)return '';
 const r=x.r,c=cli(inv);
 const msg=r&&r.mensaje?`<p class="note" style="margin:8px 0">“${esc(r.mensaje)}”</p>`:'';
 const who=esc(c.name);
 const body=x.k==='esp'?`<small>${who} aún no la ha revisado. Cuando responda te aviso en la campana.</small>`
  :x.k==='old'?`<small>Cambiaste artículos, precios o cantidades después de su respuesta. Se borró su aceptación y debe revisarla otra vez.</small>`
  :x.k==='ok'?`<small>${who} aceptó la factura${r?' el '+fdate(r.fecha.slice(0,10)):''}.${r&&r.metodos&&r.metodos.length?' Pagará con: '+esc(r.metodos.join(', '))+'.':''}</small>`
  :x.k==='cam'?`${r.cambio?cambioResumen(r.cambio)+(r.mensaje&&/ Nota: /.test(r.mensaje)?`<p class="note" style="margin:8px 0">${esc(r.mensaje.split(' Nota: ')[1])}</p>`:''):msg}${r.cambio?(r.aplicada?'<small>✔ Ya lo aplicaste.</small>':`<div class="actions"><button class="gold wide" id="rvap">${r.cambio.tipo==='otro'?'Marcar como atendido':'Aplicar este cambio'}</button></div>`):''}<small>${who} pide cambios. ${r.cambio&&r.cambio.tipo!=='otro'&&!r.aplicada?'Aplícalo con un toque, revisa precios y guarda: se le avisa que debe revisarla de nuevo.':'Edítala (precios, artículos) y se le avisa que debe revisarla de nuevo.'}</small>`
  :`${msg}<small>${who} rechazó la factura.${isShip(inv)?' Es una factura de envío: no se canceló nada solo, habla con el cliente.':''}${inv.cancelled?' El pedido se canceló solo.':inv.revAlert?' No se canceló solo porque ya hay pagos o compra: decide tú.':''}</small>`;
 const reply=r&&r.estado!=='aceptada'&&x.k!=='old'?`<div id="rvr"><label for="rvt">Tu respuesta al cliente (opcional)</label><textarea id="rvt" maxlength="300" placeholder="Ej.: Listo, ya corregí el precio">${esc(r.resp||'')}</textarea><div class="actions"><button id="rvs">Guardar respuesta</button><button id="rvw2">Responder por WhatsApp</button></div></div>`:'';
 return `<div class="card" style="margin:10px 0"><b>Revisión del cliente · ${x.t}</b>${body}${reply}</div>`;
}
function revBind(inv){
 const x=revInfo(inv);if(!x||!x.r)return;
 const r=x.r;
 if($('#rvap'))$('#rvap').onclick=async()=>{
  const m=aplicarCambio(inv,r.cambio);
  if(m===null)return toast('No encontré ese artículo en la factura. Edítala a mano.');
  try{await reqCall('/api/dueno/revision',{id:r.id,visto:true,aplicada:true});r.aplicada=true}catch(e){}
  save();toast(m||'Marcado como atendido.');
  if(r.cambio.tipo==='articulo'&&r.cambio.accion==='anadir'||r.cambio.tipo==='cantidad'||r.cambio.tipo==='articulo'){go('edit',inv.id)}else go('inv',inv.id)
 };
 if(!r.visto)reqCall('/api/dueno/revision',{id:r.id,visto:true}).then(()=>{r.visto=true;novScan()}).catch(()=>{});
 if($('#rvs'))$('#rvs').onclick=async()=>{try{await reqCall('/api/dueno/revision',{id:r.id,visto:true,resp:$('#rvt').value.trim()});r.resp=$('#rvt').value.trim();toast('Respuesta guardada: el cliente la verá.')}catch(e){toast(e.message)}};
 if($('#rvw2'))$('#rvw2').onclick=()=>{const t=$('#rvt').value.trim()||`Hola ${cli(inv).name.split(' ')[0]}, vi tu respuesta sobre la factura ${inv.number}.`;openWa(cli(inv).phone,t)};
}
let pubs=null;
const enSuc=i=>!!(pubs&&i&&i.via&&!i.cancelled&&!pubs.has(i.clientId+'|'+i.number));
let reqs=[],reqErr='',reqAt='';
const shortLink=u=>{const t=String(u||'').replace(/^https?:\/\//i,'');return t.length>34?t.slice(0,34)+'…':t};
const safeUrl=u=>/^https?:\/\//i.test(u)?u:'';
/* remesa confirmada: el dinero entra a la Caja y los cobros de pedidos que cubre se aplican solos a tus facturas (sin duplicar en la Caja) */
async function aplicarRemesas(suc,d){
 if(suc.prueba||d.prueba)return {nr:0,nc:0};
 db.sucRem=db.sucRem||[];db.sucCred=db.sucCred||{};
 let nr=0,nc=0,dirty=false;
 const rems=(d.remesas||[]).filter(r=>r.estado==='confirmada'&&!db.sucRem.includes(r.id)).reverse();
 for(const r of rems){
  const cup=r.metodo==='Transferencia CUP';
  db.moves.push({id:uid(),type:'ingreso',account:cup?'Tarjeta CUP':r.metodo,amount:cup?Math.round(r.monto*100)/100:r.usd/100,date:today(),note:'Remesa · '+suc.name,remId:r.id});
  db.sucRem.push(r.id);db.sucCred[suc.id]=(db.sucCred[suc.id]||0)+r.usd;nr++;dirty=true;
 }
 const todos=db.invoices.flatMap(i=>(i.payments||[]).map(p=>p.cobroId).filter(Boolean));
 const pend=(d.cobros||[]).filter(c=>!c.aplicado&&!c.anulado).reverse();
 const marcar=[];
 for(const c of pend){
  if(todos.includes(c.id)){marcar.push(c.id);continue}
  const inv=db.invoices.find(i=>i.number===c.pedido&&!i.cancelled);
  if(!inv||(db.sucCred[suc.id]||0)<c.usd)continue;
  const cents=Math.min(c.usd,calc(inv).due);
  if(cents<=0){marcar.push(c.id);continue}
  inv.payments=inv.payments||[];
  inv.payments.push({id:uid(),usdCents:cents,method:'Zelle',amount:cents/100,cur:'USD',date:today(),noCaja:true,viaSuc:suc.name,cobroId:c.id});
  db.sucCred[suc.id]-=c.usd;marcar.push(c.id);nc++;dirty=true;
 }
 if(dirty)save();
 for(const id of marcar){try{await reqCall('/api/dueno/cobro-aplicado',{id})}catch(e){}}
 return {nr,nc};
}
const NET_SAY=m=>toast(m),NET_PING=()=>{const p=portal();return p&&p.server?p.server+'/api/version':''},NET_BACK=()=>{try{syncBranchClients(true);loadReqs(true);syncCumples(true);syncComps(true)}catch(e){}};
/* casilla «tasa fija» del editor: sin pagos la factura sigue la tasa actual; con pagos o con la casilla, queda fija */
/* tasa de la sucursal de un cliente (0 si no es de sucursal o no puso tasa) */
const branchRate=cid=>{const c=db.clients.find(x=>x.id===cid);if(!c||!c.branch)return 0;const b=(typeof sucs!=='undefined'?sucs:[]).find(x=>x.id===c.branch.id);return b&&num(b.tasa)>0?num(b.tasa):0};
const branchNote=d=>{const c=db.clients.find(x=>x.id===d.clientId);if(!c||!c.branch)return '';const bt=branchRate(d.clientId),b=(typeof sucs!=='undefined'?sucs:[]).find(x=>x.id===c.branch.id);return `<div class="card" style="margin:8px 0"><small>${bt?`<b>Tasa de ${esc(c.branch.name||'la sucursal')}: ${bt}</b>${b&&b.usaTasaDueno?' (usa la tuya)':''}. Esta factura la usa al guardarse. Tu tasa (${esc(String(db.s.rate))}) solo es de referencia.`:`La sucursal ${esc(c.branch.name||'')} aún no puso su tasa: se usa la tuya (${esc(String(db.s.rate))}).`}</small></div>`};
const rfixBox=d=>{const paid=(d.payments||[]).length>0;return `<label class="chk" style="display:flex;gap:10px;align-items:flex-start;margin:8px 0"><input type="checkbox" id="rfix" ${d.rateFija||paid?'checked':''} ${paid?'disabled':''} style="width:auto;margin-top:3px"><span>${paid?'Tasa fijada: ya tiene pagos.':'Tasa fija para esta factura'}<small style="display:block">${paid?'Quedó con la tasa del momento del primer pago.':'Si la dejas sin marcar, mientras no se pague seguirá la tasa actual de Ajustes. Al registrar el primer pago se fija sola.'}</small></span></label>`+(transferPct()>0?`<label class="chk" style="display:flex;gap:10px;align-items:flex-start;margin:8px 0"><input type="checkbox" id="snt" ${d.sinCargoT?'checked':''} style="width:auto;margin-top:3px"><span>Sin cargo de transferencia<small style="display:block">Márcalo si en esta factura no quieres sumar el ${String(transferPct()).replace('.',',')}% a lo que se pague por Transferencia CUP.</small></span></label>`:'')};
async function reqCall(path,body){
 const p=portal();
 let r;try{r=await fetch(p.server+path,{method:'POST',headers:{Authorization:'Bearer '+p.key},body:JSON.stringify(body||{})})}catch(e){if(NET.on&&p.server)netSet(false);throw e}
 if(!NET.on)netSet(true);
 const d=await r.json();
 if(!r.ok||!d.ok)throw new Error(d.error||'El servidor no respondió bien.');
 return d;
}
let reps=[],repF={st:'nuevos',cat:'todas',org:'todos'};
/* pedidos que el cliente escondió de su lista */
let ocultos=new Map();
const ocInfo=i=>{const m=ocultos.get(i.clientId+'|'+i.number);return m?(m==='quitado'?'🙈 El cliente lo quitó de su lista':'🙈 El cliente lo archivó'):''};
async function loadReqs(quiet){
 const p=portal();
 if(!p.server||!p.key||navigator.onLine===false)return;
 try{
  let q=JSON.parse(read(REQQ)||'[]');
  while(q.length){await reqCall('/api/dueno/resolver',q[0]);q.shift();write(REQQ,JSON.stringify(q))}
  await syncBranchClients(false);
  const d=await reqCall('/api/dueno/solicitudes');
  try{await loadRevs()}catch(e){}
  try{await loadPagos()}catch(e){}
  try{const ac=await reqCall('/api/dueno/aclaraciones');aclars=ac.aclaraciones||[]}catch(e){}
  try{const rg=await reqCall('/api/dueno/registros');regsD=rg.registros||[];await importAutoRegs()}catch(e){}
  try{const rf=await reqCall('/api/dueno/referidos');refsD=rf.referidos||[]}catch(e){}
  try{const oc=await reqCall('/api/dueno/ocultos');ocultos=new Map((oc.ocultos||[]).map(x=>[x.cliente+'|'+x.numero,x.modo]))}catch(e){}
  try{const rp=await reqCall('/api/dueno/reportes');reps=rp.reportes}catch(e){}
  try{const pb=await reqCall('/api/dueno/publicaciones');pubs=new Set((pb.publicadas||[]).map(x=>x.cliente+'|'+x.numero))}catch(e){}
  reqs=d.solicitudes;reqErr='';reqAt=new Date().toLocaleTimeString('es',{hour:'2-digit',minute:'2-digit'});novScan();
 }catch(e){reqErr=e instanceof TypeError?'No hubo conexión con el servidor.':e.message}
 if(!quiet&&view[0]==='menu')render();
}
async function resolveReq(id,estado,motivo){
 reqs=reqs.filter(x=>x.id!==id);
 const item={id,estado,motivo:motivo||''};
 try{await reqCall('/api/dueno/resolver',item)}catch(e){
  const q=JSON.parse(read(REQQ)||'[]');q.push(item);write(REQQ,JSON.stringify(q));
  toast('No se pudo avisar al cliente ahora. Se intentará otra vez.');
 }
}
const reqClient=r=>db.clients.find(c=>c.id===r.cliente);
const reqName=r=>{const c=reqClient(r);return c?c.name:(r.clienteNombre||'Cliente que ya no está')};
const reqFrom=r=>r.sucursal?(r.sucursal.nombre||'sucursal')+(r.provincia?' ('+r.provincia+')':''):(r.provincia||'');
V.requests=async()=>{
 app.innerHTML='<h2>Solicitudes de pedido</h2><p class="empty">Buscando solicitudes…</p>';
 await loadReqs(true);
 if(view[0]!=='requests')return;
 const p=portal();
 app.innerHTML=`<h2>Solicitudes de pedido</h2>
 ${!p.server||!p.key?'<p class="note">Configura "App de clientes" en Ajustes.</p>':''}
 ${reqErr?`<p class="note">${esc(reqErr)}</p>`:''}
 ${reqs.map(r=>{const c=reqClient(r),a=r.articulos||[];return `<button class="item" data-r="${esc(r.id)}"><div>${esc(reqName(r))}${c&&c.vip?' <span class="chip Pendiente">VIP</span>':''}<small>${fdate(r.fecha)}, ${a.length} artículo${a.length===1?'':'s'}</small>${reqFrom(r)?`<small>${r.sucursal?'Reenviada por ':'Desde '}${esc(reqFrom(r))}</small>`:''}<small>${esc(a.slice(0,2).map(x=>x.nombre||x.detalle||shortLink(x.enlace)).join(', '))}</small></div><div class="r">›</div></button>`}).join('')||'<p class="empty">No hay solicitudes esperando.</p>'}
 <div class="actions"><button class="wide" id="rld">Actualizar</button></div>`;
 app.querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>go('request',b.dataset.r));
 $('#rld').onclick=()=>render();
};
V.request=id=>{
 const r=reqs.find(x=>x.id===id);
 if(!r)return swap('requests');
 const c=reqClient(r),a=r.articulos||[];
 const rs=x=>x.tienda==='Otra'&&x.otra?x.otra:(x.tienda||'Otra');
 const groups=[...new Set(a.map(rs))].map(st=>[st,a.filter(x=>rs(x)===st)]);
 app.innerHTML=`<h2>${esc(reqName(r))}${c&&c.vip?' <span class="chip Pendiente">VIP</span>':''}</h2>
 <p class="muted">${fdate(r.fecha)} · ${a.length} artículo${a.length===1?'':'s'}</p>
 ${r.sucursal?`<p class="note">${r.origen==='sucursal'?'La hizo':'La reenvió'} <b>${esc(r.sucursal.nombre)}</b>${r.provincia?' ('+esc(r.provincia)+')':''}${r.notaSuc?`<br>${esc(r.notaSuc)}`:''}</p>`:r.provincia?`<p class="muted">Provincia: ${esc(r.provincia)}</p>`:''}
 ${groups.map(([st,l])=>`<h3>${esc(st)}</h3><div class="rqlist">${l.map(x=>`<div class="rq"><b>${num(x.cantidad)}×</b><div>${x.nombre?`<strong>${esc(x.nombre)}</strong>`:''}${x.detalle?`<span class="sp">${esc(x.detalle)}</span>`:x.nombre?'':'Sin detalles'}${safeUrl(x.enlace)?`<a href="${esc(x.enlace)}" target="_blank" rel="noopener noreferrer">${esc(shortLink(x.enlace))}</a>`:x.enlace?`<small>${esc(shortLink(x.enlace))}</small>`:''}</div>${/^data:image\/jpeg;base64,/.test(x.foto||'')?`<img src="${x.foto}" alt="Foto del artículo" data-zoom>`:''}</div>`).join('')}</div>`).join('')}
 ${r.entrega?`<p class="note"><b>📍 Entregar en: ${esc(r.entrega.etiqueta||'')}</b><br>${esc(r.entrega.receptor?r.entrega.receptor+' · ':'')}${esc(r.entrega.telefono?r.entrega.telefono+' · ':'')}${esc(r.entrega.direccion||'')}${r.entrega.nota?'<br>'+esc(r.entrega.nota):''}</p>`:''}
 ${r.envio&&SVC_NAME[r.envio]?`<p class="note"><b>✈️ Método de envío que prefiere: ${esc(SVC_NAME[r.envio])}</b></p>`:''}
 ${r.pagadorCuba?`<p class="note"><b>💵 Pagará en Cuba: ${esc(r.pagadorCuba.nombre)}</b><br>${esc(r.pagadorCuba.telefono)} · ${esc(r.pagadorCuba.metodo)}${r.pagadorCuba.nota?'<br>'+esc(r.pagadorCuba.nota):''}</p>`:''}
 ${(r.metodos||[]).length?`<h3>Cómo piensa pagar</h3><p>${r.metodos.map(esc).join(', ')}</p>`:''}
 ${r.nota?`<h3>Nota</h3><p>${esc(r.nota)}</p>`:''}
 ${r.notaTrad?`<div class="note"><b>🌐 Traducción automática al español</b>${r.notaTrad.dudosa?'<br>⚠️ Alguna frase pudo quedar incompleta: revisa el original.':''}${(r.notaTrad.frases||[]).map(f=>`<br>${esc(f.t)} <small>(${esc(f.o)})</small>`).join('')}</div>`:''}
 ${r.idioma==='en'?`<div class="card"><b>🌐 Responder en inglés</b><small>Esta clienta usa la app en inglés. Escribe en español y lo traduzco; revisa antes de enviar.</small><textarea id="tre" rows="3" maxlength="500" placeholder="Tu mensaje en español"></textarea><button id="trb">Traducir al inglés</button><div id="trr"></div></div>`:''}
 ${r.pesoDet?'<p class="note">⚖️ Pidió el peso detallado de cada artículo en la factura de envío.</p>':''}
 <div class="actions"><button class="gold" id="rap">Aprobar</button><button id="rno">Rechazar</button></div>
 <div id="rjb"></div>`;
 app.querySelectorAll('[data-zoom]').forEach(im=>im.onclick=()=>im.classList.toggle('big'));
 $('#rno').onclick=()=>{
  $('#rjb').innerHTML='<div class="line"><label for="rmt">Motivo (opcional)</label><input id="rmt" maxlength="200" placeholder="Ej: no se puede enviar"><div class="actions"><button class="del wide" id="rny">Confirmar rechazo</button></div></div>';
  $('#rmt').focus();
  $('#rny').onclick=async()=>{await resolveReq(r.id,'rechazada',$('#rmt').value.trim());swap('requests')};
 };
 if($('#trb'))$('#trb').onclick=async()=>{const t=$('#tre').value.trim();if(t.length<2)return;$('#trb').disabled=true;$('#trr').innerHTML='<small>Traduciendo…</small>';try{const d=await reqCall('/api/dueno/traducir',{texto:t,a:'english'});const x=d.traduccion,en=x.frases.map(f=>f.t).join(' ');$('#trr').innerHTML=`<div class="note"><b>Traducción automática</b>${x.dudosa?'<br>⚠️ Alguna frase pudo quedar incompleta: revísala.':''}<br>${esc(en)}</div><button id="trw">Enviar por WhatsApp</button>`;$('#trw').onclick=()=>openWa(r.telefono,en)}catch(e){$('#trr').innerHTML=`<small>${esc(e.message||'No se pudo traducir.')}</small>`}$('#trb').disabled=false};
 $('#rap').onclick=async()=>{
  let cl=c;
  if(!cl&&r.deSucursal){await syncBranchClients(true);cl=reqClient(r)}
  if(cl&&cl.branch&&typeof loadSucs==='function'){try{await loadSucs()}catch(e){}}
  if(!cl)return toast('Ese cliente ya no está en tu lista. Créalo primero o rechaza la solicitud.');
  draft={kind:'pedido',taxManual:false,costStore:'',date:today(),dueDate:'',clientId:cl.id,
   items:a.map(x=>({desc:[x.nombre,x.detalle].filter(Boolean).join(' - ')||('Artículo de '+(x.tienda||'tienda')),qty:String(num(x.cantidad)||1),price:'',store:STORES.includes(x.tienda)?x.tienda:(x.tienda?'Otra':''),...(x.tienda==='Otra'&&x.otra?{storeName:x.otra}:{}),link:x.enlace||'',...(/^data:image\/jpeg;base64,/.test(x.foto||'')?{foto:x.foto}:{})})),
   discount:'',tax:'',ship:'',rate:db.s.rate,note:'',showAccounts:true,payments:[],order:{status:ORDER[0],tracking:'',...(SVC.includes(r.envio)?{service:r.envio}:{}),...(agDefault()?{agencyId:agDefault().id}:{}),note:[r.entrega?('Entregar en: '+(r.entrega.receptor?r.entrega.receptor+' · ':'')+(r.entrega.direccion||'')):'',r.envio&&SVC_NAME[r.envio]?('Envío preferido: '+SVC_NAME[r.envio]):'',r.pagadorCuba?('Pagará en Cuba: '+r.pagadorCuba.nombre+' ('+r.pagadorCuba.telefono+') con '+r.pagadorCuba.metodo):''].filter(Boolean).join(' | '),...(r.pesoDet?{pesoDet:true}:{})},_for:'new',_req:r.id,via:(r.sucursal&&r.sucursal.id)||'',payMethods:Array.isArray(r.metodos)?r.metodos.slice():[]};
  draft.rate=String(branchRate(cl.id)||db.s.rate);
  go('edit');
 };
};

/* clientes que crean las sucursales: llegan aquí solo para leerlos y hacerles facturas */
let sucAt=0;
async function syncBranchClients(force){
 const p=portal();
 if(!p.server||!p.key||navigator.onLine===false)return;
 if(!force&&Date.now()-sucAt<15000)return;
 try{
  const d=await reqCall('/api/dueno/clientes-sucursal');sucAt=Date.now();
  let changed=false;const ids=new Set();
  for(const x of d.clientes){
   ids.add(x.id);
   const br={id:x.sucursal,name:x.sucursalNombre||''},c=db.clients.find(k=>k.id===x.id);
   if(!c){db.clients.push({id:x.id,name:x.nombre,nick:'',useNick:false,phone:x.telefono,address:'',email:'',vip:false,vipSince:'',airPrice:'',seaPrice:'',birthday:x.cumple||'',country:x.pais||'CU',municipio:x.municipio||'',prov:x.provincia||'',branch:br});changed=true}
   else if(c.branch&&(c.name!==x.nombre||c.phone!==x.telefono||c.branch.id!==br.id||c.branch.name!==br.name)){c.name=x.nombre;c.phone=x.telefono;c.branch=br;changed=true}
  }
  for(const x of d.clientes){const c=db.clients.find(k=>k.id===x.id);if(c&&c.branch&&x.pais&&(c.country||'CU')!==x.pais){c.country=x.pais;changed=true}if(c&&c.branch&&x.idioma&&c.lang!==x.idioma){c.lang=x.idioma;changed=true}}
  for(const x of d.clientes){const c=db.clients.find(k=>k.id===x.id);if(c&&c.branch&&(c.birthday||'')!==(x.cumple||'')){c.birthday=x.cumple||'';changed=true}}
  for(const x of d.clientes){const c=db.clients.find(k=>k.id===x.id);if(c&&c.branch&&((c.municipio||'')!==(x.municipio||'')||(c.prov||'')!==(x.provincia||''))){c.municipio=x.municipio||'';c.prov=x.provincia||'';changed=true}}
  const before=db.clients.length;
  db.clients=db.clients.filter(c=>!c.branch||ids.has(c.id)||db.invoices.some(i=>i.clientId===c.id));
  if(db.clients.length!==before)changed=true;
  /* si la sucursal lo eliminó pero tiene facturas aquí, se queda marcado y tú decides qué hacer con sus facturas */
  for(const c of db.clients)if(c.branch&&!ids.has(c.id)&&!c.branch.gone){c.branch={...c.branch,gone:true};changed=true}
  if(changed)save();
 }catch(e){}
}

/* sucursales: la lista vive en el servidor; aquí solo se guarda una copia para verla sin internet */
const SUCK='scandell-suc';
const PROVS=['Pinar del Río','Artemisa','La Habana','Mayabeque','Matanzas','Cienfuegos','Villa Clara','Sancti Spíritus','Ciego de Ávila','Camagüey','Las Tunas','Holguín','Granma','Santiago de Cuba','Guantánamo','Isla de la Juventud'];
let sucs=[],sucErr='',sucPin=null,brOpen=[],avNuevos=0,sucCambios=[];
try{sucs=JSON.parse(read(SUCK)||'[]')}catch(e){}
async function loadSucs(){
 const p=portal();
 if(!p.server||!p.key){sucErr='';return}
 try{const d=await reqCall('/api/dueno/sucursales');sucs=d.sucursales;avNuevos=d.avisosNuevos||0;sucCambios=d.cambios||[];write(SUCK,JSON.stringify(sucs));sucErr='';novScan();fixSucs()}
 catch(e){sucErr=(e instanceof TypeError?'No hubo conexión con el servidor.':e.message)+' Se muestra la última lista guardada.'}
}
/* ---- Novedades del dueño (campana del encabezado) ---- */
const NOVK='scandell-novs';
let novs=[],novSeen={},novF='nuevas';
let novC='todas';
/* categoría de cada novedad: «Personal» (novedades de mi propia app), «Sucursales» (todo lo que viene de sucursales o de su app) y «Clientes» (lo de mis clientes y de su app) */
const NOV_SUC=new Set(['cli','rem','pet','av','cfg']);
const novCat=n=>n.t==='app'?(n.part||'app'):(NOV_SUC.has(n.t)||(n.t==='rep'&&/\(sucursal\)/.test(n.titulo||'')))?'suc':'cli';
try{const d=JSON.parse(read(NOVK)||'{}');novs=d.l||[];novSeen=d.s||{}}catch(e){}
const novSave=()=>{write(NOVK,JSON.stringify({l:novs.slice(-200),s:novSeen}))};
const novUn=()=>novs.filter(n=>!n.leido&&!n.arch).length;
function novBell(){const b=$('#hnov'),e=$('#hnb');if(!b)return;const n=novUn();e.hidden=!n;e.textContent=n>99?'99+':n;b.classList.toggle('ring',n>0);b.setAttribute('aria-label',n?`Novedades: ${n} sin leer`:'Novedades')}
/* lo nuevo de la app, para que quede en tu campana (se agrega una sola vez por versión) */
const APP_NEWS=[
 {id:'app:0.10.9za',part:'suc',titulo:'Cargos de la sucursal en tu vista previa',det:'Al ver la factura de un cliente de una sucursal, el cargo de transferencia que ves ahora es el de esa sucursal, igual que lo ve ella y su cliente. Si la sucursal no ha guardado sus cargos, sale sin cargo. Además, la sucursal recibe un aviso rojo hasta que los guarde.'},
 {id:'app:0.10.9zb',part:'app',titulo:'Pedido más rápido de llenar',det:'Si el cliente eligió su método de envío al pedir, ya sale marcado en el Servicio del pedido. La agencia también sale marcada sola. Y el regalo ahora se añade desde la factura de envío, que es cuando el paquete ya llegó.'},
 {id:'app:0.10.9zc',titulo:'Novedades en pestañas',det:'Arriba de Novedades ahora puedes elegir entre Todas, Personal, Sucursales y Clientes. «Marcar todas como leídas» y «Vaciar el archivo» actúan solo sobre la pestaña que estás viendo.'},
 {id:'app:0.10.9zd',part:'suc',titulo:'Mover clientes entre sucursales',det:'En la ficha de una sucursal, sección «Puntos y clientes por punto»: marca clientes, elige la sucursal (o tu atención directa) y confirma. Lo ya hecho se queda donde estaba; lo nuevo va a la nueva sucursal. Las sucursales reciben un aviso.'},
 {id:'app:0.10.9ze',part:'suc',titulo:'Puntos y clientes por punto en cada sucursal',det:'En la ficha de cada sucursal, sección «Puntos y clientes por punto»: ves los puntos que atiende y qué clientes viven en el municipio de cada uno. Los que no coinciden con ningún punto salen en «Sin punto asignado».'},
 {id:'app:0.10.9zf',part:'suc',titulo:'Te avisamos cuando una sucursal cambia su configuración',det:'Cuando una sucursal cambie su punto de atención, sus otros puntos, su tasa, sus reglas de cobro, su PIN o similares, te llega un aviso en la campana (⚙️). Nunca incluye el PIN ni datos privados.'},
 {id:'app:0.10.9zg',part:'suc',titulo:'Varias sucursales en la misma provincia',det:'Ya puedes crear varias sucursales que atiendan la misma provincia o el mismo municipio; se quitó el aviso «ya la atiende…». El cliente va a la sucursal que tenga un punto de atención en su municipio (principal u otros puntos); si ninguna lo tiene, va a la más antigua de esa provincia. Al registrarse, el cliente ve todas las sucursales de su provincia.'},
 {id:'app:0.10.9zh',titulo:'La dirección exacta de cada sucursal es decisión suya',det:'Ahora la dirección exacta (calle y número) de una sucursal solo se muestra a sus clientes y a ti si la propia sucursal marca «Mostrar mi dirección exacta» en su app. Si no, ves solo el municipio y la provincia. Las direcciones que ya estaban guardadas quedan ocultas hasta que la sucursal decida mostrarlas. En tu formulario de sucursal ya no se escribe la dirección.'},
 {id:'app:0.10.9zi',titulo:'Una sucursal puede tener varios puntos de atención',det:'Cada sucursal puede añadir hasta 4 puntos más además del principal (por ejemplo La Lisa en La Habana y Bauta en Artemisa) desde su app, en Cuenta → «Otros puntos de atención». Tú los ves en la lista de sucursales. Para que pueda poner un punto en otra provincia, esa provincia debe estar en las provincias de la sucursal (Ajustes → Sucursales). Al registrarse, el cliente ve los puntos de su provincia.'},
 {id:'app:0.10.9zj',titulo:'Las sucursales saben qué pasó con su propuesta',det:'Al aceptar o rechazar una propuesta de lista negra hecha por una sucursal, ella recibe un aviso (y notificación si la tiene activada).'},
 {id:'app:0.10.9zk',titulo:'Idioma del cliente y «Sin cargo por transferencia»',det:'En la ficha de un cliente de sucursal ahora ves el idioma de su app (Español o English). Además, cada sucursal puede activar «Sin cargo por transferencia» en su Cuenta: sus clientes dejan de pagar ese cargo extra, y tus facturas de esos clientes ya lo respetan.'},
 {id:'app:0.10.9zl',titulo:'Iconos nuevos en blanco y negro',det:'Las apps de clientes y de sucursales estrenan icono: una bolsa con un globo (clientes) y una tienda con un globo (sucursales). Es el icono neutro de las APK y de las apps instaladas desde el navegador cuando la sucursal no tiene logo propio.'},
 {id:'app:0.10.9zm',titulo:'Iconos neutros en las apps de Android',det:'Las apps de Android de clientes y de sucursales ya no llevan tu logo: la de clientes usa una bolsa y la de sucursales una tienda. Quien quiera el icono de su sucursal puede instalarla desde el navegador (Añadir a pantalla de inicio).'},
 {id:'app:0.10.9zn',titulo:'🔔 Avisos en el teléfono para clientes (iPhone y Chrome)',det:'Tus clientes pueden activar los avisos en Cuenta → «Avisos en el teléfono». Les llegan cuando su pedido avanza o responde su sucursal. En iPhone deben instalar antes la app en la pantalla de inicio. Está en «Lo que viene» como disponible.'},
 {id:'app:0.10.9zo',titulo:'🔔 Avisos al teléfono para las sucursales con iPhone',det:'Las sucursales con iPhone (o Chrome) ya pueden activar los avisos en Cuenta → «Avisos en el teléfono». El servidor les manda un aviso cuando les llega una solicitud, un aviso tuyo o un acceso por aprobar. Dean (iPhone) debe instalar la app en su pantalla de inicio para estrenarlo.'},
 {id:'app:0.10.9zp',titulo:'🔔 Al tocar un aviso del teléfono, te lleva a lo que pasó',det:'Si te llega un aviso con la app cerrada (por ejemplo, que una sucursal respondió a tu aviso), al tocarlo la app te pide el PIN y, al entrar, abre directamente esa novedad en vez de la pantalla de inicio. Para estrenarlo, instala la nueva versión de «Panel Dueño» (Android).'},
  {id:'app:0.10.9zq',titulo:'La Habana ya tiene sucursal',det:'Dean\'s Store atiende La Habana. Los clientes ven el aviso «¡Ya llegamos a La Habana!» y, en «Lo que viene», una tarjeta «Dónde llegamos» con las provincias que atendemos (se actualiza sola cuando agregas o quitas provincias). Recuerda pedirle a Dean que complete su punto de atención.'},
  {id:'app:0.10.9zr',titulo:'Arreglo: error en Safari al entrar (iPhone)',det:'Cuando fallaba la conexión, Safari mostraba «Attempted to assign to readonly property». Corregido en las apps de sucursales y clientes: ahora dicen «Sin conexión» con el detalle.'},
  {id:'app:0.10.9zs',titulo:'El cliente ve su sucursal al registrarse',det:'Al crear su cuenta, cuando el cliente elige provincia y municipio, le decimos qué sucursal lo atiende y, si ya completó su punto de atención, en qué municipio queda («¡Queda en tu municipio!»). Solo se muestra el nombre y el municipio, nunca la dirección ni el teléfono. Pide a tus sucursales que completen su punto de atención para que esto funcione del todo.'},
  {id:'app:0.10.9zt',titulo:'Aviso si la app deja de revisar',det:'Las apps de Android (clientes, sucursales y la tuya) ahora avisan, una vez al día como máximo, cuando llevan un rato sin poder revisar novedades: «Actualiza la app, ábrela con internet». Si un cliente tiene una APK vieja, al abrirla ve una tarjeta para bajar la nueva. También el cliente ahora ve en Mi cuenta cómo instalar con el icono de su sucursal o con uno neutro.'},
  {id:'app:0.10.9zu',titulo:'Cambio de dirección en pedidos en curso',det:'Tus clientes pueden pedir otra dirección de entrega en un pedido que todavía no sale hacia Cuba. La solicitud te llega a «Cambios por revisar»: con «Aplicar el cambio» se actualiza la nota de entrega del pedido y el cliente lo ve; también puedes rechazarla con un motivo.'},
  {id:'app:0.10.9zv',titulo:'Nombres neutros para las apps',det:'Las apps de Android y las instaladas desde el navegador ahora tienen nombres neutros que valen para todos: «Mis Pedidos» (clientes), «Panel Sucursal» y «Panel Dueño». Así un cliente de otra sucursal no ve el nombre de tu tienda en el icono. Dentro de la app, cada cliente sigue viendo el nombre de su propia sucursal. Para ver el nombre nuevo en el icono hay que reinstalar la APK.'},
  {id:'app:0.10.9zw',titulo:'App de Android para sucursales y clientes',det:'Ya existe la APK de Panel Sucursal (avisos con sonido de solicitudes, avisos tuyos y accesos por aprobar) y los clientes y sucursales la descargan desde Mi cuenta. En iPhone se explica cómo añadirla a la pantalla de inicio. Además, el recuadro de los tutoriales ahora salta limpio de un paso al siguiente, sin esconderse.'},
  {id:'app:0.10.9zx',titulo:'0.10.9 (beta) · Teléfonos con país',det:'En los datos de una sucursal, su teléfono de contacto y el de la persona responsable ahora llevan selector de país (Cuba por defecto): escribes solo el número, sin el +53.'},
 {id:'app:0.10.9zy',titulo:'0.10.9 (beta) · Cambiar de lugar o de responsable una sucursal',det:'En la ficha de la sucursal editas su municipio, dirección, teléfono y horario, y también su nombre y teléfono, sin perder sus clientes. Marca «Avisar a los clientes de este cambio», escribe el motivo y ellos reciben una novedad y ven el contacto y la ubicación nuevos en Mi cuenta → «Mi sucursal». Si la persona responsable cambia, genera un PIN nuevo para ella.'},
 {id:'app:0.10.9zz',titulo:'0.10.9 (beta) · Punto de atención de las sucursales',det:'Cada sucursal puede poner su municipio, dirección, teléfono y horario en su app (Cuenta → Mi punto de atención). En tu lista de Sucursales ves quién ya lo completó. Cuando lo hagan, el siguiente paso es sugerir la sucursal más cercana al cliente cuando se registre por su municipio.'},
 {id:'app:0.10.9z',titulo:'0.10.9 (beta) · Regalos con nombre, sorpresa y fondo por cliente',det:'Al marcar un pedido como «Recibido en Cuba» (o al crear su factura de envío con esa fecha) te pregunta si quieres añadir un regalo. Ves el fondo de regalos de ese cliente, le pones el nombre que verá y puedes marcarlo como Sorpresa: el cliente solo ve que va una sorpresa con su pedido. En su ficha, «Regalos y premios», están todos y puedes revelar la sorpresa o anular.'},
 {id:'app:0.10.9y',titulo:'0.10.9 (beta) · Avisos de clientes eliminados',det:'Si borras un cliente, ya no te sigue saliendo «Revisa: Cliente eliminado…» en la conexión con el servidor.'},
 {id:'app:0.10.9x',titulo:'0.10.9 (beta) · Inicio más limpio en clientes y sucursales',det:'La app de clientes muestra un solo botón dorado (Hacer un pedido) y los avisos extra quedan en «Ver más». En sucursales, «Para atender» muestra 5 y el resto en «Ver N más».'},
 {id:'app:0.10.9w',titulo:'0.10.9 (beta) · Fondo de regalos en tu app',det:'En Ganancias hay un «🎁 Fondo de regalos»: eliges un porcentaje de la ganancia ya cobrada (pedidos y envíos) y lo reservas para regalos. Puedes retirar con una nota y anular un retiro. Retirar no cambia tu ganancia real.'},
 {id:'app:0.10.9v',titulo:'0.10.9 (beta) · Avisos con sonido y copia completa',det:'En la APK, Ajustes → «Avisos en el teléfono»: actívalos y tu teléfono suena aunque la app esté cerrada (revisa cada 2 a 5 minutos). La copia de seguridad ahora guarda también la dirección del servidor, el enlace y la clave, así al restaurar no quedan campos vacíos. Y en «Ver mis clientes con la app» ahora hay «Avisar al siguiente» y «Cerrar la lista».'},
 {id:'app:0.10.9u',titulo:'0.10.9 (beta) · Regalos y pedidos juntos en sucursales',det:'Las sucursales ahora ven cada pedido y su envío en una sola línea (con botones Pedido / Envío, su ganancia y el estado del envío) y pueden apartar un % de la ganancia cobrada de sus envíos para regalos a clientes, sin afectar lo que te deben ni tu ganancia. Además, en las apps de clientes y sucursales, al abrir una novedad que habla de un botón, ese botón hace un zoom breve para que vean dónde está.'},
 {id:'app:0.10.9t',titulo:'0.10.9 (beta) · Tasa por sucursal',det:'Cada sucursal puede usar su propia tasa de cambio o marcar «Usar la tasa del dueño». Cuando apruebas y guardas la factura de un cliente de sucursal, sale con la tasa de esa sucursal; tu tasa solo queda como referencia (y ella la ve como «Tasa de referencia (Dueño)»). En el editor verás una nota con la tasa que se aplica.'},
 {id:'app:0.10.9s',titulo:'0.10.9 (beta) · Tutoriales por capítulos para el cliente',det:'En la app del cliente, Cuenta → «Ver el tutorial» abre un menú con 4 tutoriales (recorrido general, hacer un pedido, pagar y avisar el pago, y la cuenta). El señalador ya no se descuadra si cambia la pantalla. También quedaron en inglés el distintivo «Partner», las cuentas de pago y las pestañas de Novedades.'},
 {id:'app:0.10.9r',titulo:'0.10.9 (beta) · Sin cargo de transferencia y app sin internet',det:'En el editor de cada factura hay un interruptor «Sin cargo de transferencia»: si lo marcas, lo que se pague por Transferencia CUP no lleva el % extra (ni en el cobro ni en los mensajes). Además arreglé la app para que vuelva a abrir sin internet: el archivo que la guarda estaba vacío. Ábrela una vez con internet para que se reinstale.'},
 {id:'app:0.10.9q',titulo:'0.10.9 (beta) · App del cliente totalmente en inglés',det:'Revisé todas las pantallas de la app del cliente en modo inglés y traduje lo que faltaba: Privacidad y términos, Novedades (también las antiguas), Pagos, Reportes, Tarifas, avisos del teléfono, registro, mensajes de error y fechas. Hay una prueba automática que vigila que no vuelva a quedar español suelto.'},
 {id:'app:0.10.9p',titulo:'0.10.9 (beta) · La factura sigue la tasa hasta que se paga',det:'En Ajustes → Mi negocio hay una «Tasa de cambio actual» y un interruptor. Mientras una factura no tenga pagos, su total en CUP sigue esa tasa: si el USD cambia, tu cliente la ve más cara o más barata. Al registrar el primer pago (o al aplicar Fondo) la factura se queda con la tasa de ese momento. En el editor de cada factura hay «Tasa fija para esta factura» para congelarla a mano. El cliente ve una nota que le explica que la tasa puede cambiar hasta que pague. Idea para sucursales: que sus facturas sigan la tasa de su provincia de la misma manera.'},
 {id:'app:0.10.9o',titulo:'0.10.9 (beta) · Tutorial guiado para clientes nuevos',det:'Cuando una clienta entra por primera vez a su app, la pantalla se oscurece y una guía le señala, paso a paso, dónde hacer un pedido, sus pedidos, pagos, novedades y cuenta. Puede saltarlo y repetirlo desde Cuenta → «Ver el tutorial». Idea para sucursales: una guía igual para quien abra su panel por primera vez (solicitudes, cobros y clientes), sin mostrar nada de costos ni ganancias.'},
 {id:'app:0.10.9n',titulo:'0.10.9 (beta) · El cliente elige su método de envío',det:'Al pedir, la clienta puede marcar el método de envío que prefiere (Aéreo Express, Aéreo Carga o Marítimo, solo los que tienes con precio) o dejar que decidas tú. Lo ves en la solicitud y queda en la nota del borrador. También renombré en la factura «Enviar comprobante de recibido» a «Enviar recibo de lo ya cobrado» y «Confirmar el pago con el cliente» a «Pedir el pago al cliente», con una línea que explica cuál usar. Requiere servidor 2026-12-17.10.'},
 {id:'app:0.10.9m',titulo:'0.10.9 (beta) · Invitación por teléfono',det:'Quien crea su cuenta sin enlace de invitación puede escribir, si quiere, el teléfono de quien lo invitó. Si ese número es de un cliente tuyo, cuenta como invitado suyo igual que con el enlace; si no coincide o lo deja vacío, entra como cliente normal. Requiere servidor 2026-12-17.10.'},
 {id:'app:0.10.9l',titulo:'0.10.9 (beta) · Notas traducidas',det:'Cuando una clienta usa la app en inglés, su nota llega a la solicitud con una traducción automática al español (frase por frase), siempre con su texto original al lado y un aviso si alguna frase pudo quedar incompleta. En su solicitud tienes «Responder en inglés»: escribes en español, traduce, revisas y lo envías por WhatsApp. Las sucursales ven también la traducción de la nota. Requiere servidor 2026-12-17.9.'},
 {id:'app:0.10.9k',titulo:'0.10.9 (beta) · Clientes del extranjero: quién paga en Cuba',det:'Un cliente de otro país ve solo PayPal (y Zelle si es de Estados Unidos) y puede marcar «Pagará alguien en Cuba» con su nombre, teléfono y método (efectivo CUP, transferencia CUP o USD en efectivo). Lo ves en la solicitud y queda en la nota del borrador de la factura. Al avisar un pago, el cliente puede indicar si pagó otra persona y, en PayPal, el correo y el titular. Requiere servidor 2026-12-17.8.'},
 {id:'app:0.10.9j',titulo:'0.10.9 (beta) · Avisos del teléfono para todo lo de Novedades',det:'La app de clientes ahora saca también en la barra de Android todo lo que aparece en su Novedades (cambios del fondo, nivel, facturas, mensajes y novedades de la app), incluso con la app abierta, y ya no repite avisos al volver a abrirla. Para que funcione con la app abierta hay que instalar la APK 1.8, que además revisa con la app cerrada cada 3 a 8 minutos (antes 5 a 15). Android puede retrasarlo si ahorra batería: en Cuenta > Avisos hay un botón «Evitar que Android los retrase».'},
 {id:'app:0.10.9i',titulo:'0.10.9 (beta) · Tarifas por nivel y Panel de Socio',det:'Ajustes > Tarifas ahora tiene cuatro niveles claros: normal, VIP, VIP Pro y Socio (cada uno vacío usa el de abajo) y una tabla «Así queda» que se actualiza al escribir. El cliente ve su tarifa en su panel y en «Tarifas y tiempos». El panel VIP pasa a llamarse «Panel de Socio» para los Socios, que desde su app eligen entre comisión del 10% o descuento por amigos activos (solo una a la vez; te llega un aviso y se aplica sola). Cuando un cliente sube de nivel o cambia su tarifa, le sale un aviso en Novedades. Requiere servidor 2026-12-17.7.'},
 {id:'app:0.10.9h',titulo:'0.10.9 (beta) · La app del cliente también en inglés',det:'Tus clientes pueden cambiar la app a inglés en Cuenta → Idioma. Si se registran desde otro país o su teléfono está en inglés, la app se lo sugiere (pueden aceptar o seguir en español). Por ahora se traducen las pantallas principales; lo que no esté traducido se queda en español. El idioma se guarda en el teléfono de cada cliente. Falta traducir las notas que escriben los clientes hacia español para ti y las sucursales: va en la siguiente tanda.'},
 {id:'app:0.10.9g',titulo:'0.10.9 (beta) · Comisión para Socios',det:'Cada Socio gana el 10% de la ganancia de las facturas pagadas de sus referidos, en su Fondo, 7 días después del último pago. Solo cuenta si conoces el costo de la compra, y se anula si la factura se cancela. Cada comisión queda como gasto «Comisión de Socio» para que tus ganancias sean reales. En la ficha del Socio puedes marcar que prefiere el descuento y no la comisión. No aplica a clientes de sucursales.'},
 {id:'app:0.10.9f',titulo:'0.10.9 (beta) · «Lo que viene» para tus clientes',det:'En su Cuenta, tus clientes tienen ahora «Lo que viene»: una lista de lo que ya pueden usar (direcciones, otros países, niveles VIP, peso detallado) y de lo que estás preparando (app en inglés, pagos desde el extranjero, tutorial, comisión para Socios). Se actualiza cuando publiques una versión nueva de la app del cliente.'},
 {id:'app:0.10.9e',titulo:'0.10.9 (beta) · Clientes de otros países, varias direcciones y borradores',det:'Los clientes ahora eligen su país con bandera y prefijo al registrarse y al entrar (Cuba sigue igual). En la ficha del cliente puedes cambiar su país y en la lista ves su bandera. Cada cliente puede guardar varias direcciones de entrega («Mis direcciones»): la dirección que elige en un pedido decide qué sucursal lo atiende (tú atiendes tu provincia), y ves «Entregar en…» en la solicitud. Lo que escriben en el registro, en «Mis datos» y en el pedido ya no se pierde si minimizan la app. También: niveles VIP, VIP Pro y Socio, peso detallado, lista de bloqueos con sospecha por nombre y cumpleaños, y una bandeja única «Por revisar».'},
 {id:'app:0.10.9',titulo:'0.10.9 (beta) · Cumpleaños fijo, datos al día y envíos ordenados',det:'El cumpleaños que guarda un cliente ya no se cambia solo: pide el cambio y tú (o su sucursal) lo apruebas desde «Cambios por revisar». Los clientes actuales verán «Actualiza tus datos» para pasar su dirección a la plantilla nueva; te avisamos cuando cambien su dirección o su teléfono (el teléfono se cambia por solicitud). En Envíos, cada envío es una línea que se despliega.'},
 {id:'app:0.10.8',titulo:'0.10.8 (beta) · Referidos más claros y resumen de clientes',det:'Tus clientes ahora tienen una página «Invita y gana» ordenada en paneles: qué gana cada uno, niveles con requisitos, programa VIP con sus ventajas y sus amigos con las compras pagadas. Su cuenta está en secciones desplegables. En el Resumen de clientes, «Los que más han comprado» y «Los más frecuentes» cuentan solo facturas ya pagadas.'},
 {id:'app:0.10.7',titulo:'0.10.7 (beta) · Registro automático de clientes',det:'Los clientes se registran solos (nombre, apellidos, dirección completa, cumpleaños opcional y su propio PIN) y entran de una vez. Te aparecen en Clientes con la etiqueta «Nuevo» 3 días y en su ficha ves cómo llegaron (enlace de la tienda, referido o app). Puedes volver a aprobar a mano en Ajustes > App de clientes. Nueva página «Privacidad y términos» para tus clientes.'},
 {id:'app:0.10.6',titulo:'0.10.6 (beta) · Premios de referidos',det:'En la factura (pedido o envío) sale «Premios de referidos» con lo que le toca al cliente: bienvenida (10% o 5%+5% con delivery gratis), bono de 5% por referido, y descuento por nivel (5% con 10 activos, 10% con 15). Se aplica uno por factura, el mayor recomendado. A los 5 activos le sale la invitación VIP.'},
 {id:'app:0.10.5',titulo:'0.10.5 (beta) · Referidos',det:'Cada cliente tiene su enlace «Invita y gana». Quien lo abre pide su acceso con su provincia; la sucursal o tú lo aprueban con un toque y se crea su cliente con PIN. En Clientes: «Solicitudes de acceso» y «Clientes con referidos».'},
 {id:'app:0.10.4',titulo:'0.10.4 (beta) · Aclaraciones y Envíos',det:'Las aclaraciones llegan al cliente ancladas a su factura y puede responder ahí; nuevo menú «Cómo enviarlo». En Envíos, la lista se filtra por la tienda elegida y cada factura tiene «Ver factura», que ahora muestra los artículos agrupados por tienda.'},
 {id:'app:0.10.3',titulo:'0.10.3 (beta) · Envíos',det:'Nueva pantalla Envíos: cada número de seguimiento tiene sus artículos (de una o varias facturas). Al cambiar su estado se actualiza cada artículo, el cliente lo ve y recibe el aviso, y tú ves qué llegó a la agencia.'},
 {id:'app:0.10.2',titulo:'0.10.2 (beta) · Sonidos',det:'Un tonito suave cuando llega un aviso nuevo (solicitudes, pagos, revisiones…). Lo apagas en Ajustes › Sonido en los avisos.'},
 {id:'app:0.10.1-cargo',titulo:'Ganancia del cargo de transferencias',det:'Cada cobro por Transferencia CUP con cargo guarda en secreto cuántos USD representa. Al hacer un Cambio de Tarjeta CUP a USD, la app gasta primero los cobros más antiguos y la diferencia entre los USD ocultos que salieron y los que entraron se suma como ganancia (Ganancias › Cargo de transferencias). El formulario de Cambio te la adelanta antes de guardar.'},
 {id:'app:0.10.1',titulo:'0.10.1 (beta) · Pedidos ocultos, sucursal y módulos',det:'Ves 🙈 cuando un cliente archiva o quita un pedido de su lista. La app ahora está dividida en módulos (carpeta js) e íconos WebP: carga más ligera. Sube también la carpeta js al publicar.'},
 {id:'app:0.10.0',titulo:'0.10.0 (beta) · Nuevo número de versión y más fluidez',det:'Las apps pasan a un solo número de versión (0.10.0 beta). Ahora la app guarda de forma agrupada (más ágil), no trabaja en segundo plano cuando está oculta y en Ajustes ves cuánto espacio usa tu información. El cliente solo puede quitar de su app lo que ya terminó. Al añadir una especificación a un artículo hay un botón ✅ para confirmarla. Si eliminas la factura de un pedido que vino de una solicitud, esa solicitud desaparece sola del cliente a las 24 horas (puede archivarla); al eliminar un envío te pregunto si eliminas también el pedido. Cobro: en Transferencia CUP con cargo escribes lo que llegó a tu tarjeta (el cargo se queda en la tarjeta y la factura se abona con la base). Los avisos de pago se confirman método por método. La cabecera de la factura muestra total y resta también en CUP.'},
 {id:'app:v75',titulo:'v75 · Resumen de pago del cliente',det:'Cuando el cliente avisa de un pago ahora cuenta cuánto pagó por cada método y qué hacer con lo que sobra o falta. En la factura ves la tabla y confirmas con un toque (registra el pago, la propina o el fondo), corriges los montos o pides una aclaración. También puede dejar una propina o pedir cancelar la factura.'},
 {id:'app:v74',titulo:'v74 · Mensajes de cobro corregidos',det:'En el mensaje de WhatsApp el total de la transferencia ya sale en negrita limpia y el cargo en su propia línea. Los clientes directos ahora ven tu cargo extra por transferencia (%) al elegir ese método.'},
 {id:'app:v73',titulo:'v73 · Confirmar pagos con el cliente',det:'En cada factura con saldo: mensaje de cobro por WhatsApp, su app, SMS o correo, con los datos del método que eligió (cada uno en su bloque). Cuando el cliente toca "Ya hice el pago" te llega una alerta; al registrar el cobro puedes enviarle el comprobante de recibido. Plantillas editables en Ajustes y titular en Cuentas de pago.'},
 {id:'app:v72',titulo:'v72 · Grupo de WhatsApp e invitar amigos',det:'Tu enlace de grupo está en Ajustes y lo ven tus clientes directos. Cada sucursal pone el suyo y los clientes pueden pedirlo. Tus clientes pueden ampliar el logo e invitar amigos. En facturas de Envío hay filtro por tipo de envío y agencia. Los métodos que marcas en la factura de envío son los que acepta el cliente, y en Cobro solo salen los que él eligió (botones: Añadir pago / Pagada (Completa)).'},
 {id:'app:v71',titulo:'v71 · Facturas por pasos y envío con confirmación',det:'Crear una factura ahora es por pasos. La vista previa es un botón arriba a la derecha. La factura de envío también la puede aceptar, pedir cambios o rechazar el cliente, y elige cómo pagará.'},
 {id:'app:v70',titulo:'v70 · Las alertas ya no desaparecen',det:'Cuando atiendes algo desde una alerta de la campana, ahora pasa leída al Archivo (30 días) en vez de borrarse.'},
 {id:'app:v69',titulo:'v69 · Cargo extra por transferencia',det:'En Cuentas de pago puedes poner un % de cargo extra para la transferencia CUP. Las facturas que la incluyan mostrarán cuánto paga el cliente en CUP con ese cargo ya sumado.'},
 {id:'app:v68',titulo:'v68 · Rediseño',det:'Menú con tarjeta de Atención (lo que requiere tu acción), copia de seguridad en una fila discreta con «Mañana», botones secundarios más suaves, casillas más fáciles de tocar y textos más legibles.'},
 {id:'app:v67',titulo:'v67 · Comentarios y reportes',det:'Nuevo apartado Comentarios en el menú: tus clientes y sucursales te envían errores, sugerencias, quejas o preguntas (con captura opcional, su versión de la app, su dispositivo y la pantalla donde estaban). Los ves con filtros por tipo y origen, respondes dentro de la app y marcas En revisión o Resuelto; ellos ven el estado y pueden valorar tu respuesta con 👍/👎. Llegan a la campana. Máximo 5 por persona al día y se guardan 90 días.'},
 {id:'app:v66',titulo:'v66 · Compensación por demora y tarifas para el cliente',det:'Si un pedido se pasa del tiempo prometido, en su factura te aparece "Compensación por demora": pones el bono y el cliente elige en su app cómo recibirlo (efectivo, fondo, regalo o propina). Tú lo aplicas con un toque: el efectivo sale de la Caja, el fondo no la toca y todo queda como gasto. Además, tus clientes directos ven en su cuenta las tarifas por libra y el tiempo promedio de envío (solo cuando hay 3 envíos o más entregados).'},
 {id:'app:v65',titulo:'v65 · Cambios guiados y cumpleaños',det:'Cuando un cliente pide cambios en una factura, ahora los indica con un formulario (método de pago, cantidad, artículo o nota) y tú los aplicas con un toque en "Aplicar este cambio". Además puedes anotar el cumpleaños de cada cliente en su ficha (los de las sucursales los ponen ellas o el propio cliente): te aviso 7 días antes, un día antes y el mismo día, y en Clientes > Cumpleaños los felicitas por WhatsApp. Además, en las peticiones de anulación de una sucursal ahora puedes "Ver factura" o "Eliminar y avisar" con un toque.'},
 {id:'app:v64',titulo:'v64 · El cliente elige cómo pagar y cargos en pesos',det:'Al pedir, el cliente marca uno o varios métodos de pago y ve la información de su sucursal. Verás "Cómo piensa pagar" en cada solicitud, la factura trae esos métodos marcados (puedes cambiarlos en el editor) y solo muestra las cuentas elegidas. Las sucursales ahora ponen % de cargo en Efectivo CUP y Tarjeta CUP y la factura lo desglosa como línea aparte.'},
 {id:'app:v63',titulo:'v63 · Aviso sin conexión, borrar clientes de sucursal y lenguaje neutro',det:'Si te quedas sin internet aparece una franja "Sin conexión" con botón Reconectar y la app sigue mostrando lo último guardado (sin conexión solo se lee). Ahora puedes eliminar a un cliente de una sucursal indicando el motivo (la sucursal recibe un aviso), y al eliminar una sucursal con clientes eliges: pasarlos a otra sucursal, quedártelos tú o eliminarlos. Textos en lenguaje neutro y enlace de acceso con ?s= para cada sucursal.'},
 {id:'app:v62',titulo:'v62 · Novedades más simples y nombre en la ficha',det:'En Novedades, al marcar una como leída pasa sola a "Archivo (Leídas)"; ya no hay botón Archivar, solo Marcar como leída y Eliminar, más "Marcar todas como leídas". En la ficha del cliente, su nombre aparece justo debajo del título.'},
 {id:'app:v61',titulo:'v61 · Facturas de la agencia con cargos adicionales',det:'"Pagos a la agencia" ahora es "Facturas de la agencia". Dentro de cada una puedes añadir aranceles o cargos extras, marcando el pedido y los artículos que los trajeron. Si decides pasarlos al cliente, salen al costo en su factura de envío (sin nombrar a la agencia) y tu ganancia no cambia; si no, los absorbes tú y se ve en la diferencia. Solo se actualiza la app del dueño.'},
 {id:'app:v60',titulo:'v60 · Los clientes aceptan, piden cambios o rechazan',det:'En cada factura de pedido el cliente puede aceptar, pedir cambios (con mensaje) o rechazar. Lo ves en la campana y en la factura, donde puedes responderle. Si rechaza y no hay pagos, el pedido se cancela solo; si hay pagos, te aviso para que decidas. Si cambias artículos o precios, la aceptación se borra y debe revisarla otra vez. Solo se actualizan las apps (servidor sin cambios).'},
 {id:'app:v59',titulo:'v59 · WhatsApp sin contacto, enlace y fotos en la factura',det:'Compartir > "WhatsApp por número" abre el chat del cliente aunque no lo tengas en contactos y guarda la imagen para adjuntarla. En la factura de pedido, el enlace del cliente se despliega y contrae, y la foto del artículo se queda guardada en tu factura (el servidor ya las borra al resolver la solicitud). Botones de Pedidos del cliente rediseñados.'},
 {id:'app:v58',titulo:'v58 · La factura pasa primero por la sucursal',det:'Las facturas de pedido de una sucursal llegan primero a la sucursal para aplicar sus cargos; el cliente las ve cuando las publica. Verás "En la sucursal" hasta entonces. Pega servidor.js 2026-12-14.2.'},
 {id:'app:v57',titulo:'v57 · Ajustes de sucursales y pendientes',det:'Responsable de cada sucursal (nombre en su encabezado), "Pendientes de hoy" con secciones plegables, cliente puede elegir sucursal, cobro automático en facturas y texto de factura sin cortes.'},
 {id:'app:v56',titulo:'v56 · Peticiones de anulación',det:'La sucursal puede pedirte anular una factura de pedido; la ves en la campana y en su ficha.'}
];
/* cumpleaños de clientes: 'MM-DD' o 'AAAA-MM-DD' (año opcional) */
const BD_MES=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const bdParse=v=>{const m=/^(?:(\d{4})-)?(\d{2})-(\d{2})$/.exec(v||'');return m?{y:m[1]?+m[1]:0,m:+m[2],d:+m[3]}:null};
function bdDays(v,now=new Date()){
 const p=bdParse(v);if(!p)return null;
 const t0=new Date(now.getFullYear(),now.getMonth(),now.getDate());let yr=t0.getFullYear();
 const mk=y=>new Date(y,p.m-1,p.m===2&&p.d===29&&!(y%4===0&&(y%100!==0||y%400===0))?28:p.d);
 let n=mk(yr);if(n<t0)n=mk(++yr);
 return {days:Math.round((n-t0)/864e5),age:p.y?yr-p.y:null,year:yr};
}
const bdText=v=>{const p=bdParse(v);return p?p.d+' de '+BD_MES[p.m-1]+(p.y?' de '+p.y:''):''};
const bdMonthN=()=>{const n=new Date();return bdList(31).filter(x=>{const d=new Date(n.getFullYear(),n.getMonth(),n.getDate()+x.b.days);return d.getMonth()===n.getMonth()&&d.getFullYear()===n.getFullYear()}).length};
const bdWhen=n=>n===0?'hoy':n===1?'mañana':'en '+n+' días';
const bdList=lim=>db.clients.map(c=>({c,b:bdDays(c.birthday)})).filter(x=>x.b&&x.b.days<=lim).sort((a,b)=>a.b.days-b.b.days||a.c.name.localeCompare(b.c.name,'es'));
let bdAt=0,bdSol=[],chgTel=[],chgDir=[],blqs=[],blqCo=[],blqForm=false;
const blqPend=()=>blqs.filter(x=>x.estado==='propuesto'||(x.estado==='activo'&&x.apelEstado==='pendiente'));
const blqPendN=()=>blqPend().length+blqCo.length;
async function syncBloqueos(){
 try{const d=await reqCall('/api/dueno/bloqueos',{});const a=JSON.stringify([d.bloqueos,d.coincidencias]);if(a===JSON.stringify([blqs,blqCo]))return;blqs=d.bloqueos;blqCo=d.coincidencias||[];try{novScan()}catch(e){}if(['blq','clients','menu'].includes(view[0]))render()}catch(e){}
}
async function syncCambios(){
 try{
  const d=await reqCall('/api/dueno/cambios');let ch=false;const vistos=[];
  for(const x of d.cambios){
   const c=db.clients.find(k=>k.id===x.cliente);vistos.push(x.id);
   if(c&&x.tipo==='direccion'&&!c.branch&&c.address!==x.despues){c.address=x.despues;ch=true}
   if(c&&x.tipo==='telefono'&&!c.branch&&c.phone!==x.despues){c.phone=x.despues;ch=true}
   if(c&&x.tipo==='socioModo'&&c.socio){const d=x.despues==='descuento';if(!!c.socioDesc!==d){c.socioDesc=d;ch=true}}
   const nm=c?callName(c):x.nombre||'Un cliente';
   if(!novs.some(n=>n.id==='cambio:'+x.id))novs.push({leido:false,arch:false,ts:Date.now(),t:'cambio',id:'cambio:'+x.id,titulo:x.tipo==='direccion'?nm+' cambió su dirección':x.tipo==='socioModo'?nm+' eligió '+(x.despues==='descuento'?'el descuento':'la comisión'):nm+' cambió su teléfono',det:x.tipo==='direccion'?'Ahora: '+x.despues+'. Revisa antes de enviarle algo.':x.tipo==='socioModo'?(x.despues==='descuento'?'Usará el descuento por amigos activos y no ganará comisión.':'Ganará el '+REFP.comPct+'% de la ganancia de las compras de sus amigos y no usará el descuento por amigos activos.'):'Pasó de '+x.antes+' a '+x.despues+'.',go:c?['client',c.id]:['clients']})
  }
  if(vistos.length){try{await reqCall('/api/dueno/cambios-visto',{ids:vistos})}catch(e){}ch=true}
  let dirCh=false;try{const dp=await reqCall('/api/dueno/dir-pedidos',{});dirCh=JSON.stringify(dp.cambios)!==JSON.stringify(chgDir);chgDir=dp.cambios||[]}catch(e){}
  const tel=d.telefonos.filter(x=>x.sol&&x.sol.nuevo);const chs=dirCh||JSON.stringify(tel)!==JSON.stringify(chgTel);chgTel=tel;
  if(ch){save();novSave();}
  if(ch||chs){try{novScan()}catch(e){}if(['chg','clients','menu'].includes(view[0]))render()}
 }catch(e){}
}
async function syncCumples(force){
 const p=portal();
 if(!p.server||!p.key||navigator.onLine===false)return;
 if(!force&&Date.now()-bdAt<60000)return;
 try{
  const d=await reqCall('/api/dueno/cumples');bdAt=Date.now();syncCambios();syncBloqueos();let ch=false;
  for(const x of d.cumples){const c=db.clients.find(k=>k.id===x.id);if(c&&c.birthday!==x.cumple){c.birthday=x.cumple;ch=true}}
  const sol=d.cumples.filter(x=>x.sol&&x.sol.nuevo).map(x=>({id:x.id,nombre:x.nombre,actual:x.cumple,sol:x.sol,suc:x.sucursalNombre||''}));
  const chs=JSON.stringify(sol)!==JSON.stringify(bdSol);bdSol=sol;
  if(ch)save();
  if(ch||chs){if(chs)try{novScan()}catch(e){}if(view[0]==='bday'||view[0]==='menu')render()}
 }catch(e){}
}
const BLQ_MOT=[['impago','Pagos pendientes'],['conducta','Trato inadecuado'],['datos','Datos falsos'],['otrasuc','Marcado en otra sucursal'],['otro','Otro motivo']];
const blqFin=x=>x.nivel==='temporal'&&x.hasta?'hasta el '+new Date(x.hasta).toLocaleDateString('es',{day:'numeric',month:'short',year:'numeric'}):'definitivo';
const blqFecha=iso=>{const d=new Date(iso);return isNaN(d)?'':d.toLocaleDateString('es',{day:'numeric',month:'short',year:'numeric'})};
let blqF='rev';
V.blq=()=>{
 const rev=blqs.filter(x=>x.estado==='propuesto'||(x.estado==='activo'&&x.apelEstado==='pendiente')),act=blqs.filter(x=>x.estado==='activo'&&!x.vencido),his=blqs.filter(x=>x.estado==='levantado'||x.estado==='rechazado'||(x.estado==='activo'&&x.vencido));
 const lista=blqF==='rev'?rev:blqF==='act'?act:his;
 const coH=blqF==='rev'&&blqCo.length?`<h3>Mismo nombre que un bloqueado</h3><p class="muted">Estas personas tienen el nombre completo de alguien bloqueado, pero otro teléfono. Puede ser la misma persona o no: tú decides.</p>${blqCo.map((x,i)=>`<div class="line"><b>${esc(x.nombre)}</b> <small>· ${esc(x.telefono)} · ${esc(x.origen)}</small><small style="display:block">${x.mismoCumple?'🎂 También coincide el cumpleaños. ':''}Bloqueado antes por: ${esc(x.motivoTxt)} (${esc(x.bloqueadoTel)})</small><div class="actions"><button class="gold" data-cb="${i}">Bloquear también este número</button><button data-cn="${i}">No es la misma persona</button></div></div>`).join('')}`:'';
 const row=x=>`<div class="line" data-b="${esc(x.id)}"><b>${esc(x.nombre||'Sin nombre')}</b> <small>· ${esc(x.telefono)}</small>
  <small style="display:block">${esc(x.motivoTxt)} · ${x.estado==='propuesto'?'Propuesta de '+esc(x.propone)+' · '+blqFecha(x.fecha):x.estado==='activo'?esc(blqFin(x))+' · desde '+blqFecha(x.fecha):x.estado==='levantado'?'Levantado '+blqFecha(x.fechaFin):x.estado==='rechazado'?'Propuesta no aprobada':'Terminó la pausa'}</small>
  ${x.detalle?`<small style="display:block">«${esc(x.detalle)}»</small>`:''}
  ${x.apelEstado==='pendiente'?`<div class="note" style="margin:8px 0"><b>Apelación (${blqFecha(x.apelFecha)}):</b> ${esc(x.apel)}<textarea data-r="${esc(x.id)}" rows="2" maxlength="300" placeholder="Tu respuesta (opcional)" style="margin-top:6px"></textarea><div class="actions"><button class="gold" data-ap="${esc(x.id)}">Levantar bloqueo</button><button data-ar="${esc(x.id)}">Mantenerlo</button></div></div>`:x.apelEstado==='rechazada'?`<small style="display:block">Apelación rechazada${x.resp?': '+esc(x.resp):''}</small>`:''}
  ${x.estado==='propuesto'?`<div style="margin:8px 0"><label>Quedará</label><select data-n="${esc(x.id)}"><option value="definitivo">Definitivo</option><option value="temporal">30 días</option><option value="t90">90 días</option></select><label>Mensaje para la persona (opcional)</label><input data-m="${esc(x.id)}" maxlength="300" placeholder="Lo verá en su app"></div><div class="actions"><button class="gold" data-ok="${esc(x.id)}">Confirmar bloqueo</button><button data-no="${esc(x.id)}">No bloquear</button></div>`:''}
  ${x.estado==='activo'&&x.apelEstado!=='pendiente'?`<div class="actions"><button data-lv="${esc(x.id)}">Levantar bloqueo</button></div>`:''}</div>`;
 app.innerHTML=`<h2>Lista negra</h2><p class="muted">Personas a las que no se les atiende. Se bloquea por teléfono: no pueden registrarse en ninguna sucursal ni pedir. Siguen viendo y pagando lo que deben.</p>
 <div class="seg"><button data-f="rev" class="${blqF==='rev'?'on':''}">Por revisar${rev.length?' ('+rev.length+')':''}</button><button data-f="act" class="${blqF==='act'?'on':''}">Activos (${act.length})</button><button data-f="his" class="${blqF==='his'?'on':''}">Historial</button></div>
 ${coH}${lista.map(row).join('')||(coH&&blqF==='rev'?'':'<p class="empty">'+(blqF==='rev'?'No hay nada por revisar.':blqF==='act'?'No hay nadie bloqueado.':'Aún no hay historial.')+'</p>')}
 ${blqForm?`<div class="line"><b>Bloquear un teléfono</b><label for="bq_t">Teléfono</label><input id="bq_t" inputmode="tel" maxlength="20"><label for="bq_n">Nombre (opcional)</label><input id="bq_n" maxlength="80"><label for="bq_m">Motivo</label><select id="bq_m">${BLQ_MOT.map(m=>`<option value="${m[0]}">${m[1]}</option>`).join('')}</select><label for="bq_d">Nota para ti (privada)</label><input id="bq_d" maxlength="400"><label for="bq_l">Mensaje para la persona (opcional)</label><input id="bq_l" maxlength="300"><label for="bq_v">Duración</label><select id="bq_v"><option value="definitivo">Definitivo</option><option value="temporal">30 días</option><option value="t90">90 días</option></select><div class="actions"><button class="gold" id="bq_ok">Bloquear</button><button id="bq_x">Cancelar</button></div></div>`:'<button class="gold wide" id="bq_new" style="margin-top:10px">+ Bloquear un teléfono</button>'}
 <div class="actions"><button id="back">Volver</button></div>`;
 $('#back').onclick=back;
 const nv=v=>v==='t90'?{nivel:'temporal',dias:90}:v==='temporal'?{nivel:'temporal',dias:30}:{nivel:'definitivo'};
 const run=async(b,path,body,msg)=>{b.disabled=true;try{await reqCall(path,body);await syncBloqueos();blqForm=false;toast(msg);render()}catch(e){b.disabled=false;toast(e.message||'No se pudo.')}};
 app.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>{blqF=b.dataset.f;render()});
 if($('#bq_new'))$('#bq_new').onclick=()=>{blqForm=true;render()};
 if($('#bq_x'))$('#bq_x').onclick=()=>{blqForm=false;render()};
 if($('#bq_ok'))$('#bq_ok').onclick=()=>run($('#bq_ok'),'/api/dueno/bloqueo',{accion:'crear',telefono:$('#bq_t').value,nombre:$('#bq_n').value,motivo:$('#bq_m').value,detalle:$('#bq_d').value,mensaje:$('#bq_l').value,...nv($('#bq_v').value)},'Teléfono bloqueado.');
 app.querySelectorAll('[data-cb]').forEach(b=>b.onclick=()=>{const x=blqCo[+b.dataset.cb],o=blqs.find(k=>k.id===x.bloqueo)||{};run(b,'/api/dueno/bloqueo',{accion:'crear',telefono:x.telefono,nombre:x.nombre,motivo:x.motivo,detalle:'Mismo nombre que '+(o.nombre||x.bloqueadoTel)+' (bloqueado antes).',mensaje:o.mensaje||'',nivel:o.nivel==='temporal'?'temporal':'definitivo',dias:30},'Número bloqueado.')});
 app.querySelectorAll('[data-cn]').forEach(b=>b.onclick=()=>{const x=blqCo[+b.dataset.cn];run(b,'/api/dueno/bloqueo',{accion:'descartar',id:x.bloqueo,telefono:x.telefono},'Listo, no se vuelve a sugerir.')});
 app.querySelectorAll('[data-ok]').forEach(b=>b.onclick=()=>{const i=b.dataset.ok;run(b,'/api/dueno/bloqueo',{accion:'activar',id:i,mensaje:app.querySelector('[data-m="'+i+'"]').value,...nv(app.querySelector('[data-n="'+i+'"]').value)},'Bloqueo confirmado.')});
 app.querySelectorAll('[data-no]').forEach(b=>b.onclick=()=>run(b,'/api/dueno/bloqueo',{accion:'rechazar',id:b.dataset.no},'Propuesta descartada.'));
 app.querySelectorAll('[data-lv]').forEach(b=>b.onclick=()=>{if(!b.dataset.s){b.dataset.s=1;b.textContent='Toca otra vez para levantarlo';return}run(b,'/api/dueno/bloqueo',{accion:'levantar',id:b.dataset.lv},'Bloqueo levantado.')});
 app.querySelectorAll('[data-ap]').forEach(b=>b.onclick=()=>run(b,'/api/dueno/bloqueo/apelacion',{id:b.dataset.ap,aprobar:true,resp:app.querySelector('[data-r="'+b.dataset.ap+'"]').value},'Bloqueo levantado.'));
 app.querySelectorAll('[data-ar]').forEach(b=>b.onclick=()=>run(b,'/api/dueno/bloqueo/apelacion',{id:b.dataset.ar,aprobar:false,resp:app.querySelector('[data-r="'+b.dataset.ar+'"]').value},'Apelación rechazada.'));
 syncBloqueos();
};
V.chg=()=>{
 const tel=chgTel;
 app.innerHTML=`<h2>Cambios por revisar</h2><p class="muted">Tus clientes piden cambiar un dato que protege su cuenta. Tú decides.</p>
 ${chgDir.map((x,i)=>`<div class="line"><b>📍 ${esc(x.nombre||'Cliente')}</b> <small>· pedido ${esc(x.pedido)}</small><small style="display:block">Pide que se entregue en: <b>${esc((x.entrega.receptor?x.entrega.receptor+' · ':'')+(x.entrega.direccion||''))}</b>${x.entrega.telefono?' · Tel. '+esc(x.entrega.telefono):''}</small>${x.nota?`<small style="display:block">«${esc(x.nota)}»</small>`:''}<input data-dpm="${i}" maxlength="200" placeholder="Motivo si lo rechazas (opcional)" style="margin-top:6px"><div class="actions"><button class="gold" data-dpa="${i}">Aplicar el cambio</button><button data-dpr="${i}">Rechazar</button></div></div>`).join('')}
 ${tel.map((x,i)=>`<div class="line"><b>📱 ${esc(x.nombre)}</b>${x.sucursalNombre?` <small>· ${esc(x.sucursalNombre)}</small>`:''}<small style="display:block">Teléfono ahora: ${esc(x.telefono)} · Pide: <b>${esc(x.sol.nuevo)}</b></small><small style="display:block">Motivo: «${esc(x.sol.motivo||'')}»</small><div class="actions"><button class="pri" data-tsa="${i}">Aprobar</button><button class="del" data-tsr="${i}">Rechazar</button></div></div>`).join('')}
 ${bdSol.map((x,i)=>`<div class="line"><b>🎂 ${esc(x.nombre)}</b>${x.suc?` <small>· ${esc(x.suc)}</small>`:''}<small style="display:block">Cumpleaños ahora: ${esc(bdText(x.actual))} · Pide: <b>${esc(bdText(x.sol.nuevo))}</b></small><small style="display:block">Motivo: «${esc(x.sol.motivo||'')}»</small><div class="actions"><button class="pri" data-bsa="${i}">Aprobar</button><button class="del" data-bsr="${i}">Rechazar</button></div></div>`).join('')}
 ${tel.length||bdSol.length||chgDir.length?'':'<p class="empty">No hay nada por revisar.</p>'}
 <div class="actions"><button id="back">Volver</button></div>`;
 $('#back').onclick=back;
 app.querySelectorAll('[data-dpa],[data-dpr]').forEach(b=>b.onclick=async()=>{
  const ap=b.dataset.dpa!==undefined,x=chgDir[+(b.dataset.dpa||b.dataset.dpr)];if(!x)return;b.disabled=true;
  try{
   if(ap){
    const cand=db.invoices.filter(i=>i.number===x.pedido&&!isShip(i)),inv=cand.find(i=>i.clientId===x.cliente)||(cand.length===1?cand[0]:null);
    if(!inv)throw new Error('No encuentro la factura '+x.pedido+'. Revisa que el cliente esté en tu lista.');
    const nuevo='Entregar en: '+(x.entrega.receptor?x.entrega.receptor+' · ':'')+(x.entrega.direccion||'');
    inv.order=inv.order||{};const parts=String(inv.order.note||'').split(' | ').filter(p=>p&&!/^Entregar en:/.test(p));
    inv.order.note=[nuevo,...parts].join(' | ');save();
    if(inv.cancelled||stepOf(inv)>=4)toast('Ojo: ese pedido ya iba avanzado. Revisa que aún llegues a tiempo.');
   }
   await reqCall('/api/dueno/dir-pedido',{id:x.id,aprobar:ap,resp:ap?'':((app.querySelector('[data-dpm="'+(b.dataset.dpa||b.dataset.dpr)+'"]')||{}).value||'')});
   chgDir=chgDir.filter(k=>k!==x);try{novScan()}catch(e){}try{if(ap&&typeof syncSoon==='function')syncSoon(500)}catch(e){}toast(ap?'Dirección cambiada. Se la mostramos al cliente.':'Solicitud rechazada.');render();
  }catch(e){b.disabled=false;toast(e.message||'No se pudo.')}});
 app.querySelectorAll('[data-tsa],[data-tsr]').forEach(b=>b.onclick=async()=>{const ap=b.dataset.tsa!==undefined,x=chgTel[+(b.dataset.tsa||b.dataset.tsr)];if(!x)return;b.disabled=true;const c=db.clients.find(k=>k.id===x.id);const old=c&&c.phone;
  try{if(ap&&c&&!c.branch){c.phone=x.sol.nuevo;save()}await reqCall('/api/dueno/tel-sol',{id:x.id,aprobar:ap});chgTel=chgTel.filter(k=>k!==x);try{novScan()}catch(e){}toast(ap?'Teléfono cambiado.':'Solicitud rechazada.');render()}
  catch(e){if(c&&old!==undefined){c.phone=old;save()}b.disabled=false;toast(e.message||'No se pudo.')}});
 app.querySelectorAll('[data-bsa],[data-bsr]').forEach(b=>b.onclick=async()=>{const ap=b.dataset.bsa!==undefined,x=bdSol[+(b.dataset.bsa||b.dataset.bsr)];if(!x)return;b.disabled=true;try{const r=await reqCall('/api/dueno/cumple-sol',{id:x.id,aprobar:ap});if(ap){const c=db.clients.find(k=>k.id===x.id);if(c){c.birthday=r.cumple;save()}}bdSol=bdSol.filter(k=>k!==x);try{novScan()}catch(e){}toast(ap?'Cambio aprobado.':'Solicitud rechazada.');render()}catch(e){b.disabled=false;toast(e.message||'No se pudo.')}});
};
const bdPicker=v=>{const p=bdParse(v)||{};return `<div class="bdrow"><select id="bdd" aria-label="Día"><option value="">Día</option>${Array.from({length:31},(_,i)=>`<option ${p.d===i+1?'selected':''}>${i+1}</option>`).join('')}</select><select id="bdm" aria-label="Mes"><option value="">Mes</option>${BD_MES.map((m,i)=>`<option value="${i+1}" ${p.m===i+1?'selected':''}>${m}</option>`).join('')}</select><input id="bdy" inputmode="numeric" maxlength="4" placeholder="Año (opcional)" aria-label="Año" value="${p.y||''}"></div>`};
const bdRead=()=>{const d=$('#bdd').value,m=$('#bdm').value,y=$('#bdy').value.trim();if(!d&&!m&&!y)return '';if(!d||!m)return null;if(y&&!/^\d{4}$/.test(y))return null;return (y?y+'-':'')+String(m).padStart(2,'0')+'-'+String(d).padStart(2,'0')};
const bdWish=c=>`¡Feliz cumpleaños, ${callName(c).split(' ')[0]}! 🎂 De parte de todos en ${db.s.name} te deseamos un día lleno de alegría.`;
V.bday=()=>{
 const l=bdList(31);
 const solH=bdSol.length?`<h3>Cambios de cumpleaños por revisar</h3>${bdSol.map((x,i)=>`<div class="line"><b>${esc(x.nombre)}</b>${x.suc?` <small>· ${esc(x.suc)}</small>`:''}<small style="display:block">Ahora: ${esc(bdText(x.actual))} · Pide: <b>${esc(bdText(x.sol.nuevo))}</b></small><small style="display:block">Motivo: «${esc(x.sol.motivo||'')}»</small><div class="actions"><button class="pri" data-bsa="${i}">Aprobar</button><button class="del" data-bsr="${i}">Rechazar</button></div></div>`).join('')}`:'';
 app.innerHTML=`<h2>Cumpleaños</h2>${solH}<p class="muted">Clientes que cumplen años en los próximos 30 días.</p>
 ${l.map(({c,b},i)=>`<div class="line"><b>${esc(c.name)}</b><small style="display:block">${b.days===0?'¡Hoy!':esc(bdText(c.birthday).replace(/ de \d{4}$/,''))+' · '+bdWhen(b.days)}${b.age?' · cumple '+b.age:''}${c.branch?' · '+esc(c.branch.name||'sucursal'):''}</small><div class="actions"><button data-bw="${i}">Felicitar por WhatsApp</button><button data-bc="${esc(c.id)}">Ver ficha</button></div></div>`).join('')||'<div class="line">Nadie cumple años en los próximos 30 días. Puedes anotar el cumpleaños en la ficha de cada cliente.</div>'}
 <div class="actions"><button id="back">Volver</button></div>`;
 app.querySelectorAll('[data-bsa],[data-bsr]').forEach(b=>b.onclick=async()=>{const ap=b.dataset.bsa!==undefined,x=bdSol[+(b.dataset.bsa||b.dataset.bsr)];if(!x)return;b.disabled=true;try{const r=await reqCall('/api/dueno/cumple-sol',{id:x.id,aprobar:ap});if(ap){const c=db.clients.find(k=>k.id===x.id);if(c){c.birthday=r.cumple;save()}}bdSol=bdSol.filter(k=>k!==x);try{novScan()}catch(e){}toast(ap?'Cambio aprobado.':'Solicitud rechazada.');render()}catch(e){b.disabled=false;toast(e.message||'No se pudo.')}});
 app.querySelectorAll('[data-bw]').forEach(b=>b.onclick=()=>{const c=l[+b.dataset.bw].c;openWa(c.phone,bdWish(c))});
 app.querySelectorAll('[data-bc]').forEach(b=>b.onclick=()=>{backTo=['bday'];go('client',b.dataset.bc)});
 $('#back').onclick=back;
 syncCumples(false);
};
function compNovs(){const o=[];for(const i of db.invoices){const c=(i.order||{}).comp;if(c&&c.state==='propuesta'&&c.choice)o.push({id:'cmp:'+i.id+':'+c.choice,t:'cmp',titulo:'Compensación: '+cli(i).name+' eligió '+(COMP_K[c.choice]||c.choice).split(' (')[0].toLowerCase(),det:'Pedido '+i.number+' · '+usd(Math.round(num(c.usd)*100))+' · aplícala desde la factura',go:['inv',i.id]})}return o}
const SNDON=()=>db.s.snd!=='no';
/* sonidos suaves hechos con el propio navegador (sin archivos); se pueden apagar en los ajustes */
const SND={ctx:null};
function snd(kind){
 try{
  if(!SNDON()||document.hidden)return;
  const C=window.AudioContext||window.webkitAudioContext;if(!C)return;
  SND.ctx=SND.ctx||new C();const c=SND.ctx;if(c.state==='suspended')c.resume();
  const seq={aviso:[[784,0,.1],[1047,.11,.16]],ok:[[587,0,.07],[784,.08,.07],[1175,.16,.14]],alerta:[[392,0,.14],[330,.16,.2]]}[kind]||[];
  const t0=c.currentTime+.01;
  for(const [f,d,l] of seq){const o=c.createOscillator(),g=c.createGain();o.type='sine';o.frequency.value=f;g.gain.setValueAtTime(0,t0+d);g.gain.linearRampToValueAtTime(.16,t0+d+.012);g.gain.exponentialRampToValueAtTime(.0008,t0+d+l);o.connect(g);g.connect(c.destination);o.start(t0+d);o.stop(t0+d+l+.02)}
 }catch(e){}
}
/* el navegador solo deja sonar después del primer toque */
addEventListener('pointerdown',()=>{try{const C=window.AudioContext||window.webkitAudioContext;if(!C)return;SND.ctx=SND.ctx||new C();if(SND.ctx.state==='suspended')SND.ctx.resume()}catch(e){}},{passive:true});
function novScan(){
 try{comisionScan()}catch(e){}
 const first=!read(NOVK);
 const un0=novs.filter(n=>!n.leido&&!n.arch&&n.t!=='app').length;
 const want=[];
 for(const r of reqs)want.push({id:'req:'+r.id,t:'req',titulo:'Solicitud de '+reqName(r),det:(reqFrom(r)||'Pedido por revisar')+' · espera tu respuesta',go:['requests']});
 for(const r of revs.values()){if(r.visto)continue;const inv=db.invoices.find(i=>i.clientId===r.cliente&&i.number===r.numero);if(!inv||r.ver!==curVer(inv))continue;const nm=cli(inv).name;want.push({id:'rev:'+r.id,t:'rev',titulo:(r.estado==='aceptada'?'✅ ':r.estado==='cambios'?'✏️ ':'⛔ ')+nm+(r.estado==='aceptada'?' aceptó':r.estado==='cambios'?' pide cambios en':' rechazó')+' la factura '+r.numero,det:r.mensaje||'Toca para verla',go:['inv',inv.id]})}
 for(const x of pagosAv){if(x.visto||x.estado!=='pendiente')continue;const iv=db.invoices.find(i=>i.clientId===x.cliente&&i.number===x.numero);if(!iv||iv.cancelled)continue;want.push({id:'pay:'+x.id,t:'pay',titulo:cli(iv).name+' avisó de su pago',det:'Factura '+iv.number+(x.metodo?' · '+x.metodo:'')+' · verifica y confirma',go:['inv',iv.id]})}
 for(const x of aclars){if(aclIsSeen(x.id))continue;const iv=db.invoices.find(i=>i.clientId===x.cliente&&i.number===x.numero);if(!iv)continue;want.push({id:'acl:'+x.id,t:'acl',titulo:cli(iv).name+' respondió tu aclaración',det:'Factura '+iv.number+' · «'+String(x.texto).slice(0,80)+'»',go:['inv',iv.id]})}
 if(regsD.length)want.push({id:'reg:'+regsD.map(x=>x.id).sort().join(',').slice(0,80),t:'reg',titulo:`${regsD.length} ${regsD.length===1?'persona pide':'personas piden'} acceso`,det:regsD.slice(0,3).map(x=>x.nombre.split(' ')[0]).join(', ')+' · apruébalas con un toque',go:['regs']});
 for(const x of db.clients){const e=vipElig(x),NV={vip:'VIP',pro:'VIP Pro',socio:'Socio'};if(!x.vip&&e)want.push({id:'vipref:'+x.id+':'+e,t:'vipref',titulo:callName(x)+' cumple los requisitos de '+NV[e],det:vipBuys(x)+' compras pagadas y '+refActives(x)+' amigos activos. Ya le sale la invitación en su app.',go:['client',x.id]});else if(x.vip&&!x.vipPro&&(e==='pro'||e==='socio'))want.push({id:'vippro:'+x.id,t:'vipref',titulo:callName(x)+' cumple los requisitos de '+NV[e],det:vipBuys(x)+' compras pagadas y '+refActives(x)+' amigos activos. Actívale el nivel en su ficha.',go:['client',x.id]});else if(x.vip&&!x.socio&&e==='socio')want.push({id:'vipsoc:'+x.id,t:'vipref',titulo:callName(x)+' cumple los requisitos de Socio',det:vipBuys(x)+' compras pagadas y '+refActives(x)+' amigos activos. Puedes nombrarlo Socio en su ficha.',go:['client',x.id]})}
 for(const x of db.clients)if(isNewC(x))want.push({id:'nuevoc:'+x.id,t:'nuevoc',titulo:'Cliente nuevo: '+callName(x),det:'Se registró '+(ORIG_TXT[x.origin]||'en la app')+(x.referredBy&&client(x.referredBy)?' (lo invitó '+callName(client(x.referredBy))+')':'')+'. Ya puede hacer pedidos.',go:['client',x.id]});
 for(const x of bdSol)want.push({id:'bdsol:'+x.id+':'+x.sol.nuevo,t:'bdsol',titulo:'Cambio de cumpleaños: '+x.nombre,det:'Pide pasar del '+bdText(x.actual)+' al '+bdText(x.sol.nuevo)+' · «'+String(x.sol.motivo||'').slice(0,80)+'»'+(x.suc?' · '+x.suc:''),go:['chg']});
 for(const x of chgDir)want.push({id:'dirped:'+x.id,t:'dirped',titulo:'Cambio de dirección: '+(x.nombre||'Cliente')+' · '+x.pedido,det:'Pide entregar en '+String(x.entrega.direccion||'').slice(0,100),go:['chg']});
 for(const x of chgTel)want.push({id:'telsol:'+x.id+':'+x.sol.nuevo,t:'telsol',titulo:'Cambio de teléfono: '+x.nombre,det:'Pide pasar del '+x.telefono+' al '+x.sol.nuevo+' · «'+String(x.sol.motivo||'').slice(0,80)+'»'+(x.sucursalNombre?' · '+x.sucursalNombre:''),go:['chg']});
 for(const x of blqCo)want.push({id:'blqn:'+x.bloqueo+':'+x.telefono,t:'blq',titulo:'Mismo nombre que una persona bloqueada: '+x.nombre,det:x.origen+' con el teléfono '+x.telefono+'. Sugerencia: bloquear también este número.',go:['blq']});
 for(const x of blqs){
  if(x.estado==='propuesto')want.push({id:'blqp:'+x.id,t:'blq',titulo:'Propuesta de bloqueo: '+(x.nombre||x.telefono),det:x.propone+' · '+x.motivoTxt+' · «'+String(x.detalle||'').slice(0,80)+'»',go:['blq']});
  if(x.estado==='activo'&&x.apelEstado==='pendiente')want.push({id:'blqa:'+x.id+':'+x.apelFecha,t:'blq',titulo:'Apelación de '+(x.nombre||x.telefono),det:'«'+String(x.apel||'').slice(0,100)+'»',go:['blq']});
 }
 for(const w of compNovs())want.push(w);
 for(const r of reps){if(r.estado==='recibido'&&!r.visto)want.push({id:'rep:'+r.id,t:'rep',titulo:r.categoria+' de '+r.nombre+(r.tipo==='sucursal'?' (sucursal)':''),det:r.texto.slice(0,90),go:['report',r.id]})}
 for(const x of sucs){const n=(x.peticiones||[]).length;if(n)want.push({id:'pet:'+x.id+':'+n,t:'pet',titulo:`${n} petición${n>1?'es':''} de anulación`,det:x.nombre+' · quiere que anules una factura',go:['branch',x.id]})}
 for(const x of sucs){const n=(x.cuenta&&x.cuenta.remesasPendientes)||0;if(n)want.push({id:'rem:'+x.id+':'+n,t:'rem',titulo:`${n} remesa${n>1?'s':''} por confirmar`,det:x.nombre+' · dime si te llegó',go:['branches']})}
 if(avNuevos)want.push({id:'av:'+avNuevos,t:'av',titulo:`${avNuevos} respuesta${avNuevos>1?'s':''} nueva${avNuevos>1?'s':''} a tus avisos`,det:'Lecturas, votos y mensajes de las sucursales',go:['notices']});
 let ch=false;const ids=new Set(want.map(w=>w.id)),n0=novs.length;
 for(const a of APP_NEWS)if(!novSeen[a.id]){novSeen[a.id]=1;novs.push({leido:false,arch:false,ts:Date.now(),t:'app',id:a.id,titulo:a.titulo,det:a.det,part:a.part||'app',go:['settings']});ch=true}
 /* una alerta automática que ya no aplica NO se borra: pasa leída al Archivo (se conserva 30 días) */
 for(const n of novs)if(n.auto&&!ids.has(n.id)&&!n.done){n.done=true;n.leido=true;n.arch=true;n.dts=Date.now();ch=true}
 novs=novs.filter(n=>!(n.done&&Date.now()-(n.dts||n.ts)>30*864e5));if(novs.length!==n0)ch=true;
 const add=(o)=>{novs.push({leido:false,arch:false,ts:Date.now(),...o});ch=true};
 for(const w of want){if(novs.some(n=>n.id===w.id)||novSeen[w.id])continue;novSeen[w.id]=1;add({...w,auto:true})}
 for(const k of sucCambios){const id='cfg:'+k.id;if(novSeen[id])continue;novSeen[id]=1;ch=true;if(first)continue;const x=sucs.find(q=>q.id===k.suc);add({id,t:'cfg',titulo:(x?x.nombre:'Una sucursal')+' '+k.texto,det:'Cambio en la configuración de la sucursal',go:['branch',k.suc]})}
 const gn=[];for(const c of db.clients)if(c.branch&&c.branch.gone){const id='gone:'+c.id;if(!novSeen[id]){novSeen[id]=1;ch=true;if(!first)gn.push(c)}}
 const nc=[];for(const c of db.clients)if(c.branch){const id='cli:'+c.id;if(!novSeen[id]){novSeen[id]=1;ch=true;if(!first)nc.push(c)}}
 for(const c of gn)add({id:'gone:'+c.id,t:'cli',titulo:(c.branch.name||'La sucursal')+' eliminó a '+c.name,det:'Sigue aquí porque tiene facturas. Puedes eliminarlo desde su ficha.',go:['client',c.id]});
 if(nc.length>5)add({id:'cli:lote:'+Date.now(),t:'cli',titulo:nc.length+' clientes nuevos de sucursales',det:'Ya están en tu lista de Clientes',go:['clients']});
 else for(const c of nc)add({id:'cli:'+c.id,t:'cli',titulo:'Cliente nuevo: '+c.name,det:'De '+(c.branch.name||'una sucursal'),go:['client',c.id]});
 for(const i of db.invoices){if(i.cancelled||isTestInv(i)||status(i)!=='Vencida')continue;const id='ven:'+i.id;if(novSeen[id])continue;novSeen[id]=1;ch=true;if(!first)add({id,t:'ven',titulo:'Factura vencida '+i.number,det:client(i.clientId).name+' · debe '+usd(calc(i).due),go:['inv',i.id]})}
 for(const o of db.invoices){if(isShip(o)||o.cancelled||isTestInv(o))continue;const t=agTime(o);if(!t||!t.open||!t.late)continue;const id='ret:'+o.id;if(novSeen[id])continue;novSeen[id]=1;ch=true;if(!first)add({id,t:'ret',titulo:'Pedido retrasado '+o.number,det:`${client(o.clientId).name} · +${t.late} día${t.late===1?'':'s'} sobre el máximo de la agencia`,go:['inv',o.id]})}
 for(const {c,b} of bdList(7)){if(![7,1,0].includes(b.days))continue;const id='bd:'+c.id+':'+b.year+':'+b.days;if(novSeen[id])continue;novSeen[id]=1;ch=true;add({id,t:'bd',titulo:'🎂 Cumpleaños '+bdWhen(b.days)+': '+c.name,det:(b.days===0?'Hoy':'El '+bdText(c.birthday).replace(/ de \d{4}$/,''))+' cumple años'+(b.age?' ('+b.age+')':'')+'. Felicítalo desde Clientes > Cumpleaños.',go:['bday']})}
 if(!first&&novs.filter(n=>!n.leido&&!n.arch&&n.t!=='app').length>un0)snd('aviso');
 if(ch){novSave();novBell();if(view[0]==='news')render()}else novBell();
}
const NOVI={pay:'💰',rep:'💬',cmp:'🎁',bd:'🎂',rev:'🧾',app:'🆕',req:'📥',rem:'💵',av:'📣',cli:'👤',cfg:'⚙️',ven:'⏰',ret:'⏳'};
const hace=ts=>{const m=Math.round((Date.now()-ts)/60000);return m<1?'ahora':m<60?`hace ${m} min`:m<1440?`hace ${Math.round(m/60)} h`:`hace ${Math.round(m/1440)} d`};
let novDel=null;
V.news=()=>{
 const arch=novF==='arch';
 if(novs.some(n=>n.leido&&!n.arch)){novs.forEach(n=>{if(n.leido)n.arch=true});novSave()}
 const inC=n=>novC==='todas'||novCat(n)===novC,vis=novs.filter(inC);
 const nN=vis.filter(n=>!n.arch).length,nA=vis.filter(n=>n.arch).length;
 const list=vis.filter(n=>!!n.arch===arch).sort((a,b)=>b.ts-a.ts);
 const cn=k=>novs.filter(n=>!n.arch&&(k==='todas'||novCat(n)===k)).length;
 const CT=[['todas','Todas'],['app','Personal'],['suc','Sucursales'],['cli','Clientes']];
 app.innerHTML=`<h2>Novedades</h2>
 <div class="seg" role="group" aria-label="Categoría">${CT.map(([k,t])=>`<button data-nc="${k}" class="${novC===k?'on':''}" aria-pressed="${novC===k}">${t}${cn(k)?' ('+cn(k)+')':''}</button>`).join('')}</div>
 <div class="seg"><button data-nf="nuevas" class="${arch?'':'on'}">Novedades (${nN})</button><button data-nf="arch" class="${arch?'on':''}">Archivo (Leídas) (${nA})</button></div>
 ${list.length?`<div class="nvtop">${arch?'<button id="nvac">Vaciar el archivo</button>':'<button id="nall">Marcar todas como leídas</button>'}</div>`:''}
 ${list.map(n=>`<div class="nv${n.leido?'':' un'}"><button class="nvm" data-o="${esc(n.id)}"><i>${NOVI[n.t]||'🔔'}</i><div><b>${esc(n.titulo)}</b><small>${esc(n.det||'')}</small><small>${hace(n.ts)}</small></div></button>
  <div class="nva">${n.arch?'':`<button data-t="${esc(n.id)}">Marcar como leída</button>`}<button data-d="${esc(n.id)}">${novDel===n.id?'¿Seguro?':'Eliminar'}</button></div></div>`).join('')||`<p class="empty">${arch?'No hay novedades leídas.':'No hay novedades. Cuando pase algo (solicitudes, remesas, respuestas a tus avisos, clientes nuevos o facturas vencidas) te aviso con la campana.'}</p>`}`;
 const sv=()=>{novSave();novBell();render()};
 const by=id=>novs.find(n=>n.id===id);
 app.querySelectorAll('[data-nf]').forEach(b=>b.onclick=()=>{novF=b.dataset.nf;novDel=null;render()});
 app.querySelectorAll('[data-nc]').forEach(b=>b.onclick=()=>{novC=b.dataset.nc;novDel=null;render()});
 app.querySelectorAll('[data-o]').forEach(b=>b.onclick=()=>{const n=by(b.dataset.o);if(!n)return;n.leido=true;n.arch=true;novSave();novBell();backTo=['news'];go(...n.go)});
 app.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{const n=by(b.dataset.t);n.leido=true;n.arch=true;sv()});
 app.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{const id=b.dataset.d;if(novDel!==id){novDel=id;render();return}novs=novs.filter(n=>n.id!==id);novDel=null;sv()});
 const al=$('#nall');if(al)al.onclick=()=>{novs.filter(inC).forEach(n=>{n.leido=true;n.arch=true});sv()};
 const vc=$('#nvac');if(vc)vc.onclick=()=>{novs=novs.filter(n=>!(n.arch&&inC(n)));sv()};
};
let avF='todos',avO='recientes',avOpenC=null;
V.notices=async()=>{
 app.innerHTML='<h2>Avisos a las sucursales</h2><p class="empty">Cargando…</p>';
 await loadSucs();
 let list=[],err='',first=true;
 const call=async b=>{try{const d=await reqCall('/api/dueno/avisos',b);list=d.avisos;err=''}catch(e){err=e.message}};
 await call({accion:'listar'});
 if(view[0]!=='notices')return;
 if(!err){reqCall('/api/dueno/avisos',{accion:'visto'}).then(()=>{avNuevos=0}).catch(()=>{})}
 const nm=id=>id?((sucs.find(x=>x.id===id)||{}).nombre||'Una sucursal'):'Todas las sucursales';
 const FIL=[['todos','Todos'],['sinleer','Sin leer'],['leidos','Leídos'],['si','👍'],['no','👎'],['msj','Con mensaje']];
 const pasa=q=>avF==='todos'||(avF==='sinleer'&&!q.leido)||(avF==='leidos'&&q.leido)||q.voto===avF||(avF==='msj'&&q.mensaje);
 const CAN={app:'la app',whatsapp:'WhatsApp',sms:'SMS',llamada:'llamada',correo:'correo'};
 const cnt=(a,f)=>a.respuestas.filter(f).length;
 const draw=()=>{
  let l=list.filter(a=>avF==='todos'||a.respuestas.some(pasa));
  const ord={recientes:(x,y)=>String(y.fecha).localeCompare(String(x.fecha)),antiguos:(x,y)=>String(x.fecha).localeCompare(String(y.fecha)),
   leidos:(x,y)=>cnt(y,q=>q.leido)-cnt(x,q=>q.leido),positivos:(x,y)=>cnt(y,q=>q.voto==='si')-cnt(x,q=>q.voto==='si'),negativos:(x,y)=>cnt(y,q=>q.voto==='no')-cnt(x,q=>q.voto==='no')}[avO];
  l=l.slice().sort(ord);
  app.innerHTML=`<h2>Avisos a las sucursales</h2>
  <p>Escribe un mensaje y llegará a la pestaña Avisos de la app de la sucursal. Ellas pueden marcarlo como leído, votar 👍 o 👎 y escribirte.</p>
  ${err?`<p class="note">${esc(err)}</p>`:''}
  <details id="avnew" ${list.length?'':'open'}><summary>Escribir un aviso nuevo</summary>
  <label for="avd">Para</label><select id="avd"><option value="">Todas las sucursales</option>${sucs.map(x=>`<option value="${esc(x.id)}">${esc(x.nombre)}</option>`).join('')}</select>
  <label for="avt">Título</label><input id="avt" maxlength="80" placeholder="Ej.: Cambio de tarifas">
  <label for="avm">Mensaje</label><textarea id="avm" rows="4" maxlength="1000" placeholder="Escribe el aviso"></textarea>
  <div class="actions" style="margin-top:12px"><button class="gold wide" id="avs">Enviar aviso</button></div></details>
  <div class="actions"><button id="avk">Volver</button></div>
  <h3>Enviados</h3>
  <div class="seg" style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px">${FIL.map(([v,t])=>`<button data-f="${v}" class="${avF===v?'on':''}" style="flex:none;padding:10px 14px;min-height:40px;font-size:13px">${t}</button>`).join('')}</div>
  <label for="avo">Ordenar por</label><select id="avo">${[['recientes','Más recientes'],['antiguos','Más antiguos'],['leidos','Más leídos'],['positivos','Más 👍'],['negativos','Más 👎']].map(([v,t])=>`<option value="${v}" ${avO===v?'selected':''}>${t}</option>`).join('')}</select>
  ${l.map(a=>{const lei=cnt(a,q=>q.leido),si=cnt(a,q=>q.voto==='si'),no=cnt(a,q=>q.voto==='no'),ms=cnt(a,q=>q.mensaje),nu=cnt(a,q=>q.nueva);
   const rows=a.respuestas.filter(pasa);
   return `<article class="avc"><div class="avh"><div><b>${esc(a.titulo)}</b><small>${esc(nm(a.suc))} · ${fdate(a.fecha)}</small></div>${nu?`<span class="avnew"><b>${nu}</b> nueva${nu>1?'s':''}</span>`:''}</div>
   <p class="avt">${esc(a.texto)}</p>
   <div class="avs"><div><span>Leído</span><b>${lei}/${a.total}</b></div><div><span>👍</span><b>${si}</b></div><div><span>👎</span><b>${no}</b></div><div><span>Mensajes</span><b>${ms}</b></div></div>
   <details${no||ms||nu?' open':''}><summary>Respuestas</summary>${rows.map(q=>{const k=a.id+'|'+q.suc;return `<div style="padding:9px 0;border-top:1px solid var(--line)${q.nueva?';background:#fff8e1':''}">
    <div class="row" style="align-items:center"><b>${esc(q.nombre)}</b><span>${q.voto==='si'?'👍':q.voto==='no'?'👎':q.leido?'Leído':'Sin leer'}</span></div>
    ${q.fecha?`<small>${fdate(q.fecha)}${q.canal?' · contactó por '+CAN[q.canal]:''}</small>`:''}
    ${q.mensaje?`<p style="white-space:pre-wrap;margin:4px 0 0">«${esc(q.mensaje)}»</p>`:''}
    ${q.voto==='no'||q.mensaje?`<button data-c="${esc(k)}" style="margin-top:6px">${q.voto==='no'?'Comunicarse con ':'Responder a '}${esc(q.nombre)}</button>`:''}
    ${avOpenC===k?`<div class="actions" style="margin-top:6px"><button data-m="${esc(k)}">Mensaje interno</button><button data-w="${esc(k)}">WhatsApp</button><button data-sms="${esc(k)}">SMS</button><button data-ll="${esc(k)}">Llamada</button>${q.correo?`<button data-co="${esc(k)}">Correo</button>`:''}</div>`:''}</div>`}).join('')||'<p class="muted">Ninguna coincide con el filtro.</p>'}</details>
   <button data-d="${esc(a.id)}" style="margin-top:8px">Borrar</button></article>`}).join('')||'<p class="empty">No hay avisos que coincidan.</p>'}`;
  $('#avk').onclick=back;
  app.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>{avF=b.dataset.f;draw()});
  $('#avo').onchange=e=>{avO=e.target.value;draw()};
  $('#avs').onclick=async()=>{
   const t=$('#avt').value.trim(),m=$('#avm').value.trim();
   if(!t||!m)return toast('Escribe el título y el mensaje.');
   $('#avs').disabled=true;
   await call({accion:'crear',suc:$('#avd').value,titulo:t,texto:m});
   if(err)toast(err);else toast('Aviso enviado.');
   draw();
  };
  app.querySelectorAll('[data-d]').forEach(b=>b.onclick=async()=>{if(!b.dataset.s){b.dataset.s=1;b.textContent='¿Seguro? Toca otra vez';setTimeout(()=>{if(b.isConnected){delete b.dataset.s;b.textContent='Borrar'}},3000);return}await call({accion:'borrar',id:b.dataset.d});draw()});
  const find=k=>{const [aid,sid]=k.split('|'),a=list.find(x=>x.id===aid);return {a,q:a&&a.respuestas.find(r=>r.suc===sid)}};
  const txt=(a,q)=>`Hola ${q.nombre}, sobre el aviso «${a.titulo}»: `;
  app.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>{avOpenC=avOpenC===b.dataset.c?null:b.dataset.c;draw()});
  app.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{const {a,q}=find(b.dataset.m);avOpenC=null;draw();$('#avnew').open=true;$('#avd').value=q.suc;$('#avt').value='Sobre el aviso: '+a.titulo;$('#avm').focus();$('#avnew').scrollIntoView({behavior:'smooth'})});
  app.querySelectorAll('[data-w]').forEach(b=>b.onclick=()=>{const {a,q}=find(b.dataset.w);openWa(q.telefono,txt(a,q))});
  app.querySelectorAll('[data-sms]').forEach(b=>b.onclick=()=>{const {a,q}=find(b.dataset.sms);location.href='sms:+'+waPhone(q.telefono)+'?body='+encodeURIComponent(txt(a,q))});
  app.querySelectorAll('[data-ll]').forEach(b=>b.onclick=()=>{const {q}=find(b.dataset.ll);location.href='tel:+'+waPhone(q.telefono)});
  app.querySelectorAll('[data-co]').forEach(b=>b.onclick=()=>{const {a,q}=find(b.dataset.co);location.href='mailto:'+q.correo+'?subject='+encodeURIComponent('Sobre el aviso: '+a.titulo)+'&body='+encodeURIComponent(txt(a,q))});
 };
 draw();
};
V.branches=async()=>{
 app.innerHTML='<h2>Sucursales</h2><p class="empty">Cargando…</p>';
 await loadSucs();
 if(view[0]!=='branches')return;
 const p=portal();
 const rp=sucs.reduce((a,x)=>a+((x.cuenta&&x.cuenta.remesasPendientes)||0),0);
 const rq=reqs.filter(r=>r.sucursal).length;
 const al=[];
 const pp=sucs.reduce((a,x)=>a+((x.peticiones||[]).length),0);
 if(pp)al.push(`<button class="item" data-al="pet"><div><b>${pp} petición${pp>1?'es':''} de anulación</b><small>Una sucursal quiere que anules una factura de pedido</small></div><div class="r">›</div></button>`);
 if(rp)al.push(`<button class="item" data-al="pay"><div><b>${rp} remesa${rp>1?'s':''} por confirmar</b><small>Entra a la sucursal para decir si te llegó</small></div><div class="r">›</div></button>`);
 if(avNuevos)al.push(`<button class="item" data-al="av"><div><b>${avNuevos} respuesta${avNuevos>1?'s':''} nueva${avNuevos>1?'s':''} a tus avisos</b><small>Lecturas, votos y mensajes de las sucursales</small></div><div class="r">›</div></button>`);
 if(rq)al.push(`<button class="item" data-al="req"><div><b>${rq} solicitud${rq>1?'es':''} de sucursales</b><small>Esperan tu respuesta</small></div><div class="r">›</div></button>`);
 const cardS=x=>{const c=x.cuenta||{},col=((x.marca||{}).color)||'#d6336c';return `<button class="item" data-s="${esc(x.id)}" style="display:block;width:100%;border-left:5px solid ${esc(col)}">
  <div style="display:flex;justify-content:space-between;gap:10px;align-items:baseline"><b style="font-size:16px">${esc(x.nombre)}${x.prueba?' <span class="chip" style="background:#ece8fb;color:#4b3aa6">PRUEBA</span>':''}</b>${c.remesasPendientes?`<span class="chip Pendiente">${c.remesasPendientes} por confirmar</span>`:''}</div>
  <small>${esc(x.provincias.join(', ')||'Sin provincias')} · ${esc(x.telefono)}</small>
  ${x.tasa?`<small>1 USD = ${esc(String(x.tasa))} CUP</small>`:''}
  <small>${x.punto&&x.punto.completo?'📍 '+esc(x.punto.municipio)+(x.punto.provincia?', '+esc(x.punto.provincia):'')+(x.punto.direccion?' · '+esc(x.punto.direccion):''):'⚠️ Aún no puso su municipio y contacto'}</small>
  ${(x.puntos||[]).filter(q=>q.completo).map(q=>`<small>📍 ${esc(q.municipio)}${q.provincia?', '+esc(q.provincia):''}${q.direccion?' · '+esc(q.direccion):''}</small>`).join('')}
  <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:10px;text-align:left">
   <div><small>Te debe</small><b>${usd(c.saldo||0)}</b></div>
   <div><small>Clientes</small><b>${x.nClientes||0}</b></div>
   <div><small>Ganancia</small><b>${usd((x.envios&&x.envios.ganancia)||0)}</b></div></div></button>`};
 app.innerHTML=`<h2>Sucursales</h2>
 ${!p.server||!p.key?'<p class="note">Primero configura "App de clientes" en Ajustes.</p>':''}
 ${sucErr?`<p class="note">${esc(sucErr)}</p>`:''}
 ${al.length?`<h3 style="margin-top:6px">Para atender</h3>${al.join('')}`:''}
 <h3>Tus sucursales</h3>
 ${sucs.map(cardS).join('')||'<p class="empty">Todavía no tienes sucursales.</p>'}
 <div class="actions"><button class="gold wide" id="sn">+ Nueva sucursal</button><button class="wide" id="sav">Enviar un aviso</button></div>
 <p class="muted">Los avisos llegan a la pestaña Avisos de cada sucursal. Ahí ves quién los leyó, quién votó 👍 o 👎 y sus mensajes.</p>
 <details data-b="pv"${brOpen.includes('pv')?' open':''}><summary>Provincias con servicio</summary>
  <p class="muted">Los clientes solo podrán elegir las provincias con servicio: las tuyas y las de cada sucursal. Las "próximamente" salen como aviso.</p>
  <details class="line"><summary>Provincias que atiendo yo (${provCfg().propias.length})</summary><div id="pp">${PROVS.map(v=>`<label style="display:block;margin:6px 0"><input type="checkbox" value="${esc(v)}" ${provCfg().propias.includes(v)?'checked':''}>${esc(v)}</label>`).join('')}</div></details>
  <details class="line"><summary>Próximamente (${provCfg().pronto.length})</summary><div id="pq">${PROVS.map(v=>`<label style="display:block;margin:6px 0"><input type="checkbox" value="${esc(v)}" ${provCfg().pronto.includes(v)?'checked':''}>${esc(v)}</label>`).join('')}</div></details></details>
 <details data-b="ap"${brOpen.includes('ap')?' open':''}><summary>App de las sucursales</summary>
  <label for="sl">Enlace de la app de las sucursales</label><input id="sl" inputmode="url" autocapitalize="none" placeholder="https://scandell2001.github.io/Sucursales/" value="${esc(p.sucLink||'')}">
  <p class="muted">Es la dirección donde publicaste la app de la sucursal. Se usa para enviarle su acceso por WhatsApp.</p>
  <div class="actions"><button class="wide" id="lns">Avisar del enlace nuevo a las sucursales</button></div><div id="lnsl"></div></details>`;
 app.querySelectorAll('details[data-b]').forEach(d=>d.ontoggle=()=>{const k=d.dataset.b;brOpen=brOpen.filter(x=>x!==k);if(d.open)brOpen.push(k)});
 app.querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>go('branch',b.dataset.s));
 app.querySelectorAll('[data-al]').forEach(b=>b.onclick=()=>{if(b.dataset.al==='req')return go('requests');if(b.dataset.al==='av')return go('notices');const x=b.dataset.al==='pet'?sucs.find(k=>(k.peticiones||[]).length):sucs.find(k=>k.cuenta&&k.cuenta.remesasPendientes);if(x)go('branch',x.id)});
 $('#sn').onclick=()=>go('branch');
 $('#sav').onclick=()=>go('notices');
 /* resumen de las sucursales: vive en la barra fija de esta pestaña */
 let sresD=null;
 const sresHtml=()=>{
  if(!sresD)return '<p class="muted">Cargando…</p>';
  const rows=sresD.map(x=>({id:x.id,n:x.nombre,r:x.resumen[sumP]})),sum=k=>rows.reduce((a,x)=>a+x.r[k],0);
  if(!rows.length)return '<p class="muted">Todavía no hay sucursales reales con movimiento.</p>';
  const line=(n,r,b,id)=>`<div class="line${id?' lkr':''}"${id?` data-bs="${esc(id)}" role="button" tabindex="0"`:''} style="${b?'border-top:2px solid var(--line,#ddd)':''}"><div style="display:flex;justify-content:space-between;gap:10px;align-items:baseline"><b>${esc(n)}</b><b>${usd(r.facturado)}</b></div><small>${r.envios} envío${r.envios===1?'':'s'} · ${Math.round(r.libras*100)/100} lb · cobrado ${usd(r.cobrado)} · la sucursal gana ${usd(r.ganancia)} · pedidos cobrados ${usd(r.cobrosPedido)}</small></div>`;
  const tot={envios:sum('envios'),libras:sum('libras'),facturado:sum('facturado'),cobrado:sum('cobrado'),ganancia:sum('ganancia'),cobrosPedido:sum('cobrosPedido')};
  return `<div class="sp">${SUMP.map(([k,l])=>`<button data-sp2="${k}" class="${k===sumP?'on':''}">${l}</button>`).join('')}</div>${rows.map(x=>line(x.n,x.r,0,x.id)).join('')}${rows.length>1?line('Total',tot,1):''}<p class="muted">Facturado = envíos por peso que emitió cada sucursal. No incluye las sucursales de prueba.</p>`;
 };
 sumCur={label:'Resumen de las sucursales',html:sresHtml,bind:pn=>{pn.querySelectorAll('[data-sp2]').forEach(b=>b.onclick=()=>{sumP=b.dataset.sp2;try{localStorage.setItem('scandell-sump',sumP)}catch(e){}renderSum()});pn.querySelectorAll('[data-bs]').forEach(b=>b.onclick=()=>go('branch',b.dataset.bs))}};
 renderSum();
 reqCall('/api/dueno/resumen-sucursales',{hoy:today(),tz:new Date().getTimezoneOffset()}).then(d=>{sresD=d.sucursales;if(view[0]==='branches')renderSum()}).catch(()=>{sresD=[];if(view[0]==='branches')renderSum()});
 const saveProv=()=>{setPortal({propias:[...app.querySelectorAll('#pp input:checked')].map(i=>i.value),pronto:[...app.querySelectorAll('#pq input:checked')].map(i=>i.value)});syncSoon();toast('Guardado.')};
 app.querySelectorAll('#pp input,#pq input').forEach(i=>i.onchange=saveProv);
 $('#sl').onchange=e=>{setPortal({sucLink:webAddress(e.target.value)});toast('Enlace guardado.')};
 $('#lns').onclick=()=>{const q=portal(),link=webAddress($('#sl').value)||q.sucLink;if(!link)return toast('Primero escribe el enlace de la app de las sucursales.');setPortal({sucLink:link});linkList($('#lnsl'),sucs.map(x=>({id:x.id,name:x.nombre,phone:x.telefono,text:linkMsgSuc(x,link,q.link)})),'suc|'+link)};
};

/* especificaciones de un artículo: "Nombre - Talla: M · Color: Negro". Se pueden tocar para editarlas o quitarlas. */
function specParts(desc){const s=String(desc||''),i=s.indexOf(' - ');return i<0?{base:s,specs:[]}:{base:s.slice(0,i),specs:s.slice(i+3).split(' · ').filter(Boolean)}}
function specJoin(base,specs){return base+(specs.length?(base?' - ':'')+specs.join(' · '):'')}
function specChips(it,n){
 const p=specParts(it.desc);
 return p.specs.length?`<div class="spchips">${p.specs.map((t,j)=>`<span class="spchip"><button type="button" data-spe="${n}:${j}" aria-label="Editar ${esc(t)}">${esc(t)}</button><button type="button" class="del" data-spx="${n}:${j}" aria-label="Quitar ${esc(t)}">✕</button></span>`).join('')}</div>`:'';
}
