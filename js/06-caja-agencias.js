function withdrawable(){
 const net=stats(()=>true).net,pct=Math.min(num(db.s.withdrawPct),100);
 const taken=db.moves.filter(m=>m.type==='retiro').reduce((a,m)=>a+m.usdCents,0);
 const allowed=Math.max(0,Math.floor(net*pct/100));
 return {net,pct,taken,allowed,free:Math.max(0,allowed-taken),over:Math.max(0,taken-allowed)};
}
let setOpen=[];
let cashForm='ingreso',cashFilter='',editing='';
let retRows=[{w:'Efectivo CUP',a:''}],cashOrder='new';
V.cash=()=>{
 const l=ledger(),b=balances(l),r=rateCheck(today().slice(0,7)),av=withdrawable();
 const totalUsd=USD_WALLETS.reduce((a,w)=>a+b[w],0),totalCup_=b['Efectivo CUP']+b['Tarjeta CUP'];
 const drate=dayRate(),general=totalUsd+(drate?totalCup_/drate:0);
 const owedUsd=db.fund.filter(f=>f.cur==='USD').reduce((a,f)=>a+f.amount,0),owedCup=db.fund.filter(f=>f.cur==='CUP').reduce((a,f)=>a+f.amount,0);
 const tile=(key,cls,label,value,note)=>`<button class="tot ${cls} ${cashFilter===key?'on':''}" data-w="${key}" aria-pressed="${cashFilter===key}"><span>${label}</span><b>${value}</b><small>${note}</small></button>`;
 const inFilter=w=>!cashFilter||(cashFilter==='USD'?!inCup(w):cashFilter==='CUP'?inCup(w):w===cashFilter);
 const shown=l.filter(x=>inFilter(x.account)&&!x.archived),archivedN=l.filter(x=>x.archived).length;
 const moves=(cashOrder==='old'?shown:shown.reverse()).sort(cashOrder==='old'?(x,y)=>x.date.localeCompare(y.date):(x,y)=>y.date.localeCompare(x.date)).slice(0,cashFilter?300:40);
 let lastM='';const monthHead=x=>{const m=x.date.slice(0,7),h=m!==lastM?`<p class="mh">${monthName(m)}</p>`:'';lastM=m;return h};
 const current=moves.find(x=>x.key===editing),editor=current&&movementEditor(current);
 const box=(id,label,type='text')=>`<div><label for="${id}">${label}</label><input id="${id}" type="${type}" ${type==='text'&&id!=='mn'?'inputmode="decimal"':''} ${type==='date'?`value="${today()}"`:''}></div>`;
 const pick=(id,label,sel)=>`<div><label for="${id}">${label}</label><select id="${id}">${walletOptions(sel)}</select></div>`;
 const forms={
  cambio:`<div class="row">${pick('mf','Sale de','Efectivo CUP')}${pick('mt2','Entra en','Zelle')}</div><div class="row">${box('mo','Cuánto sale')}${box('mi','Cuánto entra')}</div><p class="eq" id="mr"></p>`,
  retiro:`<div id="rr"></div><button class="wide" id="rradd">+ Añadir otra moneda o lugar</button><div id="mrbox">${box('mrate','Tasa CUP por USD (para las líneas en CUP)')}</div><p class="eq" id="mr"></p>`,
  ingreso:`${pick('mw','Dónde entra','Zelle')}${box('ma','Cuánto entra')}<p class="eq" id="mr"></p><p class="note">Es dinero que le pones al negocio desde afuera. No cuenta como ganancia.</p>`,
  ajuste:`${pick('mw','Dónde','Efectivo USD')}${box('ma','Cuánto hay de verdad ahora')}<p class="eq" id="mr"></p>`
 };
 sumCur={label:'Resumen de caja',html:()=>` <div class="totals cashg">
  <div class="tot main" style="grid-column:1/-1"><span>Total general en USD</span><b>${amountText('USD',Math.round(general*100)/100)}</b><small>${drate?`con los CUP a ${drate} por 1 USD`:'escribe la tasa del día abajo para sumar los CUP'}</small></div>
  ${tile('USD','main s3','Total en USD',amountText('USD',totalUsd),'efectivo, Zelle y PayPal')}
  ${tile('CUP','main s3','Total en CUP',amountText('CUP',totalCup_),'efectivo y tarjeta')}
  ${WALLETS.map(w=>tile(w,inCup(w)?'s3':'s2',w,amountText(w,b[w]),'ver movimientos')).join('')}
 </div>`,bind:pn=>pn.querySelectorAll('[data-w]').forEach(t=>t.onclick=()=>{
  cashFilter=cashFilter===t.dataset.w?'':t.dataset.w;editing='';sumOpen=false;
  render();
  if(cashFilter)$('#movh').scrollIntoView({behavior:'smooth'});
 })};
 app.innerHTML=`<h2>Caja</h2>
 <label for="dayr">Tasa del día (CUP por 1 USD)</label><input id="dayr" inputmode="decimal" value="${esc(db.s.dayRate||'')}" placeholder="${esc(db.s.rate)}">
 ${owedUsd>0||owedCup>0?`<p class="note">De este dinero, ${[owedUsd>0&&usd(Math.round(owedUsd*100)),owedCup>0&&cupText(owedCup)].filter(Boolean).join(' y ')} es fondo de tus clientes.</p>`:''}
 ${r.charged&&r.bought?`<p class="note">Este mes cobraste CUP a ${r.charged.toFixed(0)} y compraste USD a ${r.bought.toFixed(0)}. ${r.diff>.005?`Perdiste unos ${usd(Math.round(r.diff*100))} por la tasa.`:r.diff<-.005?`Ganaste unos ${usd(Math.round(-r.diff*100))} por la tasa.`:'Sin diferencia.'}</p>`:''}
 ${fold('cj-ret','Disponible para retiro',usd(av.free),`
 <div class="sum" style="margin-top:0">
  <div><b>Puedes retirar</b><b class="big">${usd(av.free)}</b></div>
  <div><span>Ganancia neta real acumulada</span><span>${signed(av.net)}</span></div>
  <div><span>${av.pct}% de esa ganancia</span><span>${usd(av.allowed)}</span></div>
  <div><span>Ya retirado</span><span>${usd(av.taken)}</span></div>
 </div>
 ${av.over?`<p class="note">Has retirado ${usd(av.over)} más de lo que permite tu porcentaje. Se descontará de las próximas ganancias.</p>`:''}
 <label for="pct">Porcentaje de las ganancias que puedes retirar</label><input id="pct" inputmode="decimal" value="${esc(db.s.withdrawPct)}">
 `)}
 ${fold('cj-reg','Registrar un movimiento','',`
 <div class="seg">${[['ingreso','Ingreso'],['cambio','Cambio'],['retiro','Retiro'],['ajuste','Ajustar']].map(([k,t])=>`<button data-f="${k}" class="${k===cashForm?'on':''}">${t}</button>`).join('')}</div>
 <div class="line">${forms[cashForm]}<div class="row">${box('md','Fecha','date')}${box('mn','Detalle (opcional)')}</div><div class="actions"><button class="pri wide" id="mok">Guardar</button></div></div>
`)}
 ${fold('cj-mov','Movimientos',moves.length,`
 <h3 id="movh" style="scroll-margin-top:90px">${cashFilter?'Movimientos: '+(cashFilter==='USD'||cashFilter==='CUP'?'todo en '+cashFilter:cashFilter):'Últimos movimientos'}</h3>
 ${cashFilter?'<button class="wide" id="allm" style="margin-bottom:10px">Ver todos los movimientos</button>':''}
 <select id="cord" aria-label="Orden"><option value="new" ${cashOrder==='new'?'selected':''}>Más recientes primero</option><option value="old" ${cashOrder==='old'?'selected':''}>Más antiguos primero</option></select>
 ${moves.map((x,n)=>monthHead(x)+`<button class="item" data-mv="${n}" aria-expanded="${x===current}"><div>${esc(x.label)}<small>${fdate(x.date)}, ${x.account}. ${esc(x.detail)}</small></div><div class="r">${amountText(x.account,x.amount)}</div></button>${x===current?editor.html:''}`).join('')||`<p class="empty">${cashFilter?'Sin movimientos aquí.':'Empieza con "Ajustar saldo": pon cuánto hay en cada lugar.'}</p>`}
`,true,!!cashFilter)}
 ${fold('cj-arc','Archivo',archivedN,`
 <p>Mueve los movimientos viejos al archivo para que esta lista no se llene. Tus saldos no cambian y puedes consultarlos cuando quieras.</p>
 <label for="arcd">Archivar los anteriores al</label><input id="arcd" type="date" value="${today().slice(0,8)}01">
 <div class="actions"><button id="arcgo">Mover al archivo</button><button id="arcsee">Ver archivo (${archivedN})</button></div>`)}`;
 bindFolds();
 $('#cord').onchange=e=>{cashOrder=e.target.value;render()};
 $('#arcsee').onclick=()=>go('archive');
 $('#arcgo').onclick=e=>{
  const d=$('#arcd').value,list=l.filter(x=>!x.archived&&d&&x.date<d);
  if(!list.length)return toast('No hay movimientos anteriores a esa fecha.');
  if(!e.target.dataset.sure)toast(`Se moverán ${list.length} movimientos al archivo. Toca otra vez para confirmar.`);
  sure(e.target,()=>{list.forEach(x=>db.arch[x.key]=today());save();render();toast('Movimientos archivados.')});
 };
 if($('#allm'))$('#allm').onclick=()=>{cashFilter='';editing='';render()};
 app.querySelectorAll('[data-mv]').forEach(t=>t.onclick=()=>{const k=moves[+t.dataset.mv].key;editing=editing===k?'':k;render()});
 if(current){
  $('#eok').onclick=()=>{if(saveMovement(current)){editing='';render();toast('Cambios guardados.')}};
  if($('#eop'))$('#eop').onclick=()=>{editing='';go('inv',editor.open.id)};
  $('#earc').onclick=()=>{archiveMovement(current);editing='';render();toast('Movida al archivo. La Caja no cambió.')};
  $('#edel').onclick=e=>{
   const w=current.src.k==='pay'?fundWarning(current.src.inv.clientId,[current.src.p]):'';
   if(!e.target.dataset.sure)toast((current.src.k==='pay'?'Se quitará el cobro de la factura. ':'')+w+' Toca otra vez para confirmar.');
   sure(e.target,()=>{deleteMovement(current);editing='';render()});
  };
 }
 const val=(id,w)=>inCup(w)?cupNum($(id).value):num($(id).value);
 const drawRet=()=>{
  if(cashForm!=='retiro')return;
  $('#rr').innerHTML=retRows.map((r,n)=>`<div class="row" style="align-items:end"><div><label for="mw${n||''}">Sale de</label><select id="mw${n||''}" data-rw="${n}">${walletOptions(r.w)}</select></div><div><label for="ma${n||''}">Cuánto sacas (${inCup(r.w)?'CUP':'USD'})</label><input id="ma${n||''}" data-ra="${n}" inputmode="decimal" value="${esc(r.a)}"></div>${retRows.length>1?`<button class="del" style="flex:0 0 46px;margin:0" data-rx="${n}" aria-label="Quitar línea">✕</button>`:''}</div>`).join('');
  $('#rr').querySelectorAll('[data-rw]').forEach(e=>e.onchange=()=>{retRows[+e.dataset.rw].w=e.value;drawRet();live()});
  $('#rr').querySelectorAll('[data-ra]').forEach(e=>e.oninput=()=>{retRows[+e.dataset.ra].a=e.value;live()});
  $('#rr').querySelectorAll('[data-rx]').forEach(e=>e.onclick=()=>{retRows.splice(+e.dataset.rx,1);drawRet();live()});
  $('#rradd').onclick=()=>{retRows.push({w:retRows.some(r=>!inCup(r.w))?'Efectivo CUP':'Efectivo USD',a:''});drawRet();live()};
 };
 const raw=()=>String($('#ma').value).trim();
 const live=()=>{
  if(cashForm==='cambio'){
   const f=$('#mf').value,t=$('#mt2').value,o=val('#mo',f),i=val('#mi',t);
   const gg=o&&i&&f==='Tarjeta CUP'&&!inCup(t)?cargoGains({id:'_v',type:'cambio',from:f,to:t,out:o,in:i,date:$('#md').value||today()}).get('_v'):null;
   $('#mr').textContent=(o&&i&&inCup(f)!==inCup(t)?`Tasa de este cambio: ${((inCup(f)?o:i)/(inCup(f)?i:o)).toFixed(2)} CUP por USD`:'')+(gg?` · Ganancia del cargo: ${gg.cents<0?'-':'+'}${usd(Math.abs(gg.cents))}`:'');
  }else if(cashForm==='retiro'){
   const rate=num($('#mrate').value),any=retRows.some(r=>inCup(r.w));
   $('#mrbox').hidden=!any;
   const got=retRows.reduce((a,r)=>{const v=inCup(r.w)?cupNum(r.a):num(r.a);return a+(v&&(!inCup(r.w)||rate)?Math.round(v/(inCup(r.w)?rate:1)*100):0)},0);
   $('#mr').textContent=`Disponible: ${usd(av.free)}${any&&rate?' ≈ '+cupText(Math.floor(av.free/100*rate)):''}. Retiras: ${usd(got)}${got>av.free?' (te pasas)':''}`;
  }
  else if(cashForm==='ingreso'){const w=$('#mw').value,a=val('#ma',w);$('#mr').textContent=a>0?`Quedará en ${amountText(w,Math.round((b[w]+a)*100)/100)}`:''}
  else{const w=$('#mw').value;$('#mr').textContent=`La app calcula: ${amountText(w,b[w])}`}
 };
 drawRet();live();
 ['mf','mt2','mo','mi',...(cashForm==='retiro'?[]:['mw','ma']),'mrate'].forEach(id=>{if($('#'+id))$('#'+id).oninput=live});
 $('#dayr').onchange=e=>{db.s.dayRate=String(num(e.target.value)||'');save();render()};
 $('#pct').onchange=e=>{
  const v=e.target.value.trim().replace(',','.');
  if(!/^\d+(\.\d+)?$/.test(v)||+v>100){e.target.value=db.s.withdrawPct;return toast('Escribe un porcentaje entre 0 y 100.')}
  db.s.withdrawPct=v;save();render();
 };
 app.querySelectorAll('[data-f]').forEach(x=>x.onclick=()=>{cashForm=x.dataset.f;render()});
 $('#mok').onclick=()=>{
  const m={id:uid(),type:cashForm,date:$('#md').value||today(),note:$('#mn').value.trim()};
  if(cashForm==='cambio'){
   m.from=$('#mf').value;m.to=$('#mt2').value;m.out=val('#mo',m.from);m.in=val('#mi',m.to);
   if(m.from===m.to)return toast('Elige dos lugares distintos.');
   if(!m.out||!m.in)return toast('Escribe cuánto sale y cuánto entra.');
  }else if(cashForm==='retiro'){
   const rate=num($('#mrate').value),lines=retRows.map(r=>({w:r.w,a:inCup(r.w)?cupNum(r.a):num(r.a)})).filter(l=>l.a>0);
   if(!lines.length)return toast('Escribe cuánto sacas.');
   if(lines.some(l=>inCup(l.w))&&!rate)return toast('Escribe la tasa de este retiro.');
   const parts=lines.map(l=>({...m,id:uid(),account:l.w,amount:-l.a,usdCents:Math.round(l.a/(inCup(l.w)?rate:1)*100),group:m.id}));
   const free=withdrawable().free,sum=parts.reduce((a,x)=>a+x.usdCents,0);
   if(sum>free)return toast(free?`En total puedes retirar ${usd(free)}${rate?' ≈ '+cupText(Math.floor(free/100*rate)):''}. Estás pidiendo ${usd(sum)}.`:'Ahora no tienes nada disponible para retirar.');
   db.moves.push(...parts);retRows=[{w:'Efectivo CUP',a:''}];
   if(save())render();
   return;
  }else if(cashForm==='ingreso'){
   const w=m.account=$('#mw').value,a=val('#ma',w);
   if(!(a>0))return toast('Escribe cuánto entra.');
   m.amount=a;
  }else{
   const w=m.account=$('#mw').value;
   if(!/\d/.test(raw()))return toast('Escribe cuánto hay (puede ser 0).');
   m.amount=Math.round((val('#ma',w)-b[w])*100)/100;
   if(!m.amount)return toast('Ese saldo ya coincide.');
  }
  db.moves.push(m);
  if(save())render();
 };
};

