'use strict';
const KEY='scandell-v1';
const METHODS=['Efectivo USD','Efectivo CUP','Zelle','PayPal','Transferencia CUP (Transfermóvil)'];
const WALLETS=['Efectivo USD','Zelle','PayPal','Efectivo CUP','Tarjeta CUP'];
const USD_WALLETS=['Zelle','PayPal','Efectivo USD'];
const walletOf=m=>String(m||'').startsWith('Transferencia')?'Tarjeta CUP':m;
const inCup=w=>String(w||'').includes('CUP');
const ORDER=['Pedido tomado','Comprado en tienda','En camino a la agencia','En la agencia (Miami)','En camino a Cuba','Recibido en Cuba','Listo para entregar','Entregado'];
const OLD_ORDER={'Recibido':'Pedido tomado','Comprado':'Comprado en tienda'};
const SHIP={air:'Aéreo Estándar',sea:'Marítimo',express:'Aéreo Express'};
/* servicios de envío: Express y Carga (aéreos) y Marítimo. "air" es Carga; en las facturas antiguas se llamaba Aéreo Estándar */
const SVC=['express','air','sea'];
const SVC_NAME={express:'Aéreo Express',air:'Aéreo Carga',sea:'Marítimo'};
const VIPK={express:'vipExpress',air:'vipAir',sea:'vipSea'},VIPK2={express:'vipProExpress',air:'vipProAir',sea:'vipProSea'},VIPK3={express:'socioExpress',air:'socioAir',sea:'socioSea'};
const shipLabel=i=>i.svcName||SHIP[i.method]||'Envío';
const GIFTS=['Recarga móvil','Artículo personalizado','Dulces','Otro regalo','Otro gasto'];
const STORES=['Amazon','Shein','Temu'];
const LOGO_DEF='logo.webp';
const myLogo=()=>(db&&db.s&&db.s.logo)||LOGO_DEF;
const STORE_DEF={feeAmazon:'6.99',feeShein:'2.99',feeTemu:'2.99',minAmazon:'',minShein:'29',minTemu:'20'};
const RATES={express:'9.00',air:'6.00',sea:'3.50',airCost:'2.60',seaCost:'1.79',vipExpress:'',vipAir:'',vipSea:'',vipProExpress:'',vipProAir:'',vipProSea:'',socioExpress:'',socioAir:'',socioSea:''};
const DEF={socioPerks:'Un bono por cada compra pagada de tus amigos.\nDelivery gratis en Cuba (la tienda te dice cuántas veces).\nTarifa por libra preferencial.\nAtención directa y prioridad máxima, con sesión con el CEO incluida.\nEres de los primeros en enterarte de ofertas y servicios nuevos, y tu voto cuenta más en las encuestas.\nInsignia «★ Socio», tu nombre en el muro de socios si quieres y un regalo de la tienda cada año.\nTu enlace de invitación con un premio mejor para quien invites.',groupLink:'https://chat.whatsapp.com/JA842CWFUVRDkPWBQlSh8e',name:"Scandell's Store",phone:'',logo:'',rate:'',next:1,nextShip:1,deliveryCup:'',withdrawPct:'20',rateNote:'Tasa válida por 24 horas.',vipPerks:'Tarifas más económicas para los envíos.\nAcceso a información más detallada sobre tus pedidos, envíos, estados de la cuenta y demás servicios.\nPrioridad a la hora de revisar y realizar tus pedidos.\nPrioridad de entrega a la hora de distribuir cada pedido.\nAtención VIP y reservación de sesiones de conversación e intercambio con el CEO del negocio sobre las dudas y/o problemas existentes.',transferNote:'Las transferencias tienen un cargo adicional del 10%.',...RATES,...STORE_DEF};
const blank=()=>({s:{...DEF},clients:[],invoices:[],accounts:{},expenses:[],lots:[],buys:[],shipments:[],moves:[],credits:[],fund:[],giftw:[],arch:{}});
/* adapta datos guardados con versiones anteriores */
function upgrade(){
 /* si la copia vino incompleta o dañada, cada lista y cada tabla vuelve a tener su forma */
 if(!db.s||typeof db.s!=='object'||Array.isArray(db.s))db.s={...DEF};
 for(const k of ['clients','invoices','expenses','lots','buys','moves','fund','credits'])db[k]=Array.isArray(db[k])?db[k].filter(v=>v&&typeof v==='object'):[];
 for(const k of ['accounts','arch'])if(!db[k]||typeof db[k]!=='object'||Array.isArray(db[k]))db[k]={};
 if(db.agencies&&!Array.isArray(db.agencies))db.agencies=null;
 for(const i of db.invoices){if(!Array.isArray(i.items))i.items=[];i.payments=Array.isArray(i.payments)?i.payments.filter(q=>q&&typeof q==='object'):[]}
 /* el saldo a favor antiguo pasa al Fondo en USD */
 if(db.credits&&db.credits.length){
  db.fund=(db.fund||[]).concat(db.credits.map(c=>({id:c.id,clientId:c.clientId,cur:'USD',amount:c.usdCents/100,kind:c.usdCents>0?'sobrante':c.invoiceId?'uso':'devolucion',payId:c.payId,invoiceId:c.invoiceId,date:c.date})));
  db.credits=[];
 }
 if(!db.fund)db.fund=[];
 if(!Array.isArray(db.giftw))db.giftw=[];
 if(db.s.vipPerks==='Tarifa especial por libra\nAtención prioritaria\nSorpresas y regalos durante el año')db.s.vipPerks=DEF.vipPerks;
 if(!db.arch)db.arch={};
 for(const i of db.invoices){
  i.kind=i.kind||'pedido';
  if(i.kind==='pedido'&&i.taxManual===undefined)i.taxManual=true;
  if(i.order&&OLD_ORDER[i.order.status])i.order.status=OLD_ORDER[i.order.status];
 }
 /* agencias: arranca con "Mi agencia" (la de siempre) y le asigna lo que ya tenías registrado (pagos, envíos y pedidos en camino).
    Sus datos (nombre, dirección, costos) se escriben o se importan desde Ajustes > Agencias: no van en el código porque es público */
 if(!db.agencies){
  const id='ag'+Date.now().toString(36);
  db.agencies=[{id,name:'Mi agencia',phone:'',email:'',recipient:'',address:'',address2:'',city:'',state:'',zip:'',note:'',off:false,
   svc:{express:{cost:'',min:'',max:''},air:{cost:db.s.airCost||'',min:'',max:''},sea:{cost:db.s.seaCost||'',min:'',max:''}}}];
  for(const l of db.lots||[])l.agencyId=id;
  const way={};
  for(const i of db.invoices)if(i.kind==='envio'){i.agencyId=id;if(i.orderId)way[i.orderId]=i.method}
  for(const i of db.invoices)if(i.kind!=='envio'&&i.order&&(ORDER.indexOf(i.order.status)>=2||i.order.arrived)){i.order.agencyId=id;if(way[i.id])i.order.service=way[i.id]}
 }
}
let db=blank();
let damaged=false;
try{const raw=localStorage.getItem(KEY);if(raw){try{const d=JSON.parse(raw);if(!d||typeof d!=='object'||Array.isArray(d))throw 0;db={...db,...d,s:{...DEF,...d.s}}}catch(e){damaged=true;try{localStorage.setItem(KEY+'-danado',raw)}catch(e2){}}}}catch(e){}
upgrade();
/* varios save() seguidos (un toque suele cambiar varias cosas) se agrupan en una sola escritura */
let saveQ=false,dbSize=0,spaceWarned=false;
/* tasa de cambio: las facturas sin pagar siguen la tasa actual; al registrarse el primer pago (o con «tasa fija») queda la del momento */
function floatRates(){
 if(db.s.rateFloat===false)return 0;
 const r=num(db.s.rate);if(!r)return 0;
 let n=0;
 for(const i of db.invoices){
  if(i.cancelled||i.rateFija||(i.payments&&i.payments.length)||!num(i.rate))continue;
  const tg=(typeof branchRate==='function'&&branchRate(i.clientId))||r;
  if(num(i.rate)===tg)continue;
  i.rate=String(tg);n++;
 }
 return n;
}
const saveNow=()=>{saveQ=false;try{floatRates();const t=JSON.stringify(db);localStorage.setItem(KEY,t);dbSize=t.length;syncSoon();
 if(dbSize>3500000&&!spaceWarned){spaceWarned=true;toast('Tu información ocupa casi todo el espacio de la app. Haz una copia de seguridad y quita el logo o facturas viejas.')}return true}
 catch(e){toast('No se pudo guardar. Libera espacio o quita el logo.');return false}};
