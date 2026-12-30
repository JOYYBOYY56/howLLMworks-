/* The small model behind the page: byte-pair pieces, vectors, attention and the next-word guess. */
const $=i=>document.getElementById(i),esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const words=s=>s.toLowerCase().match(/[\p{L}\p{M}\p{N}'’]+/gu)||[];
const split=s=>s.split(/\n+/).map(words).filter(l=>l.length);
const dot=(a,b)=>{let s=0;for(let i=0;i<a.length;i++)s+=a[i]*b[i];return s};
const len=a=>Math.sqrt(dot(a,a))||1,cos=(a,b)=>dot(a,b)/(len(a)*len(b));
const MAX=48,TINT=[];
const HUE=['light-dark(#2036ff,#8f9bff)','light-dark(#0a0a0a,#ffffff)','light-dark(#a3128a,#ff6cf0)','light-dark(#8a5a00,#ffd23c)','light-dark(#5b3fd6,#a994ff)','light-dark(#00747c,#46e0ea)'];
let voc=null,vocName='',raws=[];const realOf=t=>voc&&raws[t]?encode(voc,(raws[t][1]?'':' ')+raws[t][0],raws[t][1]):null,seen1=p=>{const s=show(p);return s===null?'◦':esc(s.trim()||'␣')};
let corpus=[],vocab=new Map,joins=[],ids=new Map,lines=[],toks=[],lineOf=[],A=[],sel=0,causal=true,allJ=false,allW=false,cut=false;

/* 1. learn pieces (byte-pair encoding) */
function glue(s,a,b){const o=[];for(let i=0;i<s.length;i++)if(s[i]===a&&s[i+1]===b){o.push(a+b);i++}else o.push(s[i]);return o}
function learn(){
  corpus=split($('teach').value);vocab=new Map;joins=[];
  for(const l of corpus)for(const w of l)vocab.set(w,(vocab.get(w)||0)+1);
  const seqs=[...vocab].sort((a,b)=>b[1]-a[1]).slice(0,3000).map(([w,c])=>[[...w],c]);
  for(let n=0;n<150;n++){
    const p=new Map;let best,top=1;
    for(const[s,c]of seqs)for(let j=0;j<s.length-1;j++){const k=s[j]+'\t'+s[j+1],v=(p.get(k)||0)+c;p.set(k,v)}
    for(const[k,v]of p)if(v>top){top=v;best=k}
    if(!best)break;
    const[a,b]=best.split('\t');joins.push([a,b]);
    for(const x of seqs)if(x[0].length>1)x[0]=glue(x[0],a,b);
  }
  ids=new Map([['?',0],['start',1],['end',2]]);
  const base=new Set([..."abcdefghijklmnopqrstuvwxyz0123456789'",...[...vocab.keys()].join('')]);
  for(const t of[...base,...joins.map(j=>j.join(''))])if(!ids.has('·'+t))ids.set('·'+t,ids.size);
}
function pieces(w){let s=[...w];for(const[a,b]of joins){if(s.length<2)break;s=glue(s,a,b)}return s}

/* 2. vectors */
const hash=s=>{let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0};
function spell(w){const v=Array(96).fill(0),t='<'+w+'>';for(let n=2;n<=4;n++)for(let i=0;i+n<=t.length;i++){const h=hash(t.slice(i,i+n));v[h%96]+=h>>>9&1?1:-1}return v}
function context(){
  const docs=[...corpus,...lines],F=new Map,M=new Map(toks.map(t=>[t,null]));
  for(const d of docs)d.forEach((w,i)=>{if(M.has(w))for(let j=Math.max(0,i-2);j<=Math.min(d.length-1,i+2);j++)if(j!==i&&!F.has(d[j]))F.set(d[j],F.size)});
  const D=Math.max(8,F.size);for(const t of M.keys())M.set(t,Array(D).fill(0));
  for(const d of docs)d.forEach((w,i)=>{const m=M.get(w);if(m)for(let j=Math.max(0,i-2);j<=Math.min(d.length-1,i+2);j++)if(j!==i)m[F.get(d[j])]+=1/Math.abs(i-j)});
  const pos=lines.flatMap(l=>l.map((_,j)=>j));
  const X=toks.map((t,i)=>{const m=M.get(t),n=len(m);return m.map((x,k)=>x/n+(k%2?Math.cos:Math.sin)(pos[i]/Math.pow(1e4,(k-k%2)/D))*.25)});
  const W=X.map((a,i)=>{const s=X.map((b,j)=>lineOf[i]!==lineOf[j]||causal&&j>i?-Infinity:i===j?2:dot(a,b)*4-Math.abs(i-j)*.2),t=Math.max(...s),e=s.map(v=>Math.exp(v-t)),z=e.reduce((p,q)=>p+q,0);return e.map(v=>v/z)});
  const H=X.map((x,i)=>x.map((v,k)=>{let s=v;for(let j=0;j<X.length;j++)if(W[i][j])s+=W[i][j]*X[j][k];return s}));
  return[W,H];
}
function flat(X){
  const d=X[0].length,mu=Array(d).fill(0);for(const r of X)r.forEach((x,j)=>mu[j]+=x/X.length);
  let R=X.map(r=>r.map((x,j)=>x-mu[j]));const out=X.map(()=>[0,0,0]);
  for(let k=0;k<3;k++){
    let v=Array.from({length:d},(_,j)=>Math.sin(j*12.99+k*78.23)+.5);
    for(let t=0;t<40;t++){const p=R.map(r=>dot(r,v)),n=Array(d).fill(0);R.forEach((r,i)=>r.forEach((x,j)=>n[j]+=x*p[i]));const l=len(n);v=n.map(x=>x/l)}
    const p=R.map(r=>dot(r,v));p.forEach((x,i)=>out[i][k]=x);R=R.map((r,i)=>r.map((x,j)=>x-p[i]*v[j]));
  }
  const m=[0,1,2].map(k=>Math.max(1e-6,...out.map(r=>Math.abs(r[k]))));return out.map(r=>r.map((x,k)=>x/m[k]));
}

/* 3D plots */
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const real=c=>{const e=document.createElement('i');e.style.color=c;document.body.append(e);const v=getComputedStyle(e).color;e.remove();return v};
/* Each word stands above a floor, so you can judge depth. Lines join it to the words most like it, with the likeness written on them. */
function plot(cv){
  const g=cv.getContext('2d');let pts=[],links=[],ax=-.3,ay=.6,zoom=1,drag=null,far=0,mx=-1,my=-1,held=null,seen=false,run=false,C={};const FLOOR=-1.25;
  const theme=()=>{C={ink:real('var(--ink)'),soft:real('var(--soft)'),rule:real('var(--rule)'),card:real('var(--card)'),blue:real('var(--acc)'),hue:HUE.map(real)};for(const p of pts)p.col=null};
  function at([x,y,z]){const a=Math.cos(ay),b=Math.sin(ay),c=Math.cos(ax),d=Math.sin(ax),X=x*a+z*b,q=-x*b+z*a,Y=y*c-q*d,Z=y*d+q*c,s=Math.min(cv.clientWidth*.92,cv.clientHeight)*.3*zoom,f=1/(1-Z*.2);return{x:cv.clientWidth/2+X*s*f,y:cv.clientHeight*.47-Y*s*f,z:Z,f}}
  const seg=(a,b)=>{const p=at(a),q=at(b);g.beginPath();g.moveTo(p.x,p.y);g.lineTo(q.x,q.y);g.stroke()};
  function draw(){
    const r=devicePixelRatio||1,W=cv.clientWidth,H=cv.clientHeight;if(!W){run=false;return}
    if(cv.width!==Math.round(W*r)||cv.height!==Math.round(H*r)){cv.width=Math.round(W*r);cv.height=Math.round(H*r)}
    g.setTransform(r,0,0,r,0,0);g.clearRect(0,0,W,H);g.lineCap='butt';g.lineWidth=1;g.strokeStyle=C.rule;for(let i=-3;i<=3;i++){seg([i*.42,FLOOR,-1.26],[i*.42,FLOOR,1.26]);seg([-1.26,FLOOR,i*.42],[1.26,FLOOR,i*.42])}
    if(!pts.length){g.font='700 19px Geist,system-ui,sans-serif';g.textAlign='center';g.fillStyle=C.soft;g.fillText('Your words will stand here',W/2,H*.44);g.textAlign='left'}
    let move=false;for(const p of pts)for(let k=0;k<3;k++){const d=p.to[k]-p.now[k];if(Math.abs(d)>.002)move=true;p.now[k]+=calm?d:d*.18}
    const P=pts.map(p=>({...p,src:p,...at(p.now)})),by=new Map(P.map(p=>[p.key,p]));let hov=null,near=30;
    if(mx>=0&&!drag)for(const p of P){const d=Math.hypot(p.x-mx,p.y-my);if(d<near){near=d;hov=p.key}}
    const act=hov||(by.has(held)?held:null),mine=new Set([act]);if(act)for(const l of links)if(l.a===act)mine.add(l.b);else if(l.b===act)mine.add(l.a);
    for(const p of P){const f=at([p.now[0],FLOOR,p.now[2]]);g.globalAlpha=act&&!mine.has(p.key)?.12:.5;g.strokeStyle=C.soft;g.lineWidth=1;g.setLineDash([3,4]);g.beginPath();g.moveTo(p.x,p.y);g.lineTo(f.x,f.y);g.stroke();g.setLineDash([]);g.fillStyle=C.soft;g.fillRect(f.x-3,f.y-1.5,6,3)}
    const crowd=pts.length>14,tags=[];for(const l of links){const a=by.get(l.a),b=by.get(l.b),on=l.a===act||l.b===act;if(l.extra&&!on)continue;g.globalAlpha=act?on?1:.07:crowd?.28:.9;g.strokeStyle=C.blue;g.lineWidth=1.2+l.v*6.5;g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.stroke();if(on||!act&&!crowd)tags.push([a,b,Math.round(l.v*100)+'%',on])}
    /* names first find a free spot, so no name covers another */
    g.textBaseline='middle';P.sort((a,b)=>a.z-b.z);for(const p of P){const z=p.big?14:Math.max(13,Math.min(18,15.5*p.f));p.zz=z;p.e=5*p.f+(p.key===act?2:0);g.font=`700 ${z}px Geist,system-ui,sans-serif`;p.w=g.measureText(p.label).width+z*.8;p.h=z*1.45;p.bx=Math.min(W-p.w-4,Math.max(4,p.x-p.w/2));p.by=p.y-p.e-z*1.75}
    const hit=(a,b,m=3)=>a.bx<b.bx+b.w+m&&b.bx<a.bx+a.w+m&&a.by<b.by+b.h+m&&b.by<a.by+a.h+m;
    for(let n=0;n<14;n++)for(let i=0;i<P.length;i++)for(let j=i+1;j<P.length;j++){const a=P[i],b=P[j];if(!hit(a,b))continue;const up=a.by<=b.by,d=(up?a.by+a.h+3-b.by:b.by+b.h+3-a.by)/2;a.by+=up?-d:d;b.by+=up?d:-d}
    for(const p of P)p.by=Math.min(H-p.h-4,Math.max(4,p.by));
    for(const p of P){const h=p.key===act,dim=act&&!mine.has(p.key),z=p.zz,e=p.e;g.globalAlpha=dim?.2:1;if(Math.abs(p.by+p.h-(p.y-e))>z){g.strokeStyle=C.ink;g.lineWidth=1.5;g.beginPath();g.moveTo(p.x,p.y);g.lineTo(p.bx+p.w/2,p.by+(p.by>p.y?0:p.h));g.stroke()}
      g.fillStyle=C.hue[p.c];if(p.big){g.fillRect(p.x-e-3,p.y-e-3,e*2+6,e*2+6);g.fillStyle=C.card;g.fillRect(p.x-e+1,p.y-e+1,e*2-2,e*2-2)}else g.fillRect(p.x-e,p.y-e,e*2,e*2);
      g.font=`700 ${z}px Geist,system-ui,sans-serif`;p.src.col||=real(p.tone);g.fillStyle=p.src.col;g.fillRect(p.bx,p.by,p.w,p.h);if(h){g.strokeStyle=C.ink;g.lineWidth=2.5;g.strokeRect(p.bx,p.by,p.w,p.h)}g.fillStyle='#0a0a0a';g.fillText(p.label,p.bx+z*.4,p.by+z*.76)}
    g.globalAlpha=1;g.font='700 13px Geist,system-ui,sans-serif';const put=P.map(p=>p);for(const[a,b,t,on]of tags){const w=g.measureText(t).width+10;let spot=null;for(const k of[.5,.4,.6,.3,.7,.22,.78]){const c={bx:a.x+(b.x-a.x)*k-w/2,by:a.y+(b.y-a.y)*k-10,w,h:20};if(!put.some(q=>hit(c,q,1))){spot=c;break}}if(!spot)continue;put.push(spot);g.fillStyle=C.card;g.fillRect(spot.bx,spot.by,w,20);g.strokeStyle=C.blue;g.lineWidth=1.5;g.strokeRect(spot.bx,spot.by,w,20);g.fillStyle=C.ink;g.fillText(t,spot.bx+5,spot.by+10.5)}g.textBaseline='alphabetic';
    const spin=!calm&&!drag&&!act;if(spin)ay+=.0014;if(seen&&(spin||move||drag))requestAnimationFrame(draw);else run=false;
  }
  const go=()=>{if(!run){run=true;requestAnimationFrame(draw)}};
  cv.onpointerdown=e=>{drag=[e.clientX,e.clientY];far=0;cv.setPointerCapture(e.pointerId);cv.style.cursor='grabbing';go()};
  cv.onpointermove=e=>{const b=cv.getBoundingClientRect();mx=e.clientX-b.left;my=e.clientY-b.top;if(drag){const dx=e.clientX-drag[0],dy=e.clientY-drag[1];far+=Math.abs(dx)+Math.abs(dy);ay+=dx*.01;ax=Math.max(-1.35,Math.min(.1,ax+dy*.01));drag=[e.clientX,e.clientY]}go()};
  cv.onpointerup=cv.onpointercancel=()=>{if(drag&&far<6){let n=34;const was=held;held=null;for(const p of pts){const q=at(p.now),d=Math.hypot(q.x-mx,q.y-my);if(d<n){n=d;held=p.key}}if(held===was)held=null}drag=null;cv.style.cursor='';go()};cv.onpointerleave=()=>{mx=-1;go()};
  const io=new IntersectionObserver(e=>{seen=e[0].isIntersecting;if(seen)go()});io.observe(cv);
  const ro=new ResizeObserver(go);ro.observe(cv);theme();
  return{turn(a,b){ay+=a;ax=Math.max(-1.35,Math.min(.1,ax+b));go()},
    set(n){const o=new Map(pts.map(p=>[p.key,p.now]));pts=n.map(p=>({...p,now:o.get(p.key)||[0,0,0]}));const got=new Map;
      for(const p of pts){const near=pts.filter(q=>q!==p&&!q.big===!p.big).map(q=>[q.key,Math.min(1,Math.max(0,cos(p.v,q.v)))]).sort((a,b)=>b[1]-a[1]).slice(0,4);near.forEach(([k,v],i)=>{if(i&&v<.05)return;const id=[p.key,k].sort().join('\n'),x=got.get(id);if(x)x.extra=x.extra&&i>1;else got.set(id,{a:p.key,b:k,v,extra:i>1})})}
      links=[...got.values()].sort((a,b)=>a.v-b.v);go()},
    zoom(k){zoom=Math.min(3,Math.max(.5,zoom*k));go()},theme(){theme();go()}};
}
const plots=[plot($('c1')),plot($('c2'))];
document.querySelectorAll('[data-z]').forEach(b=>b.onclick=()=>{const[i,k]=b.dataset.z.split(',');plots[i].zoom(+k)});

/* draw each part */
const ghosts=a=>a.map((w,i)=>`<span class="ghost" style="width:${w}px;animation-delay:${i*.13}s"></span>`).join('');
const shade=new Map,tint=w=>{if(!shade.has(w))shade.set(w,shade.size);const i=shade.get(w);return`--h:${((8+i*137.508)%360).toFixed(1)};--l:${[0,-.055,.03,-.028][Math.floor(i/9)%4]}`};
function showLearn(){
  $('nums').innerHTML=[[corpus.length,'sentences'],[vocab.size,'words'],[joins.length,'merges'],[corpus.length?ids.size:0,'pieces']].map(([n,t])=>`<div><b>${n.toLocaleString()}</b>${t}</div>`).join('');
  const J=allJ?joins:joins.slice(0,24),W=[...vocab].sort((a,b)=>b[1]-a[1]),V=allW?W.slice(0,2000):W.slice(0,36);
  $('joins').innerHTML=J.map(([a,b])=>`<span class="join">${esc(a)} <i>+</i> ${esc(b)} <i>→</i> <b>${esc(a+b)}</b><small>${ids.get('·'+a+b)}</small></span>`).join('')||`<span class="soft">${corpus.length?'None yet. It needs two letters that sit side by side more than once.':'Letters that keep meeting join into new pieces.'}</span>${corpus.length?'':ghosts([128,150,118,160,136,124])}`;
  $('known').innerHTML=V.map(([w,c])=>`<span class="chip tok" style="${tint(w)}">${esc(w)}<small>${c}</small></span>`).join('')||'<span class="hintl">Your words will fill this space.</span>'+ghosts([74,112,58,96,132,66,88,120,70,104]);
  $('moreJ').hidden=joins.length<=24;$('moreW').hidden=W.length<=36;$('moreJ').textContent=allJ?'Show fewer':'Show all '+joins.length;$('moreW').textContent=allW?'Show fewer':'Show all '+W.length;
}
function showTape(){
  if(!toks.length){$('roll').innerHTML='<p class="blank">Write a sentence and it comes apart here.</p>'+'<div class="blank" style="display:flex;gap:8px">'+ghosts([86,120,70,104])+'</div>';$('rb').textContent='Waiting for a sentence';$('rs').textContent='';$('count').textContent='';return}
  let i=0;
  const mark=(t,id)=>voc?'':`<div class="w mark"><span class="word"></span><span class="ps"><i>${t}</i></span><span class="ps n"><i>${id}</i></span></div>`;
  $('roll').innerHTML=lines.map(l=>mark('start',1)+l.map(w=>{
    const t=i++,P=pieces(w),R=realOf(t),q=spell(w),v=Array.from({length:12},(_,k)=>q.slice(k*8,k*8+8).reduce((a,b)=>a+b,0)),m=Math.max(...v.map(Math.abs))||1;
    const cells=R?R.map(([p,id])=>[`<i class="tok" style="${tint(p)}">${seen1(p)}</i>`,`<i>${id}</i>`]):P.map((p,k)=>{const id=ids.get('·'+p)??0;return[`<i class="tok" style="${tint(p)}">${id?esc(p):'?'}</i>`,`<i>${id}</i>`]});
    const vec=v.map(x=>x/m).map(x=>`<i class="${x<0?'neg':''}" style="height:${Math.max(4,Math.abs(x)*44)}px"></i>`).join('');
    return`<button class="w${t===sel?' on':''}" data-t="${t}"><span class="word">${esc(w)}</span><span class="ps">${cells.map(c=>c[0]).join('')}</span><span class="ps n">${cells.map(c=>c[1]).join('')}</span><span class="vec">${vec}</span></button>`}).join('')+mark('end',2)).join('');
  const total=toks.reduce((s,w,t)=>s+(realOf(t)||pieces(w)).length,0);
  $('count').textContent=`${toks.length} word${toks.length>1?'s':''}, ${total} piece${total>1?'s':''}`+(cut?`. Showing the first ${MAX} words.`:'');
  // line the numbers up under their pieces
  document.querySelectorAll('.w').forEach(w=>{const a=w.querySelectorAll('.ps:not(.n) i'),b=w.querySelectorAll('.ps.n i');a.forEach((x,k)=>{const m=Math.max(x.offsetWidth,b[k].offsetWidth);x.style.width=b[k].style.width=m+'px'})});
  const on=document.querySelector('.roll .on');if(on)$('roll').scrollLeft=on.offsetLeft-$('roll').offsetLeft-$('roll').clientWidth/2;readout();
}
function readout(){
  const w=toks[sel],R=realOf(sel),P=pieces(w),bad=P.some(p=>!ids.has('·'+p));
  $('rb').textContent=w;
  $('rs').textContent=R?`${R.length===1?'One piece':R.length+' pieces'} in ${vocName}`:(bad?'Has a character it has never seen, shown as ?':P.length===1?(w.length===1?'A single letter':'One piece, because it saw this word often'):`${P.length} pieces, because it ${vocab.has(w)?'saw this word rarely':'never saw this word'}`);
}
function pick(t){sel=t;document.querySelectorAll('.roll .w.on').forEach(e=>e.classList.remove('on'));document.querySelector(`.roll [data-t="${t}"]`)?.classList.add('on');readout();showLook()}
const mix=(p,c='var(--acc)')=>`color-mix(in srgb,${c} ${Math.round(p)}%,var(--card))`;
function showLook(){
  const L=lineOf[sel],row=A[sel],my=toks.map((_,t)=>t).filter(t=>lineOf[t]===L);
  $('look').innerHTML=my.map(t=>{const p=row[t],off=causal&&t>sel;return`<button data-t="${t}" aria-pressed="${t===sel}" style="background:${off?'transparent':mix(p*85)}${off?';opacity:.45':p>.5?';color:var(--on)':''}"><span>${esc(toks[t])}<small>${off?'hidden':Math.round(p*100)+'%'}</small></span></button>`}).join('');
  const o=my.filter(t=>t!==sel&&row[t]>0).sort((a,b)=>row[b]-row[a])[0];
  $('lookS').textContent=o===undefined?(my.length>1&&causal?`“${toks[sel]}” comes first, so it has nothing to look back at.`:`“${toks[sel]}” is alone, so it only looks at itself.`):`Besides itself, “${toks[sel]}” looks most at “${toks[o]}” (${Math.round(row[o]*100)}%).`;
}
function showSpace(){
  if(!toks.length){plots.forEach(p=>p.set([]));$('look').innerHTML=$('heat').innerHTML=$('cmp').innerHTML='';$('lookS').textContent='Write a sentence above, then pick any word to see where it looks.';return}
  const S=toks.map(spell);let H;[A,H]=context();
  const mean=r=>r[0].map((_,k)=>r.reduce((s,x)=>s+x[k],0)/r.length),ix=lines.map((_,l)=>toks.map((_,t)=>t).filter(t=>lineOf[t]===l));
  const many=lines.length>1,sS=ix.map(x=>mean(x.map(t=>S[t]))),sC=ix.map(x=>causal?H[x.at(-1)]:mean(x.map(t=>H[t])));
  const tone=w=>{const[h,l]=tint(w).match(/-?[\d.]+/g);return`oklch(${.885+ +l} .085 ${h})`};const build=(P,V)=>[...toks.map((w,i)=>({key:lineOf[i]+w+i,label:w,to:P[i],v:V[i],tone:tone(w),c:lineOf[i]%6})),...(many?lines.map((_,l)=>({key:'S'+l,label:'Sentence '+(l+1),to:P[toks.length+l],v:V[toks.length+l],tone:'#ffffff',c:l%6,big:true})):[])];const sv=many?[...S,...sS]:S,cv=many?[...H,...sC]:H;
  // the spelling space holds each spelling once
  plots[0].set(build(flat(sv),sv).filter((p,i,a)=>p.big||a.findIndex(q=>!q.big&&q.label===p.label&&q.c===p.c)===i));plots[1].set(build(flat(cv),cv));
  const tab=(V,t)=>`<div class="col"><h3>${t}</h3><div class="scroll"><table><thead><tr><th></th>${V.map((_,i)=>`<th>${i+1}</th>`).join('')}</tr></thead><tbody>${V.map((a,i)=>`<tr><th>${i+1}</th>${V.map(b=>{const c=Math.max(0,cos(a,b));return`<td style="background:${mix(c*75)};color:${c>.6?"var(--on)":"inherit"}">${Math.round(c*100)}%</td>`}).join('')}</tr>`).join('')}</tbody></table></div></div>`;
  $('cmp').innerHTML=many?`<div class="col" style="gap:24px"><h3>How alike your sentences are</h3><div class="key">${lines.map((l,i)=>`<span><i style="background:${HUE[i%6]}"></i>${i+1}. ${esc(l.join(' '))}</span>`).join('')}</div><div class="two">${tab(sS,'By spelling')}${tab(sC,'By context')}</div></div>`:'';
  $('heat').innerHTML=`<table><thead><tr><th></th>${toks.map(w=>`<th>${esc(w)}</th>`).join('')}</tr></thead><tbody>${A.map((r,i)=>`<tr><th>${esc(toks[i])}</th>${r.map(p=>p===0?'<td class="no"></td>':`<td style="background:${mix(p*85)};color:${p>.5?"var(--on)":"inherit"}">${Math.round(p*100)}%</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  showLook();
}

/* 4. next word */
let U=new Map,B=new Map,T3=new Map,past=[];
function tally(){U=new Map;B=new Map;T3=new Map;const up=(m,k,w)=>{let x=m.get(k);if(!x)m.set(k,x=new Map);x.set(w,(x.get(w)||0)+1)};
  for(const l of corpus)l.forEach((w,i)=>{U.set(w,(U.get(w)||0)+1);if(i)up(B,l[i-1],w);if(i>1)up(T3,l[i-2]+' '+l[i-1],w)})}
const last=()=>split($('try').value).at(-1)||[];
function chances(){
  const l=last(),T=+$('temp').value,b=B.get(l.at(-1)),t=T3.get(l.slice(-2).join(' '));
  const s=[...U].map(([w,c])=>[w,Math.log((t?.get(w)||0)+.5*(b?.get(w)||0)+.02*c/corpus.length+.0005)/T]);if(!s.length)return[];
  let top=-Infinity;for(const x of s)top=Math.max(top,x[1]);let z=0;for(const x of s)z+=x[1]=Math.exp(x[1]-top);
  return s.map(([w,p])=>[w,p/z]).sort((a,b)=>b[1]-a[1]);
}
function showNext(){
  const on=corpus.length&&last().length;for(const i of['add','dice','five'])$(i).disabled=!on;
  const T=+$('temp').value;$('tv').textContent=T<.7?'Safe: it nearly always takes the top word':T>1.3?'Daring: unlikely words get a real chance':'Balanced';$('tn').textContent=T.toFixed(1);
  if($('bars').children.length!==6)$('bars').innerHTML='<div class="bar"><span></span><u><i style="width:0"></i></u><b></b></div>'.repeat(6);
  if(!on){$('line').textContent=corpus.length?'Start a sentence, and it finishes it.':'Teach it some words first.';for(const e of $('bars').children){e.children[0].textContent='';e.children[1].firstChild.style.width=0;e.children[2].textContent=''}return}
  const d=chances();$('line').innerHTML=`${esc(last().slice(-14).join(' '))} <mark>${esc(d[0][0])}</mark>`;
  [...$('bars').children].forEach((e,i)=>{const[w,p]=d[i]||['',0];e.children[0].textContent=w;e.children[1].firstChild.style.width=p*100+'%';e.children[2].textContent=!w?'':p<.01?'<1%':Math.round(p*100)+'%'});
}
const chance=d=>{let r=Math.random();for(const[w,p]of d)if((r-=p)<=0)return w;return d[0][0]};
function write(f,n=1){const t=$('try');past.push(t.value);for(let i=0;i<n;i++){const d=chances();if(!d.length)break;t.value=t.value.replace(/\s+$/,'')+' '+f(d)}$('undo').disabled=false;read(true)}
$('add').onclick=()=>write(d=>d[0][0]);$('dice').onclick=()=>write(chance);$('five').onclick=()=>write(chance,5);
$('undo').onclick=()=>{if(past.length)$('try').value=past.pop();$('undo').disabled=!past.length;read(true)};

const same=['try0','try','try2','try3'],copy=v=>same.forEach(i=>{if($(i).value!==v)$(i).value=v});
function read(end){copy($('try').value);
  const all=split($('try').value);let room=MAX;lines=[];for(const l of all){if(room<1)break;lines.push(l.slice(0,room));room-=l.length}
  raws=[];for(const l of $('try').value.split(/\n+/).map(s=>s.match(/[\p{L}\p{M}\p{N}'’]+/gu)||[]).filter(l=>l.length))l.forEach((w,i)=>raws.push([w,!i]));
  toks=lines.flat();cut=all.flat().length>MAX;lineOf=lines.flatMap((l,i)=>l.map(()=>i));if(end||sel>=toks.length)sel=Math.max(0,toks.length-1);
  showSpace();showTape();showNext();showReal();
}
function retrain(){learn();tally();showLearn();read()}
let t1,t2;$('teach').oninput=()=>{clearTimeout(t1);t1=setTimeout(retrain,180)};
for(const i of same)$(i).oninput=()=>{copy($(i).value);past=[];$('undo').disabled=true;clearTimeout(t2);t2=setTimeout(()=>read(true),60)};
$('roll').onclick=$('look').onclick=e=>{const b=e.target.closest('[data-t]');if(b)pick(+b.dataset.t)};
$('temp').oninput=showNext;$('moreJ').onclick=()=>{allJ=!allJ;showLearn()};$('moreW').onclick=()=>{allW=!allW;showLearn()};
$('clear').onclick=()=>{$('teach').value='';$('saved').value='';retrain();saves()};$('clear2').onclick=()=>{$('try').value='';past=[];$('undo').disabled=true;read()};
for(const[a,b,v]of[['gpt','bert',true],['bert','gpt',false]])$(a).onclick=()=>{causal=v;$(a).setAttribute('aria-pressed',true);$(b).setAttribute('aria-pressed',false);showSpace()};
$('file').onchange=async e=>{const f=e.target.files[0];if(!f)return;$('teach').value=(await f.text()).slice(0,300000);e.target.value='';retrain()};

/* saved texts, including the ones from the first version of this page */
const KEY='howllm-custom';let mine={};try{mine=JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch(e){}
const store=()=>{try{localStorage.setItem(KEY,JSON.stringify(mine));return true}catch(e){return false}};
function saves(pick=''){const k=Object.keys(mine);$('saved').hidden=!k.length;$('saved').innerHTML='<option value="">Your saved texts</option>'+k.map(n=>`<option>${esc(n)}</option>`).join('');$('saved').value=pick;$('del').hidden=!pick}
$('saved').onchange=()=>{const n=$('saved').value;$('del').hidden=!n;if(!n)return;const v=mine[n];$('teach').value=Array.isArray(v)?v.join('\n'):v;$('name').value=n;retrain()};
$('save').onclick=()=>{const n=$('name').value.trim();if(!n){$('msg').textContent='Give it a name first.';$('name').focus();return}mine[n]=$('teach').value.split('\n');$('msg').textContent=store()?'Saved.':'This browser did not allow saving.';saves(n)};
$('del').onclick=()=>{delete mine[$('saved').value];store();saves();$('name').value='';$('msg').textContent='Deleted.'};

/* light and dark */
const root=document.documentElement;export const dark=()=>root.dataset.theme?root.dataset.theme==='dark':matchMedia('(prefers-color-scheme:dark)').matches;
let onpaint=()=>{};export const painted=f=>{onpaint=f;f()};const paint=()=>{onpaint();$('theme').textContent=dark()?'Light':'Dark';plots.forEach(p=>p.theme())};
try{const t=localStorage.getItem('howllm-theme');if(t)root.dataset.theme=t}catch(e){}
$('theme').onclick=()=>{root.dataset.theme=dark()?'light':'dark';try{localStorage.setItem('howllm-theme',root.dataset.theme)}catch(e){}paint()};
matchMedia('(prefers-color-scheme:dark)').addEventListener('change',paint);
saves();retrain();paint();

/* ---------- real vocabularies, published by the companies themselves ---------- */
const RX={
  gpt2:/'(?:[sdmt]|ll|ve|re)| ?\p{L}+| ?\p{N}+| ?[^\s\p{L}\p{N}]+|\s+(?!\S)|\s+/gu,
  claude2:/'s|'t|'re|'ve|'m|'ll|'d| ?\p{L}+| ?\p{N}+| ?[^\s\p{L}\p{N}]+|\s+(?!\S)|\s+/gu,
  gpt4:/'(?:[sSſ]|[tT]|[rR][eE]|[vV][eE]|[mM]|[lL][lL]|[dD])|[^\r\n\p{L}\p{N}]?\p{L}+|\p{N}{1,3}| ?[^\s\p{L}\p{N}]+[\r\n]*|\s*[\r\n]+|\s+(?!\S)|\s+/gu,
  gpt5:/[^\r\n\p{L}\p{N}]?[\p{Lu}\p{Lt}\p{Lm}\p{Lo}\p{M}]*[\p{Ll}\p{Lm}\p{Lo}\p{M}]+(?:'(?:[sSſ]|[tT]|[rR][eE]|[vV][eE]|[mM]|[lL][lL]|[dD]))?|[^\r\n\p{L}\p{N}]?[\p{Lu}\p{Lt}\p{Lm}\p{Lo}\p{M}]+[\p{Ll}\p{Lm}\p{Lo}\p{M}]*(?:'(?:[sSſ]|[tT]|[rR][eE]|[vV][eE]|[mM]|[lL][lL]|[dD]))?|\p{N}{1,3}| ?[^\s\p{L}\p{N}]+[\r\n\/]*|\s*[\r\n]+|\s+(?!\S)|\s+/gu};
RX.llama3=RX.gpt4;RX.llama4=RX.gpt5;
const REAL={},utf=new TextEncoder,bin=s=>{const b=utf.encode(s);let o='';for(const x of b)o+=String.fromCharCode(x);return o},show=b=>{try{return new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(b,c=>c.charCodeAt(0)))}catch(e){return null}};
/* each list is its own file and loads only when somebody opens it */
const list=id=>new Promise((ok,no)=>{const V=window.__vocab||={};if(V[id])return ok(V[id]);const s=document.createElement('script');s.src=`vocab/${id}.js`;s.onload=()=>V[id]?ok(V[id]):no();s.onerror=no;document.head.append(s)});
async function unpack(id){
  const s=atob(await list(id)),u=Uint8Array.from(s,c=>c.charCodeAt(0));
  const d=new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()),o=[],L=new TextDecoder('latin1');
  for(let i=0;i<d.length;){let n=d[i++];if(n===255){n=d[i]<<8|d[i+1];i+=2}let q='';for(const e=i+n;i<e;i++)q+=String.fromCharCode(d[i]);o.push(q)}
  return o;
}
function loadReal(id){return REAL[id]||=(async()=>{const list=id==='llama3'?[...(await loadReal('gpt4')).list,...await unpack(id)]:await unpack(id),map=new Map;list.forEach((x,i)=>{if(x)map.set(x,i)});return{id,list,map,off:id==='claude2'?5:0}})()}
function merge(s,map,ok){for(;;){let b=Infinity,at=-1;for(let i=0;i<s.length-1;i++){const r=map.get(s[i]+s[i+1]);if(r!==undefined&&r<b&&(!ok||ok(r))){b=r;at=i}}if(at<0)return s;s.splice(at,2,s[at]+s[at+1])}}
/* returns [bytes, number] for each piece */
function encode(v,text,first=true){
  if(!text)return[];const out=[];
  if(v.id==='grok1'){let t=(first?' ':'')+text,run=[];const end=()=>{for(const p of merge(run,v.map,r=>r>324)){const i=v.map.get(p);if(i!==undefined)out.push([p,i]);else for(const c of p)out.push([c,69+c.charCodeAt(0)])}run=[]};
    for(let i=0;i<t.length;){const m=/^(?:\n{1,10}|\t{1,8}| {2,16}|[0-9])/.exec(t.slice(i,i+16));if(m){end();out.push([m[0],v.map.get(m[0])]);i+=m[0].length}else{const c=String.fromCodePoint(t.codePointAt(i));run.push(bin(c));i+=c.length}}end();return out}
  if(v.id==='claude2')text=text.normalize('NFKC');
  for(const w of text.match(RX[v.id])||[]){const b=bin(w),h=v.map.get(b);if(h!==undefined)out.push([b,h+v.off]);else for(const p of merge([...b],v.map))out.push([p,v.map.get(p)+v.off])}
  return out;
}

/* the real AIs. A model with a third entry keeps its list private, so the newest list its maker did publish is shown instead */
const MODELS=[['OpenAI',[['GPT-6.3 Astra','gpt5','GPT-5'],['GPT-5','gpt5'],['GPT-4o','gpt5'],['GPT-4','gpt4'],['GPT-3.5','gpt4'],['GPT-2','gpt2']]],['Anthropic',[['Claude Opus 5.6','claude2','Claude 2'],['Claude Sonnet 5.6','claude2','Claude 2'],['Claude Sonnet 5.5','claude2','Claude 2'],['Claude Haiku 5.5','claude2','Claude 2'],['Claude Opus 3','claude2','Claude 2'],['Claude 2','claude2']]],['Meta',[['Llama 4','llama4'],['Llama 3','llama3']]],['xAI',[['Grok 4.7','grok1','Grok 1'],['Grok 1','grok1']]]];
const FLAT=MODELS.flatMap(([m,l])=>l.map(x=>[m,...x]));let model=-1,pickN=0;
$('makers').innerHTML=(()=>{let n=0;return MODELS.map(([m,l])=>`<div><h3>${m}</h3>${l.map(([a,,p])=>`<button data-m="${n++}" aria-pressed="false">${a.replace(/^Claude (?!2)/,'')}${p?'<small>Private</small>':''}</button>`).join('')}</div>`).join('')})();
$('from').innerHTML='<option value="-1">Your vocabulary</option>'+(()=>{let n=0;return MODELS.map(([m,l])=>`<optgroup label="${m}">${l.map(([a,,p])=>`<option value="${n++}">${a}${p?' (private, shows '+p+')':''}</option>`).join('')}</optgroup>`).join('')})();
async function choose(i){
  model=i;const me=++pickN;$('from').value=i;document.querySelectorAll('[data-m]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.m===i));
  const own=i<0;$('own').hidden=!own;$('reals').hidden=own;$('mOwn').setAttribute('aria-pressed',own);$('mReal').setAttribute('aria-pressed',!own);
  if(own){voc=null;read();return}
  const[m,a,id,p]=FLAT[i];$('about').textContent='Opening the list…';
  try{const v=await loadReal(id);if(me!==pickN)return;voc=v;vocName=`${p||a}’s list`;const n=(id==='claude2'?v.list.length:v.list.length).toLocaleString('en-US');
    $('about').innerHTML=p?`<strong>${m} has not published the list for ${a}.</strong> So nobody outside can be sure of its real numbers. These come from ${p}, the newest list from ${m} on this page. It has ${n} pieces.`:`<strong>These are the real numbers ${a} uses.</strong> ${m} published this list. It has ${n} pieces.`}
  catch(e){if(me!==pickN)return;voc=null;$('about').textContent='This browser could not open the list. Try a newer version of Chrome, Safari or Firefox.'}
  read();peekAt=0;showPeek();
}
let peekAt=0;
function showPeek(){if(!voc)return;const n=voc.list.length,o=[];let i=peekAt||Math.floor(n*.02)+400;while(o.length<40&&i<n){const p=voc.list[i],s=p&&show(p);if(s&&/[\p{L}\p{N}]/u.test(s))o.push(`<span><i>${esc(s.trim())}</i><b>${i+voc.off}</b></span>`);i++}$('peek').innerHTML=o.join('')}
$('peekB').onclick=()=>{peekAt=Math.floor(Math.random()*(voc.list.length-900))+300;showPeek()};
function showReal(){
  $('exact').hidden=!voc;if(!voc){$('found').innerHTML=$('toks').innerHTML='';return}
  const name=vocName,seen=new Set,W=raws.filter(([w])=>!seen.has(w)&&seen.add(w)).slice(0,14);
  $('found').innerHTML=W.map(([w,f])=>{const R=encode(voc,(f?'':' ')+w,f);return R.length===1?`<p><i class="tok" style="${tint(R[0][0])}">${esc(w)}</i>Yes<b>${R[0][1]}</b></p>`:`<p class="no"><i>${esc(w)}</i><span>No, so the tokenizer cuts it into ${R.length}</span></p>`}).join('')||'<div class="list"><span class="hintl">Type a word to find its number.</span>'+ghosts([110,86,140,72])+'</div>';
  const P=$('try').value.slice(0,2000).split('\n').flatMap(l=>{l=l.trimEnd();return l.trim()?encode(voc,voc.id==='grok1'?l.trim():l,true):[]});
  $('exactT').textContent=`Your exact sentence in ${name}, with every space and mark`;
  $('toks').innerHTML=P.length?`<p class="flow">${P.slice(0,400).map(([p,id],i)=>`<i class="tok" data-i="${i}" style="${tint(p)}">${show(p)===null?'◦':esc(show(p))}</i>`).join('')}</p><p class="nums2">${P.slice(0,400).map(([p,id],i)=>`<i class="tok" data-i="${i}" style="${tint(p)}">${id}</i>`).join('')}</p>`:ghosts([90,130,70,110,84]);
  $('tokc').textContent=P.length?`${P.length} piece${P.length>1?'s':''}.`+(P.some(x=>show(x[0])===null)?' A ring ◦ is part of a letter this list has to spell out in several pieces.':''):'';
}
$('makers').onclick=e=>{const b=e.target.closest('[data-m]');if(b)choose(+b.dataset.m)};$('from').onchange=()=>choose(+$('from').value);
$('mOwn').onclick=()=>choose(-1);$('mReal').onclick=()=>choose(model<0?1:model);

/* the page showing how it is used, then putting everything back */
let tour=0;const nap=(ms,id)=>new Promise((y,n)=>setTimeout(()=>id===tour?y():n('stop'),ms));
async function guided(){
  const id=++tour,keep={teach:$('teach').value,say:$('try').value,temp:$('temp').value,model,past:[...past]},hand=$('hand'),bar=$('bar');let hx=innerWidth/2,hy=innerHeight*.7;dispatchEvent(new Event('tour'));
  bar.hidden=false;hand.removeAttribute('hidden');$('try').value='';$('teach').value='';await choose(-1);retrain();const place=()=>{hand.style.transform=`translate(${hx}px,${hy}px)`};place();const all=12;let n=0;
  const say=(s,x)=>{n++;$('tstep').textContent=s;$('tcap').textContent=x;$('tprog').style.width=n/all*100+'%'};
  const go=async(el,at='center')=>{el.scrollIntoView({block:at,behavior:calm?'auto':'smooth'});await nap(750,id)};
  const move=async(el,fx=.5,fy=.5)=>{const r=el.getBoundingClientRect();hx=r.left+Math.min(r.width,700)*fx;hy=r.top+Math.min(r.height,500)*fy;place();await nap(620,id)};
  const press=async el=>{await move(el);hand.classList.add('tap');await nap(170,id);hand.classList.remove('tap');el.click();await nap(300,id)};
  const type=async(el,s,ms)=>{await move(el,.25,.55);for(const c of s){el.value+=c;el.dispatchEvent(new Event('input',{bubbles:true}));await nap(ms,id)}await nap(350,id)};
  try{
    await go($('teach'));say('Vocabulary','First, teach it a few sentences.');await type($('teach'),'the cat sat on the mat\nthe dog sat on the rug\nthe cat chased the dog\nthe dog likes the cat',17);
    say('Vocabulary','It counts the words and joins letters that keep meeting.');await go($('known'));await move($('known'),.3,.4);await nap(1700,id);
    say('Vocabulary','Or open the list a real AI uses.');await go($('mReal'));await press($('mReal'));await go($('makers'),'start');await press(document.querySelector('[data-m="1"]'));
    say('Vocabulary','Look up words. A word that is not in the list gets cut later.');await go($('try0'));await type($('try0'),'the cat sat unhappily',45);await nap(2200,id);
    say('Vocabulary','Go back to your own words at any time.');await go($('mOwn'));await press($('mOwn'));await nap(300,id);
    say('Tokenizer','The tokenizer cuts your sentence into pieces from the list.');await go($('roll'));await move($('roll'),.4,.4);await nap(2300,id);
    say('Vectors','Lines join words that are alike. Drag to turn the graph.');await go($('c2'));await move($('c2'),.35,.5);hand.classList.add('tap');for(let i=0;i<50;i++){plots[1].turn(.03,Math.sin(i/9)*.012);hx+=3;place();await nap(22,id)}hand.classList.remove('tap');await nap(700,id);
    say('Attention','Press a word to see where it looks.');await go($('look'));const L=document.querySelectorAll('#look button');if(L[2])await press(L[2]);await nap(1600,id);
    say('Next word','It gives every word a chance.');await go($('bars'));$('try3').value='the cat';$('try3').dispatchEvent(new Event('input',{bubbles:true}));await nap(1900,id);
    say('Next word','Temperature makes it safe or daring.');await go($('temp'));await move($('temp'),.4);for(const v of[1.3,1.6,1.9,1.5,1,.6,.3]){$('temp').value=v;$('temp').dispatchEvent(new Event('input',{bubbles:true}));const r=$('temp').getBoundingClientRect();hx=r.left+r.width*(v-.2)/1.8;place();await nap(330,id)}
    say('Next word','Press this, and it adds a word.');for(let i=0;i<3;i++)await press($('add'));await nap(1100,id);
    say('Your turn','That is all. Now use your own words.');await nap(1500,id);
  }catch(e){if(e!=='stop')console.error(e)}
  hand.classList.remove('tap');bar.hidden=true;hand.setAttribute('hidden','');$('teach').value=keep.teach;$('try').value=keep.say;$('temp').value=keep.temp;past=keep.past;$('undo').disabled=!past.length;await choose(keep.model);retrain();$('guide').scrollIntoView();
}
$('tour').onclick=guided;$('tstop').onclick=()=>{tour++};addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('bar').hidden)tour++});

/* point at a piece and its number lights up too */
$('toks').onpointerover=e=>{const i=e.target.dataset?.i;$('toks').querySelectorAll('.lit').forEach(x=>x.classList.remove('lit'));if(i)$('toks').querySelectorAll(`[data-i="${i}"]`).forEach(x=>x.classList.add('lit'))};
export const touring=()=>!$('bar').hidden;
