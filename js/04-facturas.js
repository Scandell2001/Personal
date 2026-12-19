function drawSummary(c,logo,S=1){
 const W=1080,M=36,L=76,R=W-76,d=summaryData(c.id);
 const cv=document.createElement('canvas');cv.width=W*S;
 const x=cv.getContext('2d');let H=1;
 const ends={};
 function paint(){
  let y=0;
  const font=(size,w=400,serif)=>`${w} ${size}px ${serif?'Georgia,serif':'system-ui,Roboto,sans-serif'}`;
  const text=(s,px,py,size=28,w=400,color='#16151a',align='left',serif)=>{x.font=font(size,w,serif);x.fillStyle=color;x.textAlign=align;x.fillText(s,px,py)};
  const block=(s,size=26,color='#16151a',w=400,max=R-L)=>{
   x.font=font(size,w);
   for(const para of String(s).slice(0,2000).split('\n')){
    let line='';
    const out=()=>{y+=size*1.45;text(line,L,y,size,w,color)};
    for(const ch of para.split(/(\s+)/)){
     x.font=font(size,w);
     if(line&&x.measureText(line+ch).width>max){out();line=ch.trim()}else line+=ch;
     while(x.measureText(line).width>max){let lo=1,hi=line.length-1;while(lo<hi){const m=(lo+hi+1)>>1;if(x.measureText(line.slice(0,m)).width>max)hi=m-1;else lo=m}const n=lo,rest=line.slice(n);line=line.slice(0,n);out();line=rest;x.font=font(size,w)}
    }
    out();
   }
  };
  const panel=(top,h,fill,edge='#fff')=>{x.save();x.shadowColor='rgba(60,46,10,.16)';x.shadowBlur=30;x.shadowOffsetY=12;x.beginPath();x.roundRect(M,top,W-M*2,h,30);x.fillStyle=fill;x.fill();x.restore();x.strokeStyle=edge;x.lineWidth=2;x.stroke()};
  const dark=(top,h)=>{const g=x.createLinearGradient(M,top,W-M,top+h);g.addColorStop(0,'#37343f');g.addColorStop(1,'#141318');panel(top,h,g,'rgba(230,200,117,.6)')};
  const card=(key,body,fill='rgba(255,255,255,.9)')=>{const top=y;if(ends[key])panel(top,ends[key]-top,fill);y=top+14;body();y+=28;ends[key]=y;y+=26};
  const bg=x.createLinearGradient(0,0,0,H);bg.addColorStop(0,'#fff');bg.addColorStop(1,'#f3efe6');x.fillStyle=bg;x.fillRect(0,0,W,H);
  dark(M,200);
  let tx=L;
  if(logo){const k=Math.min(116/logo.width,116/logo.height),w=logo.width*k,h=logo.height*k;x.fillStyle='#fff';x.beginPath();x.roundRect(L,M+36,128,128,28);x.fill();x.drawImage(logo,L+(128-w)/2,M+36+(128-h)/2,w,h);tx=L+154}
  let size=46;x.font=font(size,700,true);while(x.measureText(db.s.name).width>R-tx&&size>24){size-=2;x.font=font(size,700,true)}
  text(db.s.name,tx,M+95,size,700,'#fff','left',true);
  text(`Resumen de ${fdate(today())}`,tx,M+145,26,400,'#e6c875');
  y=M+228;
  card('who',()=>block(c.name,36,'#16151a',700));
  d.orders.forEach((o,n)=>card('o'+n,()=>{
   const t=calc(o),sh=shipOf(o),tr=o.order||{};
   block(`Pedido ${o.number}  ·  ${fdate(o.date)}`,30,'#16151a',700);
   block(o.items.map(i=>`${num(i.qty)} x ${i.desc}`).join(', '),24,'#66646b');
   block(`Dónde está: ${ORDER[stepOf(o)]}`,28,'#7a5a00',700);
   if(tr.tracking)block('Rastreo: '+tr.tracking,24,'#66646b');
   if(tr.note)block(tr.note,24,'#66646b');
   block(`Factura de Pedido: ${usd(t.total)}  ·  ${t.due?'debes '+usd(t.due):'pagada'}`,26);
   if(sh){const u=calc(sh);block(`Factura de Envío ${sh.number}: ${usd(u.total)}  ·  ${u.due?'debes '+usd(u.due):'pagada'}`,26)}
  }));
  const top=y;
  dark(top,150);
  text(d.due?'POR PAGAR':'AL DÍA',L,top+88,32,700,'#fff');
  text(usd(d.due),R,top+78,52,700,'#e6c875','right');
  text(cupText(d.cup),R,top+122,28,400,'#d6d3dc','right');
  y=top+176;
  if(hasFund(c.id)){card('credit',()=>block('Tu fondo: '+fundText(fundBal(c.id)),28,'#216b3a',700))}
  const acc=d.due?accountLines(c,undefined,d.cup):[];
  if(acc.length)card('acc',()=>{block('Formas de pago',30,'#7d6420',700);for(const a of acc){y+=10;block(a.m,26,'#16151a',700);block(a.info,26,'#55535a')}},'rgba(255,249,230,.95)');
  y+=40;let ts=34;x.font=font(ts,700,true);while(x.measureText(thanks(c.name)).width>R-L&&ts>20)x.font=font(--ts,700,true);
  text(thanks(c.name),W/2,y,ts,700,'#8a6a12','center',true);
  return y+56;
 }
 cv.height=S;x.setTransform(S,0,0,S,0,0);const h=Math.ceil(paint());
 H=h;cv.height=h*S;x.setTransform(S,0,0,S,0,0);x.imageSmoothingQuality='high';paint();
 return cv;
}
V.summary=async id=>{
 const c=db.clients.find(x=>x.id===id);
 if(!c)return swap('clients');
 app.innerHTML='<p class="empty">Preparando el resumen…</p>';
 const logoImg=await loadImg(myLogo());
 const cv=drawSummary(c,logoImg);
 const prev=await new Promise(r=>cv.toBlob(r,'image/jpeg',.9));
 if(view[0]!=='summary'||view[1]!==id)return;
 const hi=hiRes(()=>drawSummary(c,logoImg,2)),base=`Resumen ${c.name.replace(/[^\p{L}\p{N} ]/gu,'').trim()}`;
 app.innerHTML=`<h2>Resumen para el cliente</h2><div id="shs"></div>
 <img id="preview" alt="Resumen de ${esc(c.name)}">`;
 if(previewUrl)URL.revokeObjectURL(previewUrl);
 $('#preview').src=previewUrl=URL.createObjectURL(prev);
 shareMenus($('#shs'),[
  ['PDF (mejor calidad en WhatsApp)',async()=>{toast('Preparando…');share(await hi.pdf(),base+'.pdf','',base)}],
  ['Imagen',async()=>{toast('Preparando…');share(await hi.jpg(),base+'.jpg','',base)}]
 ],[
  ['PDF',async()=>{toast('Preparando…');download(await hi.pdf(),base+'.pdf');toast('PDF guardado en Descargas.')}],
  ['Imagen (PNG)',async()=>{toast('Preparando…');download(await hi.png(),base+'.png');toast('Imagen guardada en Descargas.')}]
 ]);
 hi.warm();
};