const save=()=>{if(!saveQ){saveQ=true;queueMicrotask(saveNow)}return true};
/* busca un cliente sin recorrer toda la lista en cada factura (con miles de facturas se nota) */
let cIdx=new Map(),cIdxN=-1,cIdxA=null;
const findClient=id=>{const a=db.clients;if(cIdxA!==a||cIdxN!==a.length){cIdx=new Map();a.forEach((c,n)=>{if(!cIdx.has(c.id))cIdx.set(c.id,n)});cIdxA=a;cIdxN=a.length}const n=cIdx.get(id),c=n===undefined?undefined:a[n];return c&&c.id===id?c:a.find(x=>x.id===id)};

const $=s=>document.querySelector(s);
const app=$('#app');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const num=v=>{const n=parseFloat(String(v??'').replace(',','.'));return isFinite(n)&&n>0?n:0};
const cents=v=>Math.round(num(v)*100);
const usd=c=>(c/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})+' USD';
const cup=(c,rate)=>Math.round(c/100*num(rate)).toLocaleString('en-US')+' CUP';
const today=()=>{const d=new Date();return new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)};
const fdate=s=>{if(!s)return'';s=String(s);if(s.length>10&&/T\d\d:\d\d/.test(s)&&/(Z|[+-]\d\d:?\d\d)$/.test(s)){const d=new Date(s);if(!isNaN(d))return String(d.getDate()).padStart(2,'0')+'/'+String(d.getMonth()+1).padStart(2,'0')+'/'+d.getFullYear()}return s.slice(0,10).split('-').reverse().join('/')};
let toastT;
function toast(m){const t=$('#toast');t.textContent=m;t.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>t.hidden=true,4500)}

