function sure(btn,fn){if(btn.dataset.sure)return fn();const t=btn.textContent;btn.dataset.sure=1;btn.textContent='¿Seguro?';setTimeout(()=>{delete btn.dataset.sure;btn.textContent=t},3000)}

const purchases=id=>{
 const all=db.invoices.filter(i=>i.clientId===id&&!i.cancelled);
 const list=all.filter(i=>!isShip(i)).sort((a,b)=>b.date.localeCompare(a.date)||b.number.localeCompare(a.number));
 const gifts=db.expenses.filter(x=>x.clientId===id).sort((a,b)=>b.date.localeCompare(a.date));
 const paid=all.filter(i=>{const t=calc(i);return t.total>0&&t.due===0});
 return {all,list,gifts,n:list.length,paidTotal:paid.reduce((a,i)=>a+calc(i).total,0),paidN:paid.filter(i=>!isShip(i)).length,total:all.reduce((a,i)=>a+calc(i).total,0),due:all.reduce((a,i)=>a+calc(i).due,0),
  profit:all.reduce((a,i)=>{const m=money(i);return a+(m.known&&m.real?m.profit:0)},0)-gifts.reduce((a,x)=>a+x.usdCents,0),last:list.length?list[0].date:''};
};
const times=n=>`${n} compra${n===1?'':'s'}`;
const foldS=(()=>{try{return JSON.parse(localStorage.getItem('scandell-fold')||'{}')}catch(e){return {}}})();
const fold=(k,title,badge,body,def=false,force=false)=>{const o=force||(k in foldS?foldS[k]:def);return `<section class="acg${o?' open':''}"><button class="ach" data-fold="${k}" aria-expanded="${o}"><span>${title}</span>${badge!=null&&badge!==''?`<i class="n">${badge}</i>`:''}<b aria-hidden="true">▾</b></button><div class="acb"${o?'':' hidden'}>${body}</div></section>`};
const bindFolds=()=>app.querySelectorAll('[data-fold]').forEach(b=>b.onclick=()=>{const s=b.parentElement,o=s.classList.toggle('open');b.setAttribute('aria-expanded',o);s.querySelector('.acb').hidden=!o;foldS[b.dataset.fold]=o;try{localStorage.setItem('scandell-fold',JSON.stringify(foldS))}catch(e){}});
let clientOpen='todos',clientQ='';
const FILTERS=[['todos','Todos',()=>true],['vip','VIP',(c)=>c.c.vip],['normal','Normales',(c)=>!c.c.vip],['deuda','Con deuda',(c)=>c.p.due>0],['aldia','Al día',(c)=>c.p.n>0&&!c.p.due],['fondo','Con fondo',(c)=>hasFund(c.c.id)],['sin','Sin compras',(c)=>!c.p.n],['inactivo','Inactivos (60 días)',(c)=>c.p.n>0&&days(c.p.last,today())>60]];
/* Clientes: cada filtro es un menú desplegable; al abrirlo salen sus clientes (Todos, por nombre) */
V.clients=()=>{
 const all=db.clients.map(c=>({c,p:purchases(c.id)}));
 const byName=(a,b)=>a.c.name.localeCompare(b.c.name,'es',{sensitivity:'base'});
 const order={deuda:(a,b)=>b.p.due-a.p.due||byName(a,b),fondo:(a,b)=>fundValue(b.c.id)-fundValue(a.c.id)||byName(a,b)};
 const groups=FILTERS.map(([k,l,f])=>({k,l,rows:all.filter(f).sort(order[k]||byName)}));
 const brs=new Map();for(const x of sucs)brs.set(x.id,{n:x.nombre,test:!!x.prueba});for(const x of all)if(x.c.branch&&!brs.has(x.c.branch.id))brs.set(x.c.branch.id,{n:x.c.branch.name||'Sucursal',test:false});
 const byBr=[];
 if(brs.size){byBr.push({k:'br:propios',l:(db.s.name||'Mis clientes')+' (directos)',rows:all.filter(x=>!x.c.branch).sort(byName)});
  for(const [id,b] of brs)byBr.push({k:'br:'+id,l:b.n+(b.test?' · prueba':''),rows:all.filter(x=>x.c.branch&&x.c.branch.id===id).sort(byName)})}
 const real=all.filter(x=>!(x.c.branch&&(sucs.find(s=>s.id===x.c.branch.id)||{}).prueba));
 const top=(f,min)=>real.filter(x=>f(x)>min).sort((a,b)=>f(b)-f(a)||byName(a,b)).slice(0,3);
 const trow=(x,r,s)=>`<div class="line lkr" data-cc="${esc(x.c.id)}" role="button" tabindex="0" style="display:flex;justify-content:space-between;gap:10px"><span>${esc(x.c.name)}${x.c.vip?' ⭐':''}<small style="display:block">${s}</small></span><b>${r}</b></div>`;
 const brRank=byBr.filter(g=>g.k!=='br:propios').map(g=>({k:g.k,l:g.l,n:g.rows.length})).sort((a,b)=>b.n-a.n);
 const dir=byBr.find(g=>g.k==='br:propios');
 sumCur={label:'Resumen de clientes',html:()=>{
  const g=k=>groups.find(x=>x.k===k).rows.length,deuda=real.reduce((a,x)=>a+x.p.due,0);
  return `<div class="totals"><div class="tot lk" data-cg="todos" role="button" tabindex="0"><span>Clientes</span><b>${real.length}</b><small>${g('vip')} VIP</small></div><div class="tot lk" data-cg="deuda" role="button" tabindex="0"><span>Con deuda</span><b>${g('deuda')}</b><small>${usd(deuda)}</small></div><div class="tot lk" data-cg="aldia" role="button" tabindex="0"><span>Al día</span><b>${g('aldia')}</b><small>sin saldo</small></div><div class="tot lk" data-cg="inactivo" role="button" tabindex="0"><span>Inactivos</span><b>${g('inactivo')}</b><small>más de 60 días</small></div></div>
  <h4 style="margin:14px 0 4px">Los que más han comprado <small style="font-weight:400">(facturas ya pagadas)</small></h4>${top(x=>x.p.paidTotal,0).map(x=>trow(x,usd(x.p.paidTotal),times(x.p.paidN))).join('')||'<p class="empty">Aún no hay compras.</p>'}
  <h4 style="margin:14px 0 4px">Los que más ganancia generaron</h4>${top(x=>x.p.profit,0).map(x=>trow(x,usd(x.p.profit),times(x.p.n))).join('')||'<p class="empty">Aún no hay ganancia cobrada.</p>'}
  <h4 style="margin:14px 0 4px">Los más frecuentes</h4>${top(x=>x.p.paidN,0).map(x=>trow(x,times(x.p.paidN),'Última: '+(x.p.last||'—'))).join('')||'<p class="empty">Aún no hay compras.</p>'}
  <h4 style="margin:14px 0 4px">Clientes por sucursal</h4>${(dir?[{k:dir.k,l:dir.l,n:dir.rows.length},...brRank]:brRank).map((b,i)=>`<div class="line lkr" data-cg="${esc(b.k)}" role="button" tabindex="0" style="display:flex;justify-content:space-between"><span>${esc(b.l)}${i===0&&b.n?' 🏆':''}</span><b>${b.n}</b></div>`).join('')||'<p class="empty">Aún no hay sucursales.</p>'}`},bind:pn=>{pn.querySelectorAll('[data-cg]').forEach(x=>x.onclick=()=>{clientOpen=x.dataset.cg;sumOpen=false;render();const e=document.querySelector('.acg.open');if(e)e.scrollIntoView({block:'start',behavior:'smooth'})});pn.querySelectorAll('[data-cc]').forEach(x=>x.onclick=()=>{backTo=['clients'];go('client',x.dataset.cc)})}};
 if(clientOpen&&![...groups,...byBr].some(g=>g.k===clientOpen))clientOpen='todos';
 const row=({c,p},gk)=>`<button class="item" data-id="${esc(c.id)}"><div>${countryOf(c)!=='CU'?flagOf(countryOf(c))+' ':''}${esc(c.name)}${c.nick?` <small style="display:inline">(${esc(c.nick)})</small>`:''}${c.vip?' <span class="chip Pendiente">VIP</span>':''}${isNewC(c)?' <span class="chip Pagada">Nuevo</span>':''}<small>${esc(c.phone)}${c.branch?' · '+esc(c.branch.name||'sucursal'):''}</small></div><div class="r">${gk==='fondo'?`<b>${fundText(fundBal(c.id))}</b><small>${times(p.n)}${p.due?' · Debe '+usd(p.due):''}</small>`:`<b>${times(p.n)}</b><small>${p.due?'Debe '+usd(p.due):hasFund(c.id)?'Fondo '+fundText(fundBal(c.id)):''}</small>`}</div></button>`;
 const sec=g=>{const open=clientOpen===g.k;return `<section class="acg${open?' open':''}"><button class="ach" data-a="${esc(g.k)}" aria-expanded="${open}"><span>${esc(g.l)}</span><i class="n">${g.rows.length}</i><b aria-hidden="true">▾</b></button>${open?`<div class="acb">${g.rows.map(x=>row(x,g.k)).join('')||'<p class="empty">No hay clientes aquí.</p>'}</div>`:''}</section>`};
 const nRev=regsD.length+chgTel.length+chgDir.length+bdSol.length+blqPendN();
 const tile=(id,ico,t,n)=>`<button id="${id}" style="padding:10px 4px;display:flex;flex-direction:column;align-items:center;gap:2px"><span style="font-size:20px">${ico}</span><span style="font-size:12px">${t}</span>${n?`<b style="font-size:12px">${n}</b>`:''}</button>`;
 app.innerHTML=`<button class="${nRev?'':'gold '}wide" id="new">+ Nuevo cliente</button>${nRev?`<button class="gold wide" id="revb" style="margin-top:10px">${nRev} por revisar</button>`:''}<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:10px">${tile('rfb','🤝','Referidos',refsD.length||'')}${tile('bdb','🎂','Cumpleaños',bdMonthN()||'')}${tile('blqb','🚫','Lista negra',blqPendN()||'')}</div>
  <label for="cq">Buscar cliente</label><input id="cq" type="search" placeholder="Nombre, apodo o teléfono" autocomplete="off" value="${esc(clientQ)}">
  <div id="cres"></div>
  <div id="cacc"><h3>Clientes</h3>
  ${groups.map(sec).join('')}
  ${byBr.length?`<h3>Por sucursal</h3>${byBr.map(sec).join('')}`:''}</div>`;
 const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const found=()=>{const q=norm(clientQ.trim());const cr=$('#cres'),ac=$('#cacc');ac.hidden=!!q;if(!q){cr.innerHTML='';return}
  const l=all.filter(x=>norm(x.c.name+' '+(x.c.nick||'')+' '+x.c.phone).includes(q)).sort(byName);
  cr.innerHTML=`<h3>Resultados (${l.length})</h3>${l.map(x=>row(x,'')).join('')||'<p class="empty">Ningún cliente coincide.</p>'}`;
  cr.querySelectorAll('.item').forEach(b=>b.onclick=()=>{backTo=['clients'];go('client',b.dataset.id)})};
 $('#cq').oninput=e=>{clientQ=e.target.value;found()};
 found();
 app.querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>{clientOpen=clientOpen===b.dataset.a?'':b.dataset.a;render()});
 $('#new').onclick=()=>{backTo=['clients'];go('client')};
 if($('#revb'))$('#revb').onclick=()=>{backTo=['clients'];go('rev')};
 $('#blqb').onclick=()=>{backTo=['clients'];blqF=blqPendN()?'rev':'act';go('blq')};
 if($('#rgb'))$('#rgb').onclick=()=>{backTo=['clients'];go('regs')};
 $('#rfb').onclick=()=>{backTo=['clients'];go('refs')};
 $('#bdb').onclick=()=>{backTo=['clients'];go('bday')};
 if($('#chb'))$('#chb').onclick=()=>{backTo=['clients'];go('chg')};
 app.querySelectorAll('.item').forEach(b=>b.onclick=()=>{backTo=['clients'];go('client',b.dataset.id)});
};
/* ---- App de clientes: envío de lo que cada cliente puede ver (nunca costos ni ganancias) ---- */
const PORTAL_KEY='scandell-portal';
/* la clave no va dentro de la copia de seguridad */
const portal=()=>{try{return {server:'',link:'',key:'',sent:{},store:'',errors:{},at:'',error:'',...JSON.parse(read(PORTAL_KEY))}}catch(e){return {server:'',link:'',key:'',sent:{},store:'',errors:{},at:'',error:''}}};
const setPortal=o=>write(PORTAL_KEY,JSON.stringify({...portal(),...o}));
/* ---- repositorios de GitHub renombrados: facturas→Personal, mis-pedidos→Clientes, leahs-store→Sucursales ----
   Cuando esta app se abre en su dirección nueva (/Personal/), corrige sola los enlaces guardados aquí y en las sucursales */