/* versiones en alta calidad, hechas solo cuando se necesitan */
function hiRes(make){
 let cv,jpg,png,pdf;
 const c=()=>cv||(cv=make());
 const blob=(t,q)=>new Promise(r=>c().toBlob(r,t,q));
 return {
  jpg:async()=>jpg||(jpg=await blob('image/jpeg',.95)),
  png:async()=>png||(png=await blob('image/png')),
  pdf:async()=>pdf||(pdf=makePdf(c())),
  warm(){setTimeout(()=>{try{this.jpg().then(()=>this.pdf())}catch(e){}},500)}
 };
}
/* dos botones con menú: Compartir y Guardar */
function shareMenus(host,shareList,saveList){
 host.innerHTML='<div class="actions" style="margin:12px 0 8px"><button class="gold" data-m="0" aria-expanded="false">Compartir ▾</button><button data-m="1" aria-expanded="false">Guardar ▾</button></div><div class="actions" data-panel hidden style="grid-template-columns:1fr;gap:8px;margin:0 0 12px"></div>';
 const panel=host.querySelector('[data-panel]'),btns=[...host.querySelectorAll('[data-m]')],lists=[shareList,saveList],names=['Compartir','Guardar'];
 let open=-1;
 const close=()=>{open=-1;panel.hidden=true;btns.forEach((b,i)=>{b.textContent=names[i]+' ▾';b.setAttribute('aria-expanded','false')})};
 btns.forEach((b,i)=>b.onclick=()=>{
  if(open===i)return close();
  close();open=i;btns[i].textContent=names[i]+' ▴';btns[i].setAttribute('aria-expanded','true');
  panel.innerHTML=lists[i].map((x,n)=>`<button data-o="${n}">${esc(x[0])}</button>`).join('');panel.hidden=false;
  panel.querySelectorAll('[data-o]').forEach(o=>o.onclick=()=>{const f=lists[i][+o.dataset.o][1];close();f()});
 });
}

/* PDF de una página que contiene la factura como imagen JPEG */
function makePdf(cv){
 const jpg=Uint8Array.from(atob(cv.toDataURL('image/jpeg',.95).split(',')[1]),c=>c.charCodeAt(0));
 const w=595,h=+(595*cv.height/cv.width).toFixed(2);
 const enc=new TextEncoder(),parts=[],off=[];let len=0;
 const push=v=>{const b=typeof v==='string'?enc.encode(v):v;parts.push(b);len+=b.length};
 const obj=(n,body,stream)=>{off[n]=len;push(`${n} 0 obj\n${body}\n`);if(stream){push('stream\n');push(stream);push('\nendstream\n')}push('endobj\n')};
 const draw=`q ${w} 0 0 ${h} 0 0 cm /I Do Q`;
 push('%PDF-1.4\n');
 obj(1,'<</Type/Catalog/Pages 2 0 R>>');
 obj(2,'<</Type/Pages/Kids[3 0 R]/Count 1>>');
 obj(3,`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${w} ${h}]/Resources<</XObject<</I 4 0 R>>>>/Contents 5 0 R>>`);
 obj(4,`<</Type/XObject/Subtype/Image/Width ${cv.width}/Height ${cv.height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpg.length}>>`,jpg);
 obj(5,`<</Length ${draw.length}>>`,draw);
 const xref=len;
 push('xref\n0 6\n0000000000 65535 f \n'+[1,2,3,4,5].map(n=>String(off[n]).padStart(10,'0')+' 00000 n \n').join(''));
 push(`trailer\n<</Size 6/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`);
 return new Blob(parts,{type:'application/pdf'});
}

const backupName=()=>`copia-scandell-${today()}`;
/* la copia incluye también la conexión con el servidor (dirección, enlace y clave), para que al pasar a otro teléfono o a la APK no queden campos vacíos */
const backupText=()=>{const q=portal();return JSON.stringify({...db,portalCfg:{server:q.server||'',link:q.link||'',key:q.key||''}})};
/* .txt porque Android no permite compartir archivos .json */
async function makeBackup(){
 const ok=await share(new Blob([backupText()],{type:'text/plain'}),backupName()+'.txt','','Copia de seguridad');
 if(ok)write(BACKUP_KEY,today());
 return ok;
}
function download(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000)}
async function share(blob,name,text,title){
 const file=new File([blob],name,{type:blob.type});
 if(navigator.canShare&&navigator.canShare({files:[file]})){
  try{await navigator.share({files:[file],text,title});return true}catch(e){if(e.name==='AbortError')return false}
 }
 download(blob,name);toast('Este navegador no permite compartir. El archivo se guardó en Descargas.');
 return true;
}

/* comparte la foto de la factura con el texto; el cliente se elige en WhatsApp */
async function shareWa(blob,name,text,phone){
 const f=new File([blob],name,{type:blob.type});
 if(navigator.canShare&&navigator.canShare({files:[f]})){
  try{await navigator.share({files:[f],text});return}catch(e){if(e.name==='AbortError')return}
 }
 toast('Este teléfono no permite adjuntar la foto desde aquí. Se envía solo el texto.');
 openWa(phone,text);
}
/* para clientes que no están en tus contactos: guarda la imagen y abre el chat por su número */
function waChat(blob,name,text,phone){
 if(!waPhone(phone)){toast('Este cliente no tiene un teléfono válido registrado.');return}
 download(blob,name);
 toast('Imagen guardada. En WhatsApp toca el clip 📎, elige Galería y busca la factura.');
 setTimeout(()=>openWa(phone,text),900);
}
function asText(inv){
 const t=calc(inv),c=cli(inv),o=orderOf(inv);
 const lines=[`*${db.s.name}*`,`Factura de ${kindName(inv)} ${inv.number}, ${fdate(inv.date)}`,'',`*Nombre:* ${c.name}`];
 if(isShip(inv)){
  lines.push(`*Envío:* ${shipLabel(inv)}`,`*Peso:* ${num(inv.weight)} lb x ${usd(cents(inv.priceLb))} = ${usd(t.sub)}`,...wBreak(inv).map(x=>`   • ${x.n}: ${x.w}`));
  const n=o?days(o.date,o.order&&o.order.arrived):null;
  if(n!==null&&n>=0)lines.push(`*Demora:* ${dayText(n)}`);
 }else lines.push('*Artículos:*',...byStoreOrder(inv.items).map(i=>`• ${num(i.qty)} x ${i.desc}${storeLbl(i)?' ('+storeLbl(i)+')':''}: ${usd(Math.round(num(i.qty)*cents(i.price)))}`),'',`*Subtotal:* ${usd(t.sub)}`,`*Taxes:* ${usd(t.tax)}`);
 for(const f of t.fees)lines.push(`*${f.label}:* ${usd(f.cents)} (${f.detail})`);
 if(t.disc)lines.push(`*Descuento:* -${usd(t.disc)}`);
 if(t.ship)lines.push(`*${isShip(inv)?'Delivery':'Envío local'}:* ${feeText(inv)}`);
 lines.push(`*Total:* ${usd(t.total)} / ${cupText(totalCup(inv))}`);
 if(t.paid)lines.push(`*Pagado:* ${usd(t.paid)}`,`*Resta:* ${usd(t.due)}`);
 lines.push(`*Estado:* ${status(inv)==='Parcial'?'Pago parcial':status(inv)}`);
 lines.push('',thanks(c.name));
 return lines.join('\n');
}
function openWa(phone,text){window.open(`https://wa.me/${waPhone(phone)}?text=${encodeURIComponent(text)}`,'_blank','noopener')}

const loadImg=src=>new Promise(r=>{if(!src)return r(null);const i=new Image();i.onload=()=>r(i);i.onerror=()=>r(null);i.src=src});
/* Logo que sube el dueño: si viene sobre un fondo liso (negro, blanco…) lo recorta; si es redondo (una moneda, un sello) deja
   las esquinas blancas y lo marca como redondo, para que el icono de la app lo muestre completo. Devuelve null si no hay nada que limpiar. */
