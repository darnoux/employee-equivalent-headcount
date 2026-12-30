// The 2x2 (method O-1.2.0 section 6). X = share of employed people using AI at work, linear.
// Y = autonomous AI employees per 100 full time workers, log. Cut lines at the medians of the 24 from the data file.
// No corner labels, no top scale. Used by quadrant/card.js (full) and the country one pagers (mini).
(function(){
const K=window.K;const {B,C,D,T,MONO,HAND,mw,name,noData,f,p100}=K;
const Q=D.exhibits.quadrant;
// Y band for range economies comes from quadrant.points[c].y_low / y_high. Until the data carries them, no Y bar is drawn.
const yBand=c=>{const q=K.qpt(c);return q&&q.y_low!=null&&q.y_high!=null?[q.y_low,q.y_high]:null};
const xBand=c=>{const q=K.qpt(c);const pc=v=>typeof v==='string'?parseFloat(v)/100:(v>1?v/100:v);
 return q&&q.x_low_pct!=null&&q.x_high_pct!=null?[pc(q.x_low_pct),pc(q.x_high_pct)]:[c.a.low,c.a.high]};
const YMIN=2e-5,YMAX=1.2,XMAX=0.8;
const SHORT={USA:'US',GBR:'UK',ARE:'UAE',KOR:'Korea',NLD:'Netherlands',NZL:'NZ',SAU:'Saudi Arabia',CHE:'Switzerland'};
const lab=c=>SHORT[c.iso3]||name(c);

function quad(o){
 const {x0,y0,x1,y1}=o,mini=!!o.mini,fs=o.fs||17;
 const X=v=>x0+Math.min(Math.max(v,0),XMAX)/XMAX*(x1-x0);
 const Y=v=>y1-(Math.log10(Math.max(v,YMIN))-Math.log10(YMIN))/(Math.log10(YMAX)-Math.log10(YMIN))*(y1-y0);
 let s='',bars='',pts='',labs='',leads='';
 // frame and grid
 s+=`<rect x="${x0}" y="${y0}" width="${x1-x0}" height="${y1-y0}" fill="#FFFDF9"/>`;
 const yt=[1e-4,1e-3,1e-2,0.1,1],xt=[0,0.2,0.4,0.6,0.8];
 yt.forEach(v=>{s+=`<line x1="${x0}" y1="${f(Y(v))}" x2="${x1}" y2="${f(Y(v))}" stroke="${C.line}" stroke-width="1" stroke-dasharray="2 5"/>`;if(!mini)s+=MONO(x0-10,Y(v)+5,String(v),{size:16,fill:C.ink3,anchor:'end',ls:0})});
 xt.forEach(v=>{s+=`<line x1="${f(X(v))}" y1="${y0}" x2="${f(X(v))}" y2="${y1}" stroke="${C.line}" stroke-width="1" stroke-dasharray="2 5"/>`;if(!mini)s+=MONO(X(v),y1+24,Math.round(v*100)+'%',{size:16,fill:C.ink3,anchor:'middle',ls:0})});
 s+=`<path d="${B.wline(x0,y1,x1,y1,3,0.6)} ${B.wline(x0,y1,x0,y0,5,0.6)}" fill="none" stroke="${C.ink}" stroke-width="1.6"/>`;
 // median cut lines
 const mx=X(Q.median_x),my=Y(Q.median_y);
 s+=`<line x1="${f(mx)}" y1="${y0}" x2="${f(mx)}" y2="${y1}" stroke="${C.pen}" stroke-width="1.6" stroke-dasharray="7 6"/><line x1="${x0}" y1="${f(my)}" x2="${x1}" y2="${f(my)}" stroke="${C.pen}" stroke-width="1.6" stroke-dasharray="7 6"/>`;
 if(!mini){s+=MONO(mx+8,y0+20,'median '+Math.round(Q.median_x*100)+'%',{size:16,fill:C.pen,ls:0});s+=MONO(x1-8,my-8,'median '+p100(Q.median_y),{size:16,fill:C.pen,anchor:'end',ls:0})}
 // points
 const rects=[];const R=mini?4.5:7;
 const all=D.countries.map(c=>({c,x:X(c.quadrant.x),y:Y(c.quadrant.y)}));
 all.forEach(p=>rects.push({x1:p.x-R-2,x2:p.x+R+2,y1:p.y-R-2,y2:p.y+R+2,pt:1}));
 // draw order: range first (under), then estimates
 const order=[...all].sort((a,b)=>(a.c.kind==='range'?0:1)-(b.c.kind==='range'?0:1));
 order.forEach(p=>{const c=p.c,q=c.quadrant;const focus=o.focus===c.iso3;
  if(c.kind==='range'){
   const op=noData(c)?0.25:0.42;
   if(!mini||focus){const xb=xBand(c),yb=yBand(c);
    bars+=`<line x1="${f(X(xb[0]))}" y1="${f(p.y)}" x2="${f(X(xb[1]))}" y2="${f(p.y)}" stroke="${C.accText}" stroke-width="1.3" opacity="${op}"/>`;
    if(yb)bars+=`<line x1="${f(p.x)}" y1="${f(Y(yb[0]))}" x2="${f(p.x)}" y2="${f(Y(yb[1]))}" stroke="${C.accText}" stroke-width="1.3" opacity="${op}"/>`;else window.__noYband=(window.__noYband||0)+1;}
   pts+=`<circle cx="${f(p.x)}" cy="${f(p.y)}" r="${R}" fill="${C.paper}" stroke="${C.accText}" stroke-width="2" stroke-dasharray="3 2.5" opacity="${noData(c)?0.5:1}"/>`;
  }else{
   const hollow=q.hollow_x||q.hollow_y;
   pts+=hollow?`<circle cx="${f(p.x)}" cy="${f(p.y)}" r="${R}" fill="${C.paper}" stroke="${C.ink}" stroke-width="2"/><circle cx="${f(p.x)}" cy="${f(p.y)}" r="${R*0.38}" fill="${C.acc}"/>`
              :`<circle cx="${f(p.x)}" cy="${f(p.y)}" r="${R}" fill="${C.acc}" stroke="${C.ink}" stroke-width="1.5"/>`;
  }
  if(mini&&!focus)return;
  if(focus&&mini){pts+=B.ring(p.x-22,p.y-22,44,44,1,{sw:2.6})}
 });
 // labels: greedy placement around each point, no overlap with points or other labels
 const placed=[];
 const fits=r=>r.x1>=x0+2&&r.x2<=x1-2&&r.y1>=y0+2&&r.y2<=y1-2&&!rects.some(q=>r.x1<q.x2&&q.x1<r.x2&&r.y1<q.y2&&q.y1<r.y2);
 const tags=[];
 const want=mini?all.filter(p=>p.c.iso3===o.focus):[...all].sort((a,b)=>((a.c.kind==='range')-(b.c.kind==='range'))||((b.c.iso3==='IDN')-(a.c.iso3==='IDN')));
 want.forEach(p=>{const c=p.c;
  const nm=lab(c),val=mini?'':noData(c)?'no national adoption data':(c.kind==='range'?'range ':'')+K.dv(c,'perP100',c.quadrant.perP100,p100);
  const w1=mw(nm,fs,'Space Grotesk',600),w2=val?mw(' '+val,fs,'Space Grotesk',400):0,w=w1+w2,hh=fs+2;
  // prefer directions pointing away from the crowded crossing of the median lines, so leader lines fan out
  const vx=p.x-mx,vy=p.y-my,vn=Math.hypot(vx,vy)||1;
  const dirs=[[1,0,'s'],[-1,0,'e'],[0,-1,'m'],[0,1,'m'],[1,-1,'s'],[-1,-1,'e'],[1,1,'s'],[-1,1,'e']].map(([dx,dy,an])=>({dx,dy,an,sc:(dx*vx+dy*vy)/(vn*Math.hypot(dx,dy))}));
  // a preferred side for labels that would otherwise land beside a neighbour's point
  const PREF={};const pf=PREF[c.iso3];
  const cand=[];for(const d of [10,24,44,70,100]){let ds=d<=10?dirs:[...dirs].sort((a,b)=>b.sc-a.sc);if(pf)ds=[...ds].sort((a,b)=>((b.dx===pf[0]&&b.dy===pf[1])-(a.dx===pf[0]&&a.dy===pf[1])));for(const k of ds)cand.push({d,...k})}
  if(pf){const first=cand.filter(k=>k.dx===pf[0]&&k.dy===pf[1]);cand.splice(0,cand.length,...first,...cand.filter(k=>!first.includes(k)))}
  let best=null;
  for(const k of cand){const ox=p.x+k.dx*(R+k.d),oy=p.y+k.dy*(R+k.d*0.6)+(k.dy===0?fs*0.35:k.dy<0?-2:fs*0.8);
   const lx=k.an==='s'?ox:k.an==='e'?ox-w:ox-w/2;const r={x1:lx-2,x2:lx+w+2,y1:oy-fs*0.8,y2:oy+fs*0.25};
   if(fits(r)){best={lx,oy,r,k};break}}
  if(!best){return}
  rects.push(best.r);
  // a leader line also when another point sits nearer the label than its own point (dense clusters)
  const bd=(q)=>Math.hypot(q.x-Math.min(Math.max(q.x,best.r.x1),best.r.x2),q.y-Math.min(Math.max(q.y,best.r.y1),best.r.y2));
  const ambiguous=!mini&&all.some(q=>q!==p&&bd(q)<bd(p));
  if(best.k.d>24||ambiguous){const rr=best.r,ax=Math.min(Math.max(p.x,rr.x1),rr.x2),ay=Math.min(Math.max(p.y,rr.y1),rr.y2);
   // from the point's edge to 4 px short of the label box edge nearest the point
   const dx=ax-p.x,dy=ay-p.y,dn=Math.hypot(dx,dy)||1,sx=p.x+dx/dn*(R+1),sy=p.y+dy/dn*(R+1),ex=ax-dx/dn*4,ey=ay-dy/dn*4;
   if(dn>R+2)leads+=`<line x1="${f(sx)}" y1="${f(sy)}" x2="${f(ex)}" y2="${f(ey)}" stroke="${C.ink3}" stroke-width="1" opacity=".7"/>`}
  labs+=`<text x="${f(best.lx)}" y="${f(best.oy)}" stroke="#FFFDF9" stroke-width="4" stroke-linejoin="round" paint-order="stroke" font-family="Space Grotesk" font-size="${fs}" font-weight="600" fill="${noData(c)?C.ink3:C.ink}">${K.esc(nm)}<tspan font-weight="400" fill="${c.kind==='range'?C.accText:C.ink2}"> ${K.esc(val)}</tspan></text>`;
  placed.push(c.iso3);
 });
 // axis captions
 if(!mini){
  s+=T(x0,y1+56,'Share of employed people using AI at work',{size:17,w:700,fill:C.ink2});
  s+=T(x1,y1+56,'More workers using AI',{size:17,w:700,fill:C.pen,anchor:'end'});
  s+=T(x0-84,y0+10,'More agents working on their own',{size:17,w:700,fill:C.pen,rot:-90,anchor:'end'});
  // the square export is shorter, so its caption is the short one
  s+=T(x0-84,y1,K.H===1200?'Agents per 100 full time workers, log':'Autonomous AI employees per 100 full time workers, log',{size:17,w:700,fill:C.ink2,rot:-90});
 }else{
  s+=T(x0,y1+22,'AI use at work',{size:16,fill:C.ink3});
  s+=T(x1,y1+22,'more',{size:16,fill:C.ink3,anchor:'end'});
  s+=T(x0-10,(y0+y1)/2,'agents on their own, log',{size:16,fill:C.ink3,rot:-90,anchor:'middle',cls:'noaudit'});
 }
 const missing=want.map(p=>p.c.iso3).filter(i=>!placed.includes(i));
 return {svg:s+bars+leads+pts+labs,missing};
}
window.QUAD=quad;
})();