const atNew=()=>/^\/Personal(\/|$)/i.test(location.pathname)?location.origin:'';
const OLD_CLI=/\/mis-pedidos\/?$/i,OLD_SUC=/\/leahs-store\/?$/i;
function fixLinks(base){
 if(!base)return false;
 const p=portal(),o={};
 if(!p.link||OLD_CLI.test(p.link))o.link=base+'/Clientes/';
 if(!p.sucLink||OLD_SUC.test(p.sucLink))o.sucLink=base+'/Sucursales/';
 if(!Object.keys(o).length)return false;
 setPortal(o);return true;
}
/* al cargar las sucursales: corrige el enlace viejo de su app de clientes y crea el icono de las que aún no lo tienen.
   Se manda todo lo que ya guarda el servidor (sin PIN), así que no cambia nada más. */
let fixingSuc=false;const iconTried={};
async function fixSucs(){
 const p=portal(),base=atNew();
 if(!p.server||!p.key||fixingSuc)return;
 const nw=p.link&&!OLD_CLI.test(p.link)?p.link:(base?base+'/Clientes/':'');
 const todo=sucs.map(x=>({x,link:!!(/^https:\/\//.test(nw)&&x.marca&&x.marca.enlace&&OLD_CLI.test(x.marca.enlace)),icon:!x.iconoN&&!iconTried[x.id]})).filter(t=>t.link||t.icon);
 if(!todo.length)return;
 fixingSuc=true;
 for(const t of todo){
  const x=t.x,m=x.marca||{};
  try{
   const body={id:x.id,nombre:x.nombre,telefono:x.telefono,provincias:x.provincias,marca:t.link?{...m,enlace:nw}:m,tarifas:x.tarifas,prueba:!!x.prueba};
   if(t.icon){iconTried[x.id]=1;body.icono=await makeIcon(x.nombre,m.color,m.logo,m.redondo)}
   await reqCall('/api/dueno/sucursal',body);
  }catch(e){}
 }
 try{await loadSucs()}catch(e){}
 fixingSuc=false;
}
/* enlace de la app de clientes de una sucursal: lleva su código para que la app se instale con su nombre y su icono */
const sucClientLink=(x,base)=>{const b=slash(String(base||'').replace(/[?#].*$/,''));return b?b+'?s='+encodeURIComponent(x.id):''};
/* avisar del enlace nuevo: un toque por persona abre WhatsApp con el mensaje listo; los avisados quedan marcados */
const LNK_KEY='scandell-lnotice';
const linkSeen=()=>{try{return JSON.parse(read(LNK_KEY)||'{}')}catch(e){return {}}};
function linkList(box,rows,key){
 const done=linkSeen()[key]||{},pend=rows.filter(r=>!done[r.id]);
 box.innerHTML=(rows.length?`<div class="actions"><button class="gold wide" data-lnext>${pend.length?`Avisar al siguiente (${pend.length} sin avisar)`:'Todos avisados ✓'}</button><button class="wide" data-lclose>Cerrar la lista</button></div>`:'')+rows.map(r=>`<div class="item"><div>${esc(r.name)}<small>${esc(r.phone)}</small></div><button data-ln="${esc(r.id)}" class="${done[r.id]?'':'gold'}">${done[r.id]?'✓ Avisado · otra vez':'Avisar'}</button></div>`).join('')||'<p class="empty">No hay a quién avisar.</p>';
 const mark=r=>{openWa(r.phone,r.text);const sn=linkSeen();(sn[key]=sn[key]||{})[r.id]=1;write(LNK_KEY,JSON.stringify(sn));const b=box.querySelector(`[data-ln="${CSS.escape(r.id)}"]`);if(b){b.textContent='✓ Avisado · otra vez';b.classList.remove('gold')}const left=rows.filter(x=>!linkSeen()[key]?.[x.id]).length,nb=box.querySelector('[data-lnext]');if(nb)nb.textContent=left?`Avisar al siguiente (${left} sin avisar)`:'Todos avisados ✓'};
 box.querySelectorAll('[data-ln]').forEach(b=>b.onclick=()=>{const r=rows.find(x=>x.id===b.dataset.ln);if(r)mark(r)});
 const nx=box.querySelector('[data-lnext]');if(nx)nx.onclick=()=>{const r=rows.find(x=>!linkSeen()[key]?.[x.id]);if(!r)return toast('Ya avisaste a todos.');mark(r)};
 const cl=box.querySelector('[data-lclose]');if(cl)cl.onclick=()=>{box.innerHTML=''};
}
const LINK_HOW='Tu teléfono y tu PIN siguen siendo los mismos. Instálala otra vez (menú del navegador > Añadir a pantalla de inicio) y borra el icono viejo.';
const slash=u=>!u||/\/$/.test(u)||/[?#]/.test(u)?u:u+'/';
const linkMsgCli=(c,link)=>[`Hola ${firstName(callName(c))||c.name}, la app de ${db.s.name} cambió de dirección. Ábrela desde este enlace nuevo:`,slash(link),'',LINK_HOW].join('\n');
const sucPanelLink=(x,base)=>{const b=slash(String(base||'').replace(/[?#].*$/,''));return b?b+'?s='+encodeURIComponent(x.id):''};
const linkMsgSuc=(x,link,cli)=>[`Hola, la app de ${x.nombre} cambió de dirección. Ábrela desde este enlace nuevo:`,sucPanelLink(x,link),'',LINK_HOW,...(cli?['','A tus clientes pásales este enlace (al instalar la app saldrá con tu nombre y tu logo):',sucClientLink(x,cli)]:[])].join('\n');
const linkMsgGroup=p=>`📲 ${db.s.name}: la app cambió de dirección.\n\nClientes, ábranla desde aquí:\n${slash(p.link)}${p.sucLink?`\n\nSucursales:\n${slash(p.sucLink)}`:''}\n\nSu teléfono y su PIN siguen siendo los mismos. Instálenla otra vez (menú del navegador > Añadir a pantalla de inicio) y borren el icono viejo.`;
const webAddress=v=>{const a=String(v||'').trim().replace(/\/+$/,'');return a&&!/^https?:\/\//.test(a)?'https://'+a:a};
/* países: bandera + nombre (para la ficha y la lista de clientes) */
const PAISES_D=[['CU','Cuba'],['US','Estados Unidos'],['ES','España'],['MX','México'],['CA','Canadá'],['GY','Guyana'],['PA','Panamá'],['DO','República Dominicana'],['PR','Puerto Rico'],['VE','Venezuela'],['CO','Colombia'],['EC','Ecuador'],['PE','Perú'],['AR','Argentina'],['CL','Chile'],['BR','Brasil'],['UY','Uruguay'],['CR','Costa Rica'],['GT','Guatemala'],['HN','Honduras'],['SV','El Salvador'],['NI','Nicaragua'],['BZ','Belice'],['JM','Jamaica'],['BS','Bahamas'],['HT','Haití'],['TT','Trinidad y Tobago'],['FR','Francia'],['IT','Italia'],['DE','Alemania'],['GB','Reino Unido'],['PT','Portugal'],['NL','Países Bajos'],['BE','Bélgica'],['CH','Suiza'],['SE','Suecia'],['RU','Rusia'],['UA','Ucrania'],['CN','China'],['IN','India'],['JP','Japón'],['KR','Corea del Sur'],['AE','Emiratos Árabes'],['TR','Turquía'],['AU','Australia'],['ZA','Sudáfrica'],['XX','Otro país']];
const flagOf=c=>!c?'':c==='XX'?'🌐':String.fromCodePoint(...[...c].map(x=>127397+x.charCodeAt(0)));
const countryOf=c=>(c&&c.country)||'CU';
const portalPhone=p=>{const d=String(p||'').replace(/\D/g,'');return d.length===10&&d.startsWith('53')?d.slice(2):d};
const digest=t=>{let a=5381,b=52711;for(let i=0;i<t.length;i++){const c=t.charCodeAt(i);a=(a*33^c)>>>0;b=(b*31+c)>>>0}return a.toString(36)+b.toString(36)+t.length};
function randomText(n,abc){const out=[],max=256-256%abc.length;while(out.length<n)for(const x of crypto.getRandomValues(new Uint8Array(n)))if(x<max&&out.length<n)out.push(abc[x%abc.length]);return out.join('')}
function newPin(){let p;do p=randomText(6,'0123456789');while(/^(\d)\1{5}$/.test(p)||'01234567890'.includes(p)||'09876543210'.includes(p));return {pin:p,ver:Date.now()}}
/* lista de lo que sale del teléfono: solo lo que ya aparece en sus facturas */
const storeLbl=i=>i.store==='Otra'&&i.storeName?i.storeName:(i.store||'');
const byStoreOrder=items=>[...new Set(items.map(storeLbl))].flatMap(g=>items.filter(i=>storeLbl(i)===g));
function portalInvoice(i){
 const t=calc(i),rate=num(i.rate),ship=isShip(i);
 const lines=ship?[{texto:shipLabel(i),detalle:`${num(i.weight)} lb x ${usd(cents(i.priceLb))}`,...(wBreak(i).length?{desglose:wBreak(i)}:{}),importe:usd(t.sub)}]
  :byStoreOrder(i.items).map(x=>({texto:`${num(x.qty)} x ${x.desc}`,detalle:storeLbl(x),importe:usd(Math.round(num(x.qty)*cents(x.price)))}));
 const rows=[['Subtotal',usd(t.sub)]];
 if(t.disc)rows.push(['Descuento','-'+usd(t.disc)]);
 if(!ship)rows.push(['Taxes',usd(t.tax)]);
 if(t.ship)rows.push([ship?'Delivery':'Envío local',feeText(i)]);
 for(const f of t.fees)rows.push([f.label,usd(f.cents),'Por: '+f.detail]);
 const owes=t.due&&!i.cancelled;
 return {numero:i.number,fecha:i.date,estado:status(i),vence:i.dueDate||'',lineas:lines,cuentas:rows,total:usd(t.total),totalCup:rate?cupText(totalCup(i)):'',
  pagado:t.paid&&!i.cancelled?usd(t.paid):'',resta:usd(t.due),restaCup:owes&&rate?cupText(dueCup(i)):'',
  fondo:((i.payments||[]).find(x=>x.fundInfo)||{}).fundInfo||null,
  tasa:rate?`Tasa: 1 USD = ${rate} CUP.${owes&&db.s.rateNote?' '+db.s.rateNote:''}${i.cancelled?'':(i.payments||[]).length?' Tasa fijada al registrar tu primer pago.':(!i.rateFija&&db.s.rateFloat!==false)?' Puede cambiar hasta que pagues; al pagar queda fija.':''}`:'',nota:i.note||'',
  ...(ship&&(i.payMethods||[]).length?{aceptados:i.payMethods.filter(m=>PAYSEL.includes(m))}:{}),
  ...portalArts(i),
  ...(i.review?{revision:{ver:digest(JSON.stringify([lines,rows,usd(t.total)]))}}:{})};
}
const curVer=i=>{try{return portalInvoice(i).revision.ver}catch(e){return ''}};
function portalFund(id){
 const b=fundBal(id);
 return {hay:hasFund(id),usd:usd(Math.round(b.USD*100)),cup:cupText(b.CUP),texto:fundText(b),
  movs:db.fund.filter(f=>f.clientId===id).sort((x,y)=>y.date.localeCompare(x.date)).slice(0,15).map(f=>({fecha:f.date,texto:FUND_KIND[f.kind]||'Movimiento',monto:(f.amount>0?'+':'-')+fundAmt(f.cur,f.amount)}))};
}
/* ahorro VIP = (tarifa normal - tarifa cobrada) x libras, desde la fecha VIP */
function vipStats(c){
 let sav=0,lbs=0,n=0;
 for(const i of db.invoices){
  if(i.clientId!==c.id||!isShip(i)||i.cancelled||(c.vipSince&&i.date<c.vipSince))continue;
  const normal=num(db.s[i.method]),w=num(i.weight),pl=num(i.priceLb);
  lbs+=w;n++;
  if(normal>pl&&w)sav+=Math.round((normal-pl)*w*100);
 }
 return {sav,lbs:Math.round(lbs*100)/100,n};
}
function portalData(c){
 const mine=db.invoices.filter(i=>i.clientId===c.id);
 const newest=(a,b)=>b.date.localeCompare(a.date)||b.number.localeCompare(a.number);
 const orders=mine.filter(i=>!isShip(i)).sort(newest);
 const open=o=>!o.cancelled&&(stepOf(o)<7||calc(o).due||(shipOf(o)&&calc(shipOf(o)).due));
 let closed=0;
 const list=orders.filter(o=>open(o)||closed++<20).map(o=>{
  const e=shipOf(o),tr=o.order||{},n=days(o.date,tr.arrived);
  return {...(hasSurprise(o)?{sorpresa:true}:{}),...(o.via?{via:o.via}:{}),...((o.payMethods||[]).length?{metodos:o.payMethods}:{}),factura:portalInvoice(o),envio:e?portalInvoice(e):null,paso:stepOf(o),cancelado:!!o.cancelled,...(tr.comp?{comp:{monto:usd(Math.round(num(tr.comp.usd)*100)),estado:tr.comp.state}}:{}),rastreo:tr.tracking||'',detalle:tr.note||'',demora:n!==null&&n>=0?`Tu pedido demoró ${dayText(n)}.`:''};
 });
 /* envíos cuyo pedido ya no existe */
 for(const e of mine.filter(i=>isShip(i)&&!i.cancelled&&!orders.some(o=>o.id===i.orderId)).sort(newest))list.push({factura:null,envio:portalInvoice(e)});
 const owing=mine.filter(i=>!i.cancelled&&calc(i).due);
 const vs=c.vip?vipStats(c):null;
 return {nombre:firstName(callName(c))||callName(c),compras:purchases(c.id).n,fondo:portalFund(c.id),
  envios:SVC.filter(k=>parseFloat(db.s[k])>0),
  vip:vs?{nivel:c.socio?'Socio':c.vipPro?'Pro':'VIP',...(c.socio?{socio:String(db.s.socioPerks||'').split('\n').map(x=>x.trim()).filter(Boolean)}:{}),desde:c.vipSince||'',ahorro:usd(vs.sav),libras:vs.lbs+' lb',envios:vs.n,tarifas:['express','air','sea'].filter(k=>num(db.s[k])).map(k=>({k,nombre:SVC_NAME[k],normal:String(db.s[k]),tuya:String(ratePrice(c,k))})),...(c.socio?{modo:c.socioDesc?'descuento':'comision',comPct:REFP.comPct,comVence:REFP.comVence,comTotal:usd(Math.round(db.invoices.filter(i=>i.comision&&i.comision.to===c.id&&!i.comision.rev).reduce((a,i)=>a+i.comision.usd,0)*100))}:{}),ventajas:String(db.s.vipPerks||'').split('\n').map(x=>x.trim()).filter(Boolean)}:null,
  regalos:portalGifts(c.id).map(x=>({fecha:x.date,titulo:x.titulo,valor:x.valor,detalle:x.detalle,...(x.sorpresa?{sorpresa:true}:{})})),
  mensajes:(c.appMsgs||[]).slice(-10),
  ref:{activos:refActives(c),bonos:refBonos(c),nivel:refTier(c),bienvenida:!!(c.referredBy&&firstOrder(c)),compras:vipBuys(c),vipInvita:vipElig(c)!==''&&!c.vip,proInvita:['pro','socio'].includes(vipElig(c))&&!c.vipPro,socioInvita:vipElig(c)==='socio'&&!c.socio,hijos:refKids(c).length,amigos:refKids(c).map(k=>({n:firstName(callName(k)),c:paidInvs(k).length,a:refActive(k)})),socioVentajas:String(db.s.socioPerks||'').split('\n').map(x=>x.trim()).filter(Boolean),vipVentajas:String(db.s.vipPerks||'').split('\n').map(x=>x.trim()).filter(Boolean)},
  debe:usd(owing.reduce((a,i)=>a+calc(i).due,0)),debeCup:owing.length?cupText(owing.reduce((a,i)=>a+dueCup(i),0)):'',pedidos:list};
}
const provCfg=()=>{const p=portal();return {propias:Array.isArray(p.propias)?p.propias:['Holguín'],pronto:Array.isArray(p.pronto)?p.pronto:['La Habana']}};
/* tarifas por libra y tiempo promedio medido (solo con 3 o más envíos entregados; nada de la agencia sale de aquí) */
function envioInfo(){
 return ['express','air','sea'].map(k=>{
  if(!num(db.s[k]))return null;
  const ns=db.invoices.filter(i=>!isShip(i)&&!i.cancelled&&!isTestInv(i)&&(i.order||{}).service===k).map(i=>agTime(i)).filter(t=>t&&!t.open&&t.n>0).map(t=>t.n);
  return {k,nombre:SVC_NAME[k],precio:String(db.s[k]),dias:ns.length>=3?Math.round(ns.reduce((a,b)=>a+b,0)/ns.length):0};
 }).filter(Boolean);
}
const portalStore=()=>({tasaDueno:num(db.s.rate)||0,regAuto:db.s.regAuto!==false,transferPct:transferPct()||0,grupo:/^https:\/\/chat\.whatsapp\.com\/[A-Za-z0-9_-]{10,40}$/.test((db.s.groupLink||'').trim())?db.s.groupLink.trim():'',envios:envioInfo(),nombre:db.s.name,telefono:db.s.phone,correo:db.s.email||'',logo:db.s.logo,prov:provCfg(),cuentas:accountLines().map(a=>({metodo:a.m,info:a.info})),remesas:['Zelle','PayPal','Transferencia CUP (Transfermóvil)'].map(m=>({metodo:m.startsWith('Transferencia')?'Transferencia CUP':m,info:(db.accounts[m]||'').trim()})).filter(a=>a.info)});
const portalItem=c=>{const x=c.branch&&!c.portal?{id:c.id,telefono:portalPhone(c.phone),rama:true,datos:portalData(c)}:{id:c.id,telefono:portalPhone(c.phone),pinVer:c.portal.ver,datos:portalData(c)};return {x,hash:digest(JSON.stringify(x))}};
let syncTimer,syncing=false,syncAgain=false;
function syncSoon(ms=2500){clearTimeout(syncTimer);syncTimer=setTimeout(sync,ms)}
/* al eliminar la factura de un pedido que vino de una solicitud, esa solicitud se borra sola del cliente a las 24 h (si no la archiva) */
function reqClean(id){if(!id)return;db.reqClean=[...new Set([...(db.reqClean||[]),id])];save();flushReqClean()}
async function flushReqClean(){
 const l=db.reqClean||[];if(!l.length||!portal().server||!portal().key||navigator.onLine===false)return;
 const rest=[];for(const id of l){try{await reqCall('/api/dueno/solicitud-limpiar',{id})}catch(e){rest.push(id)}}
 if(rest.length!==l.length){db.reqClean=rest;save()}
}
async function sync(){
 const start=portal();
 if(!start.server||!start.key||navigator.onLine===false)return;
 flushReqClean();
 if(syncing){syncAgain=true;return}
 syncing=true;
 try{
  const active=db.clients.filter(c=>c.portal||(c.branch&&(db.invoices.some(i=>i.clientId===c.id)||start.sent[c.id])));
  const remove=Object.keys(start.sent).filter(id=>!active.some(c=>c.id===id));
  const store=portalStore(),storeHash=digest(JSON.stringify(store));
  const changed=active.map(c=>({c,...portalItem(c)})).filter(y=>start.sent[y.c.id]!==y.hash);
  if(remove.length||changed.length||start.store!==storeHash){
   const errors={};
   for(let n=0;n<changed.length||n===0;n+=5){
    const part=changed.slice(n,n+5),abort=new AbortController(),timer=setTimeout(()=>abort.abort(),30000);
    const body={clientes:part.map(y=>({...y.x,pin:y.c.portal?y.c.portal.pin:undefined}))};
    if(n===0){body.quitar=remove;if(start.store!==storeHash)body.tienda=store}
    let d;
    try{
     const r=await fetch(start.server+'/api/dueno/publicar',{method:'POST',signal:abort.signal,headers:{Authorization:'Bearer '+start.key},body:JSON.stringify(body)});
     d=await r.json();
     if(!r.ok||!d.ok)throw new Error(d.error||'El servidor no respondió bien.');
    }finally{clearTimeout(timer)}
    const now=portal();
    if(now.server!==start.server)return;
    if(n===0){remove.forEach(id=>delete now.sent[id]);now.store=storeHash}
    for(const y of part){
     const bad=d.errores.find(e=>e.id===y.c.id);
     if(bad)errors[y.c.id]=bad.error;
     else if(d.sinPin.includes(y.c.id)&&!y.c.branch){y.c.portal=newPin();errors[y.c.id]='tiene un PIN nuevo; envíaselo';syncAgain=true}
     else now.sent[y.c.id]=y.hash;
    }
    /* si el cliente ya puso su PIN, el inicial deja de guardarse */
    for(const c of db.clients)if(c.portal&&c.portal.pin&&d.pinPropio.includes(c.id))delete c.portal.pin;
    write(KEY,JSON.stringify(db));
    setPortal({sent:now.sent,store:now.store});
   }
   setPortal({errors,error:'',at:new Date().toLocaleString('es')});
  }else if(start.error)setPortal({error:''});
 }catch(e){
  setPortal({error:e.name==='AbortError'||e instanceof TypeError?'No hubo conexión con el servidor. Se intentará de nuevo.':e.message});
 }finally{
  syncing=false;
  portalStatus();
  if(syncAgain){syncAgain=false;syncSoon()}
 }
}
function statusText(){
 const p=portal();
 if(!p.server||!p.key)return 'Todavía no está configurada.';
 if(p.error)return p.error;
 const bad=Object.entries(p.errors||{}).filter(([id])=>findClient(id)).map(([id,e])=>`${client(id).name}: ${e}`);
 if(bad.length)return 'Revisa: '+bad.join('; ')+'.';
 return p.at?'Último envío: '+p.at:'Aún no se ha enviado nada.';
}
function portalStatus(){const e=$('#pstat');if(e)e.textContent=statusText()}
/* sección de la ficha del cliente */
function accessBox(c){
 const box=$('#acc');if(!box)return;
 const p=portal(),x=c.portal;
 if(c.branch){box.innerHTML='<p>Su acceso a la app lo da y lo cuida su sucursal.</p>';return}
 if(!p.server||!p.key){box.innerHTML='<p>Primero configura "App de clientes" en Ajustes.</p>';return}
 if(!x){
  box.innerHTML='<button class="wide" id="pon">Dar acceso a la app</button>';
  $('#pon').onclick=()=>{
   const tel=portalPhone(c.phone);
   if(tel.length<8)return toast('Escribe su teléfono completo y guarda la ficha.');
   if(db.clients.some(o=>o.id!==c.id&&o.portal&&portalPhone(o.phone)===tel))return toast('Otro cliente con acceso usa ese teléfono.');
   c.portal=newPin();save();accessBox(c);sync();
  };
  return;
 }
 box.innerHTML=`<div class="line">${x.pin?`<p style="margin-top:0">PIN para entrar</p><p class="code">${esc(x.pin)}</p><div class="actions"><button class="gold wide" id="pwa">Enviar acceso por WhatsApp</button></div>`:'<p style="margin-top:0">El cliente ya puso su propio PIN. Si lo olvidó, genera uno nuevo.</p>'}
 <p class="eq" id="pstat">${esc(statusText())}</p>
 <div class="actions"><button id="pnew">PIN nuevo</button><button class="del" id="poff">Quitar acceso</button></div></div>`;
 if($('#pwa'))$('#pwa').onclick=()=>openWa(c.phone,[`Hola ${firstName(callName(c))}, ya puedes ver tus pedidos en ${db.s.name}:`,...(p.link?[p.link]:[]),'',`Teléfono: ${portalPhone(c.phone)}`,`PIN: ${x.pin}`,'','Al entrar, pon tu propio PIN.'].join('\n'));
 $('#pnew').onclick=e=>sure(e.target,()=>{c.portal=newPin();save();accessBox(c);sync()});
 $('#poff').onclick=e=>sure(e.target,()=>{delete c.portal;save();accessBox(c);sync()});
}
function portalSettings(){
 const p=portal();
 const box=$('#port');
 box.innerHTML=`<label for="psv">Dirección del servidor (Cloudflare)</label><input id="psv" type="url" placeholder="https://scandell-clientes.tu-nombre.workers.dev" value="${esc(p.server)}">
 <label for="pln">Enlace de la app para tus clientes</label><input id="pln" type="url" placeholder="https://scandell2001.github.io/Clientes/" value="${esc(p.link)}">
 <label for="pky">Clave secreta (la misma que pondrás en Cloudflare)</label><input id="pky" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(p.key)}">
 <div class="actions"><button id="pgen">Crear clave</button><button id="pcopy">Copiar clave</button><button class="pri wide" id="psave">Guardar y enviar</button><button class="wide" id="pall">Enviar todo de nuevo</button></div>
 <p class="eq" id="pstat">${esc(statusText())}</p>
 <h4 style="margin:18px 0 4px">Registro de clientes nuevos</h4>
 <label class="chk"><input type="checkbox" id="rauto" ${db.s.regAuto!==false?'checked':''}> Dejar que se registren solos y entren de una vez (recomendado)</label>
 <p class="muted">Si lo quitas, cada registro espera tu aprobación (o la de la sucursal) antes de poder entrar. Los que se registran solos salen en tu lista con la etiqueta «Nuevo» por 3 días.</p>
 <h4 style="margin:18px 0 4px">Avisar del enlace nuevo</h4>
 <p class="muted">Si el enlace de la app cambió, avisa a cada cliente con un toque: se abre WhatsApp con el mensaje listo y quedan marcados los que ya avisaste.</p>
 <div class="actions"><button class="wide" id="lnc">Ver mis clientes con la app</button><button class="wide" id="lng">Copiar mensaje para el grupo</button></div><div id="lncl"></div>`;
 const store=()=>{
  const server=webAddress($('#psv').value),changed=server!==portal().server;
  setPortal({server,link:webAddress($('#pln').value),key:$('#pky').value.trim(),error:'',...(changed?{sent:{},store:'',errors:{},at:''}:{})});
 };
 $('#pgen').onclick=e=>{const make=()=>{$('#pky').value=randomText(32,'abcdefghjkmnpqrstuvwxyz23456789');store();portalStatus();toast('Clave creada. Cópiala y ponla en Cloudflare.')};$('#pky').value?sure(e.target,make):make()};
 $('#pcopy').onclick=()=>navigator.clipboard.writeText($('#pky').value).then(()=>toast('Clave copiada.')).catch(()=>{$('#pky').select();toast('Mantén el dedo sobre la clave para copiarla.')});
 $('#rauto').onchange=()=>{db.s.regAuto=$('#rauto').checked;save();syncSoon(300)};
 $('#psave').onclick=async()=>{store();portalStatus();await sync();toast(statusText())};
 $('#pall').onclick=async()=>{store();setPortal({sent:Object.fromEntries(Object.keys(portal().sent).map(k=>[k,''])),store:''});await sync();toast(statusText())};
 $('#lnc').onclick=()=>{const link=webAddress($('#pln').value)||portal().link;if(!link)return toast('Primero escribe el enlace de la app para tus clientes.');store();linkList($('#lncl'),db.clients.filter(c=>c.portal&&!c.branch).map(c=>({id:c.id,name:c.name,phone:c.phone,text:linkMsgCli(c,link)})),'cli|'+link)};
 $('#lng').onclick=()=>{store();const q=portal();if(!q.link)return toast('Primero escribe el enlace de la app para tus clientes.');copyTxt(linkMsgGroup(q),'Mensaje copiado.')};
}
function fundBox(id){
 const b=fundBal(id),hist=db.fund.filter(f=>f.clientId===id).sort((x,y)=>y.date.localeCompare(x.date)).slice(0,12);
 return `<div class="totals"><div class="tot main"><span>Fondo en USD</span><b>${usd(Math.round(b.USD*100))}</b></div><div class="tot main"><span>Fondo en CUP</span><b>${cupText(b.CUP)}</b></div></div>
 <div class="line" style="margin-top:12px"><b>Recibir dinero para su fondo</b><div class="row"><div><label for="fdw">Entra en</label><select id="fdw">${walletOptions('Efectivo USD')}</select></div><div><label for="fda" id="fdl">Monto (USD)</label><input id="fda" inputmode="decimal"></div></div><div class="actions"><button class="pri wide" id="fdok">Guardar depósito</button></div></div>
 ${b.USD>0||b.CUP>0?`<div class="line"><b>Devolver o retirar del fondo</b><div class="row"><div><label for="frc">Moneda</label><select id="frc">${b.USD>0?'<option>USD</option>':''}${b.CUP>0?'<option>CUP</option>':''}</select></div><div><label for="fra">Monto (vacío = todo)</label><input id="fra" inputmode="decimal"></div></div><label for="frw">Sale de</label><select id="frw"></select><div class="actions"><button class="wide" id="frok">Devolver</button></div></div>`:''}
 ${hist.map(f=>`<div class="item"><div>${FUND_KIND[f.kind]||'Movimiento'}<small>${fdate(f.date)}${f.note?' '+esc(f.note):''}</small></div><div class="r">${f.amount>0?'+':'-'}${fundAmt(f.cur,f.amount)}</div></div>`).join('')}`;
}
function bindFund(id,c){
 $('#fdw').onchange=()=>$('#fdl').textContent=`Monto (${inCup($('#fdw').value)?'CUP':'USD'})`;
 $('#fdok').onclick=()=>{
  const w=$('#fdw').value,a=inCup(w)?cupNum($('#fda').value):num($('#fda').value);
  if(!a)return toast('Escribe el monto.');
  const mid=uid();
  db.moves.push({id:mid,type:'fondo',account:w,amount:a,date:today(),note:c.name});
  db.fund.push({id:uid(),moveId:mid,clientId:id,cur:inCup(w)?'CUP':'USD',amount:a,kind:'deposito',date:today(),note:w});
  if(save()){render();toast('Depósito guardado. Ya cuenta en la Caja.')}
 };
 if($('#frok')){
  const fill=()=>{const cur=$('#frc').value;$('#frw').innerHTML=walletOptions('',WALLETS.filter(w=>inCup(w)===(cur==='CUP')))};
  fill();$('#frc').onchange=fill;
  $('#frok').onclick=e=>{
   const cur=$('#frc').value,have=fundBal(id)[cur],w=$('#frw').value,raw=$('#fra').value.trim();
   const a=raw?(cur==='CUP'?cupNum(raw):num(raw)):have;
   if(!a||a>have)return toast('Ese monto es mayor que el fondo.');
   sure(e.target,()=>{
    const mid=uid();
    db.fund.push({id:uid(),moveId:mid,clientId:id,cur,amount:-a,kind:'devolucion',date:today(),note:w});
    db.moves.push({id:mid,type:'devolucion',account:w,amount:-a,date:today(),note:c.name});
    save();render();
   });
  };
 }
}
let backTo=['clients'];
let cliOpen=['sec-hist'];
const dt=(id,title,body,open)=>`<details id="${id}" data-c="${id}"${open||cliOpen.includes(id)?' open':''}><summary>${title}</summary>${body}</details>`;
V.client=id=>{
 if(id&&!db.clients.some(x=>x.id===id))return swap('clients');
 const c=db.clients.find(c=>c.id===id)||{name:'',phone:'',address:'',email:''};
 const p=id?purchases(id):null;
 app.innerHTML=`<h2>${id?'Ficha del cliente':'Nuevo cliente'}</h2>
 ${id?`<p class="cname">${esc(c.name)}${c.nick?` <small>(${esc(c.nick)})</small>`:''}${isNewC(c)?' <span class="chip Pagada">Nuevo</span>':''}</p>`:''}
 ${id&&c.origin?`<p class="muted">Se registró ${esc(ORIG_TXT[c.origin]||'en la app')}${c.alta?' el '+fdate(c.alta.slice(0,10)):''}${c.referredBy&&client(c.referredBy)?'. Lo invitó '+esc(callName(client(c.referredBy))):''}.</p>`:''}
 ${c.branch?`<p class="note">Cliente de <b>${esc(c.branch.name||'una sucursal')}</b>. Su nombre, teléfono y acceso los maneja la sucursal; aquí solo ves sus pedidos y facturas.${c.branch.gone?' <b>La sucursal ya lo eliminó.</b> Puedes eliminarlo aquí también o quedártelo como cliente tuyo.</p><button type="button" class="wide" id="rcl">Quedármelo como cliente mío (pasarlo a mi app)</button><p class="note" style="margin:0">':' Si lo eliminas, la sucursal recibe un aviso con tu motivo.'}</p>`:''}
 ${p?`<div class="totals"><button class="tot main" data-to="sec-hist"><span>Ha comprado</span><b>${times(p.n)}</b><small>${p.last?'Última: '+fdate(p.last):'Todavía ninguna'}</small></button><button class="tot" data-to="sec-hist"><span>Total comprado</span><b>${usd(p.total)}</b><small>${p.due?'Debe '+usd(p.due):'Sin deudas'}</small></button><button class="tot" data-to="sec-fondo"><span>Fondo</span><b>${fundLine(fundBal(id))}</b><small>ver fondo</small></button><button class="tot" data-to="sec-regalos"><span>Ganancia real con este cliente</span><b>${signed(p.profit)}</b><small>ya restados sus regalos</small></button></div>`:''}
 ${id&&c.phone?`<h3>Contactar</h3><div class="actions"><button id="kcall">Llamar</button><button id="ksms">SMS</button><button id="kwa">WhatsApp</button>${c.email?'<button id="kmail">Correo</button>':''}</div>`:''}
 ${dt('sec-datos','Datos del cliente',`
 <label for="n">Nombre</label><input id="n" value="${esc(c.name)}" ${c.branch?'readonly':''}>
 <label for="nk">Apodo (opcional)</label><input id="nk" value="${esc(c.nick)}">
 <label><input type="checkbox" id="nu" ${c.useNick?'checked':''}>Usar el apodo en facturas nuevas, mensajes y su app</label>
 ${c.branch&&c.lang?`<p class="muted" style="margin:0 0 8px">🌐 Idioma de su app: <b>${c.lang==='en'?'English':'Español'}</b></p>`:''}
 <label for="pais">País ${flagOf(countryOf(c))}</label><select id="pais">${PAISES_D.map(x=>`<option value="${x[0]}" ${x[0]===countryOf(c)?'selected':''}>${flagOf(x[0])} ${esc(x[1])}</option>`).join('')}</select>
 <label for="p">Teléfono</label><input id="p" type="tel" value="${esc(c.phone)}" ${c.branch?'readonly':''}>
 <label for="a">Dirección</label><textarea id="a" rows="2">${esc(c.address)}</textarea>
 <label for="e">Correo electrónico</label><input id="e" type="email" value="${esc(c.email)}">
 <label>Cumpleaños (opcional)</label>${bdPicker(c.birthday)}
 <label><input type="checkbox" id="vip" ${c.vip?'checked':''}>Cliente VIP (tarifa especial por libra)</label>
 <div id="vipbox"><label><input type="checkbox" id="vsoc" ${c.socio?'checked':''}>Socio (honorario: 15 compras y 15 amigos activos)</label><label><input type="checkbox" id="sdesc" ${c.socioDesc?'checked':''}>Este Socio usa el descuento por amigos activos en vez de la comisión del ${REFP.comPct}% (lo elige él en su app; aquí puedes cambiarlo)</label><label><input type="checkbox" id="vpro" ${c.vipPro?'checked':''}>Nivel VIP Pro (tarifa Pro de Ajustes)</label><p class="muted" style="margin:6px 0 0">Tarifa VIP por libra (USD). Vacío = la VIP de Ajustes o la normal.</p><div class="row"><div><label for="ve">Express</label><input id="ve" inputmode="decimal" placeholder="${esc(db.s.vipExpress||db.s.express)}" value="${esc(c.expressPrice)}"></div><div><label for="va">Carga</label><input id="va" inputmode="decimal" placeholder="${esc(db.s.vipAir||db.s.air)}" value="${esc(c.airPrice)}"></div><div><label for="vs">Marítimo</label><input id="vs" inputmode="decimal" placeholder="${esc(db.s.vipSea||db.s.sea)}" value="${esc(c.seaPrice)}"></div></div><label for="vd">VIP desde</label><input id="vd" type="date" value="${esc(c.vipSince||today())}"></div>
`,!id)}
 <div class="actions"><button id="back">Volver</button><button class="pri" id="ok">Guardar cliente</button>${id?'<button class="del wide" id="rm">Eliminar cliente</button>':''}</div><div id="rmcl"></div>
 ${p?dt('sec-fondo','Fondo',fundBox(id)):''}
 ${p?dt('sec-app','App de clientes','<div id="acc"></div>'):''}
 ${p&&p.n?'<div class="actions"><button class="gold wide" id="sumc">Resumen para el cliente</button></div>':''}
 ${p?dt('sec-regalos','Regalos y premios',`
 ${p.gifts.map(x=>`<div class="item"><div>${esc(x.type)}<small>${fdate(x.date)} ${esc(x.desc)}${x.show?' · el cliente lo ve':''}</small></div><div class="r">${usd(x.usdCents)} ${x.type==='Otro gasto'?'':`<button data-tgx="${esc(x.id)}" style="font-size:12px;padding:6px 9px">${x.show?'Ocultar':'Mostrar'}</button> `}<button class="del" data-rmx="${esc(x.id)}" aria-label="Quitar regalo">✕</button></div></div>`).join('')||'<p class="empty">Todavía ninguno.</p>'}
 <h4 style="margin:14px 0 4px">Regalos del fondo de regalos</h4>
 ${giftSection(id)}
 <h4 style="margin:14px 0 4px">Gastos y otros regalos</h4>
 ${expenseForm()}`):''}
 ${p&&p.n?dt('sec-hist','Historial de compras',`${p.list.map(i=>`<button class="item" data-inv="${esc(i.id)}"><div>${esc(i.number)}<small>${fdate(i.date)}${shipOf(i)?', envío '+esc(shipOf(i).number):''}</small></div><div class="r">${usd(calc(i).total)}<br>${chip(status(i))}</div></button>`).join('')}`):''}`;
 app.querySelectorAll('[data-inv]').forEach(b=>b.onclick=()=>go('inv',b.dataset.inv));
 if(id){bindExpenses(id);bindGiftSection(id);accessBox(c)}
 if($('#kcall')){
  const n='+'+waPhone(c.phone),hi=`Hola ${callName(c)}, te escribimos de ${db.s.name}.`;
  $('#kcall').onclick=()=>{location.href='tel:'+n};
  $('#ksms').onclick=()=>{location.href='sms:'+n+'?body='+encodeURIComponent(hi)};
  $('#kwa').onclick=()=>openWa(c.phone,hi);
  if($('#kmail'))$('#kmail').onclick=()=>{location.href='mailto:'+c.email+'?subject='+encodeURIComponent(db.s.name)+'&body='+encodeURIComponent(hi)};
 }
 if($('#sumc'))$('#sumc').onclick=()=>go('summary',id);
 if(p)bindFund(id,c);
 app.querySelectorAll('[data-to]').forEach(b=>b.onclick=()=>{const t=$('#'+b.dataset.to);if(t){if(t.tagName==='DETAILS')t.open=true;t.scrollIntoView({behavior:'smooth'})}});
 app.querySelectorAll('details[data-c]').forEach(d=>d.ontoggle=()=>{const k=d.dataset.c;cliOpen=cliOpen.filter(x=>x!==k);if(d.open)cliOpen.push(k)});
 $('#vipbox').hidden=!c.vip;
 $('#vip').onchange=e=>$('#vipbox').hidden=!e.target.checked;
 $('#back').onclick=back;
 $('#ok').onclick=()=>{
  const bd=bdRead();if(bd===null)return toast('Revisa el cumpleaños: elige día y mes, y el año con 4 números.');
  const data={...c,...(c.portal?{portal:c.portal}:{}),...(c.branch?{branch:c.branch}:{}),id:id||uid(),name:$('#n').value.trim(),nick:$('#nk').value.trim(),useNick:$('#nu').checked&&!!$('#nk').value.trim(),phone:$('#p').value.trim(),country:$('#pais').value,address:$('#a').value.trim(),email:$('#e').value.trim(),vip:$('#vip').checked,vipPro:$('#vip').checked&&($('#vpro').checked||$('#vsoc').checked),socio:$('#vip').checked&&$('#vsoc').checked,socioDesc:$('#vip').checked&&$('#vsoc').checked&&!!($('#sdesc')&&$('#sdesc').checked),vipSince:$('#vip').checked?($('#vd').value||today()):'',expressPrice:$('#ve').value.trim(),airPrice:$('#va').value.trim(),seaPrice:$('#vs').value.trim(),birthday:bd};
  if(!data.name)return toast('Escribe el nombre.');
  const i=db.clients.findIndex(x=>x.id===data.id);
  i<0?db.clients.push(data):db.clients[i]=data;
  if(save()){if(backTo[0]==='edit'&&draft)draft.clientId=data.id;if(bd!==(c.birthday||'')&&portal().server&&portal().key)reqCall('/api/dueno/cumple',{id:data.id,cumple:bd}).catch(()=>{});back()}
 };
 if(id&&$('#rcl'))$('#rcl').onclick=e=>sure(e.target,()=>{const k=db.clients.find(x=>x.id===id);if(!k||!k.branch)return;k.fromBranch=k.branch.name||'';k.branch=null;if(save()){toast('Ahora es cliente tuyo. Dale acceso a la app desde su ficha.');go('client',id)}});
 if(id&&$('#rm'))$('#rm').onclick=e=>{
  const invs=db.invoices.filter(i=>i.clientId===id),exps=db.expenses.filter(x=>x.clientId===id),fnd=db.fund.filter(f=>f.clientId===id);
  const br=!!(c.branch&&!c.branch.gone);
  const motivoBox=br?`<label for="rmm">Motivo (la sucursal lo recibe en un aviso)</label><textarea id="rmm" maxlength="200" rows="2" placeholder="Ej.: pidió que lo borraran, datos duplicados…"></textarea>`:'';
  /* si es cliente de una sucursal viva, primero se avisa al servidor (borra y notifica); si falla, no se borra nada */
  const gate=async keep=>{
   if(br){
    const m=(($('#rmm')||{}).value||'').trim();
    if(!m){toast('Escribe el motivo: la sucursal lo recibirá.');return}
    try{await reqCall('/api/dueno/cliente-sucursal/borrar',{id,motivo:m})}catch(err){toast((err&&err.message)||'No se pudo borrar en el servidor. Revisa tu internet.');return}
   }
   finish(keep);
  };
  const finish=keep=>{
   const effs=ledger().filter(x=>invs.includes(x.src.inv)||invs.includes(x.src.o)||exps.includes(x.src.o));
   if(keep)for(const x of effs)db.moves.push({id:uid(),type:x.amount>0?'cobro':'gasto',account:x.account,amount:x.amount,date:x.date,note:`${x.label} · ${x.detail} · cliente eliminado`});
   for(const i of invs)unlinkPays(i.payments||[],keep?{keepMoves:true,keepFund:true}:{});
   const mv=new Set(fnd.map(f=>f.moveId).filter(Boolean));
   if(!keep)db.moves=db.moves.filter(m=>!mv.has(m.id));
   db.invoices=db.invoices.filter(i=>i.clientId!==id);
   db.expenses=db.expenses.filter(x=>x.clientId!==id);
   db.fund=db.fund.filter(f=>f.clientId!==id);
   db.clients=db.clients.filter(x=>x.id!==id);
   save();swap('clients');
  };
  if(!invs.length&&!exps.length&&!fnd.length){
   if(!br)return sure(e.target,()=>finish(true));
   $('#rmcl').innerHTML=`<div class="line"><b>Eliminar a este cliente de la sucursal</b>${motivoBox}<div class="actions"><button class="del wide" id="cln">Eliminar cliente</button><button class="wide" id="clc">Cancelar</button></div></div>`;
   $('#clc').onclick=()=>$('#rmcl').innerHTML='';$('#cln').onclick=ev=>sure(ev.target,()=>gate(true));return;
  }
  const parts=[invs.length&&`${invs.length} factura${invs.length>1?'s':''}`,exps.length&&`${exps.length} gasto${exps.length>1?'s':''} o regalo${exps.length>1?'s':''}`,fnd.length&&`${fnd.length} movimiento${fnd.length>1?'s':''} de fondo`].filter(Boolean).join(', ');
  const bal=fundBal(id),owes=fundLine(bal)!=='0.00 USD'?`<p class="note">Tiene ${esc(fundLine(bal))} en el fondo. Se borra con el cliente.</p>`:'';
  $('#rmcl').innerHTML=`<div class="line"><b>Este cliente tiene datos</b><p>${esc(parts)}. También se eliminan con él.${''}</p>${owes}${motivoBox}
   <div class="actions"><button class="del wide" id="cly">Eliminar todo y sus movimientos de la Caja (la Caja cambia)</button><button class="wide" id="cln">Eliminar todo y dejar ese dinero en la Caja</button><button class="wide" id="clc">Cancelar</button></div></div>`;
  $('#rmcl').scrollIntoView({block:'center'});
  $('#clc').onclick=()=>$('#rmcl').innerHTML='';
  $('#cln').onclick=ev=>sure(ev.target,()=>gate(true));
  $('#cly').onclick=ev=>sure(ev.target,()=>gate(false));
 };
};

const walletOptions=(sel,list=WALLETS)=>list.map(w=>`<option ${w===sel?'selected':''}>${w}</option>`).join('');
/* ---- Regalos con el fondo: nombre para el cliente, sorpresa y pedido al que van ---- */
let giftAsk=null;
function clientFund(cid){
 const pct=giftFund().pct;let prof=0;
 for(const i of db.invoices){if(i.clientId!==cid||i.cancelled)continue;const m=money(i);if(m.known&&m.real)prof+=m.profit}
 const fondo=Math.max(0,Math.round(Math.max(0,prof)*pct/100));
 const out=(db.giftw||[]).filter(x=>x.clientId===cid&&!x.void).reduce((a,x)=>a+x.cents,0);
 return {pct,fondo,out,left:Math.max(0,fondo-out)};
}
function hasSurprise(o){
 const ids=[o.id];const e=shipOf(o);if(e)ids.push(e.id);
 return (db.giftw||[]).some(x=>!x.void&&x.surprise&&x.invoiceId&&ids.includes(x.invoiceId));
}
function portalGifts(cid){
 const a=db.expenses.filter(x=>x.clientId===cid&&x.show).map(x=>({date:x.date,name:x.giftName||x.type,val:x.giftValue?usd(cents(x.giftValue)):'',msg:x.giftNote||'',sur:!!x.surprise,inv:''}));
 const b=(db.giftw||[]).filter(x=>x.clientId===cid&&!x.void).map(x=>({date:x.date,name:x.name,val:'',msg:x.msg||'',sur:!!x.surprise,inv:x.invoiceId}));
 return [...a,...b].sort((p,q)=>q.date.localeCompare(p.date)).slice(0,30).map(x=>{
  if(!x.sur)return {date:x.date,titulo:x.name,valor:x.val,detalle:x.msg};
  const iv=x.inv&&db.invoices.find(i=>i.id===x.inv),o=iv&&(isShip(iv)?db.invoices.find(i=>i.id===iv.orderId)||iv:iv);
  return {date:x.date,titulo:'🎁 Sorpresa',valor:'',detalle:o?'Va junto a tu pedido '+o.number+'. ¡Es una sorpresa!':'Te preparamos una sorpresa. ¡Pronto la verás!',sorpresa:true};
 });
}
function giftForm(cid,invId){
 const cf=clientFund(cid),c=findClient(cid);
 const invs=db.invoices.filter(i=>i.clientId===cid&&!i.cancelled&&!isShip(i)).slice().reverse().slice(0,15);
 return `<div class="card" id="gfm"><b>🎁 Regalo para ${esc(c?c.name:'el cliente')}</b>
 <small>Fondo de este cliente: ${esc(String(cf.pct))}% de la ganancia que ya cobraste de él. Disponible: <b>${usd(cf.left)}</b> (reservado ${usd(cf.fondo)}, regalado ${usd(cf.out)}).${cf.pct?'':' Primero pon el porcentaje en Ganancias → Fondo de regalos.'}</small>
 <label for="gn">Nombre que verá el cliente</label><input id="gn" maxlength="60" placeholder="Ej.: Detalle de agradecimiento">
 <label for="gc">Lo que cuesta (USD)</label><input id="gc" inputmode="decimal" placeholder="0.00">
 ${invId?'':`<label for="gi">Va junto al pedido</label><select id="gi"><option value="">Ninguno</option>${invs.map(i=>`<option value="${esc(i.id)}">${esc(i.number)} · ${fdate(i.date)}</option>`).join('')}</select>`}
 <label class="chk"><input type="checkbox" id="gs"> Es una sorpresa: el cliente solo verá que va una sorpresa con su pedido</label>
 <label for="gt">Mensaje para el cliente (opcional)</label><textarea id="gt" rows="2" maxlength="200"></textarea>
 <div class="actions"><button class="pri" id="gok">Añadir regalo</button>${invId?'<button id="gno">Ahora no</button>':''}</div></div>`;
}
function bindGiftForm(cid,invId,done){
 const ok=$('#gok');if(!ok)return;
 ok.onclick=()=>{
  const name=$('#gn').value.trim(),c=cents($('#gc').value),cf=clientFund(cid),gl=giftFund().left,inv=invId||($('#gi')&&$('#gi').value)||'';
  if(!name)return toast('Escribe el nombre del regalo.');
  if(c>cf.left)return toast('El fondo de este cliente solo tiene '+usd(cf.left)+'.');
  if(c>gl)return toast('El fondo general solo tiene '+usd(gl)+'.');
  (db.giftw=db.giftw||[]).push({id:uid(),cents:c,note:name,name,clientId:cid,invoiceId:inv,surprise:$('#gs').checked,msg:$('#gt').value.trim(),date:today()});
  if(save()){toast('Regalo añadido.');done()}
 };
 if($('#gno'))$('#gno').onclick=done;
}
function giftSection(cid){
 const list=(db.giftw||[]).filter(x=>x.clientId===cid).slice().reverse();
 return `${list.map(x=>{const iv=x.invoiceId&&db.invoices.find(i=>i.id===x.invoiceId);return `<div class="item"><div>${esc(x.name)}<small>${fdate(x.date)}${iv?' · pedido '+esc(iv.number):''}${x.surprise?' · 🎁 sorpresa (el cliente no ve el nombre)':' · el cliente lo ve'}${x.void?' · anulado':''}</small></div><div class="r">${x.void?'<s>'+usd(x.cents)+'</s>':usd(x.cents)} ${x.void?'':`${x.surprise?`<button data-gwr="${esc(x.id)}" style="font-size:12px;padding:6px 9px">Revelar</button> `:''}<button class="del" data-gwx="${esc(x.id)}" aria-label="Anular regalo">Anular</button>`}</div></div>`}).join('')}
 ${giftForm(cid,'')}`;
}
function bindGiftSection(cid){
 bindGiftForm(cid,'',render);
 app.querySelectorAll('[data-gwr]').forEach(b=>b.onclick=()=>{const x=(db.giftw||[]).find(y=>y.id===b.dataset.gwr);if(x){x.surprise=false;save();render()}});
 app.querySelectorAll('[data-gwx]').forEach(b=>b.onclick=()=>sure(b,()=>{const x=(db.giftw||[]).find(y=>y.id===b.dataset.gwx);if(x){x.void=true;save();render()}}));
}
function expenseForm(){
 return `<div class="line"><div class="row"><div><label for="xt">Tipo</label><select id="xt">${GIFTS.map(g=>`<option>${g}</option>`).join('')}</select></div><div><label for="xw">Pagado con</label><select id="xw">${walletOptions('Efectivo CUP')}</select></div></div>
 <div class="row"><div><label for="xa" id="xal">Costo (CUP)</label><input id="xa" inputmode="decimal"></div><div id="xrbox"><label for="xr">Tasa CUP por USD</label><input id="xr" inputmode="decimal"></div></div>
 <div class="row"><div><label for="xd">Detalle (opcional, privado)</label><input id="xd"></div><div><label for="xf">Fecha</label><input id="xf" type="date" value="${today()}"></div></div>
 <div id="xsw"><label><input type="checkbox" id="xs">Mostrar al cliente como regalo</label>
 <div id="xsbox" hidden><label for="xgn">Nombre que verá el cliente (opcional)</label><input id="xgn" maxlength="60" placeholder="Si lo dejas vacío, usa el tipo"><label class="chk"><input type="checkbox" id="xsu"> Es una sorpresa (no se ve el nombre)</label><div class="row"><div><label for="xv">Valor simbólico (USD)</label><input id="xv" inputmode="decimal" placeholder="Opcional"></div></div><label for="xn">Detalles que verá el cliente</label><textarea id="xn" rows="2" placeholder="Ej: Por tu compra número 10. ¡Gracias!"></textarea></div></div>
 <div class="actions"><button class="wide" id="xok">Registrar gasto</button></div></div>`;
}
function bindExpenses(clientId){
 $('#xs').onchange=()=>$('#xsbox').hidden=!$('#xs').checked;
 $('#xt').onchange=()=>{$('#xsw').hidden=$('#xt').value==='Otro gasto'};
 $('#xw').onchange=()=>{const c=inCup($('#xw').value);$('#xal').textContent=`Costo (${c?'CUP':'USD'})`;$('#xrbox').hidden=!c};
 $('#xok').onclick=()=>{
  const account=$('#xw').value,c=inCup(account),amount=c?cupNum($('#xa').value):num($('#xa').value),rate=num($('#xr').value);
  if(!amount)return toast('Escribe cuánto te costó.');
  if(c&&!rate)return toast('Escribe la tasa de este gasto.');
  db.expenses.push({id:uid(),clientId,type:$('#xt').value,desc:$('#xd').value.trim(),account,amount,rate:c?rate:undefined,usdCents:Math.round(amount/(c?rate:1)*100),date:$('#xf').value||today(),...($('#xs').checked&&$('#xt').value!=='Otro gasto'?{show:true,giftValue:$('#xv').value.trim(),giftNote:$('#xn').value.trim(),giftName:$('#xgn').value.trim(),surprise:$('#xsu').checked}:{})});
  if(save())render();
 };
 app.querySelectorAll('[data-rmx]').forEach(b=>b.onclick=()=>sure(b,()=>{db.expenses=db.expenses.filter(x=>x.id!==b.dataset.rmx);save();render()}));
 app.querySelectorAll('[data-tgx]').forEach(b=>b.onclick=()=>{const x=db.expenses.find(y=>y.id===b.dataset.tgx);if(x){x.show=!x.show;save();render()}});
}

/* la Caja: entradas y salidas de cada lugar donde hay dinero, en su moneda */
function ledger(){
 const out=[],testPay=new Set();
 const add=(account,amount,date,label,detail,src)=>{if(amount&&WALLETS.includes(account)){const key=src.k+':'+src.o.id+':'+account;out.push({account,amount,date:String(date||''),label,detail,src,key,archived:!!db.arch[key]})}};
 for(const i of db.invoices){
  if(isTestInv(i)){(i.payments||[]).forEach(p=>{if(p.id)testPay.add(p.id)});continue}
  (i.payments||[]).forEach((p,n)=>{
   if(p.noCaja)return;
   const w=walletOf(p.method);
   add(w,p.got??(inCup(w)?p.amount??p.usdCents/100*num(i.rate):p.usdCents/100),p.date,'Cobro '+i.number,cli(i).name,{k:'pay',o:{id:p.id||(i.id+'.'+n)},inv:i,p});
  });
  if(i.cancelled||!money(i).real)continue;
  if(!isShip(i)){
   if(!db.buys.some(b=>b.orderIds.includes(i.id)))add(i.costAccount||'Zelle',-num(i.costStore),paidOn(i),'Tienda '+i.number,cli(i).name,{k:'cost',o:i});
  }else if(i.delivery){
   const o=orderOf(i);
   if(o&&stepOf(o)===7)add('Efectivo CUP',-(i.deliveryCostCup!==undefined?cupNum(i.deliveryCostCup):num(i.deliveryCost)*num(i.rate)),i.date,'Mensajero '+i.number,cli(i).name,{k:'courier',o:i});
  }
 }
 for(const b of db.buys)add(b.account||'Zelle',-b.usdCents/100,b.date,'Compra en '+b.store,b.note,{k:'buy',o:b});
 for(const l of db.lots)add(l.account||'Zelle',-l.usdCents/100,l.date,'Pago a la agencia',l.note,{k:'lot',o:l});
 for(const x of db.expenses)if(x.account)add(x.account,-x.amount,x.date,x.type,x.desc,{k:'exp',o:x});
 const cg=cargoGains();
 for(const m of db.moves){
  if(m.payId&&testPay.has(m.payId))continue;
  const src={k:'move',o:m};
  if(m.type==='cambio'){const g=cg.get(m.id),gt=g?`Ganancia del cargo: ${g.cents<0?'-':'+'}${usd(Math.abs(g.cents))}`:'';add(m.from,-m.out,m.date,'Cambio a '+m.to,[m.note,gt].filter(Boolean).join(' · '),src);add(m.to,m.in,m.date,'Cambio desde '+m.from,m.note,src)}
  else add(m.account,m.amount,m.date,{retiro:'Retiro personal',ajuste:'Ajuste de saldo',vuelto:'Vuelto',devolucion:'Devolución de fondo',fondo:'Fondo de cliente',ingreso:'Ingreso externo',cobro:'Cobro anterior',gasto:'Gasto anterior'}[m.type],m.note,src);
 }
 return out;
}
/* editor de un movimiento: cambia el registro del que sale */
function movementEditor(x){
 const {k,o,inv,p}=x.src;
 const field=(id,label,value,type='text')=>`<div><label for="${id}">${label}</label><input id="${id}" type="${type}" ${type==='text'&&id!=='en'?'inputmode="decimal"':''} value="${esc(value)}"></div>`;
 const place=(id,label,value,list=WALLETS)=>`<div><label for="${id}">${label}</label><select id="${id}">${walletOptions(value,list)}</select></div>`;
 const same=w=>WALLETS.filter(z=>inCup(z)===inCup(w));
 let body='',can=false,open=null;
 if(k==='pay'){
  body=place('ew','Dónde entró',x.account,same(x.account).filter(w=>METHODS.some(m=>walletOf(m)===w)))+field('ed','Fecha',p.date,'date')+'<p class="eq">Para cambiar el monto, quita el cobro dentro de la factura y regístralo de nuevo.</p>';
  open=inv;
 }else if(k==='cost'){
  body=place('ew','Pagado con',x.account,USD_WALLETS)+field('ea','Costo de la tienda (USD)',o.costStore);open=o;
 }else if(k==='courier'){
  body=field('ea','Pagado al mensajero (CUP)',-x.amount);open=o;
 }else if(k==='buy'||k==='lot'){
  body=place('ew','Pagado con',x.account,USD_WALLETS)+field('ea','Total pagado (USD)',o.usdCents/100)+field('ed','Fecha',o.date,'date');can=true;
 }else if(k==='exp'){
  body=place('ew','Pagado con',o.account,same(o.account))+field('ea',`Costo (${inCup(o.account)?'CUP':'USD'})`,o.amount)+(inCup(o.account)?field('er','Tasa CUP por USD',o.rate):'')+field('ed','Fecha',o.date,'date')+field('en','Detalle',o.desc);can=true;
 }else if(o.type==='cambio'){
  body=place('ef','Sale de',o.from)+field('eo','Cuánto sale',o.out)+place('et','Entra en',o.to)+field('ei','Cuánto entra',o.in)+field('ed','Fecha',o.date,'date')+field('en','Detalle',o.note);can=true;
 }else if(o.type==='retiro'){
  body=place('ew','Sale de',o.account,same(o.account))+field('ea','Cuánto sacaste',-o.amount)+(inCup(o.account)?field('er','Tasa CUP por USD',Math.round(-o.amount/o.usdCents*1e4)/100):'')+field('ed','Fecha',o.date,'date')+field('en','Detalle',o.note);can=true;
 }else if(o.type==='ingreso'){
  body=place('ew','Dónde entró',o.account,same(o.account))+field('ea','Cuánto entró',o.amount)+field('ed','Fecha',o.date,'date')+field('en','Detalle',o.note);can=true;
 }else if(o.type==='ajuste'){
  body=place('ew','Dónde',o.account,same(o.account))+field('ea','Diferencia ajustada (con - si resta)',o.amount)+field('ed','Fecha',o.date,'date')+field('en','Detalle',o.note);can=true;
 }else{
  body=place('ew','Dónde',o.account,same(o.account))+field('ed','Fecha',o.date,'date');
 }
 return {html:`<div class="line">${body}<div class="actions"><button class="pri wide" id="eok">Guardar cambios</button>${open?'<button class="wide" id="eop">Abrir factura</button>':''}</div><p class="eq">Eliminar deshace su efecto en la Caja. Mover al archivo lo saca de la lista y la Caja se queda igual.</p><div class="actions"><button class="wide" id="earc">Mover al archivo (la Caja no cambia)</button><button class="del wide" id="edel">Eliminar y deshacer su efecto en la Caja</button></div></div>`,open};
}
function saveMovement(x){
 const {k,o,p}=x.src;
 const v=id=>$('#'+id)?$('#'+id).value.trim():'';
 const w=v('ew'),date=v('ed');
 const amount=(id,wallet)=>inCup(wallet)?cupNum(v(id)):num(v(id));
 const bad=m=>{toast(m);return false};
 if(k==='pay'){
  if(walletOf(p.method)!==w)p.method=METHODS.find(m=>walletOf(m)===w);
  p.date=date||p.date;
 }else if(k==='cost'){
  if(!/\d/.test(v('ea')))return bad('Escribe el costo (puede ser 0).');
  o.costStore=v('ea');o.costAccount=w;
 }else if(k==='courier'){
  if(!/\d/.test(v('ea')))return bad('Escribe cuánto pagaste (puede ser 0).');
  o.deliveryCostCup=v('ea');delete o.deliveryCost;
 }else if(k==='buy'||k==='lot'){
  if(!num(v('ea')))return bad('Escribe cuánto pagaste.');
  Object.assign(o,{account:w,usdCents:cents(v('ea')),date:date||o.date});
 }else if(k==='exp'){
  const a=amount('ea',w),rate=num(v('er'));
  if(!a)return bad('Escribe el costo.');
  if(inCup(w)&&!rate)return bad('Escribe la tasa.');
  Object.assign(o,{account:w,amount:a,rate:inCup(w)?rate:undefined,usdCents:Math.round(a/(inCup(w)?rate:1)*100),date:date||o.date,desc:v('en')});
 }else if(o.type==='cambio'){
  const from=v('ef'),to=v('et'),out=amount('eo',from),into=amount('ei',to);
  if(from===to)return bad('Elige dos lugares distintos.');
  if(!out||!into)return bad('Escribe cuánto sale y cuánto entra.');
  Object.assign(o,{from,to,out,in:into,date:date||o.date,note:v('en')});
 }else if(o.type==='retiro'){
  const a=amount('ea',w),rate=num(v('er'));
  if(!a)return bad('Escribe cuánto sacaste.');
  if(inCup(w)&&!rate)return bad('Escribe la tasa.');
  const usdCents=Math.round(a/(inCup(w)?rate:1)*100);
  const free=withdrawable();
  /* lo disponible incluye lo que este mismo retiro ya ocupaba */
  const max=Math.max(0,free.allowed-(free.taken-o.usdCents));
  if(usdCents>o.usdCents&&usdCents>max)return bad(`Este retiro puede ser de ${usd(Math.max(max,o.usdCents))} como máximo.`);
  Object.assign(o,{account:w,amount:-a,usdCents,date:date||o.date,note:v('en')});
 }else if(o.type==='ingreso'){
  const a=amount('ea',w);
  if(!(a>0))return bad('Escribe cuánto entró.');
  Object.assign(o,{account:w,amount:a,date:date||o.date,note:v('en')});
 }else if(o.type==='ajuste'){
  const raw=v('ea');
  const value=(raw.startsWith('-')?-1:1)*(inCup(w)?cupNum(raw.replace('-','')):num(raw.replace('-','')));
  if(!value)return bad('Escribe la diferencia, o elimina el ajuste.');
  Object.assign(o,{account:w,amount:value,date:date||o.date,note:v('en')});
 }else Object.assign(o,{account:w,date:date||o.date});
 return save();
}
function deleteMovement(x){
 const {k,o,inv,p}=x.src;
 if(k==='pay'){unlinkPays([p]);inv.payments=inv.payments.filter(y=>y!==p)}
 else if(k==='cost')o.costStore='0';
 else if(k==='courier')o.deliveryCostCup='0';
 else{
  const list={buy:'buys',lot:'lots',exp:'expenses',move:'moves'}[k];
  db[list]=db[list].filter(y=>y!==o);
  if(k==='move'&&o.id)db.fund=db.fund.filter(f=>f.moveId!==o.id);
 }
 delete db.arch[x.key];
 save();
}
/* el archivo saca movimientos de la lista sin cambiar los saldos */
function archiveMovement(x){
 for(const y of ledger())if(y.src.k===x.src.k&&y.src.o.id===x.src.o.id)db.arch[y.key]=today();
 save();
}
const balances=l=>Object.fromEntries(WALLETS.map(w=>[w,Math.round(l.filter(x=>x.account===w).reduce((a,x)=>a+x.amount,0)*100)/100]));
const amountText=(w,v)=>(v<0?'-':'')+(inCup(w)?cupText(Math.abs(v)):usd(Math.round(Math.abs(v)*100)));
/* Transferencias con cargo: cada cobro guarda "en secreto" cuántos USD representa lo que llegó a la Tarjeta CUP
   (lo recibido ÷ la tasa de ese cobro). Al hacer un Cambio de la tarjeta a USD, se gastan los cobros más antiguos
   primero; la diferencia entre los USD ocultos que salieron y los USD que entraron es ganancia (o pérdida).
   El CUP que no viene de un cobro con cargo no genera ganancia. Se calcula siempre desde los registros: nada se guarda aparte. */
function cargoGains(extra){
 const lots=[];
 for(const i of db.invoices){
  if(i.cancelled||isTestInv(i))continue;
  for(const p of i.payments||[])if(p.cur==='CUP'&&walletOf(p.method)==='Tarjeta CUP'&&num(p.got)>num(p.amount)){
   const rate=num(p.rate)||num(i.rate);
   if(rate>0)lots.push({date:p.date,cup:num(p.got),rate,left:num(p.got)});
  }
 }
 lots.sort((a,b)=>a.date.localeCompare(b.date));
 const out=new Map();
 const cs=[...db.moves,...(extra?[extra]:[])].filter(m=>m.type==='cambio'&&m.from==='Tarjeta CUP'&&!inCup(m.to)&&m.out>0).sort((a,b)=>a.date.localeCompare(b.date));
 for(const m of cs){
  let need=m.out,hidden=0,lotted=0;
  for(const l of lots){
   if(need<=0)break;
   if(l.date>m.date||l.left<=0)continue;
   const t=Math.min(l.left,need);l.left-=t;need-=t;lotted+=t;hidden+=t/l.rate;
  }
  if(lotted>0)out.set(m.id,{cents:Math.round((hidden-m.in*lotted/m.out)*100),hidden,lotted});
 }
 return out;
}
/* compara la tasa a la que cobraste CUP con la tasa a la que compraste USD */
function rateCheck(month){
 let gotCup=0,gotUsd=0,paidCup=0,boughtUsd=0;
 for(const i of db.invoices)for(const p of i.payments||[])if(p.cur==='CUP'&&p.date.startsWith(month)){gotCup+=p.amount;gotUsd+=p.usdCents/100}
 for(const m of db.moves)if(m.type==='cambio'&&inCup(m.from)&&!inCup(m.to)&&m.date.startsWith(month)){paidCup+=m.out;boughtUsd+=m.in}
 const charged=gotUsd?gotCup/gotUsd:0,bought=boughtUsd?paidCup/boughtUsd:0;
 return {charged,bought,diff:charged&&bought?paidCup/charged-boughtUsd:0};
}
/* porcentaje de la ganancia neta real acumulada, menos lo ya retirado */

/* ===== referidos y solicitudes de acceso ===== */
/* bandeja única: todo lo que espera tu decisión, con filtros; cada fila abre su pantalla de siempre */
let revF='todo';
V.rev=()=>{
 const it=[];
 if(regsD.length)it.push({g:'acc',ico:'🔑',t:regsD.length+(regsD.length===1?' persona pide acceso':' personas piden acceso'),d:regsD.slice(0,3).map(x=>String(x.nombre||'').split(' ')[0]).join(', '),go:'regs'});
 for(const x of chgDir)it.push({g:'cam',ico:'📍',t:'Cambio de dirección: '+(x.nombre||'Cliente'),d:'Pedido '+x.pedido,go:'chg'});
 for(const x of chgTel)it.push({g:'cam',ico:'📱',t:'Cambio de teléfono: '+x.nombre,d:'Pide pasar a '+x.sol.nuevo,go:'chg'});
 for(const x of bdSol)it.push({g:'cam',ico:'🎂',t:'Cambio de cumpleaños: '+x.nombre,d:'Pide pasar al '+bdText(x.sol.nuevo),go:'chg'});
 for(const x of blqs){
  if(x.estado==='propuesto')it.push({g:'blq',ico:'🚫',t:'Propuesta de bloqueo: '+(x.nombre||x.telefono),d:x.propone+' · '+x.motivoTxt,go:'blq'});
  if(x.estado==='activo'&&x.apelEstado==='pendiente')it.push({g:'blq',ico:'✉️',t:'Apelación de '+(x.nombre||x.telefono),d:String(x.apel||'').slice(0,80),go:'blq'});
 }
 for(const x of blqCo)it.push({g:'blq',ico:'🚫',t:'Mismo nombre que un bloqueado: '+x.nombre,d:x.telefono+' · sugerencia: bloquear también',go:'blq'});
 const F=[['todo','Todo',it.length],['acc','Accesos',it.filter(x=>x.g==='acc').length],['cam','Cambios',it.filter(x=>x.g==='cam').length],['blq','Bloqueos',it.filter(x=>x.g==='blq').length]];
 const l=revF==='todo'?it:it.filter(x=>x.g===revF);
 app.innerHTML=`<h2>Por revisar</h2><p class="muted">Todo lo que espera tu decisión. Toca una fila para resolverla.</p>
 <div class="seg">${F.map(([k,t,n])=>`<button data-f="${k}" class="${revF===k?'on':''}">${t}${n?' ('+n+')':''}</button>`).join('')}</div>
 ${l.map((x,i)=>`<button class="item" data-i="${i}" style="text-align:left"><div>${x.ico} ${esc(x.t)}<small style="display:block">${esc(x.d)}</small></div></button>`).join('')||'<p class="empty">No hay nada por revisar. 🎉</p>'}
 <div class="actions"><button id="back">Volver</button></div>`;
 $('#back').onclick=back;
 app.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>{revF=b.dataset.f;render()});
 app.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>{const x=l[+b.dataset.i];if(x.go==='blq')blqF='rev';backTo=['rev'];go(x.go)});
 syncBloqueos();
};
V.regs=()=>{
 app.innerHTML=`<h2>Solicitudes de acceso</h2><p class="muted">Personas que pidieron entrar desde una provincia que atiendes tú. Al aprobar se crea su cliente con su PIN y puedes enviárselo por WhatsApp.</p>
 ${regsD.length?regsD.map(r=>`<div class="card"><b>${esc(r.nombre)}${r.apodo?' ('+esc(r.apodo)+')':''}</b><small>${esc(r.telefono)} · ${esc(r.provincia)}</small><small>${esc(r.direccion)}</small>${r.correo?`<small>${esc(r.correo)}</small>`:''}${r.cumple?`<small>🎂 ${esc(bdText(r.cumple))}</small>`:''}<small>Se registró ${esc(ORIG_TXT[r.origen]||'en la app')}</small>${r.invita?`<small>Lo invitó ${esc(r.invita)}</small>`:''}
 <div class="actions"><button class="pri" data-ra="${esc(r.id)}">Aprobar y crear cliente</button><button class="del" data-rr="${esc(r.id)}">Rechazar</button></div></div>`).join(''):'<p class="empty">No hay solicitudes por ahora.</p>'}`;
 app.querySelectorAll('[data-ra]').forEach(b=>b.onclick=async()=>{
  const r=regsD.find(x=>x.id===b.dataset.ra);if(!r)return;
  if(db.clients.some(c=>portalPhone(c.phone)===portalPhone(r.telefono)))return toast('Ya tienes un cliente con ese teléfono.');
  b.disabled=true;
  const c={id:uid(),name:r.nombre,nick:r.apodo||'',useNick:!!r.apodo,phone:r.telefono,country:r.pais||'CU',address:r.direccion,email:r.correo||'',province:r.provincia,birthday:r.cumple||'',portal:r.pinPropio?{ver:Date.now()}:newPin(),referredBy:r.ref||'',alta:new Date().toISOString(),origin:r.origen||'enlace'};
  if(r.pinPropio){
   // el servidor crea su cuenta con el PIN que él eligió; si falla, no creamos nada aquí
   try{await reqCall('/api/dueno/registro/resolver',{id:r.id,aprobar:true,cliente:c.id})}catch(e){b.disabled=false;return toast(e.message)}
   regsD=regsD.filter(x=>x.id!==r.id);db.clients.push(c);save();
  }else{
   db.clients.push(c);if(!save()){b.disabled=false;return}
   try{await reqCall('/api/dueno/registro/resolver',{id:r.id,aprobar:true,cliente:c.id});regsD=regsD.filter(x=>x.id!==r.id)}catch(e){toast('Se creó el cliente, pero no se pudo avisar al servidor: '+e.message)}
  }
  try{novScan()}catch(e){}
  toast(r.pinPropio?'Cliente aprobado. Ya puede entrar con su PIN.':'Cliente creado. Envíale su PIN.');go('client',c.id);
 });
 app.querySelectorAll('[data-rr]').forEach(b=>b.onclick=()=>sure(b,async()=>{try{await reqCall('/api/dueno/registro/resolver',{id:b.dataset.rr,aprobar:false});regsD=regsD.filter(x=>x.id!==b.dataset.rr);novScan();render()}catch(e){toast(e.message)}}));
};
V.refs=()=>{
 app.innerHTML=`<h2>Clientes con referidos</h2><p class="muted">Quién invitó a quién con su enlace «Invita y gana». Ordenado por cantidad de amigos que ya tienen acceso.</p>
 ${refSummaryRows().length?`<h3>Tus clientes directos: premios</h3>${refSummaryRows().map(r=>`<div class="card"><b>${esc(callName(r.x))}</b><small>${r.k.length} ${r.k.length===1?'referido':'referidos'} · ${refActives(r.x)} activos (compra en los últimos ${REFP.dias} días) · ${refBonos(r.x)} bonos de ${REFP.bono}% por usar${refTier(r.x)?' · descuento por nivel: '+refTier(r.x)+'%':''}</small></div>`).join('')}<h3>Todos los referidos</h3>`:''}
 ${refsD.length?refsD.map(g=>`<details><summary style="color:inherit"><span>${esc(g.nombre||'Cliente')}${g.deSucursal?' <span class="chip">sucursal</span>':''}</span><span>${g.total} ${g.total===1?'invitado':'invitados'} · ${g.pidieron} con pedido</span></summary>${g.invitados.map(x=>`<div class="line">${esc(x.nombre)}<small>${esc(x.estado)} · ${esc(fdate(String(x.fecha).slice(0,10)))}</small></div>`).join('')}</details>`).join(''):'<p class="empty">Todavía nadie ha invitado a nadie.</p>'}
 <p class="muted">Por ahora solo contamos. Los premios los definimos después.</p>`;
};

/* ===== premios de referidos (solo clientes atendidos directamente) ===== */
const REFP={comPct:10,comDias:7,comVence:90,bono:5,maxBonos:10,vipAt:5,n1:10,p1:5,n2:15,p2:10,dias:30,vipBuys:5,proAt:10,proBuys:10,socioAt:15,socioBuys:15};
const liveInv=c=>db.invoices.filter(i=>i.clientId===c.id&&!i.cancelled);
const paidInvs=c=>liveInv(c).filter(i=>{const t=calc(i);return t.total>0&&t.due===0&&(i.payments||[]).length});
const lastPaidDate=c=>paidInvs(c).reduce((m,i)=>(i.payments||[]).reduce((a,p)=>p.date>a?p.date:a,m),'');
const refActive=c=>{const d=lastPaidDate(c);if(!d)return false;return (new Date(today())-new Date(d))/864e5<=REFP.dias};
const refKids=x=>db.clients.filter(c=>c.referredBy===x.id);
const refActives=x=>refKids(x).filter(refActive).length;
const refEarned=x=>refKids(x).filter(c=>paidInvs(c).length).length;
const refUsed=x=>db.invoices.filter(i=>i.clientId===x.id&&!i.cancelled&&i.refDisc&&i.refDisc.tipo==='bono').length;
const refBonos=x=>Math.max(0,Math.min(REFP.maxBonos,refEarned(x)-refUsed(x)));
/* VIP: 5 compras pagadas (de cualquier monto) y 5 amigos activos; VIP Pro: 10 y 10 */
const vipBuys=x=>paidInvs(x).filter(i=>!isShip(i)).length;
const vipElig=x=>{const b=vipBuys(x),a=refActives(x);return b>=REFP.socioBuys&&a>=REFP.socioAt?'socio':b>=REFP.proBuys&&a>=REFP.proAt?'pro':b>=REFP.vipBuys&&a>=REFP.vipAt?'vip':''};
const refTier=x=>{const n=refActives(x);return n>=REFP.n2?REFP.p2:n>=REFP.n1?REFP.p1:0};
const firstOrder=(c,exId)=>!db.invoices.some(i=>i.clientId===c.id&&!i.cancelled&&i.kind!=='envio'&&i.id!==exId);
const usedWelcomeB=c=>db.invoices.some(i=>i.clientId===c.id&&!i.cancelled&&i.refDisc&&i.refDisc.tipo==='bienvenidaB');
const usedWelcomeBEnvio=c=>db.invoices.some(i=>i.clientId===c.id&&!i.cancelled&&i.refDisc&&i.refDisc.tipo==='bienvenidaB-envio');
/* opciones disponibles para una factura: solo se aplica UNA por factura */
function refOptions(c,kind,exId){
 const o=[];if(!c)return o;
 const t=(c.socio&&!c.socioDesc)?0:refTier(c);if(t)o.push({tipo:'nivel',pct:t,label:`Descuento por referidos activos (${t}%)`});
 if(refBonos(c)>0)o.push({tipo:'bono',pct:REFP.bono,label:`Bono por referido (${REFP.bono}%) · te quedan ${refBonos(c)}`});
 if(c.referredBy&&kind!=='envio'&&firstOrder(c,exId)){
  o.push({tipo:'bienvenidaA',pct:10,label:'Bienvenida: 10% en su primer pedido'});
  o.push({tipo:'bienvenidaB',pct:5,label:'Bienvenida: 5% en el pedido (y luego 5% en el envío + delivery gratis)'});
 }
 if(c.referredBy&&kind==='envio'&&usedWelcomeB(c)&&!usedWelcomeBEnvio(c))o.push({tipo:'bienvenidaB-envio',pct:5,free:true,label:'Bienvenida: 5% en el envío + delivery gratis'});
 return o;
}
const refBest=o=>o.slice().sort((a,b)=>b.pct-a.pct)[0];
function refBoxHtml(d,kind,exId){
 const c=db.clients.find(x=>x.id===d.clientId),o=refOptions(c,kind,exId);
 if(!o.length)return '';
 const b=refBest(o),on=d.refDisc&&d.refDisc.tipo;
 return `<div class="card" style="border:2px solid var(--gold)"><b>🎁 Premios de referidos</b><small>Solo se aplica uno por factura. El mayor es ${b.pct}%.</small>${on?`<small>Aplicado: ${esc((o.find(x=>x.tipo===on)||{label:on}).label)}</small>`:''}
 ${o.map(x=>`<button type="button" class="${x===b?'gold':''}" data-rd="${esc(x.tipo)}" style="margin-top:8px">${esc(x.label)}${x===b?' · recomendado':''}</button>`).join('')}
 ${on?'<button type="button" data-rd="" style="margin-top:8px">Quitar el premio</button>':''}</div>`;
}
function refApply(d,kind,tipo,exId){
 if(!tipo){d.refDisc=null;d.discount='';return}
 const c=db.clients.find(x=>x.id===d.clientId),op=refOptions(c,kind,exId).find(x=>x.tipo===tipo);if(!op)return;
 const sub=calc({...d,discount:''}).sub,amt=Math.round(sub*op.pct/100);
 d.discount=(amt/100).toFixed(2);d.refDisc={tipo,pct:op.pct};
 if(op.free){d.delivery=true;d.deliveryFeeCup='0'}
}

/* comisión de Socio: 10 % de la ganancia de las facturas pagadas de sus referidos, al Fondo (tras comDias de la última cobranza) */
function comisionScan(){
 let ch=0;const hoy=today();
 /* la comisión que el Socio no usó en 90 días se retira del Fondo (hasta lo que tenga) y deja de ser gasto */
 for(const f of db.fund.slice()){
  if(f.kind!=='comision'||f.venc||!f.vence||f.vence>hoy)continue;
  const bal=fundBal(f.clientId).USD,qt=Math.max(0,Math.min(f.amount,bal));
  f.venc=hoy;ch++;
  if(qt<=0)continue;
  db.fund.push({id:uid(),clientId:f.clientId,cur:'USD',amount:-qt,kind:'vencida',invoiceId:f.invoiceId,date:hoy,note:f.note||''});
  const inv=db.invoices.find(i=>i.id===f.invoiceId),ex=inv&&inv.comision&&db.expenses.find(e=>e.id===inv.comision.exp);
  if(ex){ex.usdCents=Math.max(0,ex.usdCents-Math.round(qt*100));if(!ex.usdCents)db.expenses=db.expenses.filter(e=>e!==ex)}
 }
 for(const inv of db.invoices){
  const c=db.clients.find(x=>x.id===inv.clientId);if(!c)continue;
  const cm=inv.comision;
  if(cm&&inv.cancelled&&!cm.rev){db.fund.push({id:uid(),clientId:cm.to,cur:'USD',amount:-cm.usd,kind:'ajuste',invoiceId:inv.id,date:hoy,note:'Comisión anulada '+inv.number});cm.rev=hoy;db.expenses=db.expenses.filter(e=>e.id!==cm.exp);db.fund.forEach(f=>{if(f.kind==='comision'&&f.invoiceId===inv.id)f.venc=hoy});ch++;continue}
  if(cm||inv.cancelled||!c.referredBy||c.referredBy===c.id||c.branch)continue;
  const r=db.clients.find(x=>x.id===c.referredBy);
  if(!r||!r.socio||r.socioDesc||r.branch||(r.phone&&r.phone===c.phone))continue;
  const m=money(inv);if(!m.real||!m.known||m.profit<=0)continue;
  const last=(inv.payments||[]).reduce((a,p)=>p.date>a?p.date:a,'');
  if(!last||(r.vipSince&&last<r.vipSince)||(new Date(hoy)-new Date(last))/864e5<REFP.comDias)continue;
  const cents=Math.floor(m.profit*REFP.comPct/100);if(cents<=0)continue;
  const vence=new Date(new Date(hoy).getTime()+REFP.comVence*864e5).toISOString().slice(0,10);
  db.fund.push({id:uid(),clientId:r.id,cur:'USD',amount:cents/100,kind:'comision',invoiceId:inv.id,date:hoy,vence,note:'Compra de '+callName(c)+' ('+inv.number+')'});
  const ex=uid();db.expenses.push({id:ex,clientId:r.id,type:'Comisión de Socio',desc:'Compra de '+callName(c)+' ('+inv.number+')',date:hoy,account:'',amount:0,usdCents:cents});
  inv.comision={to:r.id,usd:cents/100,date:hoy,exp:ex};ch++;
 }
 if(ch)save();return ch;
}
/* guarda solo si el descuento sigue ahí; si lo borraste a mano, el premio no se gasta */
const refClean=d=>{if(d.refDisc&&!cents(d.discount))d.refDisc=null};
function refSummaryRows(){
 return db.clients.map(x=>({x,k:refKids(x)})).filter(r=>r.k.length).sort((a,b)=>b.k.length-a.k.length);
}