function cleanLogo(img){
 const A=Math.min(1,512/Math.max(img.width,img.height)),w=Math.max(8,Math.round(img.width*A)),h=Math.max(8,Math.round(img.height*A));
 const cv=document.createElement('canvas');cv.width=w;cv.height=h;
 const g=cv.getContext('2d',{willReadFrequently:true});g.drawImage(img,0,0,w,h);
 const d=g.getImageData(0,0,w,h).data,b=Math.max(3,Math.round(Math.min(w,h)*.03)),mu=[];
 for(const [x0,y0] of [[0,0],[w-b,0],[0,h-b],[w-b,h-b]]){
  let r=0,gg=0,bb=0,a=0;
  for(let y=y0;y<y0+b;y++)for(let x=x0;x<x0+b;x++){const i=(y*w+x)*4;r+=d[i];gg+=d[i+1];bb+=d[i+2];a+=d[i+3]}
  const n=b*b,m=[r/n,gg/n,bb/n,a/n];let dev=0;
  for(let y=y0;y<y0+b;y++)for(let x=x0;x<x0+b;x++){const i=(y*w+x)*4;dev=Math.max(dev,Math.abs(d[i]-m[0]),Math.abs(d[i+1]-m[1]),Math.abs(d[i+2]-m[2]))}
  if(dev>40)return null;
  mu.push(m);
 }
 const bg=[0,1,2,3].map(k=>mu.reduce((t,m)=>t+m[k],0)/4);
 if(mu.some(m=>Math.max(Math.abs(m[0]-bg[0]),Math.abs(m[1]-bg[1]),Math.abs(m[2]-bg[2]))>24))return null;
 const tr=bg[3]<40;
 const isBg=i=>tr?d[i+3]<40:(d[i+3]<40||Math.max(Math.abs(d[i]-bg[0]),Math.abs(d[i+1]-bg[1]),Math.abs(d[i+2]-bg[2]))<40);
 const out=new Uint8Array(w*h),st=[];
 const push=(x,y)=>{const k=y*w+x;if(!out[k]&&isBg(k*4)){out[k]=1;st.push(k)}};
 for(let x=0;x<w;x++){push(x,0);push(x,h-1)}
 for(let y=0;y<h;y++){push(0,y);push(w-1,y)}
 while(st.length){const k=st.pop(),x=k%w,y=(k/w)|0;if(x>0)push(x-1,y);if(x<w-1)push(x+1,y);if(y>0)push(x,y-1);if(y<h-1)push(x,y+1)}
 const rc=new Uint32Array(h),cc=new Uint32Array(w);let area=0;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(!out[y*w+x]){rc[y]++;cc[x]++;area++}
 if(area<w*h*.03)return null;
 let y0=0,y1=h-1,x0=0,x1=w-1;
 while(y0<h&&rc[y0]<2)y0++;while(y1>0&&rc[y1]<2)y1--;while(x0<w&&cc[x0]<2)x0++;while(x1>0&&cc[x1]<2)x1--;
 const bw=x1-x0+1,bh=y1-y0+1;if(bw<8||bh<8)return null;
 /* ¿redondo? el borde del recuadro está ocupado en círculo y sus cuatro esquinas están vacías */
 const cx=(x0+x1)/2,cy=(y0+y1)/2,rr=Math.min(bw,bh)/2;let round=false;
 if(Math.abs(bw-bh)<=Math.max(bw,bh)*.06){
  let on=0,off=0;
  for(let t=0;t<72;t++){const an=t*Math.PI/36,x=Math.round(cx+Math.cos(an)*rr*.95),y=Math.round(cy+Math.sin(an)*rr*.95);if(x>=0&&y>=0&&x<w&&y<h&&!out[y*w+x])on++}
  for(const [sx,sy] of [[-1,-1],[1,-1],[-1,1],[1,1]]){const x=Math.round(cx+sx*rr*.86),y=Math.round(cy+sy*rr*.86);if(x<0||y<0||x>=w||y>=h||out[y*w+x])off++}
  round=on>=66&&off===4;
 }
 const white=bg[0]>235&&bg[1]>235&&bg[2]>235;
 if(!round&&!tr&&!white)return null;
 const sx=x0/A,sy=y0/A,sw=bw/A,sh=bh/A;
 if(round){
  const S=Math.round(Math.min(512,Math.max(sw,sh))),o=document.createElement('canvas');o.width=o.height=S;
  const q=o.getContext('2d');if(!tr){q.fillStyle='#fff';q.fillRect(0,0,S,S)}
  q.save();q.beginPath();q.arc(S/2,S/2,S/2-.5,0,Math.PI*2);q.clip();q.drawImage(img,sx,sy,sw,sh,0,0,S,S);q.restore();
  return {cv:o,redondo:true};
 }
 /* fondo blanco o transparente: solo se recorta el espacio sobrante */
 const mg=Math.round(Math.max(sw,sh)*.03),k=Math.min(1,512/(Math.max(sw,sh)+2*mg)),W=Math.max(1,Math.round((sw+2*mg)*k)),H=Math.max(1,Math.round((sh+2*mg)*k));
 const o=document.createElement('canvas');o.width=W;o.height=H;const q=o.getContext('2d');
 if(!tr){q.fillStyle='#fff';q.fillRect(0,0,W,H)}
 q.drawImage(img,sx,sy,sw,sh,mg*k,mg*k,sw*k,sh*k);
 return {cv:o,redondo:false};
}

/* color de marca tomado de un logo: el tono dominante de su centro, un poco más intenso y lo bastante oscuro para que el texto blanco se lea */
function colorFromLogo(img){
 const N=96,cv=document.createElement('canvas');cv.width=cv.height=N;
 const g=cv.getContext('2d',{willReadFrequently:true});g.drawImage(img,0,0,N,N);
 const px=g.getImageData(0,0,N,N).data;
 const hsl=(r,gg,bb)=>{r/=255;gg/=255;bb/=255;const mx=Math.max(r,gg,bb),mn=Math.min(r,gg,bb),l=(mx+mn)/2,c=mx-mn;if(!c)return[0,0,l];
  const s=c/(1-Math.abs(2*l-1));let hh=mx===r?((gg-bb)/c)%6:mx===gg?(bb-r)/c+2:(r-gg)/c+4;hh=(hh*60+360)%360;return[hh,s,l]};
 const lum=(r,gg,bb)=>{const f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)};return .2126*f(r)+.7152*f(gg)+.0722*f(bb)};
 const fromHsl=(hh,s,l)=>{const c=(1-Math.abs(2*l-1))*s,x=c*(1-Math.abs((hh/60)%2-1)),m=l-c/2;
  const [r,gg,bb]=hh<60?[c,x,0]:hh<120?[x,c,0]:hh<180?[0,c,x]:hh<240?[0,x,c]:hh<300?[x,0,c]:[c,0,x];return[r+m,gg+m,bb+m].map(v=>Math.round(v*255))};
 const hex=a=>'#'+a.map(v=>v.toString(16).padStart(2,'0')).join('');
 const pick=R=>{const o=[];let tot=0;
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
   if(Math.hypot(x-(N-1)/2,y-(N-1)/2)/N>=R)continue;tot++;
   const i=(y*N+x)*4;if(px[i+3]<200)continue;const [hh,s,l]=hsl(px[i],px[i+1],px[i+2]);if(s>=.2&&l>.12&&l<.97)o.push([hh,s,l])}
  return {o,tot}};
 let r=pick(.33);if(r.o.length<r.tot*.08)r=pick(.5);
 if(r.o.length<Math.max(20,r.tot*.05))return '';
 const bins=new Array(72).fill(0);r.o.forEach(p=>bins[Math.floor(p[0]/5)%72]++);
 let pk=0,best=-1;for(let i=0;i<72;i++){const t=bins[(i+71)%72]+2*bins[i]+bins[(i+1)%72];if(t>best){best=t;pk=i}}
 let hc=pk*5+2.5;
 for(let it=0;it<6;it++){let sd=0,n=0;for(const p of r.o){const dd=((p[0]-hc+540)%360)-180;if(Math.abs(dd)<=12.5){sd+=dd;n++}}if(!n)break;hc=(hc+sd/n+360)%360}
 const win=r.o.filter(p=>Math.abs(((p[0]-hc+540)%360)-180)<=12.5);
 const med=k=>{const a=win.map(p=>p[k]).sort((u,v)=>u-v);return a[a.length>>1]};
 const sm=med(1),lm=med(2);
 const H=(hc-5+360)%360,S=Math.min(.85,Math.max(.5,sm<.5?sm*1.2:sm));
 let lo=.2,hi=.9;
 for(let it=0;it<24;it++){const mid=(lo+hi)/2,c=fromHsl(H,S,mid);if(1.05/(lum(c[0],c[1],c[2])+.05)>=3.8)lo=mid;else hi=mid}
 return hex(fromHsl(H,S,Math.max(.32,Math.min(lm,lo))));
}

