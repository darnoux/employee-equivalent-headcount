// Per worker card. AI employees per 100 full time workers. 24 estimates ranked with their rank span over the
// 34 named scenarios, then the 12 range economies A to Z. Reads window.EEH only.
(function(){
const {B,C,D,L,W,H,T,SER,MONO,HAND,mw,p100,name,title,para,footer,mount,ready,f,span,noData,claimText,dv,TIE,orderRange}=window.K;
const TALL=H===1500;
const v1=v=>v>=1?v.toFixed(1):v.toFixed(2);
const S=(c,k)=>dv(c,'per100_'+k,c.per100[k],v1);
// the tie group prints first as one unordered group (A to Z), then the rest by base per worker rank
const tie=D.countries.filter(c=>TIE.includes(c.iso3)).sort((a,b)=>name(a).localeCompare(name(b)));
const est=[...tie,...D.countries.filter(c=>c.kind==='estimate'&&!TIE.includes(c.iso3)).sort((a,b)=>a.rank24_per100-b.rank24_per100)];
const rng=orderRange();

function build(){
 let s='';const X0=56,X1=W-56;
 let y=TALL?56:0;
 if(TALL)s+=MONO(X0,y,'FIGURE 2   AI EMPLOYEES PER 100 FULL TIME WORKERS',{size:16,fill:C.ink3,ls:2});
 y+=62;
 const tt=title(X0,y,TALL?54:42,{});s+=tt.svg;y+=tt.h+(TALL?20:10);
 const sub=para(X0,y,'Per 100 full time workers. '+L.subtitle,X1-X0,{size:TALL?19:17,fill:C.ink2,lh:TALL?26:22});s+=sub.svg;y+=sub.h-(TALL?4:6);

 // panel: the two per worker claims, quoted from the claim list
 const py=y,ph=TALL?132:112,mid=X0+(X1-X0)*0.5;
 s+=B.wrect(X0,py,X1-X0,ph,13,{c:C.ink,sw:1.6,fill:'#FFFDF9'});
 const c1=para(X0+22,py+(TALL?36:30),claimText(22),mid-X0-56,{size:TALL?18:16,w:600,lh:TALL?24:20});s+=c1.svg;
 const c2=para(mid+12,py+(TALL?36:30),claimText(14),X1-mid-40,{size:TALL?18:16,w:600,lh:TALL?24:20});s+=c2.svg;
 s+=`<path d="${B.wline(mid-8,py+14,mid-8,py+ph-40,37,1)}" fill="none" stroke="${C.line}" stroke-width="1.5"/>`;
 s+=MONO(X0+22,py+ph-(TALL?18:14),L.basis,{size:16,fill:C.ink3,ls:0});
 y=py+ph+(TALL?34:28);

 const RH=TALL?23.8:19.8,RK=84,SP=98,NM=192,A0=372,A1=880,VAL=966,BND=X1;
 const MAX=8,ax=v=>A0+Math.min(v,MAX)/MAX*(A1-A0);
 const ticks=[0,2,4,6,8];
 const hd=(yy)=>{s+=T(RK,yy,'#',{size:16,w:700,fill:C.ink3,anchor:'end'});s+=T(SP,yy,'Span',{size:16,w:700,fill:C.ink3});s+=T(NM,yy,'Economy',{size:16,w:700,fill:C.ink3});
  s+=T(VAL,yy,'Base',{size:16,w:700,fill:C.ink3,anchor:'end'});s+=T(BND,yy,'Low to high',{size:16,w:700,fill:C.ink3,anchor:'end'});
  ticks.forEach(v=>{s+=MONO(ax(v),yy,String(v),{size:16,fill:C.ink3,anchor:'middle',ls:0})})};
 hd(y);const gridTop=y+8;y+=RH*0.9;const rowsTop=y;
 est.forEach((c,i)=>{const cy=y+i*RH;
  if(i%2===0)s+=`<rect x="${X0}" y="${f(cy-RH/2)}" width="${X1-X0}" height="${f(RH)}" fill="${C.panel}" opacity=".7"/>`;
  if(!TIE.includes(c.iso3)){s+=T(RK,cy+6,String(c.rank24_per100),{size:17,w:700,anchor:'end'});
   if(c.rank24_per100_span[0]!==c.rank24_per100_span[1])s+=MONO(SP,cy+6,span(c.rank24_per100_span),{size:16,fill:C.ink3,ls:0});}
  s+=T(NM,cy+6,name(c),{size:17,w:600});
  const xl=ax(c.per100.low),xh=ax(c.per100.high),xm=ax(c.per100.mid);
  s+=`<line x1="${f(xl)}" y1="${f(cy)}" x2="${f(xh)}" y2="${f(cy)}" stroke="${C.accText}" stroke-width="2.2" stroke-linecap="round"/><line x1="${f(xl)}" y1="${f(cy-5)}" x2="${f(xl)}" y2="${f(cy+5)}" stroke="${C.accText}" stroke-width="2"/><line x1="${f(xh)}" y1="${f(cy-5)}" x2="${f(xh)}" y2="${f(cy+5)}" stroke="${C.accText}" stroke-width="2"/>`;
  s+=`<circle cx="${f(xm)}" cy="${f(cy)}" r="${TALL?6.5:5.5}" fill="${C.acc}" stroke="${C.ink}" stroke-width="1.3"/>`;
  s+=T(VAL,cy+6,S(c,'mid'),{size:17,w:700,anchor:'end'});
  s+=MONO(BND,cy+6,`${S(c,'low')} to ${S(c,'high')}`,{size:16,fill:C.ink2,anchor:'end',ls:0});
 });
 // pen bracket on the three that are too close to order
 if(tie.length>1){const yA=rowsTop-RH/2+3,yB=rowsTop+(tie.length-1)*RH+RH/2-3,bx=SP+70;
  s+=`<path d="M${bx+8} ${f(yA)} Q${bx} ${f(yA)} ${bx} ${f(yA+8)} L${bx} ${f(yB-8)} Q${bx} ${f(yB)} ${bx+8} ${f(yB)}" fill="none" stroke="${C.pen}" stroke-width="2.2" stroke-linecap="round"/>`;
  s+=HAND(SP+60,rowsTop+RH*0.55,'too close',{size:TALL?20:17,rot:-4,anchor:'end'});s+=HAND(SP+60,rowsTop+RH*1.6,'to order',{size:TALL?20:17,rot:-4,anchor:'end'});
 }
 y+=est.length*RH+(TALL?12:8);
 s+=`<path d="${B.wline(X0,y-RH/2+2,X1,y-RH/2+2,57,0.8)}" fill="none" stroke="${C.line}" stroke-width="1.5"/>`;
 y+=TALL?14:10;
 s+=T(NM,y,'12 range economies, A to Z. No rank.',{size:17,w:700});
 s+=T(A1,y,L.range,{size:16,fill:C.ink3,anchor:'end'});
 s+=T(VAL,y,'Tick',{size:16,w:700,fill:C.ink3,anchor:'end'});
 s+=T(BND,y,'Range',{size:16,w:700,fill:C.ink3,anchor:'end'});
 y+=RH*0.95;
 rng.forEach((c,i)=>{const cy=y+i*RH;
  if(i%2===0)s+=`<rect x="${X0}" y="${f(cy-RH/2)}" width="${X1-X0}" height="${f(RH)}" fill="${C.panel}" opacity=".7"/>`;
  s+=T(NM,cy+6,name(c),{size:17,w:600,fill:noData(c)?C.ink3:C.ink});
  if(noData(c)){s+=T(A0+8,cy+6,'no national adoption data',{size:16,fill:C.ink3});return}
  const xl=ax(c.per100.low),xh=ax(c.per100.high),xm=ax(c.per100.mid);
  s+=`<rect x="${f(xl)}" y="${f(cy-6)}" width="${f(Math.max(2,xh-xl))}" height="12" fill="url(#hp)" stroke="${C.accText}" stroke-width="1.2"/>`;
  s+=`<line x1="${f(xm)}" y1="${f(cy-10)}" x2="${f(xm)}" y2="${f(cy+10)}" stroke="${C.ink}" stroke-width="2.6" stroke-linecap="round"/>`;
  s+=T(VAL,cy+6,S(c,'mid'),{size:17,w:500,fill:C.ink2,anchor:'end'});
  s+=MONO(BND,cy+6,`${S(c,'low')} to ${S(c,'high')}`,{size:16,fill:C.ink2,anchor:'end',ls:0});
 });
 const gridBot=y+rng.length*RH-RH/2;
 const grid=ticks.map(v=>`<line x1="${f(ax(v))}" y1="${f(gridTop)}" x2="${f(ax(v))}" y2="${f(gridBot)}" stroke="${C.line}" stroke-width="1" stroke-dasharray="2 4"/>`).join('');
 y+=rng.length*RH+(TALL?12:6);
 const ly=y;let lx=X0;
 s+=`<line x1="${lx}" y1="${ly-6}" x2="${lx+34}" y2="${ly-6}" stroke="${C.accText}" stroke-width="2.2"/><circle cx="${lx+17}" cy="${ly-6}" r="5.5" fill="${C.acc}" stroke="${C.ink}" stroke-width="1.3"/>`;
 lx+=44;const t1='Dot is the base calculation. Line runs low to high.';s+=T(lx,ly,t1,{size:16,fill:C.ink2});lx+=mw(t1,16)+28;
 s+=`<rect x="${lx}" y="${ly-12}" width="34" height="12" fill="url(#hp)" stroke="${C.accText}" stroke-width="1.2"/><line x1="${lx+20}" y1="${ly-16}" x2="${lx+20}" y2="${ly}" stroke="${C.ink}" stroke-width="2.6"/>`;
 lx+=44;s+=T(lx,ly,L.range,{size:16,fill:C.ink2});
 s+=T(X0,ly+(TALL?26:22),'Linear scale. '+L.unit,{size:16,fill:C.ink3});s+=T(X1,ly+(TALL?26:22),'Span is the rank over the 34 scenarios I ran.',{size:16,fill:C.ink2,anchor:'end'});
 s+=footer(H);
 return grid+s;
}
ready(()=>mount(build()));
})();