/* 0.50 USD por unidad hasta 5 USD; 10% por encima */
const autoTax=items=>items.reduce((a,i)=>{const p=cents(i.price);return a+(p?Math.round(num(i.qty)*Math.max(50,Math.round(p*.1))):0)},0);
const isShip=i=>i.kind==='envio';
/* peso por artículo (si el cliente lo pidió): [{n:'2 x Zapatos',w:'3.5 lb'}] */
const wBreak=i=>isShip(i)&&i.perItem&&Array.isArray(i.itemW)?i.itemW.filter(x=>num(x.w)).map(x=>({n:`${num(x.q)} x ${x.d}`,w:num(x.w)+' lb'})):[];
/* el Delivery se fija en CUP; las facturas antiguas lo tienen en USD */
const cupNum=v=>num(String(v??'').replace(/[.,\s](?=\d{3}(\D|$))/g,''));
const toUsd=(v,rate)=>num(rate)?Math.round(cupNum(v)/num(rate)*100):0;
const feeUsd=i=>!i.delivery?0:i.deliveryFeeCup!==undefined?toUsd(i.deliveryFeeCup,i.rate):cents(i.deliveryFee);
const courierUsd=i=>!i.delivery?0:i.deliveryCostCup!==undefined?toUsd(i.deliveryCostCup,i.rate):cents(i.deliveryCost);
const cupText=n=>Math.round(n).toLocaleString('en-US')+' CUP';
/* total en CUP sin que la conversión altere la tarifa de Delivery */
function totalCup(i){
 const t=calc(i),exact=isShip(i)&&i.delivery&&i.deliveryFeeCup!==undefined;
 return exact?(t.total-t.ship)/100*num(i.rate)+cupNum(i.deliveryFeeCup):t.total/100*num(i.rate);
}
const dueCup=i=>{const t=calc(i);return t.paid?t.due/100*num(i.rate):totalCup(i)};
const feeText=i=>isShip(i)&&i.deliveryFeeCup!==undefined?`${cupText(cupNum(i.deliveryFeeCup))} (${usd(calc(i).ship)})`:usd(calc(i).ship);
/* peso en centésimas de libra para no arrastrar errores de redondeo */
const byWeight=(w,rate)=>Math.round(Math.round(num(w)*100)*cents(rate)/100);
const names=l=>l.map(i=>i.desc.trim()||'artículo').join(', ');
/* envío que cobra cada tienda: local (ya en Miami) o por no llegar al mínimo */
/* clave de tienda: las tiendas "Otra" se separan por el nombre que escribió el cliente */
const storeKey=i=>i.store==='Otra'?'Otra:'+(i.storeName||'').trim():(i.store||'');
const storeShow=k=>k.startsWith('Otra:')?(k.slice(5)||'Otra'):k;
const storeKeys=l=>[...new Set(l.map(storeKey).filter(Boolean))];
function feeLines(inv){
 const out=[];
 if(isShip(inv)){
  /* cargos de la agencia que el dueño decidió pasar al cliente, al costo; el nombre de la agencia nunca sale */
  for(const l of db.lots||[])for(const c of l.charges||[])if(c.pass&&c.orderId&&c.orderId===inv.orderId)out.push({label:c.type==='Otro'?'Cargo adicional':c.type,detail:c.detail||'este envío',cents:c.cents});
  return out;
 }
 for(const st of storeKeys(inv.items)){
  const mine=inv.items.filter(i=>storeKey(i)===st),v=(inv.storeFees||{})[st]||{},base=STORES.includes(st),show=storeShow(st);
  const local=mine.filter(i=>i.local),rest=mine.filter(i=>!i.local&&!(i.joint&&local.length));
  const c=cents(v.local??(base?db.s['fee'+st]:''));
  if(c)for(const it of local)out.push({label:st==='Amazon'?'Envío Amazon':'Envío local '+show,detail:names([it]),cents:c});
  if(base&&rest.length&&cents(v.min))out.push({label:`Envío ${st} (bajo el mínimo)`,detail:names(rest),cents:cents(v.min)});
 }
 return out;
}
function calc(inv){
 const sub=isShip(inv)?byWeight(inv.weight,inv.priceLb):inv.items.reduce((a,i)=>a+Math.round(num(i.qty)*cents(i.price)),0);
 const disc=Math.min(cents(inv.discount),sub);
 const tax=isShip(inv)?0:inv.taxManual?cents(inv.tax):autoTax(inv.items);
 const ship=isShip(inv)?feeUsd(inv):cents(inv.ship);
 const fees=feeLines(inv),stores=fees.reduce((a,f)=>a+f.cents,0);
 const total=sub-disc+tax+ship+stores;
 const paid=(inv.payments||[]).reduce((a,p)=>a+p.usdCents,0);
 return {sub,disc,tax,ship,fees,total,paid,due:Math.max(total-paid,0)};
}
const has=v=>v!==undefined&&String(v).trim()!=='';
/* tarifa por libra de un cliente: la suya propia > Socio > VIP Pro > VIP > normal (cada nivel vacío usa el de abajo) */
const ratePrice=(c,m)=>{if(!c||!c.vip)return db.s[m];if(has(c[m+'Price']))return c[m+'Price'];if(c.socio&&has(db.s[VIPK3[m]]))return db.s[VIPK3[m]];if((c.vipPro||c.socio)&&has(db.s[VIPK2[m]]))return db.s[VIPK2[m]];return has(db.s[VIPK[m]])?db.s[VIPK[m]]:db.s[m]};
const ratePriceLevel=(lv,m)=>ratePrice(lv==='normal'?null:{vip:true,vipPro:lv==='pro'||lv==='socio',socio:lv==='socio'},m);
/* saldo a favor: dinero del cliente que aún no se ha usado */
const FUND_KIND={compensacion:'Compensación por demora',deposito:'Depósito al fondo',sobrante:'Sobrante de un pago',uso:'Aplicado a una factura',devolucion:'Devolución del fondo',ajuste:'Ajuste',comision:'Comisión por compras de tus amigos',vencida:'Comisión vencida (90 días sin usar)'};
/* el fondo conserva la moneda en que se depositó */
const fundBal=id=>{const r={USD:0,CUP:0};for(const f of db.fund)if(f.clientId===id)r[f.cur]+=f.amount;r.USD=Math.round(r.USD*100)/100;r.CUP=Math.round(r.CUP*100)/100;return r};
const hasFund=id=>{const b=fundBal(id);return b.USD>0||b.CUP>0};
const fundText=b=>[b.USD>0&&usd(Math.round(b.USD*100)),b.CUP>0&&cupText(b.CUP)].filter(Boolean).join(' + ')||'0.00 USD';
const fundAmt=(cur,a)=>cur==='CUP'?cupText(Math.abs(a)):usd(Math.round(Math.abs(a)*100));
/* ¿el fondo que dejaron estos cobros ya se gastó o se devolvió? Solo cuentan los cobros con identificador */
function fundShort(clientId,pays){
 const bal=fundBal(clientId),ids=pays.map(p=>p.id).filter(Boolean);
 if(!ids.length)return null;
 for(const cur of ['USD','CUP']){
  const given=db.fund.filter(f=>f.payId&&f.amount>0&&f.cur===cur&&ids.includes(f.payId)).reduce((a,f)=>a+f.amount,0);
  if(given>bal[cur]+1e-9)return {cur,given,bal:bal[cur]};
 }
 return null;
}
const fundWarning=(clientId,pays)=>{const sh=fundShort(clientId,pays);return sh?`Esta factura le dejó ${fundAmt(sh.cur,sh.given)} en el fondo y hoy ${sh.bal>0?'solo le quedan '+fundAmt(sh.cur,sh.bal):'ya no le queda nada'}: lo usó en otra factura o se lo devolviste. Si sigues, su fondo quedará en negativo.`:''};
/* deshace lo que un cobro dejó: su vuelto y su fondo (keep* conserva lo que no sea el fondo usado) */
function unlinkPays(pays,o={}){
 const ids=pays.map(p=>p.id).filter(Boolean);
 if(!o.keepMoves)db.moves=db.moves.filter(m=>!ids.includes(m.payId));
 db.fund=db.fund.filter(f=>!(f.payId&&ids.includes(f.payId)&&!(o.keepFund&&f.amount>0)));
}
const fundLine=b=>[b.USD&&usd(Math.round(b.USD*100)),b.CUP&&cupText(b.CUP)].filter(Boolean).join(' + ')||'0.00 USD';
const dayRate=()=>num(db.s.dayRate)||num(db.s.rate);
const fundValue=id=>{const b=fundBal(id),r=dayRate();return b.USD+(r?b.CUP/r:0)};
const lineSum=l=>l.reduce((a,i)=>a+Math.round(num(i.qty)*cents(i.price)),0);
const storesOf=o=>[...new Set(o.items.map(i=>i.store).filter(Boolean))];
/* reparte lo pagado en una compra según lo que lleva cada pedido de esa tienda */
function buyShare(b,o){
 const list=db.invoices.filter(i=>b.orderIds.includes(i.id)&&!i.cancelled);
 const weight=i=>lineSum(i.items.filter(x=>x.store===b.store))||lineSum(i.items);
 const all=list.reduce((a,i)=>a+weight(i),0);
 let used=0,sum=0;
 for(const i of list){
  sum+=weight(i);
  const upTo=all?Math.round(b.usdCents*sum/all):0;
  if(i.id===o.id)return upTo-used;
  used=upTo;
 }
 return 0;
}
function storeCost(o){
 const mine=db.buys.filter(b=>b.orderIds.includes(o.id));
 if(!mine.length)return {shared:false,known:has(o.costStore),cents:cents(o.costStore),missing:[]};
 const missing=storesOf(o).filter(st=>!mine.some(b=>b.store===st));
 return {shared:true,known:!missing.length,cents:mine.reduce((a,b)=>a+buyShare(b,o),0),missing};
}
/* costos y ganancia: privados, nunca salen en la factura */
/* facturas de clientes de una sucursal de prueba: no cuentan en Caja, ganancias ni deudas */
const isTestInv=i=>{const c=findClient(i.clientId);return !!(c&&c.branch&&(sucs.find(x=>x.id===c.branch.id)||{}).prueba)};
function money(inv){
 const t=calc(inv);
 const sc=isShip(inv)?null:storeCost(inv);
 const store=sc?sc.cents:0;
 const agency=isShip(inv)?byWeight(inv.weight,inv.costLb)+t.fees.reduce((a,f)=>a+f.cents,0):0;
 const courier=isShip(inv)?courierUsd(inv):0;
 const known=!sc||sc.known;
 const tip=(inv.payments||[]).reduce((a,p)=>a+(p.tip||0),0);
 return {total:t.total+tip,store,agency,courier,known,profit:t.total+tip-store-agency-courier,real:t.total>0&&t.due===0&&!isTestInv(inv)};
}
const orderOf=inv=>isShip(inv)?db.invoices.find(i=>i.id===inv.orderId):inv;
const shipOf=o=>db.invoices.find(i=>isShip(i)&&i.orderId===o.id&&!i.cancelled);
const days=(a,b)=>a&&b?Math.round((Date.parse(b)-Date.parse(a))/864e5):null;
const dayText=n=>n===null||n<0?'':`${n} día${n===1?'':'s'}`;
const kindName=i=>isShip(i)?'Envío':'Pedido';
const signed=c=>(c<0?'-':'')+usd(Math.abs(c));
/* ---- Agencias: datos PRIVADOS del dueño. Nunca salen en facturas, textos de WhatsApp, app de clientes, sucursales ni servidor ---- */
const agList=()=>db.agencies||[];
const agById=id=>agList().find(a=>a.id===id);
const agActive=()=>agList().filter(a=>!a.off);
const agDefault=()=>agActive()[0]||agList()[0]||null;
const agSvc=(a,k)=>(a&&a.svc&&a.svc[k])||{};
const agOffers=(a,k)=>num(agSvc(a,k).cost)>0;
/* tiempo prometido en días corridos; el promedio sale del punto medio entre mínimo y máximo */
function agWin(a,k){const v=agSvc(a,k),lo=num(v.min),hi=num(v.max)||lo;if(!hi)return null;const mn=Math.min(lo||hi,hi);return {min:mn,max:hi,avg:Math.round((mn+hi)*5)/10}}
const agCostFor=(id,k)=>{const a=agById(id);return a?(agOffers(a,k)?String(agSvc(a,k).cost):''):String(db.s[k+'Cost']||'')};
const agOfShip=i=>{const o=orderOf(i);return (o&&o.order&&o.order.agencyId)||i.agencyId||''};
/* congela el tiempo prometido cuando llega el pedido, para que cambiar los días de la agencia no altere el historial */
function freezeProm(o){const t=o.order;if(!t||t.pMax)return;const w=agWin(agById(t.agencyId),t.service);if(w){t.pMin=w.min;t.pMax=w.max}}
/* tiempo en la agencia: desde que el pedido llega a la agencia hasta "Recibido en Cuba" (o hasta hoy si sigue en camino) */
function agTime(o){
 const t=o.order||{};if(!t.inAgency)return null;
 const n=days(t.inAgency,t.arrived||today());
 if(n===null||n<0)return null;
 const w=agWin(agById(t.agencyId),t.service),open=!t.arrived,fz=!open&&t.pMax;
 const max=fz?t.pMax:w?w.max:0,min=fz?t.pMin:w?w.min:0;
 return {n,open,min,max,late:max&&n>max?n-max:0,since:t.inAgency};
}
const lateTag=o=>{const t=agTime(o);return t&&t.late?`<span class="late">+${t.late} día${t.late===1?'':'s'}</span>`:''};
/* texto del tiempo de un pedido, solo para el dueño */
function agTimeText(o){
 const t=agTime(o),x=o.order||{},a=agById(x.agencyId);
 if(!t)return x.arrived&&a&&agWin(a,x.service)?'Pon la fecha en que llegó a la agencia para medir el tiempo de este pedido.':'';
 const win=t.max?(t.min&&t.min!==t.max?`${t.min} a ${t.max}`:`${t.max}`):'';
 if(t.open)return `Lleva ${dayText(t.n)} en la agencia${win?` (prometido: ${win} días)`:''}.${t.late?` Va ${dayText(t.late)} sobre el máximo.`:''}`;
 return `Tardó ${dayText(t.n)} desde la agencia${win?` (prometido: ${win} días)`:''}.${t.late?` Se pasó ${dayText(t.late)}.`:t.max?' Llegó a tiempo.':''}`;
}
function status(inv){
 if(inv.cancelled)return 'Cancelada';
 const t=calc(inv);
 if(t.total>0&&t.due===0)return 'Pagada';
 if(inv.dueDate&&inv.dueDate<today())return 'Vencida';
 return t.paid>0?'Parcial':'Pendiente';
}
const client=id=>findClient(id)||{name:'Cliente eliminado',phone:'',address:'',email:''};
const cli=inv=>{const c=inv.client||client(inv.clientId),nick=c.nick||client(inv.clientId).nick;return inv.useNick&&nick?{...c,name:nick}:c};
const callName=c=>c.useNick&&c.nick?c.nick:c.name;
/* primer nombre, sin tratamientos como Sr. o Dra. */
const firstName=n=>String(n||'').trim().split(/\s+/).find(w=>!/^(sr|sra|srta|dr|dra|lic|ing)\.?$/i.test(w))||'';
const thanks=n=>firstName(n)?`¡Gracias, ${firstName(n)}, por tu preferencia!`:'¡Gracias por tu preferencia!';
const chip=s=>`<span class="chip ${s}">${s==='Parcial'?'Pago parcial':s}</span>`;
const waPhone=p=>{const d=String(p||'').replace(/\D/g,'');return d.length===8?'53'+d:d};