/* icono de la app instalada de una sucursal: cuadrado de 512 px con su color y, en el centro (zona segura de Android),
   su logo (si es redondo, una moneda o un sello, se muestra completo; si no, sobre una placa clara); sin logo, la inicial de su nombre */
async function makeIcon(name,color,logo,round){
 const col=/^#[0-9a-f]{6}$/i.test(color||'')?color:'#d6336c',L=(String(name||'S').trim().charAt(0)||'S').toUpperCase();
 const draw=async(withLogo,S)=>{
  const cv=document.createElement('canvas');cv.width=cv.height=S;
  const g=cv.getContext('2d');g.fillStyle=col;g.fillRect(0,0,S,S);
  const img=withLogo&&/^data:image\//.test(logo||'')?await loadImg(logo):null;
  if(img&&round){
   const D=Math.round(S*.76),o=(S-D)/2;
   g.save();g.beginPath();g.arc(S/2,S/2,D/2,0,Math.PI*2);g.clip();g.drawImage(img,o,o,D,D);g.restore();
  }else if(img){
   const box=Math.round(S*.62),x0=Math.round((S-box)/2),r=Math.round(S*.12);
   g.fillStyle='#fff';g.beginPath();g.moveTo(x0+r,x0);g.arcTo(x0+box,x0,x0+box,x0+box,r);g.arcTo(x0+box,x0+box,x0,x0+box,r);g.arcTo(x0,x0+box,x0,x0,r);g.arcTo(x0,x0,x0+box,x0,r);g.closePath();g.fill();
   const pad=Math.round(box*.07),k=Math.min((box-2*pad)/img.width,(box-2*pad)/img.height),w=img.width*k,h=img.height*k;
   g.drawImage(img,(S-w)/2,(S-h)/2,w,h);
  }else{
   const c=[1,3,5].map(i=>parseInt(col.substr(i,2),16));
   g.fillStyle=(.299*c[0]+.587*c[1]+.114*c[2])/255<.6?'#fff':'#1c1605';
   g.font=`700 ${Math.round(S*.586)}px Georgia,serif`;g.textAlign='center';g.textBaseline='middle';g.fillText(L,S/2,S/2+Math.round(S*.031));
  }
  return cv.toDataURL('image/png');
 };
 /* el servidor no acepta iconos muy pesados: si el logo es muy detallado se baja el tamaño y, en último caso, se usa la inicial */
 for(const S of [512,384,256]){const out=await draw(true,S);if(out.length<=430000)return out}
 return draw(false,512);
}