V.archive=()=>{
 const l=ledger().filter(x=>x.archived).sort((a,b)=>b.date.localeCompare(a.date));
 let last='';
 app.innerHTML=`<h2>Archivo de movimientos</h2><p>Aquí están los movimientos que sacaste de la lista de la Caja. Siguen contando en tus saldos.</p>
  ${l.length?'<div class="actions"><button class="wide" id="unall">Devolver todos a la lista</button></div>':''}`+
  (l.map((x,n)=>{const m=x.date.slice(0,7),h=m!==last?`<p class="mh">${monthName(m)}</p>`:'';last=m;return h+`<div class="item"><div>${esc(x.label)}<small>${fdate(x.date)}, ${x.account}. ${esc(x.detail)}</small></div><div class="r">${amountText(x.account,x.amount)}<br><button data-un="${n}">Sacar</button></div></div>`}).join('')||'<p class="empty">El archivo está vacío.</p>');
 app.querySelectorAll('[data-un]').forEach(b=>b.onclick=()=>{delete db.arch[l[+b.dataset.un].key];save();render()});
 if($('#unall'))$('#unall').onclick=e=>sure(e.target,()=>{db.arch={};save();render()});
};
let period=null;
const MONTHS=['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
const monthName=m=>`${MONTHS[+m.slice(5)-1]} ${m.slice(0,4)}`;
/* la ganancia real cuenta en el mes del último pago */
const paidOn=i=>(i.payments||[]).reduce((a,p)=>p.date>a?p.date:a,'')||i.date;
function stats(match){
 const r={paid:0,store:0,agency:0,courier:0,gifts:0,adjust:0,pedido:0,envio:0,est:0,missing:0,net:0,cargo:0};
 for(const i of db.invoices){
  if(i.cancelled)continue;
  const m=money(i);
  if(!match(m.real?paidOn(i):i.date))continue;
  if(!m.known){r.missing++;continue}
  if(!m.real){r.est+=m.profit;continue}
  r.paid+=m.total;r.store+=m.store;r.agency+=m.agency;r.courier+=m.courier;r[i.kind]+=m.profit;
 }
 for(const x of db.expenses)if(match(x.date))r.gifts+=x.usdCents;
 for(const l of db.lots)if(match(l.date))r.adjust+=lotInfo(l).diff;
 const cg=cargoGains();for(const m of db.moves){const g=m.type==='cambio'&&cg.get(m.id);if(g&&match(m.date))r.cargo+=g.cents}
 r.net=r.paid-r.store-r.agency-r.courier-r.gifts-r.adjust+r.cargo;
 return r;
}
let gSortP='rec',gSortC='may';
/* Fondo de regalos del dueño: un % de la ganancia ya cobrada (pedidos + envíos). Retirarlo no cambia la ganancia real. */
function giftFund(){
 const r=stats(()=>true),pct=Math.max(0,Math.min(100,parseFloat(db.s.giftPct)||0));
 const base=Math.max(0,r.pedido+r.envio),fondo=Math.round(base*pct/100);
 const list=(db.giftw||[]).filter(x=>!x.void),out=list.reduce((a,x)=>a+x.cents,0);
 return {pct,base,fondo,out,left:Math.max(0,fondo-out),list:(db.giftw||[]).slice().reverse()};
}
function giftFundBox(){
 const g=giftFund();
 return fold('g-regalos','🎁 Fondo de regalos',usd(g.left),`<p class="muted">Apartas un porcentaje de lo que ya cobraste de ganancia (pedidos y envíos) para regalos a clientes. Retirar del fondo no cambia tu ganancia real.</p>
 <label for="gfp">Porcentaje para regalos</label><input id="gfp" inputmode="decimal" value="${esc(String(g.pct||''))}" placeholder="Ej.: 5">
 <div class="sum"><div><span>Ganancia cobrada (pedidos + envíos)</span><span>${usd(g.base)}</span></div><div><span>Reservado para regalos</span><span>${usd(g.fondo)}</span></div><div><span>Ya retirado</span><span>${usd(g.out)}</span></div><div><b>Disponible</b><b>${usd(g.left)}</b></div></div>
 <label for="gfa">Retirar (USD)</label><input id="gfa" inputmode="decimal" placeholder="0.00"><label for="gfn">Para qué (nota)</label><input id="gfn" maxlength="80" placeholder="Ej.: regalo de cumpleaños de Ana">
 <div class="actions"><button class="pri" id="gfr">Retirar como regalo</button></div>
 ${g.list.map(x=>`<div class="item"><div>${esc(x.note||'Regalo')}<small>${fdate(x.date)}${x.void?' · anulado':''}</small></div><div class="r">${x.void?'<s>'+usd(x.cents)+'</s>':usd(x.cents)} ${x.void?'':`<button class="del" data-gfx="${esc(x.id)}" aria-label="Anular retiro">Anular</button>`}</div></div>`).join('')}`);
}
function bindGiftFund(){
 const p=$('#gfp');if(!p)return;
 p.onchange=()=>{db.s.giftPct=String(Math.max(0,Math.min(100,parseFloat(String(p.value).replace(',','.'))||0)));save();render()};
 $('#gfr').onclick=()=>{
  const c=cents($('#gfa').value),g=giftFund();
  if(!c)return toast('Escribe cuánto vas a retirar.');
  if(c>g.left)return toast('No hay tanto en el fondo. Disponible: '+usd(g.left));
  (db.giftw=db.giftw||[]).push({id:uid(),cents:c,note:$('#gfn').value.trim(),date:today()});save();toast('Regalo retirado del fondo.');render();
 };
 app.querySelectorAll('[data-gfx]').forEach(b=>b.onclick=()=>sure(b,()=>{const x=(db.giftw||[]).find(y=>y.id===b.dataset.gfx);if(x){x.void=true;save();render()}}));
}
V.profit=()=>{
 const now=today().slice(0,7);
 if(period===null)period=now;
 const last=[];
 for(let k=5;k>=0;k--){const d=new Date(+now.slice(0,4),+now.slice(5)-1-k,1);last.push(d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0'))}
 const options=[...new Set([...last,...db.invoices.map(i=>i.date.slice(0,7)),...db.expenses.map(x=>x.date.slice(0,7)),...db.lots.map(x=>x.date.slice(0,7))])].sort().reverse();
 const match=d=>period==='all'||d.startsWith(period);
 const r=stats(match);
 const months=last.map(m=>({m,...stats(d=>d.startsWith(m))}));
 const hi=Math.max(1,...months.map(x=>Math.max(x.pedido,x.envio,0))),lo=Math.min(0,...months.map(x=>Math.min(x.pedido,x.envio))),span=hi-lo;
 const bar=(v,left,color)=>v?`<div class="bar ${v<0?'neg':''}" style="left:${left}%;background:${color};height:${Math.abs(v)/span*100}%;${v>0?`bottom:${-lo/span*100}%`:`top:${hi/span*100}%`}"></div>`:'';
 const line=(a,v)=>`<div><span>${a}</span><span>${v}</span></div>`;
 const orders=db.invoices.filter(i=>!isShip(i)&&!i.cancelled&&match(i.date)).reverse().map(o=>{
  const sh=shipOf(o),a=money(o),b=sh&&money(sh);
  return {o,a,b,total:(a.known?a.profit:0)+(b?b.profit:0),real:a.known&&a.real&&(!b||b.real)};
 });
 const people=db.clients.map(c=>{
  let g=0;
  for(const i of db.invoices){if(i.clientId!==c.id||i.cancelled)continue;const m=money(i);if(m.known&&m.real&&match(paidOn(i)))g+=m.profit}
  for(const x of db.expenses)if(x.clientId===c.id&&match(x.date))g-=x.usdCents;
  return {c,g};
 }).filter(x=>x.g).sort((a,b)=>b.g-a.g);
 const general=db.expenses.filter(x=>!x.clientId&&match(x.date));
 const byN=(a,b)=>a.localeCompare(b,'es',{sensitivity:'base'});
 const ordersS=orders.slice().sort(gSortP==='ant'?(a,b)=>a.o.date.localeCompare(b.o.date):gSortP==='may'?(a,b)=>b.total-a.total:gSortP==='men'?(a,b)=>a.total-b.total:gSortP==='cli'?(a,b)=>byN(cli(a.o).name,cli(b.o).name):(a,b)=>b.o.date.localeCompare(a.o.date));
 const peopleS=people.slice().sort(gSortC==='men'?(a,b)=>a.g-b.g:gSortC==='nom'?(a,b)=>byN(a.c.name,b.c.name):(a,b)=>b.g-a.g);
 app.innerHTML=`<h2>Ganancias</h2>
 <div class="actions"><button class="gold" id="bs">Compras en tienda</button><button class="gold" id="ag">Facturas de la agencia</button></div>
 <label for="per">Período</label><select id="per">${options.map(m=>`<option value="${esc(m)}" ${m===period?'selected':''}>${esc(monthName(m))}</option>`).join('')}<option value="all" ${period==='all'?'selected':''}>Todo</option></select>
 <div class="totals" style="margin-top:10px">
  <div class="tot main"><span>Ganancia neta real</span><b>${signed(r.net)}</b><small>Facturas cobradas, menos gastos</small></div>
  <div class="tot"><span>Estimada por cobrar</span><b>${signed(r.est)}</b><small>Aún no es tuya</small></div>
 </div>
 ${r.missing?`<p class="note">${r.missing} factura(s) de pedido sin el costo de la tienda. No cuentan hasta que lo escribas o registres la compra.</p>`:''}
 <h3>Cómo se calcula</h3>
 <div class="sum">${line('Cobraste',usd(r.paid))}${line('Tienda',signed(-r.store))}${line('Agencia',signed(-r.agency))}${line('Ajuste de agencia',signed(-r.adjust))}${line('Mensajero',signed(-r.courier))}${r.cargo?line('Cargo de transferencias',signed(r.cargo)):''}${line('Regalos y gastos',signed(-r.gifts))}<div><b>Ganancia neta</b><b>${signed(r.net)}</b></div>${line('Retiros personales',usd(db.moves.filter(m=>m.type==='retiro'&&match(m.date)).reduce((a,m)=>a+m.usdCents,0)))}</div>
 <div class="sum">${line('Ganado en facturas de Pedido',signed(r.pedido))}${line('Ganado en facturas de Envío',signed(r.envio))}</div>
 <h3>Últimos 6 meses (USD)</h3>
 <div class="key"><span><i style="background:#2a78d6"></i>Pedido</span><span><i style="background:#b8912f"></i>Envío</span></div>
 <div class="chart">${months.map(x=>`<button class="col ${x.m===period?'on':''}" data-m="${x.m}" aria-label="${monthName(x.m)}: pedido ${signed(x.pedido)}, envío ${signed(x.envio)}"><div class="plot"><div class="zero" style="bottom:${-lo/span*100}%"></div>${bar(x.pedido,12,'#2a78d6')}${bar(x.envio,52,'#b8912f')}</div><small>${MONTHS[+x.m.slice(5)-1]}</small></button>`).join('')}</div>
 <table><tr><th>Mes</th><th>Pedido</th><th>Envío</th><th>Gastos</th><th>Neta</th></tr>${months.map(x=>`<tr><td>${monthName(x.m)}</td><td>${(x.pedido/100).toFixed(2)}</td><td>${(x.envio/100).toFixed(2)}</td><td>${((x.gifts+x.adjust)/100).toFixed(2)}</td><td><b>${(x.net/100).toFixed(2)}</b></td></tr>`).join('')}</table>
 ${fold('g-compra','Por compra',orders.length,`<label for="gsc">Ordenar por</label><select id="gsc">${[['rec','Más recientes'],['ant','Más antiguas'],['may','Mayor ganancia'],['men','Menor ganancia'],['cli','Cliente (A-Z)']].map(([k,l])=>`<option value="${k}" ${gSortP===k?'selected':''}>${l}</option>`).join('')}</select>
 ${ordersS.map(x=>`<button class="item" data-inv="${esc(x.o.id)}"><div>${esc(cli(x.o).name)}<small>${fdate(x.o.date)} · Pedido ${x.a.known?signed(x.a.profit):'sin costo'}, Envío ${x.b?signed(x.b.profit):'sin factura'}</small></div><div class="r"><b>${signed(x.total)}</b><small>${x.real?'real':'estimada'}</small></div></button>`).join('')||'<p class="empty">No hay compras en este período.</p>'}`)}
 ${fold('g-cli','Por cliente (real)',people.length,`<label for="gsl">Ordenar por</label><select id="gsl">${[['may','Mayor ganancia'],['men','Menor ganancia'],['nom','Nombre (A-Z)']].map(([k,l])=>`<option value="${k}" ${gSortC===k?'selected':''}>${l}</option>`).join('')}</select>
 ${peopleS.map(x=>`<div class="item"><div>${esc(x.c.name)}</div><div class="r">${signed(x.g)}</div></div>`).join('')||'<p class="empty">Sin ganancias cobradas en este período.</p>'}`)}
 ${giftFundBox()}
 <h3>Gastos generales del negocio</h3>
 ${general.map(x=>`<div class="item"><div>${esc(x.type)}<small>${fdate(x.date)} ${esc(x.desc)}</small></div><div class="r">${usd(x.usdCents)} <button class="del" data-rmx="${esc(x.id)}" aria-label="Quitar gasto">✕</button></div></div>`).join('')}
 <p>Los regalos para un cliente se registran en su ficha.</p>
 ${expenseForm()}`;
 $('#ag').onclick=()=>go('agency');
 bindGiftFund();
 $('#bs').onclick=()=>go('buys');
 $('#per').onchange=e=>{period=e.target.value;render()};
 app.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{period=b.dataset.m;render()});
 app.querySelectorAll('[data-inv]').forEach(b=>b.onclick=()=>go('inv',b.dataset.inv));
 bindFolds();
 $('#gsc').onchange=e=>{gSortP=e.target.value;render()};
 $('#gsl').onchange=e=>{gSortC=e.target.value;render()};
 bindExpenses('');
 $('#xt').value='Otro gasto';
};

let buyForm=null;
V.buys=()=>{
 const f=buyForm||(buyForm={store:'Shein',date:today(),total:'',tax:'',ship:'',note:'',ids:[]});
 const free=db.invoices.filter(i=>!isShip(i)&&!i.cancelled&&(!storesOf(i).length||storesOf(i).includes(f.store))&&!db.buys.some(b=>b.store===f.store&&b.orderIds.includes(i.id))).reverse();
 f.ids=f.ids.filter(id=>free.some(i=>i.id===id));
 const box=(k,label,type='text')=>`<div><label for="b_${k}">${label}</label><input id="b_${k}" data-b="${k}" type="${type}" ${type==='text'&&k!=='note'?'inputmode="decimal"':''} value="${esc(f[k])}"></div>`;
 app.innerHTML=`<h2>Compras en tienda</h2>
 <p>Anota cada compra y marca los pedidos que incluye. Lo pagado se reparte entre ellos según lo que lleva cada uno.</p>
 <div class="line">
  <div class="row"><div><label for="bst">Tienda</label><select id="bst">${[...STORES,'Otra'].map(st=>`<option ${st===f.store?'selected':''}>${st}</option>`).join('')}</select></div>${box('date','Fecha','date')}</div>
  <div class="row">${box('total','Total que pagaste (USD)')}<div><label for="bw">Pagado con</label><select id="bw">${walletOptions(f.account||'Zelle',USD_WALLETS)}</select></div></div>
  <div class="row">${box('tax','De eso, taxes (opcional)')}${box('ship','De eso, envío (opcional)')}</div>
  <h3>Pedidos incluidos</h3>
  ${free.map(i=>{const mine=i.items.filter(x=>x.store===f.store);return `<label><input type="checkbox" data-o="${esc(i.id)}" ${f.ids.includes(i.id)?'checked':''}>${esc(cli(i).name)}, ${esc(i.number)}${mine.length?': '+usd(lineSum(mine)):''}</label>`}).join('')||'<p class="empty">No hay pedidos pendientes de esta tienda.</p>'}
  <p class="note" id="minmsg" hidden></p>
  ${box('note','Detalle (opcional)')}
  <div class="actions"><button class="pri wide" id="bok">Registrar compra</button></div>
 </div>
 <h3>Compras registradas</h3>
 ${db.buys.slice().reverse().map(b=>{const list=db.invoices.filter(i=>b.orderIds.includes(i.id)&&!i.cancelled);return `<div class="line"><b>${esc(b.store)}, ${fdate(b.date)}: ${usd(b.usdCents)}</b>
  ${cents(b.tax)||cents(b.ship)?`<div>Taxes ${usd(cents(b.tax))}, envío ${usd(cents(b.ship))}</div>`:''}
  ${list.map(i=>`<div>${esc(cli(i).name)} ${esc(i.number)}: ${usd(buyShare(b,i))}</div>`).join('')}<div>${esc(b.note)}</div>
  <button class="del" data-rmb="${esc(b.id)}">Eliminar compra</button></div>`}).join('')||'<p class="empty">Todavía ninguna.</p>'}`;
 const minimum=()=>{
  const min=cents(db.s['min'+f.store]),got=lineSum(free.filter(i=>f.ids.includes(i.id)).flatMap(i=>i.items.filter(x=>x.store===f.store&&!x.local))),m=$('#minmsg');
  m.hidden=!min||!f.ids.length;
  m.textContent=got>=min?`Llegas al mínimo de ${f.store}: ${usd(got)} de ${usd(min)} sin contar envío local.`:`Te faltan ${usd(min-got)} para el mínimo de ${f.store} (llevas ${usd(got)} sin contar envío local).`;
 };
 minimum();
 $('#bw').onchange=e=>f.account=e.target.value;
 $('#bst').onchange=e=>{f.store=e.target.value;f.ids=[];render()};
 app.querySelectorAll('[data-b]').forEach(e=>e.oninput=()=>f[e.dataset.b]=e.value);
 app.querySelectorAll('[data-o]').forEach(e=>e.onchange=()=>{f.ids=[...app.querySelectorAll('[data-o]:checked')].map(x=>x.dataset.o);minimum()});
 $('#bok').onclick=()=>{
  if(!cents(f.total))return toast('Escribe cuánto pagaste.');
  if(!f.ids.length)return toast('Marca al menos un pedido.');
  db.buys.push({id:uid(),account:f.account||'Zelle',store:f.store,date:f.date||today(),usdCents:cents(f.total),tax:f.tax,ship:f.ship,note:f.note.trim(),orderIds:f.ids});
  for(const id of f.ids){const o=db.invoices.find(i=>i.id===id);if(storeCost(o).known)setStep(o,1)}
  if(save()){buyForm=null;render()}
 };
 app.querySelectorAll('[data-rmb]').forEach(b=>b.onclick=()=>sure(b,()=>{db.buys=db.buys.filter(x=>x.id!==b.dataset.rmb);save();render()}));
};

/* diferencia entre lo pagado a la agencia y lo calculado con tus pesos */
function lotInfo(l){
 const orders=db.invoices.filter(i=>l.orderIds.includes(i.id)&&!i.cancelled);
 const ships=orders.map(shipOf).filter(Boolean);
 const est=ships.reduce((a,i)=>a+money(i).agency,0);
 const lb=ships.reduce((a,i)=>a+Math.round(num(i.weight)*100),0)/100;
 const done=ships.length===orders.length;
 return {orders,ships,est,lb,done,diff:done?l.usdCents-est:0};
}
const chOpen=new Set();
const CH_TYPES=['Arancel aduanal','Cargo extra','Otro'];
function chargesBlock(l,n){
 const ch=l.charges||[],tot=ch.reduce((a,c)=>a+c.cents,0),pas=ch.filter(c=>c.pass).reduce((a,c)=>a+c.cents,0);
 const ord=n.orders;
 return `<details class="lk" data-ch="${esc(l.id)}"${chOpen.has(l.id)?' open':''}><summary>Cargos adicionales${ch.length?' ('+ch.length+')':''}</summary>
  ${ch.length?`<p class="note">Total de cargos ${usd(tot)}${pas?' · pasados al cliente '+usd(pas):''}${tot-pas?' · los demás los absorbes tú':''}</p>`:'<p class="empty">Sin cargos extras ni aranceles.</p>'}
  ${ch.map(c=>{const o=db.invoices.find(i=>i.id===c.orderId);return `<div class="line"><b>${esc(c.type)}: ${usd(c.cents)}</b>${o?' · '+esc(cli(o).name+' '+o.number):''}${c.detail?'<div>Por: '+esc(c.detail)+'</div>':''}
   <label><input type="checkbox" data-cp="${esc(l.id)}|${esc(c.id)}" ${c.pass?'checked':''}>Pasar al cliente, al costo (sale en su factura de envío)</label>
   <button class="del" data-rmc="${esc(l.id)}|${esc(c.id)}">Quitar cargo</button></div>`}).join('')}
  <div class="line" data-cf="${esc(l.id)}"><label>Tipo</label><select data-cft>${CH_TYPES.map(t=>`<option>${t}</option>`).join('')}</select>
   <label>Monto (USD)</label><input data-cfa inputmode="decimal">
   <label>Pedido</label><select data-cfo>${ord.map(o=>`<option value="${esc(o.id)}">${esc(cli(o).name)}, ${esc(o.number)}</option>`).join('')}</select>
   <div data-cfi>${ord.map(o=>`<div data-cfg="${esc(o.id)}" hidden><p class="note">Artículos que trajeron el cargo (si no marcas ninguno, se aplica al envío en general):</p>${o.items.map((it,k)=>`<label><input type="checkbox" data-cfk="${k}">${esc(it.desc||'Artículo')}</label>`).join('')}</div>`).join('')}</div>
   <div class="actions"><button class="wide" data-cfok ${ord.length?'':'disabled'}>Añadir cargo</button></div></div>
 </details>`;
}
V.agency=()=>{
 const used=new Set(db.lots.flatMap(l=>l.orderIds));
 const free=db.invoices.filter(i=>!isShip(i)&&!i.cancelled&&!used.has(i.id)).reverse();
 const diffText=n=>!n.done?`Faltan facturas de envío (${n.ships.length} de ${n.orders.length})`:!n.diff?'Coincide con tus pesos':n.diff>0?`Pagaste ${usd(n.diff)} más de lo calculado`:`Pagaste ${usd(-n.diff)} menos de lo calculado`;
 app.innerHTML=`<h2>Facturas de la agencia</h2>
 <p>Anota cada factura de la agencia (fecha, libras y total pagado) y marca qué pedidos incluye. Los aranceles y cargos extras se añaden después, dentro de cada factura. Cuando todos tengan factura de envío, la diferencia con tus pesos se ajusta sola en Ganancias.</p>
 <div class="line">
  <label for="lag">Agencia</label><select id="lag">${agActive().map(a=>`<option value="${esc(a.id)}">${esc(a.name)}</option>`).join('')||'<option value="">Sin agencias</option>'}</select>
  <div class="row"><div><label for="ld">Fecha</label><input id="ld" type="date" value="${today()}"></div><div><label for="lw">Libras que cobró</label><input id="lw" inputmode="decimal"></div></div>
  <div class="row"><div><label for="la">Total pagado (USD)</label><input id="la" inputmode="decimal"></div><div><label for="lc">Pagado con</label><select id="lc">${walletOptions('Zelle',USD_WALLETS)}</select></div></div>
  <label for="ln">Detalle (opcional)</label><input id="ln">
  <h3>Pedidos incluidos</h3>
  ${free.map(i=>`<label data-oa="${esc((i.order||{}).agencyId||'')}"><input type="checkbox" data-o="${esc(i.id)}">${esc(cli(i).name)}, ${esc(i.number)} (${fdate(i.date)})</label>`).join('')||'<p class="empty">No hay pedidos sin pago de agencia.</p>'}
  <div class="actions"><button class="pri wide" id="lok">Registrar factura</button></div>
 </div>
 <h3>Facturas registradas</h3>
 ${db.lots.slice().reverse().map(l=>{const n=lotInfo(l);return `<div class="line"><b>${fdate(l.date)}: ${usd(l.usdCents)}</b>${agName(l.agencyId)?' · '+esc(agName(l.agencyId)):''}
  <div>Agencia: ${num(l.weight)||'?'} lb. Tus pesos: ${n.lb} lb.</div>
  <div>${esc(n.orders.map(i=>cli(i).name+' '+i.number).join(', '))} ${esc(l.note)}</div>
  <p class="note">${diffText(n)}</p>${chargesBlock(l,n)}<button class="del" data-rml="${esc(l.id)}">Eliminar factura</button></div>`}).join('')||'<p class="empty">Todavía ninguno.</p>'}
 <div class="actions"><button class="wide" id="back">Volver</button></div>`;
 $('#back').onclick=back;
 /* solo se ofrecen los pedidos de la agencia elegida (y los que aún no tienen agencia) */
 const lagFilter=()=>{const a=$('#lag').value;app.querySelectorAll('[data-oa]').forEach(l=>{l.hidden=!!(l.dataset.oa&&l.dataset.oa!==a);if(l.hidden)l.querySelector('input').checked=false})};
 $('#lag').onchange=lagFilter;lagFilter();
 $('#lok').onclick=()=>{
  const a=cents($('#la').value),ids=[...app.querySelectorAll('[data-o]:checked')].map(e=>e.dataset.o);
  if(!a)return toast('Escribe cuánto pagaste.');
  if(!ids.length)return toast('Marca al menos un pedido.');
  const lag=$('#lag').value;
  db.lots.push({id:uid(),agencyId:lag,account:$('#lc').value,date:$('#ld').value||today(),weight:$('#lw').value.trim(),usdCents:a,note:$('#ln').value.trim(),orderIds:ids});
  for(const oid of ids){const o=db.invoices.find(i=>i.id===oid);if(o&&lag){const t=o.order||(o.order={status:ORDER[0],tracking:'',note:''});if(!t.agencyId)t.agencyId=lag}}
  if(save())render();
 };
 app.querySelectorAll('[data-rml]').forEach(b=>b.onclick=()=>sure(b,()=>{db.lots=db.lots.filter(l=>l.id!==b.dataset.rml);save();render()}));
 chargesBind();
};
function chargesBind(){
 const lot=id=>db.lots.find(l=>l.id===id);
 app.querySelectorAll('[data-ch]').forEach(d=>d.ontoggle=()=>{d.open?chOpen.add(d.dataset.ch):chOpen.delete(d.dataset.ch)});
 app.querySelectorAll('[data-cf]').forEach(f=>{
  const so=f.querySelector('[data-cfo]'),show=()=>f.querySelectorAll('[data-cfg]').forEach(g=>{g.hidden=g.dataset.cfg!==so.value;if(g.hidden)g.querySelectorAll('input').forEach(i=>i.checked=false)});
  so.onchange=show;show();
  f.querySelector('[data-cfok]').onclick=()=>{
   const l=lot(f.dataset.cf),c=cents(f.querySelector('[data-cfa]').value);
   if(!l)return;if(!c)return toast('Escribe el monto del cargo.');
   const oid=so.value,o=db.invoices.find(i=>i.id===oid);if(!o)return toast('Elige el pedido.');
   const ks=[...f.querySelectorAll('[data-cfg]:not([hidden]) [data-cfk]:checked')].map(e=>+e.dataset.cfk);
   const detail=ks.map(k=>(o.items[k]||{}).desc||'Artículo').join(', ').slice(0,300);
   (l.charges=l.charges||[]).push({id:uid(),type:f.querySelector('[data-cft]').value,cents:c,orderId:oid,detail,pass:false});
   if(save())render();
  };
 });
 app.querySelectorAll('[data-cp]').forEach(b=>b.onchange=()=>{
  const [li,ci]=b.dataset.cp.split('|'),c=((lot(li)||{}).charges||[]).find(x=>x.id===ci);if(!c)return;
  c.pass=b.checked;
  const o=db.invoices.find(i=>i.id===c.orderId);
  if(c.pass&&o&&!shipOf(o))toast('Saldrá en la factura de envío cuando la crees.');
  else if(c.pass&&o&&shipOf(o).payments.length)toast('Esa factura de envío ya tiene pagos: el cliente verá un saldo nuevo.');
  if(save())render();
 });
 app.querySelectorAll('[data-rmc]').forEach(b=>b.onclick=()=>sure(b,()=>{const [li,ci]=b.dataset.rmc.split('|'),l=lot(li);if(l){l.charges=(l.charges||[]).filter(x=>x.id!==ci);save();render()}}));
}

/* ---- Agencias (Ajustes > Agencias): lista y ficha. Todo privado del dueño ---- */
let agP=(()=>{try{return localStorage.getItem('scandell-agp')||'todo'}catch(e){return 'todo'}})();
let agD=null,agF={st:'pend',tm:'todos',sv:'todos'};
const AG_TIME=[['todos','Cualquiera'],['d7','Hasta 7 días'],['d15','8 a 15 días'],['d30','16 a 30 días'],['m30','Más de 30 días'],['late','Retrasados'],['sin','Sin medir']];
const timeKey=o=>{const t=agTime(o);return !t?'sin':t.n<=7?'d7':t.n<=15?'d15':t.n<=30?'d30':'m30'};
const timeOk=(o,k)=>k==='todos'||(k==='late'?!!(agTime(o)&&agTime(o).late):timeKey(o)===k);
const agOrders=a=>db.invoices.filter(i=>!isShip(i)&&!i.cancelled&&!isTestInv(i)&&(i.order||{}).agencyId===a.id);
const onWay=o=>{const k=stepOf(o);return k>=2&&k<=4};
const lbText=n=>String(Math.round(n*100)/100);
const oneDec=n=>String(Math.round(n*10)/10);
const agName=id=>(agById(id)||{}).name||'';
const agUsed=a=>db.invoices.some(i=>(i.order||{}).agencyId===a.id||(isShip(i)&&i.agencyId===a.id))||db.lots.some(l=>l.agencyId===a.id);
function copyTxt(t,msg){
 const ok=()=>toast(msg||'Copiado.');
 const fb=()=>{const ta=document.createElement('textarea');ta.value=t;ta.style.cssText='position:fixed;opacity:0';document.body.appendChild(ta);ta.select();let done=false;try{done=document.execCommand('copy')}catch(e){}ta.remove();done?ok():toast('No se pudo copiar. Mantén el dedo sobre el texto para copiarlo.')};
 if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(ok).catch(fb);else fb();
}
/* cifras de una agencia en un periodo: envíos facturados por ti, pagos a la agencia y tiempos de sus pedidos */
function agStats(a,m){
 const r={ships:0,lb:0,cost:0,billed:0,profit:0,est:0,paid:0,adjust:0,meas:0,days:0,win:0,prom:0,ontime:0,late:0,open:0,openLate:0};
 for(const i of db.invoices){
  if(i.cancelled||isTestInv(i))continue;
  if(isShip(i)){
   if(agOfShip(i)!==a.id||!m(i.date))continue;
   const mo=money(i);
   r.ships++;r.lb+=num(i.weight);r.cost+=mo.agency;r.billed+=calc(i).sub;
   if(mo.real)r.profit+=mo.profit;else r.est+=mo.profit;
  }else if((i.order||{}).agencyId===a.id){
   const t=agTime(i);if(!t)continue;
   if(t.open){r.open++;if(t.late)r.openLate++;continue}
   if(!m(i.order.arrived))continue;
   r.meas++;r.days+=t.n;
   if(t.max){r.win++;r.prom+=(t.min+t.max)/2;if(t.late)r.late++;else r.ontime++}
  }
 }
 for(const l of db.lots)if(l.agencyId===a.id&&m(l.date)){r.paid+=l.usdCents;r.adjust+=lotInfo(l).diff}
 return r;
}
const agPeriodBar=()=>`<div class="sp">${SUMP.map(([k,l])=>`<button data-agp="${k}" class="${k===agP?'on':''}">${l}</button>`).join('')}</div>`;
const agPeriodBind=pn=>pn.querySelectorAll('[data-agp]').forEach(b=>b.onclick=()=>{agP=b.dataset.agp;try{localStorage.setItem('scandell-agp',agP)}catch(e){}renderSum()});
function agSumHtml(x){
 const r=agStats(x,periodFn(agP));
 const tile=(a,b,c,hi,g)=>`<div${hi||g?` class="${hi?'hi':''}${hi&&g?' ':''}${g?'lk':''}"`:''}${g?` ${g} role="button" tabindex="0"`:''}><span>${a}</span><b>${b}</b><small>${c||'&nbsp;'}</small></div>`;
 const net=r.profit-r.adjust,perLb=r.lb?Math.round(r.cost/r.lb):0,mar=r.lb?Math.round((r.billed-r.cost)/r.lb):0,late=r.late+r.openLate;
 return `<div class="sumc">${agPeriodBar()}<div class="rs">
 ${tile('Envíos',String(r.ships),lbText(r.lb)+' lb')}
 ${tile('Pagado',usd(r.paid),'pagos registrados',0,'data-sgo="agency"')}
 ${tile('Ganancia',signed(net),'cobrada, con el ajuste de pagos',1)}
 ${tile('Por cobrar',signed(r.est),'estimada')}
 ${tile('Costo por lb',r.lb?usd(perLb):'—','según tus pesos')}
 ${tile('Margen por lb',r.lb?signed(mar):'—','cobras menos lo que te cobra')}
 ${tile('Tiempo real',r.meas?oneDec(r.days/r.meas)+' días':'—',r.win?'prometido: '+oneDec(r.prom/r.win)+' días':r.meas?'sin tiempo prometido':'sin pedidos medidos')}
 ${tile('A tiempo',r.win?Math.round(r.ontime/r.win*100)+'%':'—',r.win?r.ontime+' de '+r.win:'sin datos')}
 ${tile('Retrasados',String(late),r.openLate?r.openLate+' aún en camino':'ya recibidos',late>0,'data-agt="late"')}
 </div><p class="muted" style="margin:10px 0 0">Solo cuenta los envíos que facturas tú. Los tiempos van en días corridos, desde que el pedido llega a la agencia.</p></div>`;
}
V.ags=()=>{
 const m=periodFn(agP),L=agList();
 const rows=L.map(a=>({a,r:agStats(a,m),all:agStats(a,()=>true),way:agOrders(a).filter(onWay)}));
 const card=x=>{const a=x.a,late=x.way.filter(o=>{const t=agTime(o);return t&&t.late}).length;
  return `<button class="item" data-ag="${esc(a.id)}" style="display:block;width:100%${a.off?';opacity:.65':''}">
  <div style="display:flex;justify-content:space-between;gap:10px;align-items:baseline"><b style="font-size:16px">${esc(a.name)}${a.off?' <span class="chip">En pausa</span>':''}</b>${late?`<span class="late">${late} retrasado${late>1?'s':''}</span>`:''}</div>
  <small>${esc([a.city,a.state].filter(Boolean).join(', ')||'Sin dirección')}${a.phone?' · '+esc(a.phone):''}</small>
  <small>${SVC.filter(k=>agOffers(a,k)).map(k=>`${esc(SVC_NAME[k].replace('Aéreo ',''))} ${usd(cents(agSvc(a,k).cost))}/lb`).join(' · ')||'Sin tarifas todavía'}</small>
  <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:10px;text-align:left"><div><small>En camino</small><b>${x.way.length}</b></div><div><small>Envíos</small><b>${x.all.ships}</b></div><div><small>Pagado</small><b>${usd(x.all.paid)}</b></div></div></button>`};
 const sumHtml=()=>{
  const tot=rows.reduce((t,x)=>({ships:t.ships+x.r.ships,lb:t.lb+x.r.lb,paid:t.paid+x.r.paid,net:t.net+x.r.profit-x.r.adjust}),{ships:0,lb:0,paid:0,net:0});
  const line=(n,r,id,b)=>`<div class="line${id?' lkr':''}"${id?` data-agl="${esc(id)}" role="button" tabindex="0"`:''} style="${b?'border-top:2px solid var(--line,#ddd)':''}"><div style="display:flex;justify-content:space-between;gap:10px;align-items:baseline"><b>${esc(n)}</b><b>${usd(r.paid)}</b></div><small>${r.ships} envío${r.ships===1?'':'s'} · ${lbText(r.lb)} lb · ganancia ${signed(r.net)}</small></div>`;
  return `<div class="sumc">${agPeriodBar()}${rows.length?rows.map(x=>line(x.a.name,{ships:x.r.ships,lb:x.r.lb,paid:x.r.paid,net:x.r.profit-x.r.adjust},x.a.id)).join(''):'<p class="muted">Todavía no hay agencias.</p>'}${rows.length>1?line('Total',tot,'',1):''}<p class="muted">El dinero es lo pagado a la agencia según tus pagos registrados. Solo cuenta los envíos que facturas tú.</p></div>`;
 };
 sumCur={label:'Resumen de las agencias',html:sumHtml,bind:pn=>{agPeriodBind(pn);pn.querySelectorAll('[data-agl]').forEach(b=>b.onclick=()=>{agD=null;sumOpen=false;go('ag',b.dataset.agl)})}};
 app.innerHTML=`<h2>Agencias</h2>
 <p class="muted">Las agencias que usas para traer tus pedidos. Lo que ves aquí es solo tuyo: no sale en facturas, mensajes ni apps.</p>
 ${rows.map(card).join('')||'<p class="empty">Todavía no tienes agencias.</p>'}
 <div class="actions"><button class="gold wide" id="agnew">+ Nueva agencia</button><button class="wide" id="agpay">Facturas de la agencia</button></div>
 <div class="actions"><button class="wide" id="agback">Volver</button></div>`;
 app.querySelectorAll('[data-ag]').forEach(b=>b.onclick=()=>{agD=null;go('ag',b.dataset.ag)});
 $('#agnew').onclick=()=>{agD=null;go('ag')};
 $('#agpay').onclick=()=>go('agency');
 $('#agback').onclick=back;
};
V.ag=id=>{
 const x=id?agById(id):null;
 if(id&&!x)return swap('ags');
 const key=id||'nueva';
 if(!agD||agD._k!==key){agD=x?JSON.parse(JSON.stringify(x)):{name:'',phone:'',email:'',recipient:'',address:'',address2:'',city:'',state:'',zip:'',note:'',off:false,svc:{}};agD._k=key;agF={st:'pend',tm:'todos',sv:'todos'}}
 const d=agD;d.svc=d.svc||{};for(const k of SVC)d.svc[k]=d.svc[k]||{cost:'',min:'',max:''};
 const f=(k,label,attrs='')=>`<label for="ag_${k}">${label}</label><input id="ag_${k}" data-ag="${k}" ${attrs} value="${esc(d[k])}">`;
 const CP=[['recipient','Nombre'],['phone','Teléfono'],['address','Dirección'],['address2','Apto o suite'],['city','Ciudad'],['state','Estado'],['zip','ZIP']];
 const svBlock=k=>{const v=d.svc[k];return `<div class="line svb"><b>${SVC_NAME[k]}</b>
  <label for="sc_${k}">Te cobra por libra (USD)</label><input id="sc_${k}" data-sv="${k}:cost" inputmode="decimal" placeholder="Vacío si no lo ofrece" value="${esc(v.cost)}">
  <div class="row"><div><label for="sm_${k}">Días mínimo</label><input id="sm_${k}" data-sv="${k}:min" inputmode="numeric" value="${esc(v.min)}"></div><div><label for="sx_${k}">Días máximo</label><input id="sx_${k}" data-sv="${k}:max" inputmode="numeric" value="${esc(v.max)}"></div></div>
  <small class="muted" id="sa_${k}" style="display:block;margin-top:8px"></small></div>`};
 const svNote=k=>{const v=d.svc[k],w=agWin({svc:{[k]:v}},k),c=num(v.cost),p=num(db.s[k]);
  return [w?`Promedio: ${oneDec(w.avg)} días corridos.`:'Sin tiempo prometido: no se mide el retraso.',c&&p?`Tú cobras ${usd(cents(p))} por lb: te quedan ${signed(Math.round((p-c)*100))} por lb.`:c?'Pon tu tarifa en Ajustes > Tarifas por libra para ver tu margen.':''].filter(Boolean).join(' ')};
 /* pedidos de esta agencia */
 const ords=x?agOrders(x):[],way=ords.filter(onWay);
 const inSt=o=>agF.st==='pend'?onWay(o):agF.st==='rec'?stepOf(o)>=5:true;
 const shown=ords.filter(o=>inSt(o)&&timeOk(o,agF.tm)&&(agF.sv==='todos'||(agF.sv==='none'?!o.order.service:o.order.service===agF.sv)))
  .sort((a,b)=>{const ta=agTime(a),tb=agTime(b);return ((tb&&tb.late)||0)-((ta&&ta.late)||0)||((tb&&tb.n)||-1)-((ta&&ta.n)||-1)||b.date.localeCompare(a.date)});
 const row=o=>{const t=agTime(o),sv=o.order.service;
  const tx=agTimeText(o)||(stepOf(o)<3?'Aún no llega a la agencia.':'Sin fecha de llegada a la agencia: ábrelo y ponla.');
  return `<button class="item" data-inv="${esc(o.id)}"><div>${esc(cli(o).name)}${brTag(client(o.clientId))}<small>${esc(o.number)} · ${esc(o.order.status)} · ${sv?esc(SVC_NAME[sv]||sv):'sin servicio'}</small><small>${esc(tx)}</small></div><div class="r">${t?`<b>${t.n} d</b><br>`:''}${lateTag(o)}</div></button>`};
 const sel=(i,opts,v)=>`<select id="${i}">${opts.map(([k,l])=>`<option value="${esc(k)}" ${k===v?'selected':''}>${esc(l)}</option>`).join('')}</select>`;
 const pedBody=`<div class="row"><div><label for="agfs">Estado</label>${sel('agfs',[['pend','En camino'],['rec','Recibidos'],['todos','Todos']],agF.st)}</div><div><label for="agfv">Servicio</label>${sel('agfv',[['todos','Todos'],...SVC.map(k=>[k,SVC_NAME[k]]),['none','Sin servicio']],agF.sv)}</div></div>
  <label for="agft">Tiempo de envío</label>${sel('agft',AG_TIME,agF.tm)}
  <div id="aglist" style="margin-top:10px;scroll-margin-top:90px">${shown.map(row).join('')||'<p class="empty">No hay pedidos con ese filtro.</p>'}</div>`;
 const datBody=`<div class="cpr"><button id="agimp">Importar datos de un archivo</button><input id="agimpf" type="file" accept=".json,.txt,application/json,text/plain" hidden></div>
  <div class="cpr"><button id="cpall">Copiar dirección</button><button id="cpone">Copiar en una línea</button></div>
  ${f('name','Nombre de la agencia')}${f('recipient','Nombre en el paquete o casillero (opcional)')}${f('phone','Teléfono','type="tel" inputmode="tel"')}${f('email','Correo','type="email" autocapitalize="none"')}
  ${f('address','Dirección')}${f('address2','Apto, suite o casillero (opcional)')}
  <div class="row"><div>${f('city','Ciudad')}</div><div>${f('state','Estado','maxlength="20"')}</div><div>${f('zip','ZIP','inputmode="numeric"')}</div></div>
  <p class="muted">Toca para copiar cada dato y pegarlo en el formulario de la tienda:</p><div class="cpr">${CP.map(([k,l])=>`<button data-cp="${k}">${l}</button>`).join('')}</div>
  <label for="ag_note">Notas (opcional)</label><textarea id="ag_note" data-ag="note" rows="2">${esc(d.note)}</textarea>`;
 const svBody=`<p class="muted">Lo que te cobra la agencia por libra (una tarifa fija, sin mínimos) y los días que promete, contados desde que tus artículos llegan a la agencia hasta que los recibes en Cuba. Deja vacío lo que no ofrezca.</p>${SVC.map(svBlock).join('')}`;
 app.innerHTML=`<h2>${x?esc(x.name):'Nueva agencia'}${d.off?' <span class="chip">En pausa</span>':''}</h2>
 ${x&&way.length?`<p class="note${way.some(o=>{const t=agTime(o);return t&&t.late})?' bad':''}">${way.length} pedido${way.length===1?'':'s'} en camino${way.some(o=>{const t=agTime(o);return t&&t.late})?', con retrasos':''}.</p>`:''}
 ${x?fold('ag-ped','Pedidos de esta agencia',way.length,pedBody,true):''}
 ${fold('ag-dat','Datos y dirección',null,datBody,!x)}
 ${fold('ag-svc','Servicios, tarifas y tiempos',null,svBody,!x)}
 <div class="actions"><button id="agback">Volver</button><button class="pri" id="agsave">Guardar agencia</button></div>
 ${x?`<div class="actions"><button class="wide" id="agpay">Facturas de la agencia</button><button id="agoff">${d.off?'Volver a usarla':'Dejar en pausa'}</button><button class="del" id="agrm">Eliminar</button></div><p class="muted">En pausa, la agencia no se ofrece en pedidos y envíos nuevos, pero conserva su historial. Solo puedes eliminarla si no tiene pedidos, envíos ni pagos.</p><div id="agrmbox"></div>`:''}`;
 if(x)sumCur={label:`Resumen de ${x.name}`,html:()=>agSumHtml(x),bind:pn=>{
  agPeriodBind(pn);
  pn.querySelectorAll('[data-sgo]').forEach(b=>b.onclick=()=>go(b.dataset.sgo));
  pn.querySelectorAll('[data-agt]').forEach(b=>b.onclick=()=>{agF={st:'todos',tm:'late',sv:'todos'};sumOpen=false;foldS['ag-ped']=true;render();const e=$('#aglist');if(e)e.scrollIntoView({behavior:'smooth'})});
 }};
 bindFolds();
 app.querySelectorAll('[data-ag]').forEach(e=>e.oninput=()=>{d[e.dataset.ag]=e.value});
 const note=k=>{const n=$('#sa_'+k);if(n)n.textContent=svNote(k)};
 SVC.forEach(note);
 app.querySelectorAll('[data-sv]').forEach(e=>e.oninput=()=>{const [k,fld]=e.dataset.sv.split(':');d.svc[k][fld]=e.value;note(k)});
 app.querySelectorAll('[data-cp]').forEach(b=>b.onclick=()=>{const v=String(d[b.dataset.cp]||'').trim();v?copyTxt(v,b.textContent+' copiado.'):toast('Ese dato está vacío.')});
 $('#agimp').onclick=()=>$('#agimpf').click();
 $('#agimpf').onchange=async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  try{
   const j=JSON.parse(await f.text());
   if(!j||j.tipo!=='agencia')throw 0;
   const t=v=>String(v??'').trim().slice(0,200);
   for(const q of ['name','phone','email','recipient','address','address2','city','state','zip','note'])if(has(j[q]))d[q]=t(j[q]);
   for(const k of SVC){const v=(j.svc||{})[k];if(!v)continue;for(const q of ['cost','min','max'])if(has(v[q])&&/^\d+([.,]\d{1,2})?$/.test(String(v[q]).trim()))d.svc[k][q]=String(v[q]).trim().replace(',','.')}
   foldS['ag-dat']=true;foldS['ag-svc']=true;
   render();toast('Datos cargados. Revisa y toca Guardar agencia.');
  }catch(err){toast('Ese archivo no es de una agencia.')}
 };
 $('#cpall').onclick=()=>{const t=[['Nombre',d.recipient],['Teléfono',d.phone],['Dirección',d.address],['Apto o suite',d.address2],['Ciudad',d.city],['Estado',d.state],['ZIP',d.zip]].filter(([,v])=>String(v||'').trim()).map(([l,v])=>`${l}: ${String(v).trim()}`).join('\n');t?copyTxt(t,'Dirección copiada.'):toast('Todavía no hay dirección.')};
 $('#cpone').onclick=()=>{const t=[d.address,d.address2,d.city,[d.state,d.zip].map(v=>String(v||'').trim()).filter(Boolean).join(' ')].map(v=>String(v||'').trim()).filter(Boolean).join(', ');t?copyTxt(t,'Dirección copiada.'):toast('Todavía no hay dirección.')};
 if(x){
  const fl=()=>{agF={st:$('#agfs').value,sv:$('#agfv').value,tm:$('#agft').value};render()};
  ['#agfs','#agfv','#agft'].forEach(s=>$(s).onchange=fl);
  app.querySelectorAll('[data-inv]').forEach(b=>b.onclick=()=>{backTo=['ag',x.id];go('inv',b.dataset.inv)});
  $('#agpay').onclick=()=>go('agency');
  $('#agoff').onclick=()=>{d.off=!d.off;x.off=d.off;if(save()){toast(d.off?'Agencia en pausa.':'Agencia activa otra vez.');render()}};
  $('#agrm').onclick=e=>{
   if(agUsed(x)){$('#agrmbox').innerHTML='<p class="note">Esta agencia tiene pedidos, envíos o pagos. No se puede eliminar: déjala en pausa y conserva el historial.</p>';return}
   sure(e.target,()=>{db.agencies=db.agencies.filter(a=>a.id!==x.id);agD=null;if(save()){toast('Agencia eliminada.');swap('ags')}});
  };
 }
 $('#agback').onclick=()=>{agD=null;back()};
 $('#agsave').onclick=()=>{
  if(!String(d.name||'').trim())return toast('Escribe el nombre de la agencia.');
  for(const k of SVC){
   const v=d.svc[k];
   if(has(v.cost)&&!num(v.cost))return toast(`Revisa lo que cobra por libra en ${SVC_NAME[k]}.`);
   if((has(v.min)&&!/^\d+$/.test(String(v.min).trim()))||(has(v.max)&&!/^\d+$/.test(String(v.max).trim())))return toast(`Los días de ${SVC_NAME[k]} deben ser números enteros.`);
   if(has(v.min)&&has(v.max)&&+v.min>+v.max)return toast(`En ${SVC_NAME[k]} el mínimo no puede pasar del máximo.`);
  }
  const out={off:!!d.off,svc:{}};
  for(const q of ['name','phone','email','recipient','address','address2','city','state','zip','note'])out[q]=String(d[q]||'').trim();
  for(const k of SVC)out.svc[k]={cost:String(d.svc[k].cost||'').trim(),min:String(d.svc[k].min||'').trim(),max:String(d.svc[k].max||'').trim()};
  let nid=id;
  if(x)Object.assign(x,out);else{nid='ag'+uid();db.agencies=db.agencies||[];db.agencies.push({id:nid,...out})}
  /* si cambian los días, el tiempo prometido de los pedidos aún sin recibir se recalcula solo; los ya recibidos conservan el suyo */
  agD=null;
  if(save()){toast('Agencia guardada.');x?render():swap('ag',nid)}
 };
};
const agOpts=sel=>'<option value="">Sin elegir</option>'+agList().filter(a=>!a.off||a.id===sel).map(a=>`<option value="${esc(a.id)}" ${a.id===sel?'selected':''}>${esc(a.name)}${a.off?' (en pausa)':''}</option>`).join('');
const svcOpts=(agId,sel)=>{const a=agById(agId);return '<option value="">Sin elegir</option>'+SVC.filter(k=>!a||agOffers(a,k)||k===sel).map(k=>`<option value="${k}" ${k===sel?'selected':''}>${SVC_NAME[k]}${a&&!agOffers(a,k)?' (sin tarifa)':''}</option>`).join('')};

V.accounts=()=>{
 const hint={'Efectivo USD':'Ej.: Pago al entregar el pedido','Efectivo CUP':'Ej.: Pago al entregar el pedido','Zelle':'Nombre y correo o teléfono de Zelle','PayPal':'Correo o enlace de PayPal','Transferencia CUP (Transfermóvil)':'Número de tarjeta, titular y teléfono a confirmar'};
 app.innerHTML=`<h2>Cuentas de pago</h2><p>Lo que escribas aquí aparece en las facturas con saldo pendiente. Deja vacío lo que no quieras mostrar.</p>`+
  METHODS.map((m,n)=>`<label for="m${n}">${m}</label><textarea id="m${n}" rows="3" placeholder="${hint[m]}">${esc(db.accounts[m])}</textarea>`+(m.startsWith('Efectivo')?'':`<label for="h${n}">Titular de ${m.replace(' (Transfermóvil)','')} (opcional)</label><input id="h${n}" maxlength="60" placeholder="Nombre de quien recibe" value="${esc((db.s.holders||{})[m]||'')}">`)+(m.startsWith('Transferencia')?`<label for="tpct">Cargo extra por transferencia (%)</label><input id="tpct" inputmode="decimal" maxlength="5" placeholder="Ej.: 10 (vacío = sin cargo)" value="${esc(db.s.transferPct||'')}"><small>Se suma automáticamente en las facturas con saldo en CUP que incluyan transferencia: verás cuánto paga el cliente con ese cargo.</small>`:'')).join('')+
  `<div class="actions"><button class="pri wide" id="ok">Guardar cuentas</button></div>`;
 $('#ok').onclick=()=>{const tp=($('#tpct').value||'').trim().replace(',','.');if(tp&&!(/^\d+(\.\d+)?$/.test(tp)&&+tp<=100))return toast('El cargo debe ser un número entre 0 y 100.');METHODS.forEach((m,n)=>db.accounts[m]=$('#m'+n).value.trim());db.s.holders={};METHODS.forEach((m,n)=>{const h=$('#h'+n);if(h&&h.value.trim())db.s.holders[m]=h.value.trim()});db.s.transferPct=tp&&+tp>0?tp:'';if(save())toast('Cuentas guardadas.')};
};

/* plantillas de los mensajes de cobro y de comprobante: saludo, nota y cierre por canal */
V.tpls=()=>{
 app.innerHTML=`<h2>Plantillas de mensajes</h2><p class="muted">Cambia el saludo, la nota y el cierre de los mensajes de cobro y de comprobante. Usa <b>{nombre}</b> (nombre del cliente) y <b>{tienda}</b> (tu negocio). Si dejas un campo vacío se usa el texto por defecto.</p>`+
 ['wa','sms','mail'].map(ch=>`<h3>${TPL_NAME[ch]}</h3>`+[['hi','Saludo'],['note','Nota'],['bye','Cierre']].map(([k,l])=>`<label for="t_${ch}_${k}">${l}</label><textarea id="t_${ch}_${k}" rows="${k==='hi'||k==='bye'?2:2}" maxlength="300" placeholder="${esc(TPL_DEF[ch][k])}">${esc(((db.s.tpl||{})[ch]||{})[k]||'')}</textarea>`).join('')).join('')+
 `<p class="muted">En WhatsApp puedes usar *negrita*, _cursiva_ y \`\`\`monoespaciado\`\`\`.</p><div class="actions"><button class="pri wide" id="ok">Guardar plantillas</button><button class="wide" id="rs">Volver a lo de fábrica</button></div>`;
 $('#ok').onclick=()=>{db.s.tpl={};for(const ch of ['wa','sms','mail']){db.s.tpl[ch]={};for(const k of ['hi','note','bye']){const v=$('#t_'+ch+'_'+k).value.trim();if(v)db.s.tpl[ch][k]=v}}if(save())toast('Plantillas guardadas.')};
 $('#rs').onclick=()=>{db.s.tpl={};if(save()){toast('Plantillas restauradas.');render()}};
};

const APP_VER='0.10.9 (beta)';
/* ---------- estado de la conexión: franja arriba, como la de Chrome ---------- */
const NET={on:navigator.onLine!==false,back:false};
let netTimer=0,netBusy=false;
function netEl(){
 let b=document.getElementById('netbar');
 if(!b){b=document.createElement('div');b.id='netbar';b.setAttribute('role','status');b.setAttribute('aria-live','polite');b.hidden=true;document.body.appendChild(b)}
 const h=document.querySelector('header');
 if(h&&!h.hidden){if(b.parentNode!==h)h.appendChild(b);b.classList.remove('fx')}
 else{if(b.parentNode!==document.body)document.body.appendChild(b);b.classList.add('fx')}
 if(h)h.classList.toggle('hasnet',!b.hidden&&b.parentNode===h);
 return b;
}
function netShow(){
 const b=netEl();clearTimeout(netTimer);
 if(!NET.on){
  b.classList.remove('on');b.innerHTML='<span>Sin conexión · ves lo último guardado</span><button id="netre" type="button">Reconectar</button>';b.hidden=false;
  document.getElementById('netre').onclick=()=>netCheck(true);
 }else if(NET.back){
  b.classList.add('on');b.innerHTML='<span>De nuevo en línea</span>';b.hidden=false;
  netTimer=setTimeout(()=>{NET.back=false;b.hidden=true;netEl()},3000);
 }else b.hidden=true;
 netEl();
}
function netSet(on,manual){
 const was=NET.on;NET.on=on;document.body.classList.toggle('off',!on);
 if(!on){NET.back=false;netShow();if(manual)NET_SAY('Todavía sin conexión.')}
 else if(!was){NET.back=true;netShow();try{NET_BACK()}catch(e){}}
 else if(manual)NET_SAY('Conexión correcta.');
}