const PIN_KEY='scandell-pin',BACKUP_KEY='scandell-backup';
const read=k=>{try{return localStorage.getItem(k)}catch(e){return null}};
const write=(k,v)=>{try{v===null?localStorage.removeItem(k):localStorage.setItem(k,v);return true}catch(e){return false}};
const pinData=()=>{try{return JSON.parse(read(PIN_KEY))}catch(e){return null}};
async function hash(salt,text){
 const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(salt+text));
 return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
}
let fails=0,waitUntil=0;
function setLocked(on){
 $('#lock').hidden=!on;
 document.querySelectorAll('header,#sumwrap,main,nav').forEach(e=>e.inert=on);
}
function lock(recover=false){
 if(!pinData())return;
 setLocked(true);
 $('#lock').innerHTML=`<img alt="" src="${esc(myLogo())}"><b style="font:700 22px Georgia,serif">${esc(db.s.name)}</b>
 <form id="lf"><label for="li" style="color:#d6d3dc">${recover?'Código de recuperación':'Escribe tu PIN'}</label>
 <input id="li" type="${recover?'text':'password'}" ${recover?'autocapitalize="characters"':'inputmode="numeric" maxlength="6"'} autocomplete="off">
 <button class="gold">${recover?'Recuperar y quitar el PIN':'Entrar'}</button></form><p id="lm" role="alert"></p>
 <button class="link" id="lr">${recover?'Volver al PIN':'Olvidé mi PIN'}</button>`;
 $('#lr').onclick=()=>lock(!recover);
 $('#lf').onsubmit=async e=>{
  e.preventDefault();
  if(Date.now()<waitUntil)return $('#lm').textContent=`Espera ${Math.ceil((waitUntil-Date.now())/1000)} segundos.`;
  const d=pinData(),v=recover?$('#li').value.toUpperCase().replace(/[^A-Z0-9]/g,''):$('#li').value;
  if(await hash(d.salt,v)===(recover?d.rec:d.pin)){
   fails=0;if(recover){write(PIN_KEY,null);toast('PIN quitado. Crea uno nuevo en Ajustes.')}
   setLocked(false);return;
  }
  $('#li').value='';
  if(++fails>=5){fails=0;waitUntil=Date.now()+30000;$('#lm').textContent='Demasiados intentos. Espera 30 segundos.'}
  else $('#lm').textContent=recover?'Código incorrecto.':'PIN incorrecto.';
 };
 $('#li').focus();
}
/* vuelve a pedir el PIN al volver a la app, pasado el tiempo que elijas (por defecto 1 minuto) */
let hiddenAt=0;
const lockSecs=()=>{let v=null;try{v=localStorage.getItem('scandell-locksecs')}catch(e){}return v===null||v===''||isNaN(+v)?60:+v};
document.addEventListener('visibilitychange',()=>{
 if(document.hidden)hiddenAt=Date.now();
 else if(hiddenAt&&lockSecs()>0&&Date.now()-hiddenAt>lockSecs()*1000&&$('#lock').hidden)lock();
});
function securityBox(){
 const box=$('#sec');
 if(pinData()){
  box.innerHTML=`<p>El PIN está activado. Se pide al abrir la app y cuando vuelves a ella pasado el tiempo que elijas.</p>
  <label for="lks">Pedir mi PIN cuando vuelvo a la app</label><select id="lks">${[[0,'Nunca'],[30,'A los 30 segundos'],[60,'Al minuto'],[300,'A los 5 minutos'],[900,'A los 15 minutos']].map(([v,t])=>`<option value="${v}" ${lockSecs()===v?'selected':''}>${t}</option>`).join('')}</select>
  <label for="po">PIN actual (para quitarlo o cambiarlo)</label><input id="po" type="password" inputmode="numeric" maxlength="6" autocomplete="off">
  <div class="actions"><button class="del" id="poff">Quitar PIN</button><button id="pnow">Bloquear ahora</button></div>`;
  $('#pnow').onclick=()=>lock();
  $('#lks').onchange=e=>{try{localStorage.setItem('scandell-locksecs',e.target.value)}catch(x){}toast('Listo. Se aplicará la próxima vez que salgas de la app.')};
  $('#poff').onclick=async()=>{const d=pinData();if(await hash(d.salt,$('#po').value)!==d.pin)return toast('Ese no es tu PIN actual.');write(PIN_KEY,null);securityBox();toast('PIN quitado.')};
  return;
 }
 box.innerHTML=`<p>Protege tus clientes y tus ganancias de miradas ajenas.</p>
 <div class="row"><div><label for="p1">PIN (4 a 6 números)</label><input id="p1" type="password" inputmode="numeric" maxlength="6" autocomplete="off"></div><div><label for="p2">Repítelo</label><input id="p2" type="password" inputmode="numeric" maxlength="6" autocomplete="off"></div></div>
 <div class="actions"><button class="pri wide" id="pon">Activar PIN</button></div>`;
 $('#pon').onclick=()=>{
  const a=$('#p1').value;
  if(!/^\d{4,6}$/.test(a))return toast('El PIN debe tener de 4 a 6 números.');
  if(a!==$('#p2').value)return toast('Los dos PIN no coinciden.');
  const code=[...crypto.getRandomValues(new Uint8Array(8))].map(n=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[n%32]).join('');
  box.innerHTML=`<div class="line"><p>Anota este <b>código de recuperación</b> fuera de la app. Es la única forma de entrar si olvidas el PIN.</p><p class="code">${code}</p><div class="actions"><button class="gold wide" id="psave">Ya lo anoté, activar PIN</button></div></div>`;
  $('#psave').onclick=async()=>{
   const salt=uid()+uid();
   if(!write(PIN_KEY,JSON.stringify({salt,pin:await hash(salt,a),rec:await hash(salt,code)})))return toast('No se pudo guardar el PIN.');
   securityBox();toast('PIN activado.');
  };
 };
}
/* espacio que ocupan los datos guardados en el teléfono (el navegador da unos 5 millones de caracteres) */
const spaceTxt=()=>{let n=0;try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);n+=k.length+(localStorage.getItem(k)||'').length}}catch(e){return 'no se pudo medir'}return (n<1e5?Math.max(1,Math.round(n/1e3))+' KB':(n/1e6).toFixed(1)+' MB')+' de unos 5 MB'};
/* ¿el servidor de Cloudflare es el que esta versión de la app espera? */
const SERVER_NEED='2026-12-17.10';
async function checkServer(){
 const el=$('#srvver'),p=portal();if(!el)return;
 if(!p.server){el.textContent='';return}
 try{
  const r=await fetch(p.server.replace(/\/+$/,'')+'/api/version',{cache:'no-store'});
  if(!$('#srvver'))return;
  if(r.status===404){el.textContent='Servidor: versión anterior. Pega el archivo servidor.js nuevo en Cloudflare.';el.style.color='var(--bad)';return}
  const d=await r.json();
  if(String(d.version||'')>=SERVER_NEED){el.textContent='Servidor al día ('+d.version+').';el.style.color='var(--ok)'}
  else{el.textContent='Servidor desactualizado ('+d.version+'). Pega el archivo servidor.js nuevo en Cloudflare.';el.style.color='var(--bad)'}
 }catch(e){if($('#srvver')){el.textContent='Servidor: sin conexión ahora.';el.style.color='var(--muted)'}}
}
/* días desde la última copia; null si nunca se hizo */
const backupAge=()=>read(BACKUP_KEY)?days(read(BACKUP_KEY),today()):null;
let invTime='todos';
let invSort=(()=>{try{return localStorage.getItem('scandell-invsort')||'rec'}catch(e){return 'rec'}})();
let shipSv='todos',shipAg='todos';
let filter='Todas',kind='todas',query='',origin='todas',view=['menu'];
/* cada pantalla es una entrada del historial, para que funcione el Atrás del móvil */
let depth=0;
const still=matchMedia('(prefers-reduced-motion: reduce)');
/* dir: 1 avanza (entra por la derecha), -1 retrocede */
let moving;
function show(dir=1){
 sumOpen=false;
 if(view[0]==='inv')app.innerHTML='<p class="empty">Preparando la factura…</p>';
 render();scrollTo(0,0);
 if(moving)moving.cancel();
 if(!still.matches&&app.animate)moving=app.animate([{transform:`translateX(${28*dir}px)`,opacity:.2},{transform:'none',opacity:1}],{duration:150,easing:'ease-out'});
}
let nextDir=1;
function go(...v){
 if(JSON.stringify(v)!==JSON.stringify(view)){view=v;history.pushState({v,n:++depth},'')}
 const d=nextDir;nextDir=1;show(d);
}
function swap(...v){view=v;history.replaceState({v,n:depth},'');show()}
function back(){depth?history.back():swap('menu')}
addEventListener('popstate',e=>{const st=e.state||{v:['menu'],n:0};const dir=st.n<depth?-1:1;view=st.v;depth=st.n;show(dir)});
function render(){
 $('#bk').hidden=view[0]==='menu';document.querySelector('header').classList.toggle('in',view[0]!=='menu');
 $('#hname').textContent=db.s.name;novBell();
 $('#hlogo').src=myLogo();
 const tab={reports:'menu',report:'menu',menu:'menu',cash:'cash',archive:'cash',todo:'menu',requests:'menu',request:'menu',branches:'branches',branch:'branches',notices:'branches',news:'menu',summary:'clients',buys:'profit',agency:'profit',new:'home',shipedit:'home',profit:'profit',home:'home',edit:'home',inv:'home',clients:'clients',client:'clients',accounts:'menu',ags:'menu',ag:'menu',settings:'menu'}[view[0]];
 document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('on',b.dataset.go===tab));
 sumCur=null;
 V[view[0]](view[1]);
 renderSum();
}
/* barra fija de Resumen del negocio, debajo del encabezado */
let sumCur=null;
function renderSum(){
 const w=$('#sumwrap'),b=$('#sumbtn'),pn=$('#sumpanel');if(!w)return;
 if(!sumCur){w.hidden=true;pn.hidden=true;return}
 w.hidden=false;$('#sumlbl').textContent=sumCur.label;
 b.setAttribute('aria-expanded',sumOpen);pn.hidden=!sumOpen;
 if(!sumOpen)return;
 pn.innerHTML='<div>'+sumCur.html()+'</div>';
 if(sumCur.bind)sumCur.bind(pn);
 fixGrids(pn);
}
$('#sumbtn').onclick=()=>{sumOpen=!sumOpen;renderSum()};
const setHH=()=>document.documentElement.style.setProperty('--hh',document.querySelector('header').offsetHeight+'px');
setHH();addEventListener('resize',setHH);if(window.ResizeObserver)new ResizeObserver(setHH).observe(document.querySelector('header'));
/* si la última casilla de una cuadrícula queda sola en su fila, ocupa todo el ancho */
function fixGrids(root){
 (root||app).querySelectorAll('.totals,.rs,.menu,.hg,[style*="display:grid"]').forEach(g=>{
  if(getComputedStyle(g).display!=='grid')return;
  const k=[...g.children].filter(c=>c.offsetParent!==null);if(k.length<2)return;
  const a=k[k.length-1],b=k[k.length-2];
  if(a.offsetTop>b.offsetTop+2&&a.offsetWidth<g.clientWidth*.8&&getComputedStyle(a).gridColumnEnd==='auto')a.style.gridColumn='1 / -1';
 });
}
let gfT=0;new MutationObserver(()=>{cancelAnimationFrame(gfT);gfT=requestAnimationFrame(()=>fixGrids(app))}).observe(app,{childList:true,subtree:true});
const V={};
const stepOf=o=>Math.max(0,ORDER.indexOf((o.order||{}).status));
function setStep(o,n){
 const t=o.order||(o.order={status:ORDER[0],tracking:'',note:''});
 if(ORDER.indexOf(t.status)<n)t.status=ORDER[n];
}
function pending(){
 const orders=db.invoices.filter(i=>!isShip(i)&&!i.cancelled);
 const debts=new Map();
 for(const i of db.invoices){
  if(i.cancelled||!calc(i).due||isTestInv(i))continue;
  const k=i.clientId;
  if(!debts.has(k))debts.set(k,[]);
  debts.get(k).push(i);
 }
 return {
  buy:orders.filter(o=>stepOf(o)===0&&!shipOf(o)&&!(o.order||{}).arrived),
  invoice:orders.filter(o=>!shipOf(o)&&stepOf(o)>=5&&stepOf(o)<7),
  deliver:orders.filter(o=>shipOf(o)&&stepOf(o)<7),
  debts:[...debts.values()]
 };
}
function reminder(list){
 const c=cli(list[list.length-1]);
 const total=list.reduce((a,i)=>a+calc(i).due,0),inCup=list.reduce((a,i)=>a+dueCup(i),0);
 return [`Hola ${c.name}, te escribimos de ${db.s.name}.`,'','Te recordamos tu saldo pendiente:',
  ...list.map(i=>`• Factura de ${kindName(i)} ${i.number}: ${usd(calc(i).due)} / ${cupText(dueCup(i))}`),'',
  `*Total:* ${usd(total)} / ${cupText(inCup)}`,'',thanks(c.name)].join('\n');
}
const brTag=c=>c&&c.branch?` <span style="display:inline-block;font-size:11px;font-weight:700;background:#fde7f0;color:#a3204f;border-radius:10px;padding:1px 8px;margin-left:4px">${esc(c.branch.name||'Sucursal')}</span>${(sucs.find(x=>x.id===c.branch.id)||{}).prueba?' <span style="display:inline-block;font-size:11px;font-weight:700;background:#ece8fb;color:#4b3aa6;border-radius:10px;padding:1px 8px">PRUEBA</span>':''}`:'';
const todoSt={};
V.todo=()=>{
 const p=pending();
 const rows=(list,action,label,info)=>list.map(o=>`<div class="line"><button class="item" data-inv="${esc(o.id)}"><div>${esc(cli(o).name)}${brTag(client(o.clientId))}<small>${esc(o.number)}, ${fdate(o.date)}</small></div><div class="r">${info(o)}</div></button><button class="wide" data-${action}="${esc(o.id)}">${label}</button></div>`).join('')||'<p class="empty">Nada pendiente.</p>';
 app.innerHTML=`<h2>Pendientes de hoy</h2>
 <details data-tk="buy"${(k=>(k in todoSt?todoSt[k]:true))('buy')?' open':''} class="tk"><summary>Por comprar <span class="tkn">${p.buy.length}</span></summary>${rows(p.buy,'bought','Marcar como comprado',o=>chip(status(o)))}</details>
 <details data-tk="invoice"${(k=>(k in todoSt?todoSt[k]:true))('invoice')?' open':''} class="tk"><summary>Recibidos sin factura de envío <span class="tkn">${p.invoice.length}</span></summary>${rows(p.invoice,'mk','Crear factura de envío',o=>(o.order||{}).arrived?fdate(o.order.arrived):'')}</details>
 <details data-tk="deliver"${(k=>(k in todoSt?todoSt[k]:true))('deliver')?' open':''} class="tk"><summary>Por entregar <span class="tkn">${p.deliver.length}</span></summary>${rows(p.deliver,'done','Marcar como entregado',o=>shipOf(o).delivery?'Delivery':'Recoge')}</details>
 <details data-tk="debts"${(k=>(k in todoSt?todoSt[k]:true))('debts')?' open':''} class="tk"><summary>Clientes que deben <span class="tkn">${p.debts.length}</span></summary>${p.debts.map((l,n)=>`<div class="line"><button class="item" data-dinv="${n}"><div>${esc(cli(l[l.length-1]).name)}${brTag(client(l[l.length-1].clientId))}<small>${esc(l.map(i=>i.number).join(', '))}${l.length>1?' · toca para ver al cliente':''}</small></div><div class="r">${usd(l.reduce((a,i)=>a+calc(i).due,0))}</div></button><button class="wide" data-rem="${n}">Recordar por WhatsApp</button></div>`).join('')||'<p class="empty">Nadie te debe.</p>'}</details>`;
 
app.querySelectorAll('details[data-tk]').forEach(d=>d.ontoggle=()=>{todoSt[d.dataset.tk]=d.open});
const find=id=>db.invoices.find(i=>i.id===id);
 const on=(sel,fn)=>app.querySelectorAll(sel).forEach(b=>b.onclick=()=>fn(b.dataset));
 on('[data-inv]',d=>go('inv',d.inv));
 on('[data-bought]',d=>{setStep(find(d.bought),1);save();render()});
 on('[data-mk]',d=>newShip(d.mk));
 on('[data-done]',d=>{setStep(find(d.done),7);save();render()});
 on('[data-dinv]',d=>{const l=p.debts[+d.dinv];if(l.length===1)go('inv',l[0].id);else{backTo=['todo'];go('client',l[0].clientId)}});
 on('[data-rem]',d=>{const l=p.debts[+d.rem];openWa(cli(l[l.length-1]).phone,reminder(l))});
};
const ICONS={reports:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/><path d="M12 8v4M12 13.5v.5"/></svg>',branches:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10l1.5-5h13L20 10"/><path d="M5 10v9h14v-9"/><path d="M9 19v-5h6v5"/></svg>',requests:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H8l-4 4z"/><path d="M8 9h8M8 12h5"/></svg>',cash:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="18" height="13" rx="3"/><circle cx="12" cy="12.5" r="2.8"/><path d="M6.5 9.5v.1M17.5 15.5v.1"/></svg>',todo:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="17" rx="3"/><path d="M9 3v3M15 3v3M8.5 13.5l2.5 2.5 4.5-5"/></svg>',home:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/></svg>',profit:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V11M10 20V5M16 20v-7M22 20H2"/></svg>',clients:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M3 20c0-3.5 2.700-6 6-6s6 2.500 6 6"/><path d="M16 5a3.500 3.500 0 010 6.500M18 14.500c2 .800 3 2.800 3 5.500"/></svg>',accounts:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 10h18M7 15h4"/></svg>',settings:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2.2"/><circle cx="10" cy="17" r="2.2"/></svg>',new:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>'};

