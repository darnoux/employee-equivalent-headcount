// The 2x2 in the first pass look. X = autonomous AI employees per 100 full time workers, log.
// Y = AI employee headcount, total (eeh mid), log. Cut lines at the medians of the 24. No corner labels.
(function(){
const K=window.K,{INK,GREY,FAINT,W,H,X0,X1,D,L,f,T,mw,flagText,nameOf,noData,dv,claim,head,fmtSig,footer,notes,hatchDef,mount}=K;
const Q=D.exhibits.quadrant,MX=Q.median_y;
// the data carries no median of the 24 totals, so it is the median of the 24 eeh.mid values, printed with fmtSig
const tot24=D.countries.filter(c=>c.kind==='estimate').map(c=>c.eeh.mid).sort((a,b)=>a-b),MY=(tot24[11]+tot24[12])/2;
const rows=D.countries.filter(c=>!noData(c)),nod=D.countries.filter(noData).sort((a,b)=>nameOf(a).localeCompare(nameOf(b)));
let PY0=222;const PX0=150,PX1=X1,PY1=1180,XL=4.5e-4,XH=0.8,YL=3.6e4,YH=9e6;
const sx=v=>PX0+(Math.log10(v)-Math.log10(XL))/(Math.log10(XH)-Math.log10(XL))*(PX1-PX0),sy=v=>PY1-(Math.log10(v)-Math.log10(YL))/(Math.log10(YH)-Math.log10(YL))*(PY1-PY0);
const qx=c=>c.quadrant.y,qy=c=>c.eeh.mid;
// zoom inset on the crowded middle, drawn in the empty lower right
const ZX=[0.0185,0.043],ZY=[1.75e5,3.8e5];
const IB={x1:176,x2:766,y1:446,y2:616};
const IX0=IB.x1+60,IX1=IB.x2-60,IY0=IB.y1+50,IY1=IB.y2-36;
const ix=v=>IX0+(Math.log10(v)-Math.log10(ZX[0]))/(Math.log10(ZX[1])-Math.log10(ZX[0]))*(IX1-IX0),iy=v=>IY1-(Math.log10(v)-Math.log10(ZY[0]))/(Math.log10(ZY[1])-Math.log10(ZY[0]))*(IY1-IY0);
const INSET=window.INSET!==false;
const inZoom=c=>INSET&&c.kind==='estimate'&&qx(c)>=ZX[0]&&qx(c)<=ZX[1]&&qy(c)>=ZY[0]&&qy(c)<=ZY[1];
// only the agents axis has a side test in the data (hollow_y); the total axis has none
const changes=c=>c.kind==='estimate'&&c.quadrant.hollow_y;
const NS=18,SS=15,FS=22,FW=26,FH=19;
let SEED=11;const rnd=()=>{SEED=(SEED*1103515245+12345)&0x7fffffff;return SEED/0x7fffffff};
const ov=(a,b,p)=>Math.max(0,Math.min(a.x2,b.x2)-Math.max(a.x1,b.x1)+p)*Math.max(0,Math.min(a.y2,b.y2)-Math.max(a.y1,b.y1)+p);
function place(N0,B,bound,lines){let best=null;for(let sd=0;sd<10;sd++){SEED=11+sd*97;const N=N0.map(n=>({...n}));const R=place1(N,B,bound,lines);if(!best||R.total<best.total)best=R}return best}
function place1(N,B,bound,lines){
 const box=n=>{const x1=n.s==='r'?n.fx+FW/2+6+n.dx:n.fx-FW/2-6-n.dx-n.w;const y1=n.fy-n.h/2+n.dy;return {x1,x2:x1+n.w,y1,y2:y1+n.h}};
 const fb=n=>({x1:n.fx-FW/2,x2:n.fx+FW/2,y1:n.fy-FH/2,y2:n.fy+FH/2});
 const cost=i=>{const n=N[i],Lb=box(n);let c=0;
  for(const b of B)c+=ov(Lb,b,6)*90;
  if(Lb.x1<bound.x1||Lb.x2>bound.x2||Lb.y1<bound.y1||Lb.y2>bound.y2)c+=1e7;
  for(const l of lines){if(l.v){if(Lb.x1<l.x+3&&Lb.x2>l.x-3&&Lb.y2>l.y1&&Lb.y1<l.y2)c+=400}else{if(Lb.y1<l.y+3&&Lb.y2>l.y-3&&Lb.x2>l.x1&&Lb.x1<l.x2)c+=400}}
  const ax=n.s==='r'?Lb.x1:Lb.x2,ay=Lb.y1+NS*0.5,dOwn=Math.hypot(ax-n.fx,ay-n.fy);N.forEach((m,j)=>{if(j!==i&&Math.hypot(ax-m.fx,ay-m.fy)<dOwn+6)c+=20000});
  N.forEach((m,j)=>{c+=ov(Lb,fb(m),6)*90;if(j!==i)c+=ov(Lb,box(m),6)*90});
  const lead=m=>{if(!(m.dx>14||Math.abs(m.dy)>16))return null;const Bm=box(m);return [m.fx+(m.s==='r'?FW/2:-FW/2),m.fy,m.s==='r'?Bm.x1-3:Bm.x2+3,Bm.y1+NS*0.55]};
  const hit=(sg,b)=>{if(!sg)return false;for(let t=0.05;t<=0.95;t+=0.05){const x=sg[0]+(sg[2]-sg[0])*t,y=sg[1]+(sg[3]-sg[1])*t;if(x>b.x1-2&&x<b.x2+2&&y>b.y1-2&&y<b.y2+2)return true}return false};
  const li=lead(n);N.forEach((m,j)=>{if(j===i)return;if(hit(li,box(m))||hit(li,fb(m)))c+=20000;if(hit(lead(m),Lb))c+=20000});
  c+=n.dx*2+Math.abs(n.dy)*2;return c};
 const IT=120000;
 for(let k=0;k<IT;k++){const Tm=300*Math.pow(0.0008,k/IT),i=Math.floor(rnd()*N.length),n=N[i],old={s:n.s,dx:n.dx,dy:n.dy},c0=cost(i),r=rnd();
  if(r<0.25)n.s=n.s==='r'?'l':'r';else if(r<0.6)n.dx=Math.max(0,Math.min(160,n.dx+Math.round((rnd()*2-1)*24)));else n.dy=Math.max(-70,Math.min(70,n.dy+Math.round((rnd()*2-1)*20)));
  const d=cost(i)-c0;if(d>0&&rnd()>=Math.exp(-d/Tm))Object.assign(n,old)}
 const R=N.map(n=>({n,L:box(n)}));R.total=N.reduce((t,_,i)=>t+cost(i),0);
 R.ambig=N.filter((n,i)=>{const Lb=box(n),ax=n.s==='r'?Lb.x1:Lb.x2,ay=Lb.y1+NS*0.5,d=Math.hypot(ax-n.fx,ay-n.fy);return N.some((m,j)=>j!==i&&Math.hypot(ax-m.fx,ay-m.fy)<d+6)}).map(n=>n.r.iso3);
 return R;
}
function mkNode(r,fx,fy,inset){const nm=nameOf(r)+(r.kind==='range'?'*':''),tag=null;const w=Math.max(mw(nm,NS,700),tag?mw(tag,SS,500):0);return {r,fx,fy,nm,tag,w,h:tag?NS+SS+6:NS+2,s:'r',dx:0,dy:0}}
function drawPoint(r,x,y){return flagText(r.iso3,x,y,FS)}
function drawLabel({n,L:Lb}){
 let s='';const a=n.s==='r'?'start':'end',x=n.s==='r'?Lb.x1:Lb.x2;
 if(n.dx>14||Math.abs(n.dy)>16){const ex=n.s==='r'?Lb.x1-3:Lb.x2+3,ey=Lb.y1+NS*0.55;s+=`<line x1="${f(n.fx+(n.s==='r'?FW/2:-FW/2))}" y1="${f(n.fy)}" x2="${f(ex)}" y2="${f(ey)}" stroke="${GREY}" stroke-width="1.3"/>`}
 const halo=t=>t.replace('<text ','<text stroke="#FAFAF8" stroke-width="4" stroke-linejoin="round" paint-order="stroke" ');
 s+=halo(T(x,Lb.y1+NS*0.82,n.nm,{size:NS,w:700,anchor:a,fill:noData(n.r)?GREY:INK}));
 if(n.tag)s+=halo(T(x,Lb.y1+NS+4+SS*0.82,n.tag,{size:SS,w:500,fill:GREY,anchor:a}));
 return s}
function build(){
 let s='';
 const h=head('AI employee headcount against agents working on their own. 36 economies.');s+=h.svg;
 PY0=h.bottom+90;const cx=sx(MX),cy=sy(MY);
 // axes and ticks
 s+=`<line x1="${PX0}" y1="${PY1}" x2="${PX1}" y2="${PY1}" stroke="${INK}" stroke-width="2"/><line x1="${PX0}" y1="${PY0-8}" x2="${PX0}" y2="${PY1}" stroke="${INK}" stroke-width="2"/>`;
 [[1e-3,'0.001'],[1e-2,'0.01'],[0.1,'0.1'],[0.5,'0.5']].forEach(([v,l])=>{const x=sx(v);s+=`<line x1="${f(x)}" y1="${PY1}" x2="${f(x)}" y2="${PY1+8}" stroke="${INK}" stroke-width="1.5"/><line x1="${f(x)}" y1="${PY0}" x2="${f(x)}" y2="${PY1}" stroke="#ECEAE4" stroke-width="1"/>`+T(x,PY1+30,l,{size:16,w:600,fill:GREY,anchor:'middle'})});
 [[5e4,"50k"],[1e5,'100k'],[3e5,'300k'],[1e6,"1M"],[3e6,"3M"]].forEach(([v,l])=>{const y=sy(v);s+=`<line x1="${PX0-8}" y1="${f(y)}" x2="${PX0}" y2="${f(y)}" stroke="${INK}" stroke-width="1.5"/><line x1="${PX0}" y1="${f(y)}" x2="${PX1}" y2="${f(y)}" stroke="#ECEAE4" stroke-width="1"/>`+T(PX0-14,y+6,l,{size:16,w:600,fill:GREY,anchor:'end'})});
 s+=`<line x1="${f(cx)}" y1="${PY0-8}" x2="${f(cx)}" y2="${PY1}" stroke="${INK}" stroke-width="1.6" stroke-dasharray="7 6"/><line x1="${PX0}" y1="${f(cy)}" x2="${PX1}" y2="${f(cy)}" stroke="${INK}" stroke-width="1.6" stroke-dasharray="7 6"/>`;
 // axis words
 const ay=PY0-34;s+=T(PX0-8,ay,'↑ More AI employees',{size:21,w:800});
 s+=T(PX0-8+mw('↑ More AI employees',21,800)+12,ay,'AI employee headcount, total, log scale',{size:16,w:500,fill:GREY});
 s+=T(PX0+12,PY1-14,'↓ Fewer AI employees',{size:19,w:800});
 s+=T(PX0,PY1+64,'← Fewer agents',{size:21,w:800});
 s+=T(PX1,PY1+64,'More agents →',{size:21,w:800,anchor:'end'});
 s+=T((PX0+PX1)/2,PY1+64,'autonomous AI employees per 100 full time workers, log scale',{size:16,w:600,fill:GREY,anchor:'middle'});
 // both lines are medians of the 24 estimates, read from the model (agents: exhibits.quadrant.median_y, totals: eeh.mid)
 const mxT='median of 24, '+(+MX.toPrecision(2)),myT='median of 24, '+fmtSig(MY);
 s+=T(cx+8,PY0+6,mxT,{size:16,w:600,fill:GREY});
 s+=T(PX1,cy-8,myT,{size:16,w:600,fill:GREY,anchor:'end'});
 const B=[];
 B.push({x1:PX0,x2:PX0+mw('↓ Fewer AI employees',19,800)+20,y1:PY1-34,y2:PY1});
 B.push({x1:cx+4,x2:cx+16+mw(mxT,16,600),y1:PY0-10,y2:PY0+12},{x1:PX1-mw(myT,16,600)-8,x2:PX1,y1:cy-26,y2:cy-2});
 if(INSET){B.push({x1:IB.x1-8,x2:IB.x2+8,y1:IB.y1-8,y2:IB.y2+8});}
 // zoom frame in the main plot
 const zr=INSET?{x1:sx(ZX[0]),x2:sx(ZX[1]),y1:sy(ZY[1]),y2:sy(ZY[0])}:null;
 if(INSET){s+=`<rect x="${f(zr.x1)}" y="${f(zr.y1)}" width="${f(zr.x2-zr.x1)}" height="${f(zr.y2-zr.y1)}" fill="none" stroke="${GREY}" stroke-width="1.5" stroke-dasharray="4 4" rx="6"/>`;}
 if(INSET){s+=`<line x1="${f(zr.x2)}" y1="${f(zr.y1)}" x2="${IB.x2-120}" y2="${IB.y2}" stroke="${FAINT}" stroke-width="1.2"/>`;}
 if(INSET){B.push({...zr});}
 const mainRows=rows.filter(r=>!inZoom(r)),zoomRows=rows.filter(inZoom);
 zoomRows.forEach(r=>{s+=`<circle cx="${f(sx(qx(r)))}" cy="${f(sy(qy(r)))}" r="4" fill="${GREY}"/>`});
 const N=mainRows.map(r=>mkNode(r,sx(qx(r)),sy(qy(r))));
 const PL=place(N,B,{x1:PX0+4,x2:PX1,y1:PY0-4,y2:PY1-4},[{v:1,x:cx,y1:PY0,y2:PY1},{v:0,y:cy,x1:PX0,x2:PX1}]);
 // inset
 if(INSET){s+=`<rect x="${IB.x1}" y="${IB.y1}" width="${IB.x2-IB.x1}" height="${IB.y2-IB.y1}" rx="10" fill="#FFFFFF" stroke="${GREY}" stroke-width="1.5"/>`;}
 if(INSET){s+=T(IB.x1+18,IB.y1+30,'Zoom on the crowded cluster',{size:16,w:700,fill:GREY});}
 const icx=ix(MX),icy=iy(MY);
 if(INSET){if(icx>IB.x1+8&&icx<IB.x2-8)s+=`<line x1="${f(icx)}" y1="${IB.y1+40}" x2="${f(icx)}" y2="${IB.y2-30}" stroke="${INK}" stroke-width="1.4" stroke-dasharray="7 6"/>`;s+=`<line x1="${IB.x1+8}" y1="${f(icy)}" x2="${IB.x2-8}" y2="${f(icy)}" stroke="${INK}" stroke-width="1.4" stroke-dasharray="7 6"/>`;}
 const ITX=[0.02,0.03,0.04];ITX.forEach(v=>{s+=T(ix(v),IB.y2-10,String(v),{size:15,w:600,fill:FAINT,anchor:'middle'})});
 const NI=zoomRows.map(r=>mkNode(r,ix(qx(r)),iy(qy(r)),true));
 const ticksI=ITX.map(v=>{const w=mw(String(v),15,600);return {x1:ix(v)-w/2-2,x2:ix(v)+w/2+2,y1:IB.y2-26,y2:IB.y2-2}});
 const PLI=!NI.length?Object.assign([],{ambig:[]}):place(NI,[{x1:IB.x1,x2:IB.x1+mw('Zoom on the crowded cluster',16,700)+30,y1:IB.y1,y2:IB.y1+42},...ticksI],{x1:IB.x1+8,x2:IB.x2-8,y1:IB.y1+8,y2:IB.y2-28},[{v:0,y:icy,x1:IB.x1,x2:IB.x2},{v:1,x:icx,y1:IB.y1,y2:IB.y2}]);
 [...PL,...PLI].forEach(p=>{s+=drawLabel(p)});
 const ord=a=>[...a].sort((p,q)=>(changes(p)?0:1)-(changes(q)?0:1));
 ord(mainRows).forEach(r=>{s+=drawPoint(r,sx(qx(r)),sy(qy(r)))});
 ord(zoomRows).forEach(r=>{s+=drawPoint(r,ix(qx(r)),iy(qy(r)))});
 // legend
 let ly=PY1+98;
 s+=T(X0+8,ly,'* Range economy, placed at a scenario value. Ethiopia and Nigeria have no national adoption data and are not placed.',{size:16,w:500,fill:GREY});
 const n=notes(ly);s+=n.svg;
 s+=footer(K.FOOTY);
 window.__ambig=[...PL.ambig,...PLI.ambig];
 window.__values=Object.fromEntries(rows.map(r=>[r.iso3,{x_pct:r.quadrant.x_pct,y:r.quadrant.y,inset:inZoom(r)}]));
 return s;
}
mount(build);
})();