V.inv=async id=>{
 const inv=db.invoices.find(i=>i.id===id);
 if(!inv)return swap('home');
  const logo=await brandLogo(cli(inv));
 if(view[0]!=='inv'||view[1]!==id)return;
 const t=calc(inv),c=cli(inv),st=status(inv);
 const ord=orderOf(inv);
 const o=ord?(ord.order||(ord.order={status:ORDER[0],tracking:'',note:''})):{status:ORDER[0],tracking:'',note:''};
 if(ord&&!o.agencyId&&agDefault())o.agencyId=agDefault().id;
 const sh=ord&&shipOf(ord);
 const m=money(inv);
 if(view[0]!=='inv'||view[1]!==id)return;
 const hi=hiRes(()=>drawInvoice(inv,logo,2)),base=`Factura de ${kindName(inv)} ${inv.number}`;
 app.innerHTML=`
 <div class="row" style="align-items:flex-start"><h2 style="margin:0;flex:1;min-width:0">${kindName(inv)} ${esc(inv.number)}</h2><div class="invtop"><button id="pvb" aria-haspopup="dialog">Ver factura</button><div>${chip(st)}${enSuc(inv)?'<br><span class="chip Parcial">En la sucursal</span>':''}</div></div></div>
 ${revPanel(inv)}
 ${enSuc(inv)?'<p class="note">Esta factura está con la sucursal: la sucursal aplica sus cargos y la publica; hasta entonces tu cliente no la ve. Se avisó en su pestaña Avisos.</p>':''}
 ${ocInfo(inv)?`<p class="note">${ocInfo(inv)}. Tú la sigues viendo aquí.</p>`:''}
 <p>${esc(c.name)}: ${usd(t.total)}${num(inv.rate)?` (${cupText(totalCup(inv))})`:''}${t.paid&&t.due?`, resta ${usd(t.due)}${num(inv.rate)?` (${cupText(dueCup(inv))})`:''}`:''}</p>
 <div id="shs"></div>
 ${aclBox(inv)}${claimCard(inv)}
 <h3>Cobro</h3>
 ${(inv.payments||[]).map((p,n)=>`<div class="item"><div>${esc(p.method)}${p.viaSuc?` · vía ${esc(p.viaSuc)}`:''}<small>${fdate(p.date)}${p.cur==='CUP'?`, ${Math.round(p.amount).toLocaleString('en-US')} CUP${p.rate?' a '+num(p.rate):''}`:''}${p.got?`, recibido ${amountText(walletOf(p.method),p.got)}`:''}${p.tip?`, propina ${usd(p.tip)}`:''}</small></div><div class="r">${usd(p.usdCents)} <button class="del" data-rmp="${n}" aria-label="Quitar pago">✕</button></div></div>`).join('')}
 ${(inv.payments||[]).length&&!inv.cancelled&&(cli(inv).phone||cli(inv).email)?`<h4 style="margin:12px 0 4px">Enviar recibo de lo ya cobrado</h4><p class="muted" style="margin:0 0 6px">Para <b>confirmarle</b> al cliente los pagos que ya recibiste.</p>${sendRow('rcp',inv)}`:''}
 ${!inv.cancelled&&t.due?`
  <div id="prows"></div>
  <button class="wide" id="padd">+ Añadir otra forma de pago</button>
  <div id="prbox" hidden><label for="pr">Tasa de este cobro (CUP por 1 USD)</label><input id="pr" inputmode="decimal" value="${esc(inv.rate)}"></div>
  <p class="eq" id="pt"></p>
  <div id="over"></div>
  <div class="actions"><button id="addp">Añadir pago</button><button class="pri" id="full">Pagada (Completa)</button>${hasFund(inv.clientId)?`<button class="gold wide" id="usec">Aplicar Fondo (${fundText(fundBal(inv.clientId))})</button>`:''}</div><div id="fapp"></div>`:''}
 ${!inv.cancelled&&t.due&&(cli(inv).phone||cli(inv).email)?`<h3>Pedir el pago al cliente</h3>
 <p class="muted">Para <b>cobrar</b>: le envías el total (lo que falta) y los datos de pago de lo que eligió${(inv.payMethods||[]).length?' ('+esc(inv.payMethods.join(', '))+')':''}.</p>
 ${sendRow('pcf',inv)}`:''}
<h3>Tu ganancia (privado)</h3>
 ${isShip(inv)?'':storeCost(inv).shared?`<p>Tu parte en las compras en tienda: ${usd(storeCost(inv).cents)}</p>`:`<label for="cs">Lo que te cobró la tienda (USD)</label><input id="cs" inputmode="decimal" value="${esc(inv.costStore)}">`}
 <p class="note" id="gain"></p>
 ${ord?`<div class="actions">${isShip(inv)?`<button class="wide" id="goo">Ver pedido ${esc(ord.number)}</button>`:sh?`<button class="wide" id="gos">Ver factura de envío ${esc(sh.number)}</button>`:inv.cancelled?'':'<button class="gold wide" id="mks">Crear factura de envío</button>'}</div>`:''}
 ${ord&&isShip(inv)&&ord.clientId&&findClient(ord.clientId)?(giftAsk&&giftAsk.invId===ord.id?`<div class="card" style="border:2px solid var(--gold)"><b>Recibido en Cuba</b><small>¿Quieres añadir un regalo para el cliente junto con su pedido?</small></div>${giftForm(ord.clientId,ord.id)}`:`<div class="actions"><button class="wide" id="gadd">🎁 Añadir un regalo a este pedido</button></div>`):''}
 ${ord?`<h3>Seguimiento del pedido</h3>
 ${o.arrived?`<label for="ar">Recibido en Cuba el</label><input id="ar" type="date" value="${esc(o.arrived)}"><p>Demoró ${dayText(days(ord.date,o.arrived))||'(revisa la fecha)'}.</p>`:'<div class="actions"><button class="pri wide" id="got">Marcar como recibido hoy</button></div>'}
 <label for="os">¿Dónde está?</label><select id="os">${ORDER.map(s=>`<option ${s===o.status?'selected':''}>${s}</option>`).join('')}</select>
 <div class="row"><div><label for="oag">Agencia</label><select id="oag">${agOpts(o.agencyId)}</select></div><div><label for="osv">Servicio</label><select id="osv">${svcOpts(o.agencyId,o.service)}</select></div></div>
 ${stepOf(ord)>=3||o.inAgency?`<label for="oin">Llegó a la agencia el</label><input id="oin" type="date" value="${esc(o.inAgency||'')}">`:''}
 <p class="note${agTime(ord)&&agTime(ord).late?' bad':''}" id="otm"${agTimeText(ord)?'':' hidden'}>${esc(agTimeText(ord))}</p>
 ${compBox(ord)}
 <label for="ot">Número de rastreo (opcional)</label><input id="ot" value="${esc(o.tracking)}">
 ${shipInfoHtml(ord)}
 <label for="on">Detalle para el cliente (opcional)</label><input id="on" value="${esc(o.note)}">
 <div class="actions"><button class="wide" id="owa">Enviar estado del pedido con la foto de la factura</button></div>`:''}
 <div class="actions"><button id="edit">Editar</button><button id="void">${inv.cancelled?'Reactivar':'Cancelar factura'}</button><button class="del wide" id="rm">Eliminar factura</button></div><div id="rmbox"></div>`;
 /* la vista previa se dibuja solo cuando la pides y se abre en pantalla completa */
 sendBind('pcf',inv,ch=>payMsg(inv,ch));sendBind('rcp',inv,ch=>rcptMsg(inv,ch));
 const tellClaim=txt=>{if(!sendAppMsg(inv.clientId,txt,inv.number)){toast('Este cliente no usa la app.');return false}toast('Mensaje enviado por la app.');return true};
 app.querySelectorAll('[data-aclv]').forEach(b=>b.onclick=()=>{aclSeen(b.dataset.aclv);save();novScan();render()});
 if($('#cfa'))$('#cfa').onclick=()=>{$('#cfbox').hidden=!$('#cfbox').hidden;if(!$('#cfbox').hidden)$('#cft').focus()};
 sendBind('cfm',inv,ch=>{const t=($('#cft').value||'').trim();if(!t){toast('Escribe primero el mensaje.');return null}const full=`Sobre tu factura ${inv.number}: ${t}`;return {text:full,subject:'Aclaración sobre tu factura '+inv.number}});
 /* por la app: queda anclado a la factura y el cliente puede responder desde su pedido */
 app.querySelectorAll('[data-cfm="app"]').forEach(b=>{b.onclick=()=>{const dt=b.closest('details');if(dt)dt.open=false;const t=$('#cft').value.trim();if(!t)return toast('Escribe primero el mensaje.');if(tellClaim(t)){$('#cft').value='';$('#cfbox').hidden=true}}});
 if($('#cfc'))$('#cfc').onclick=e=>sure(e.target,()=>{inv.cancelled=true;claimDone();tellClaim('La tienda aprobó cancelar la factura '+inv.number+'.');save();render()});
 if($('#cfr'))$('#cfr').onclick=()=>{claimDone();tellClaim('Por ahora no podemos cancelar la factura '+inv.number+' porque el pedido ya está en marcha. Escríbenos si tienes dudas.');save();render()};
 $('#pvb').onclick=async()=>{
  const b=$('#pvb');b.disabled=true;
  try{
   const cv=drawInvoice(inv,logo),blob=await new Promise(r=>cv.toBlob(r,'image/jpeg',.9));
   if(previewUrl)URL.revokeObjectURL(previewUrl);previewUrl=URL.createObjectURL(blob);
   const m=document.createElement('div');m.className='pvmod';m.setAttribute('role','dialog');m.setAttribute('aria-label','Ver factura');
   m.innerHTML=`<div class="pvbar"><b>${esc(inv.number)}</b><button id="pvx">Cerrar</button></div><div class="pvbody"><img id="preview" alt="Factura ${esc(inv.number)}" src="${previewUrl}"></div>`;
   document.body.appendChild(m);document.body.classList.add('pvopen');
   const close=()=>{m.remove();document.body.classList.remove('pvopen')};
   m.querySelector('#pvx').onclick=close;m.onclick=e=>{if(e.target===m||e.target.classList.contains('pvbody'))close()};
  }finally{b.disabled=false}
 };
 shareMenus($('#shs'),[
  ['WhatsApp con foto y detalle',async()=>{toast(`En WhatsApp elige el chat de ${c.name}. Si no lo tienes en contactos, usa "WhatsApp por número".`);shareWa(await hi.jpg(),base+'.jpg',asText(inv),c.phone)}],
  ['PDF (mejor calidad en WhatsApp)',async()=>{toast('Preparando…');share(await hi.pdf(),base+'.pdf','',base)}],
  ['Imagen en otras aplicaciones',async()=>{toast('Preparando…');share(await hi.jpg(),base+'.jpg','',base)}],
  ['WhatsApp por número (sin tener el contacto)',async()=>{toast('Preparando…');waChat(await hi.jpg(),base+'.jpg',asText(inv),c.phone)}],
  ['Solo el detalle, en texto',()=>openWa(c.phone,asText(inv))]
 ],[
  ['PDF',async()=>{toast('Preparando…');download(await hi.pdf(),base+'.pdf');toast('PDF guardado en Descargas.')}],
  ['Imagen (PNG)',async()=>{toast('Preparando…');download(await hi.png(),base+'.png');toast('Imagen guardada en Descargas.')}]
 ]);
 hi.warm();revBind(inv);
 /* el aviso "Ya hice el pago" del cliente queda confirmado al registrar el cobro */
 /* el aviso se cierra al confirmar todos sus métodos; si se confirma uno por uno (transferencia ya, efectivo al verse), queda abierto con los que faltan */
 let claimLine=null;
 const claimDone=()=>{const c=inv.payClaim;if(!c||c.estado!=='pendiente')return;
  if(claimLine!=null){c.hechas=[...new Set([...(c.hechas||[]),claimLine])];claimLine=null;if(c.hechas.length<((c.detalle||{}).lineas||[]).length)return}
  c.estado='confirmado';reqCall('/api/dueno/pago-aviso',{id:c.id,estado:'confirmado'}).catch(()=>{})};
 const pay=(cents_,method,amount,cur,rate,extra={})=>{
  inv.payments=inv.payments||[];
  const p={id:uid(),usdCents:cents_,method,amount,cur,rate,date:today(),...extra};
  inv.payments.push(p);claimDone();save();
  app.querySelectorAll('button').forEach(b=>b.disabled=true);
  render();
  return p;
 };
 if($('#prows')){
  const okM=(inv.payMethods||[]).length?METHODS.filter(m=>inv.payMethods.some(x=>m.startsWith(x))):[],MM=okM.length?okM:METHODS;
  const clm=inv.payClaim&&inv.payClaim.estado==='pendiente'?MM.find(m=>m.startsWith(inv.payClaim.metodo)):null;
  let rows=[{m:clm||MM[0],a:''}];
  const isCupM=m=>m.includes('CUP'),rateNow=()=>num($('#pr').value);
  const amt=r=>isCupM(r.m)?cupNum(r.a):num(r.a);
  /* Transferencia CUP con cargo extra: lo que llega a la tarjeta incluye el cargo; a la factura solo se le abona la parte sin cargo y el cargo se queda en tu tarjeta */
  const isFee=m=>m.startsWith('Transferencia')&&transferPct(inv)>0,eff=r=>isFee(r.m)?amt(r)/(1+transferPct(inv)/100):amt(r);
  /* lo que falta, en la moneda del cobro */
  const dueNow=cup=>{const due=calc(inv).due;return !cup?due/100:rateNow()===num(inv.rate)?dueCup(inv):due/100*rateNow()};
  const total=()=>{
   const used=rows.filter(r=>amt(r)>0),rate=rateNow();
   const cents_=used.reduce((a,r)=>a+(isCupM(r.m)?(rate?Math.round(eff(r)/rate*100):0):Math.round(amt(r)*100)),0);
   const fee=used.filter(r=>isFee(r.m)).reduce((a,r)=>a+amt(r)-eff(r),0);
   $('#pt').textContent=used.length>1||used.some(r=>isCupM(r.m))?`Abonado a la factura ≈ ${usd(cents_)}. Falta ${usd(Math.max(0,calc(inv).due-cents_))}.${fee>0?` Del monto recibido, ${cupText(fee)} son el cargo (${String(transferPct(inv)).replace('.',',')}%): se queda en tu tarjeta.`:''}`:'';
  };
  const draw=()=>{
   $('#prows').innerHTML=rows.map((r,n)=>`<div class="row" style="align-items:end"><div><label for="pm${n||''}">Método</label><select id="pm${n||''}" data-n="${n}">${MM.map(m=>`<option ${m===r.m?'selected':''}>${m}</option>`).join('')}</select></div><div><label for="pa${n||''}">${isFee(r.m)?'Monto que llegó a tu tarjeta (CUP, con el cargo)':'Monto en '+(isCupM(r.m)?'CUP':'USD')}</label><input id="pa${n||''}" data-a="${n}" inputmode="decimal" value="${esc(r.a)}"${isFee(r.m)&&rateNow()?` placeholder="Ej.: ${esc(String(Math.round(dueNow(true)*(1+transferPct(inv)/100))))}"`:''}></div>${rows.length>1?`<button class="del" style="flex:0 0 46px;margin:0" data-x="${n}" aria-label="Quitar esta línea">✕</button>`:''}</div>`).join('');
   $('#prbox').hidden=!rows.some(r=>isCupM(r.m));
   $('#prows').querySelectorAll('[data-n]').forEach(e=>e.onchange=()=>{rows[+e.dataset.n].m=e.value;$('#over').innerHTML='';draw()});
   $('#prows').querySelectorAll('[data-a]').forEach(e=>e.oninput=()=>{rows[+e.dataset.a].a=e.value;$('#over').innerHTML='';total()});
   $('#prows').querySelectorAll('[data-x]').forEach(e=>e.onclick=()=>{rows.splice(+e.dataset.x,1);draw()});
   total();
  };
  draw();
  $('#padd').onclick=()=>{rows.push({m:okM.length?(MM.find(m=>!rows.some(r=>r.m===m))||MM[0]):rows.some(r=>isCupM(r.m))?'Efectivo USD':'Efectivo CUP',a:''});draw()};
  $('#pr').oninput=()=>{$('#over').innerHTML='';total()};
  const mk=(l,extra={})=>({id:uid(),usdCents:l.c,method:l.m,amount:l.a,cur:l.cur,rate:l.cur==='CUP'?rateNow():undefined,date:today(),...(l.recv?{got:l.recv}:{}),...extra});
  const payAll=list=>{
   inv.payments=inv.payments||[];
   inv.payments.push(...list);
   claimDone();save();
   app.querySelectorAll('button').forEach(b=>b.disabled=true);
   render();toast('Pago registrado. Abajo puedes enviarle el comprobante.');
  };
  const register=full=>{
   const due=calc(inv).due,rate=rateNow();
   const used=rows.filter(r=>amt(r)>0).map(r=>({m:r.m,a:isFee(r.m)?Math.round(eff(r)*100)/100:amt(r),cur:isCupM(r.m)?'CUP':'USD',...(isFee(r.m)?{recv:amt(r)}:{})}));
   if((used.length?used.some(l=>l.cur==='CUP'):isCupM(rows[0].m))&&!rate)return toast('Escribe la tasa de este cobro.');
   if(!used.length){
    if(!full)return toast('Escribe el monto recibido.');
    const m=rows[0].m,cup=isCupM(m);
    return pay(due,m,dueNow(cup),cup?'CUP':'USD',cup?rate:undefined,isFee(m)?{got:Math.round(dueNow(true)*(1+transferPct(inv)/100))}:{});
   }
   used.forEach(l=>l.c=Math.round(l.a/(l.cur==='CUP'?rate:1)*100));
   let sum=used.reduce((a,l)=>a+l.c,0);
   /* el redondeo de CUP no debe dejar saldos de centavos */
   const lastCup=[...used].reverse().find(l=>l.cur==='CUP');
   if(lastCup&&Math.abs(due-sum)<=Math.ceil(100/rate)){lastCup.c+=due-sum;sum=due}
   if(used.some(l=>l.c<=0))return toast('Un monto es demasiado pequeño.');
   if(sum>due)return overpaid(used,sum-due);
   if(full&&sum<due)return toast('Ese monto no cubre el total. Usa "Añadir pago".');
   payAll(used.map(l=>mk(l)));
  };
  const overpaid=(used,extra)=>{
   const last=used[used.length-1],rate=rateNow(),mine=walletOf(last.m);
   const left=last.cur==='CUP'?Math.round(extra/100*rate*100)/100:extra/100;
   if(last.c<=extra)return toast('Lo que sobra es más que la última línea. Revisa los montos.');
   const done=more=>payAll(used.map((l,n)=>n===used.length-1?mk({...l,c:l.c-extra,a:Math.round((l.a-left)*100)/100},{got:l.recv||l.a,...more}):mk(l)));
   $('#over').innerHTML=`<div class="line"><b>Sobran ${amountText(mine,left)}. ¿Qué haces con ellos?</b>
    <label for="vw">Si das vuelto, sale de</label><select id="vw">${walletOptions(mine)}</select>
    <div id="vrbox" hidden><label for="vr">Tasa del vuelto (CUP por 1 USD)</label><input id="vr" inputmode="decimal" value="${esc(rate||inv.rate)}"></div>
    <p class="eq" id="vt"></p>
    <div class="actions"><button class="pri wide" id="o1">Le di el vuelto</button><button class="wide" id="o2">Dejarlo en su fondo</button><button class="wide" id="o3">Es propina (ganancia mía)</button></div></div>`;
   const change=()=>{
    const w=$('#vw').value,r=num($('#vr').value);
    if(inCup(w)===inCup(mine))return left;
    return r?Math.round((inCup(w)?left*r:left/r)*100)/100:0;
   };
   const show=()=>{$('#vrbox').hidden=inCup($('#vw').value)===inCup(mine);$('#vt').textContent=change()?'Vuelto: '+amountText($('#vw').value,change()):''};
   $('#vw').onchange=$('#vr').oninput=show;show();
   $('#o1').onclick=()=>{
    const w=$('#vw').value,v=change();
    if(!v)return toast('Escribe la tasa del vuelto.');
    const id=uid();
    db.moves.push({id:uid(),payId:id,type:'vuelto',account:w,amount:-v,date:today(),note:inv.number});
    done({id});
   };
   $('#o2').onclick=()=>{
    const id=uid();
    db.fund.push({id:uid(),payId:id,invoiceId:inv.id,clientId:inv.clientId,cur:inCup(mine)?'CUP':'USD',amount:left,kind:'sobrante',date:today(),note:inv.number});
    done({id});
   };
   $('#o3').onclick=()=>done({tip:extra});
   $('#over').scrollIntoView({block:'center'});
  };
  $('#addp').onclick=()=>register(false);
  $('#full').onclick=()=>register(true);
  /* el aviso del cliente: confirmar con un toque, corregir o pedir aclaración */
  const cl=inv.payClaim,cld=(cl&&cl.detalle)||{};
  const claimRows=(solo)=>(cld.lineas||[]).map((l,i)=>({i,m:METHODS.find(x=>x.startsWith(l.metodo))||MM[0],a:String(l.monto)})).filter(r=>solo!=null?r.i===solo:!(cl.hechas||[]).includes(r.i)).map(({m,a})=>({m,a}));
  const sendTxt=txt=>{if(!sendAppMsg(inv.clientId,txt))return toast('Este cliente no usa la app.');toast('Mensaje enviado por la app.');return true};
  app.querySelectorAll('[data-cl]').forEach(b=>b.onclick=()=>{
   claimLine=+b.dataset.cl;rows=claimRows(claimLine);draw();register(false);
   if(cld.destino==='propina'&&$('#o3'))$('#o3').click();else if(cld.destino==='fondo'&&$('#o2'))$('#o2').click();
  });
  if($('#cfr2'))$('#cfr2').onclick=()=>{
   claimLine=null;rows=claimRows();draw();register(false);
   if(cld.destino==='propina'&&$('#o3'))$('#o3').click();
   else if(cld.destino==='fondo'&&$('#o2'))$('#o2').click();
  };
  if($('#cfx'))$('#cfx').onclick=()=>{rows=claimRows();draw();$('#prows').scrollIntoView({block:'center'})};
  if($('#cfp'))$('#cfp').onclick=()=>{
   const out=(cld.lineas||[]).map(l=>{const m=METHODS.find(x=>x.startsWith(l.metodo))||l.metodo,r=l.cur==='CUP'?num(inv.rate):1;return r?{id:uid(),usdCents:0,method:m,amount:l.monto,got:l.monto,cur:l.cur,rate:l.cur==='CUP'?r:undefined,date:today(),tip:Math.round(l.monto/r*100)}:null});
   if(out.some(x=>!x))return toast('Escribe la tasa de este cobro.');
   payAll(out);
  };
  if($('#usec'))$('#usec').onclick=()=>{
   const b=fundBal(inv.clientId),due=calc(inv).due,rate=num(inv.rate);
   const u0=Math.min(b.USD,due/100),rest=due-Math.round(u0*100);
   const c0=b.CUP>0&&rate&&rest>0?Math.min(b.CUP,Math.ceil(rest/100*rate)):0;
   $('#fapp').innerHTML=`<div class="line"><b>Aplicar Fondo</b><p class="eq">Fondo: ${fundText(b)}</p>
    ${b.USD>0?`<label for="fu">USD a aplicar</label><input id="fu" inputmode="decimal" value="${u0>0?u0:''}">`:''}
    ${b.CUP>0?`<label for="fc">CUP a aplicar</label><input id="fc" inputmode="decimal" value="${c0||''}"><label for="fr">Tasa (CUP por 1 USD)</label><input id="fr" inputmode="decimal" value="${esc(inv.rate)}">`:''}
    <div class="actions"><button id="fcancel">Cancelar</button><button class="pri" id="fok">Aplicar</button></div></div>`;
   $('#fcancel').onclick=()=>$('#fapp').innerHTML='';
   $('#fok').onclick=()=>{
    const u=$('#fu')?num($('#fu').value):0,c=$('#fc')?cupNum($('#fc').value):0,r=$('#fr')?num($('#fr').value):0;
    if(u>b.USD+1e-9||c>b.CUP+1e-9)return toast('Eso es más de lo que hay en el fondo.');
    if(c&&!r)return toast('Escribe la tasa.');
    if(!u&&!c)return toast('Escribe cuánto aplicar.');
    const uc=Math.round(u*100);let cc=c?Math.round(c/r*100):0;
    if(c&&Math.abs(due-(uc+cc))<=Math.ceil(100/r))cc=due-uc;
    if(uc+cc>due)return toast('Eso es más de lo que falta por pagar.');
    const id=uid(),after={USD:Math.round((b.USD-u)*100)/100,CUP:Math.round((b.CUP-c)*100)/100};
    const info={before:fundText(b),applied:[u>0&&usd(uc),c>0&&cupText(c)].filter(Boolean).join(' + '),after:fundText(after)};
    inv.payments=inv.payments||[];
    if(uc)inv.payments.push({id:uc&&!cc?id:uid(),usdCents:uc,method:'Fondo (USD)',amount:u,cur:'USD',date:today(),fundInfo:info});
    if(cc)inv.payments.push({id,usdCents:cc,method:'Fondo (CUP)',amount:c,cur:'CUP',rate:r,date:today(),fundInfo:info});
    const ids=inv.payments.slice(-(uc&&cc?2:1)).map(x=>x.id);
    if(u>0)db.fund.push({id:uid(),clientId:inv.clientId,cur:'USD',amount:-u,kind:'uso',payId:ids[0],invoiceId:inv.id,date:today(),note:inv.number});
    if(c>0)db.fund.push({id:uid(),clientId:inv.clientId,cur:'CUP',amount:-c,kind:'uso',payId:ids[ids.length-1],invoiceId:inv.id,date:today(),note:inv.number});
    save();
    app.querySelectorAll('button').forEach(b=>b.disabled=true);
    render();
   };
  };
 }
 /* quitar un cobro deshace también su vuelto o su saldo */
 app.querySelectorAll('[data-rmp]').forEach(b=>b.onclick=()=>{
  const one=inv.payments[+b.dataset.rmp],w=fundWarning(inv.clientId,[one]);
  if(w&&!b.dataset.sure)toast(w+' Toca otra vez para confirmar.');
  sure(b,()=>{unlinkPays([one]);inv.payments.splice(+b.dataset.rmp,1);save();render()});
 });
 const gain=()=>{const g=money(inv);$('#gain').textContent=inv.cancelled?'Factura cancelada: no cuenta.':!g.known?(storeCost(inv).missing.length?`Falta registrar la compra en ${storeCost(inv).missing.join(' y ')}.`:'Escribe lo que te cobró la tienda para calcular la ganancia.'):`${g.real?'Ganancia real':'Ganancia estimada (se vuelve real al cobrar todo)'}: ${signed(g.profit)}`};
 gain();
 if($('#cs'))$('#cs').oninput=e=>{inv.costStore=e.target.value;save();gain()};
 if($('#goo'))$('#goo').onclick=()=>go('inv',ord.id);
 if($('#gos'))$('#gos').onclick=()=>go('inv',sh.id);
 if($('#mks'))$('#mks').onclick=()=>newShip(ord.id);
 if($('#got'))$('#got').onclick=()=>{o.arrived=today();if(ORDER.indexOf(o.status)<5)o.status=ORDER[5];delete o.pMin;delete o.pMax;freezeProm(ord);save();render()};
 if($('#gadd'))$('#gadd').onclick=()=>{giftAsk={invId:ord.id};render()};
 if(ord&&$('#gok'))bindGiftForm(ord.clientId,ord.id,()=>{giftAsk=null;render()});
 if($('#ar'))$('#ar').onchange=e=>{o.arrived=e.target.value;delete o.pMin;delete o.pMax;freezeProm(ord);save();render()};
 if(ord){
 /* agencia, servicio y reloj de entrega: se actualizan sin recargar la factura */
 const agRefresh=()=>{
  const sv=$('#osv');if(sv)sv.innerHTML=svcOpts(o.agencyId,o.service);
  const n=$('#otm'),tx=agTimeText(ord),tm=agTime(ord);n.hidden=!tx;n.textContent=tx;n.classList.toggle('bad',!!(tm&&tm.late));
 };
 compBind(ord);syncComps(true);
 const agSave=()=>{if(o.arrived){delete o.pMin;delete o.pMax;freezeProm(ord)}save();agRefresh()};
 $('#oag').onchange=e=>{o.agencyId=e.target.value;agSave()};
 $('#osv').onchange=e=>{o.service=e.target.value;agSave()};
 if($('#oin'))$('#oin').onchange=e=>{o.inAgency=e.target.value||'';agSave()};
 $('#os').onchange=e=>{
  o.status=e.target.value;
  const k=ORDER.indexOf(o.status);
  if(k<5&&o.arrived){delete o.arrived;delete o.pMin;delete o.pMax;save();return render()}
  /* al salir hacia la agencia se asigna la agencia de siempre; al llegar a ella empieza el reloj */
  const needAg=k>=2&&!o.agencyId&&agDefault(),needIn=k>=3&&!o.inAgency&&!o.arrived;
  if(needAg)o.agencyId=agDefault().id;
  if(needIn)o.inAgency=today();
  save();
  if(needAg||needIn)render();else agRefresh();
 };
 $('#ot').oninput=e=>{o.tracking=e.target.value;save()};
 if($('#gships'))$('#gships').onclick=()=>go('ships');
 $('#on').oninput=e=>{o.note=e.target.value;save()};
 $('#owa').onclick=async()=>{
  const text=[`Hola ${c.name}, este es el estado de tu pedido (${ord.number}) en ${db.s.name}:`,'',`*Estado:* ${o.status}`,...(o.tracking?[`*Rastreo:* ${o.tracking}`]:[]),...(o.note?[o.note]:[]),'',thanks(c.name)].join('\n');
  toast(`En WhatsApp elige el chat de ${c.name}.`);
  const img=ord===inv?await hi.jpg():await new Promise(r=>drawInvoice(ord,logo,2).toBlob(r,'image/jpeg',.95));
  shareWa(img,`Factura de Pedido ${ord.number}.jpg`,text,c.phone);
 };
 }
 $('#edit').onclick=()=>{draft=null;isShip(inv)?go('shipedit',{id:inv.id}):go('edit',inv.id)};
 $('#void').onclick=e=>{
  if(inv.cancelled&&isShip(inv)&&ord&&shipOf(ord))return toast('Ese pedido ya tiene otra factura de envío.');
  sure(e.target,()=>{inv.cancelled=!inv.cancelled;save();render()});
 };
 $('#rm').onclick=e=>{
  if(!isShip(inv)&&db.invoices.some(i=>i.orderId===inv.id))return toast('Primero elimina su factura de envío.');
  const effs=ledger().filter(x=>x.src.inv===inv||x.src.o===inv);
  const finish=keep=>{
   if(keep)for(const x of effs)db.moves.push({id:uid(),type:x.src.k==='pay'?'cobro':'gasto',account:x.account,amount:x.amount,date:x.date,note:`${x.label} · ${x.detail} · factura eliminada`});
   unlinkPays(inv.payments||[],keep?{keepMoves:true,keepFund:true}:{});
   db.invoices.splice(db.invoices.indexOf(inv),1);save();
   if(!isShip(inv))reqClean(inv.reqId);
   if(isShip(inv)&&ord&&ord!==inv&&db.invoices.includes(ord)){
    $('#rmbox').innerHTML=`<div class="line"><b>Factura de envío eliminada</b><p>¿Eliminar también la factura del pedido ${esc(ord.number)}? Si vino de una solicitud, el cliente la verá desaparecer de su lista en 24 horas, con aviso y opción de archivarla.</p><div class="actions"><button class="del wide" id="rmo">Sí, eliminar también el pedido</button><button class="wide" id="rmq">No, dejarlo</button></div></div>`;
    $('#rmbox').scrollIntoView({block:'center'});
    $('#rmq').onclick=()=>back();
    $('#rmo').onclick=()=>{go('inv',ord.id);let n=0;const t=setInterval(()=>{const b=$('#rm');if((b&&view[0]==='inv'&&view[1]===ord.id)||++n>20){clearInterval(t);if(b&&view[1]===ord.id)b.click()}},150)};
    return;
   }
   back();
   {const bc=client(inv.clientId);if(bc&&bc.branch)toast('Ojo: eso no cambia lo que la sucursal te debe. Para corregirlo, anula el envío o el cobro en Sucursales.')}
  };
  if(!effs.length)return sure(e.target,()=>finish(false));
  const sum=effs.map(x=>amountText(x.account,x.amount)).join(', ');
  $('#rmbox').innerHTML=`<div class="line"><b>Esta factura tiene movimientos en la Caja</b><p>${esc(sum)}. ¿Qué hago con ellos?</p>
   <div class="actions"><button class="del wide" id="rmy">Eliminar la factura y sus movimientos (la Caja cambia)</button><button class="wide" id="rmn">Eliminar la factura y dejar ese dinero en la Caja</button><button class="wide" id="rmc">Cancelar</button></div></div>`;
  $('#rmbox').scrollIntoView({block:'center'});
  $('#rmc').onclick=()=>$('#rmbox').innerHTML='';
  $('#rmn').onclick=ev=>sure(ev.target,()=>finish(true));
  $('#rmy').onclick=ev=>{const w=fundWarning(inv.clientId,inv.payments||[]);if(w&&!ev.target.dataset.sure)toast(w+' Toca otra vez para confirmar.');sure(ev.target,()=>finish(false))};
 };
};