let sumP=(()=>{try{return localStorage.getItem('scandell-sump')||'dia'}catch(e){return 'dia'}})();
const SUMP=[['dia','Hoy'],['semana','7 días'],['mes','Mes'],['anio','Año'],['todo','Todo']];
function periodFn(k){
 const t=today(),d=new Date(t+'T12:00:00');d.setDate(d.getDate()-6);
 const ini=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
 return {dia:x=>x===t,semana:x=>x>=ini&&x<=t,mes:x=>x.slice(0,7)===t.slice(0,7),anio:x=>x.slice(0,4)===t.slice(0,4),todo:()=>true}[k];
}
/* resumen del negocio por periodo (sin las facturas de sucursales de prueba) */
function summaryOf(k){
 const m=periodFn(k),live=db.invoices.filter(i=>!i.cancelled&&!isTestInv(i));
 const r={facturado:0,cobrado:0,libras:0,pedidos:0,envios:0,clientes:new Set()};
 for(const i of live){
  if(m(i.date)){r.facturado+=calc(i).total;r.clientes.add(i.clientId);if(isShip(i)){r.envios++;r.libras+=num(i.weight)}else r.pedidos++}
  for(const p of i.payments||[])if(m(p.date||i.date))r.cobrado+=p.usdCents||0;
 }
 r.ganancia=stats(m).net;r.nclientes=r.clientes.size;
 return r;
}
let sumOpen=false;
function summaryCard(){
 const r=summaryOf(sumP),t=(a,b,c,x,g)=>`<div${x||g?` class="${x?'hi':''}${g?' lk':''}"`:''}${g?` data-sgo="${g}" role="button" tabindex="0"`:''}><span>${a}</span><b>${b}</b><small>${c||'&nbsp;'}</small></div>`;
 return `<div class="sumc"><div class="sp">${SUMP.map(([k,l])=>`<button data-sp="${k}" class="${k===sumP?'on':''}">${l}</button>`).join('')}</div>
 <div class="rs">${t('Facturado',usd(r.facturado),r.pedidos+' pedido'+(r.pedidos===1?'':'s')+' · '+r.envios+' envío'+(r.envios===1?'':'s'),0,'home')}${t('Cobrado',usd(r.cobrado),'pagos recibidos',0,'cash')}${t('Ganancia',usd(r.ganancia),'ya cobrada, sin costos',1,'profit')}${t('Libras',String(Math.round(r.libras*100)/100),'enviadas')}${t('Clientes',String(r.nclientes),'con movimiento',0,'clients')}</div></div>`;
}
V.menu=()=>{
 sumCur={label:'Resumen del negocio',html:summaryCard,bind:pn=>{pn.querySelectorAll('[data-sp]').forEach(x=>x.onclick=()=>{sumP=x.dataset.sp;try{localStorage.setItem('scandell-sump',sumP)}catch(e){}renderSum()});pn.querySelectorAll('[data-sgo]').forEach(x=>x.onclick=()=>go(x.dataset.sgo))}};
 const owed=db.invoices.filter(i=>!i.cancelled&&!isTestInv(i)).reduce((a,i)=>a+calc(i).due,0);
 const n=(x,one,many)=>`${x} ${x===1?one:many}`;
 const tile=(go_,title,sub,cls='')=>`<button class="${cls}" data-to="${go_}"><i>${ICONS[go_]}</i><div><b>${title}</b><span>${sub}</span></div></button>`;
 const age=backupAge(),remind=(db.invoices.length||db.clients.length)&&(age===null||age>=7);
 const nAg=(db.shipments||[]).filter(s=>s.status==='En la agencia (Miami)'&&(s.items||[]).length).length,nR=reqs.length,nRep=reps.filter(r=>r.estado==='recibido').length,nPet=sucs.reduce((a,x)=>a+((x.peticiones||[]).length),0),nRem=sucs.reduce((a,x)=>a+((x.cuenta&&x.cuenta.remesasPendientes)||0),0),cm=compNovs(),bl=bdList(7);
 const p0=pending(),snz=(()=>{try{return localStorage.getItem('scandell-bksnz')===today()}catch(e){return false}})();
 const row=(go_,arg,ic,t,sub,cnt,cls='')=>`<button class="attr ${cls}" data-to="${go_}"${arg?` data-arg="${esc(arg)}"`:''}><span class="aic">${ic}</span><div><b>${t}</b><small>${sub}</small></div>${cnt?`<em class="cnt">${cnt}</em>`:''}<i class="chev" aria-hidden="true">›</i></button>`;
 const rows=[];
 if(nR)rows.push(row('requests','','📥','Solicitudes por responder','Tus clientes esperan tu respuesta',nR,'hot'));
 rows.push(row('todo','','✅','Pendientes de hoy',`${p0.buy.length} por comprar, ${p0.invoice.length+p0.deliver.length} por entregar, ${p0.debts.length} deben`,0));
 if(nAg)rows.push(row('ships','','📦','Envíos en la agencia','Artículos que ya llegaron: avisa a tus clientes',nAg));
 if(nPet)rows.push(row('branch',(sucs.find(x=>(x.peticiones||[]).length)||{}).id,'🗑️','Peticiones de anulación','Una sucursal quiere anular facturas',nPet,'hot'));
 if(nRem)rows.push(row('branch',(sucs.find(x=>x.cuenta&&x.cuenta.remesasPendientes)||{}).id,'💵','Remesas por confirmar','Dime si te llegó el dinero',nRem,'hot'));
 if(cm.length)rows.push(row('inv',cm[0].go[1],'🎁','Compensación por aplicar',cm[0].titulo.replace(/^Compensación: /,''),cm.length));
 if(nRep)rows.push(row('reports','','💬','Comentarios nuevos','Errores, ideas y quejas por atender',nRep));
 if(bl.length)rows.push(row('bday','','🎂','Cumpleaños cerca',bl.slice(0,3).map(({c,b})=>esc(c.name.split(' ')[0])+' '+bdWhen(b.days)).join(' · '),bl.length));
 const bk=remind&&!snz?`<div class="attr bk"><span class="aic">💾</span><div><b>${age===null?'Aún no tienes copia de seguridad':`Llevas ${age} días sin copia`}</b><div class="actions" style="margin:8px 0 0"><button class="gold" id="bnow">Hacer copia</button><button id="bsnz">Mañana</button></div></div></div>`:'';
 const gt=(go_,t,sub)=>`<button data-to="${go_}"><i>${ICONS[go_]}</i><div><b>${t}</b><span>${sub}</span></div></button>`;
 app.innerHTML=`<div class="menu">
 ${tile('new','Nueva factura','De pedido o de envío','gold')}
 <div class="att"><h3>Atención</h3>${rows.join('')}${bk}</div>
 <div class="mg">
 ${gt('requests','Solicitudes','Pedidos de clientes')}
 ${gt('ships','Envíos','Seguimiento por artículo')}
 ${gt('home','Facturas',`${n(db.invoices.length,'factura','facturas')}`)}
 ${gt('cash','Caja','Dinero y retiros')}
 ${gt('profit','Ganancias','Cuánto ganas')}
 ${gt('clients','Clientes',`${n(db.clients.length,'cliente','clientes')}`)}
 ${gt('branches','Sucursales','Clientes y tasas')}
 ${gt('reports','Comentarios','Ideas y quejas')}
 ${gt('settings','Ajustes','Cuentas y copia')}
 </div></div>`;
 if($('#bnow'))$('#bnow').onclick=async()=>{if(await makeBackup())render()};
 if($('#bsnz'))$('#bsnz').onclick=()=>{try{localStorage.setItem('scandell-bksnz',today())}catch(e){}render()};
 app.querySelectorAll('[data-to]').forEach(b=>b.onclick=()=>{draft=null;b.dataset.arg?go(b.dataset.to,b.dataset.arg):go(b.dataset.to)});
 syncCumples(false);syncComps(false);
};

let invLim=80;
V.home=()=>{
 const brOf=i=>{const c=cli(i);return c&&c.branch?c.branch.id:''};
 const brNames=new Map();for(const i of db.invoices){const c=cli(i);if(c&&c.branch)brNames.set(c.branch.id,c.branch.name||'Sucursal')}
 for(const x of sucs)brNames.set(x.id,x.nombre);
 if(origin!=='todas'&&origin!=='propias'&&!brNames.has(origin))origin='todas';
 const pool=db.invoices.filter(i=>(kind==='todas'||i.kind===kind)&&(origin==='todas'||(origin==='propias'?!brOf(i):brOf(i)===origin)));
 const live=pool.filter(i=>!i.cancelled);
 const collected=live.reduce((a,i)=>a+calc(i).paid,0);
 const owed=live.filter(i=>!isTestInv(i)).reduce((a,i)=>a+calc(i).due,0);
 const by=s=>{const l=pool.filter(i=>status(i)===s);return {n:l.length,t:l.reduce((a,i)=>a+(s==='Pagada'||s==='Cancelada'?calc(i).total:calc(i).due),0)}};
 const box=(key,cls,label,value,note)=>`<button class="tot ${cls} ${filter===key?'on':''}" data-st="${key}" aria-pressed="${filter===key}"><span>${label}</span><b>${value}</b><small>${note}</small></button>`;
 const card=(label,s,note)=>{const x=by(s);return box(s,'',label,usd(x.t),`${x.n} factura${x.n===1?'':'s'}${note}`)};
 sumCur={label:'Resumen de facturas',html:()=>`<div class="totals">
  ${box('Cobrado','main','Cobrado',usd(collected),'incluye pagos parciales')}
  ${box('Por cobrar','main','Por cobrar',usd(owed),'todo lo que falta')}
  ${card('Pagadas','Pagada','')}
  ${card('Pendientes','Pendiente',', por cobrar')}
  ${card('Pago parcial','Parcial',', saldo')}
  ${card('Vencidas','Vencida',', saldo')}
  ${card('Canceladas','Cancelada','')}
 </div>`,bind:pn=>pn.querySelectorAll('[data-st]').forEach(b=>b.onclick=()=>{
  filter=filter===b.dataset.st?'Todas':b.dataset.st;query='';sumOpen=false;
  render();
  if(filter!=='Todas')$('#listh').scrollIntoView({behavior:'smooth'});
 })};
 app.innerHTML=`
 <button class="gold wide" id="new">+ Nueva factura</button>
 ${brNames.size?`<label for="org">Ver facturas de</label><select id="org"><option value="todas" ${origin==='todas'?'selected':''}>Todas</option><option value="propias" ${origin==='propias'?'selected':''}>${esc(db.s.name||'Mías')} (mis clientes directos)</option>${[...brNames].map(([id,n])=>`<option value="${esc(id)}" ${origin===id?'selected':''}>${esc(n)}</option>`).join('')}</select>`:''}
 <div class="seg">${[['todas','Todas'],['pedido','Pedido'],['envio','Envío']].map(([k,l])=>`<button data-kind="${k}" class="${k===kind?'on':''}">${l}</button>`).join('')}</div>
 ${kind==='envio'?`<div class="row"><div><label for="shsv">Tipo de envío</label><select id="shsv"><option value="todos">Todos</option>${SVC.map(k=>`<option value="${k}" ${shipSv===k?'selected':''}>${SVC_NAME[k]}</option>`).join('')}</select></div>${agList().length>1?`<div><label for="shag">Agencia</label><select id="shag"><option value="todos">Todas</option>${agList().map(a=>`<option value="${esc(a.id)}" ${shipAg===a.id?'selected':''}>${esc(a.name)}</option>`).join('')}</select></div>`:''}</div>`:''}
 <h3 id="listh" style="scroll-margin-top:90px">Facturas</h3>
 <div class="row">
  <input id="q" placeholder="Cliente o número" aria-label="Buscar por cliente o número" value="${esc(query)}">
  <select id="f" aria-label="Estado de la factura">${['Todas','Cobrado','Por cobrar','Pendiente','Parcial','Pagada','Vencida','Cancelada'].map(s=>`<option ${s===filter?'selected':''}>${s}</option>`).join('')}</select>
 </div>
 <div class="row"><div><label for="fso">Ordenar por</label><select id="fso">${[['rec','Más recientes'],['ant','Más antiguas'],['may','Mayor monto'],['men','Menor monto'],['deb','Mayor saldo por cobrar'],['cli','Cliente (A-Z)'],['num','Número']].map(([k,l])=>`<option value="${k}" ${invSort===k?'selected':''}>${l}</option>`).join('')}</select></div><div><label for="ftm">Tiempo de envío</label><select id="ftm">${AG_TIME.map(([k,l])=>`<option value="${k}" ${k===invTime?'selected':''}>${l}</option>`).join('')}</select></div></div>
 <div id="list"></div>`;
 const list=()=>{
  const q=query.toLowerCase(),CC=new Map(),cc=i=>{let v=CC.get(i);if(!v){v=calc(i);CC.set(i,v)}return v};
  const hit=i=>filter==='Todas'||(filter==='Cobrado'?!i.cancelled&&cc(i).paid>0:filter==='Por cobrar'?!i.cancelled&&cc(i).due>0:status(i)===filter);
  const srt={rec:(a,b)=>String(b.date||'').localeCompare(String(a.date||'')),ant:(a,b)=>String(a.date||'').localeCompare(String(b.date||'')),may:(a,b)=>cc(b).total-cc(a).total,men:(a,b)=>cc(a).total-cc(b).total,deb:(a,b)=>cc(b).due-cc(a).due,cli:(a,b)=>cli(a).name.localeCompare(cli(b).name,'es',{sensitivity:'base'}),num:(a,b)=>String(a.number).localeCompare(String(b.number),'es',{numeric:true})};
  const shipOk=i=>kind!=='envio'||(isShip(i)&&(shipSv==='todos'||i.method===shipSv)&&(shipAg==='todos'||i.agencyId===shipAg));
  const l=pool.filter(i=>hit(i)&&shipOk(i)&&timeOk(orderOf(i)||{},invTime)&&(cli(i).name+' '+i.number).toLowerCase().includes(q)).slice().reverse().sort(srt[invSort]||srt.rec);
  const vis=l.slice(0,invLim),rows=vis.map(i=>`<button class="item" data-id="${esc(i.id)}"><div>${esc(cli(i).name)}${brTag(client(i.clientId))}<small>${kindName(i)} ${esc(i.number)}, ${fdate(i.date)}${(x=>x?' · '+x.t:'')(revInfo(i))}${ocInfo(i)?' · '+ocInfo(i):''}</small></div><div class="r">${usd(cc(i).total)}<br>${chip(status(i))}${lateTag(orderOf(i)||{})}</div></button>`).join('');
  $('#list').innerHTML=rows?rows+(l.length>vis.length?`<button class="wide" id="moreinv">Ver ${Math.min(80,l.length-vis.length)} más <small>(${l.length-vis.length} sin mostrar)</small></button>`:'')
   :`<p class="empty">${db.invoices.length?'Ninguna factura coincide.':'Aún no hay facturas. Toca "Nueva factura" para crear la primera.'}</p>`;
  $('#list').querySelectorAll('.item').forEach(b=>b.onclick=()=>go('inv',b.dataset.id));
  if($('#moreinv'))$('#moreinv').onclick=()=>{invLim+=80;list()};
 };
 list();
 $('#q').oninput=e=>{query=e.target.value;invLim=80;list()};
 $('#f').onchange=e=>{filter=e.target.value;invLim=80;render()};
 if($('#shsv'))$('#shsv').onchange=e=>{shipSv=e.target.value;invLim=80;list()};
 if($('#shag'))$('#shag').onchange=e=>{shipAg=e.target.value;invLim=80;list()};
 $('#fso').onchange=e=>{invSort=e.target.value;try{localStorage.setItem('scandell-invsort',invSort)}catch(x){}invLim=80;list()};
 $('#ftm').onchange=e=>{invTime=e.target.value;invLim=80;list()};
 $('#new').onclick=()=>go('new');
 app.querySelectorAll('[data-kind]').forEach(b=>b.onclick=()=>{kind=b.dataset.kind;render()});
 if($('#org'))$('#org').onchange=e=>{origin=e.target.value;render()};
};
const PAISES=[['CU','Cuba','53'],['US','Estados Unidos','1'],['ES','España','34'],['MX','México','52'],['CA','Canadá','1'],['GY','Guyana','592'],['PA','Panamá','507'],['DO','República Dominicana','1'],['PR','Puerto Rico','1'],['VE','Venezuela','58'],['CO','Colombia','57'],['EC','Ecuador','593'],['PE','Perú','51'],['AR','Argentina','54'],['CL','Chile','56'],['BR','Brasil','55'],['UY','Uruguay','598'],['CR','Costa Rica','506'],['GT','Guatemala','502'],['HN','Honduras','504'],['SV','El Salvador','503'],['NI','Nicaragua','505'],['BZ','Belice','501'],['JM','Jamaica','1'],['BS','Bahamas','1'],['HT','Haití','509'],['TT','Trinidad y Tobago','1'],['FR','Francia','33'],['IT','Italia','39'],['DE','Alemania','49'],['GB','Reino Unido','44'],['PT','Portugal','351'],['NL','Países Bajos','31'],['BE','Bélgica','32'],['CH','Suiza','41'],['SE','Suecia','46'],['RU','Rusia','7'],['UA','Ucrania','380'],['CN','China','86'],['IN','India','91'],['JP','Japón','81'],['KR','Corea del Sur','82'],['AE','Emiratos Árabes','971'],['TR','Turquía','90'],['AU','Australia','61'],['ZA','Sudáfrica','27'],['XX','Otro país','']];
const flag=c=>c==='XX'?'🌐':String.fromCodePoint(...[...c].map(x=>127397+x.charCodeAt(0)));
/* teléfono con país: por defecto Cuba (+53); el número se escribe sin prefijo */
function telSplit(full){
 const d=String(full||'').replace(/\D/g,'');
 if(!d)return {pais:'CU',n:''};
 if(d.length<=8)return {pais:'CU',n:d};
 if(d.length===10&&d.startsWith('53'))return {pais:'CU',n:d.slice(2)};
 const p=[...PAISES].filter(x=>x[0]!=='CU'&&x[2]).sort((a,b)=>b[2].length-a[2].length).find(x=>d.startsWith(x[2]));
 return p?{pais:p[0],n:d.slice(p[2].length)}:{pais:'CU',n:d};
}
function telBox(id,label,full,ph){
 const m=telSplit(full);
 return `<label for="${id}">${label}</label><div class="phrow"><select id="${id}_p" aria-label="País">${PAISES.map(x=>`<option value="${x[0]}"${x[0]===m.pais?' selected':''}>${flag(x[0])} ${esc(x[1])}${x[2]?' (+'+x[2]+')':''}</option>`).join('')}</select><input id="${id}" type="tel" inputmode="tel" autocomplete="off" maxlength="16" placeholder="${esc(ph||'Ej.: 5X XXX XXXX')}" value="${esc(m.n)}"></div>`;
}
function telVal(id){
 const e=document.getElementById(id);if(!e)return '';
 const n=String(e.value||'').replace(/\D/g,''),s=document.getElementById(id+'_p'),p=s&&PAISES.find(x=>x[0]===s.value);
 if(!n)return '';
 return !p||p[0]==='CU'||p[2]==='53'?n:p[2]+n;
}
