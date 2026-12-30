// Ranking card. 24 estimated economies ranked by AI employees, then the 12 range economies A to Z.
// Reads window.EEH only. Every number printed is a field of the data file.
(function(){
const {B,C,D,L,W,H,T,SER,MONO,HAND,mw,fmt,name,title,para,footer,mount,ready,f,span,noData,dv,orderRank24,orderRange}=window.K;
const TALL=H===1500;
const est=orderRank24();
const rng=orderRange();
const S=(c,k)=>dv(c,'eeh_'+k,c.eeh[k],fmt);
const h=D.headline,s24=h.sum24,s36=h.sum36_conditional,HD=h.display||{},HC=HD.sum36_conditional||{};
// headline strings come from headline.display; the raw format is a placeholder only
const hd=(key,raw)=>{if(HD[key]!=null)return String(HD[key]);window.__placeholders=(window.__placeholders||0)+1;return (raw/1e6).toFixed(1)+'M'};
const hc=(key,raw)=>{if(HC[key]!=null)return String(HC[key]);window.__placeholders=(window.__placeholders||0)+1;return (raw/1e6).toFixed(1)+'M'};

function build(){
 let s='';const X0=56,X1=W-56;
 let y=TALL?56:0;
 if(TALL)s+=MONO(X0,y,'FIGURE 1   AI EMPLOYEES BY ECONOMY',{size:16,fill:C.ink3,ls:2});
 y+=TALL?62:62;
 const tt=title(X0,y,TALL?54:42,{});s+=tt.svg;y+=tt.h+(TALL?20:10);
 const sub=para(X0,y,L.subtitle,X1-X0,{size:TALL?19:17,fill:C.ink2,lh:TALL?26:22});s+=sub.svg;y+=sub.h-(TALL?4:6);

 // headline panel
 const py=y,ph=TALL?118:102;
 s+=B.wrect(X0,py,X1-X0,ph,11,{c:C.ink,sw:1.6,fill:'#FFFDF9'});
 const big=hd('sum24_mid',s24.mid);const bs=TALL?64:52;
 s+=SER(X0+22,py+(TALL?72:60),big,{size:bs});
 const bx=X0+22+mw(big,bs,'Young Serif',400)+18;
 s+=T(bx,py+(TALL?38:32),L.sum24,{size:TALL?20:18,w:700});
 s+=T(bx,py+(TALL?64:55),`${L.total} Low ${hd('sum24_low',s24.low)} to high ${hd('sum24_high',s24.high)}.`,{size:TALL?18:16,fill:C.ink2});
 s+=MONO(X0+22,py+ph-(TALL?18:14),L.basis,{size:16,fill:C.ink3,ls:0});
 // conditional sum, always with its companions
 const cx=X0+(X1-X0)*0.665;
 s+=`<path d="${B.wline(cx-20,py+14,cx-20,py+ph-14,31,1)}" fill="none" stroke="${C.line}" stroke-width="1.5"/>`;
 s+=T(cx,py+(TALL?30:26),L.sum36,{size:16,w:700,fill:C.ink2});
 s+=SER(cx,py+(TALL?64:54),hc('cd_geo',s36.cd_geo),{size:TALL?30:26,fill:C.ink2});
 s+=T(cx+mw(hc('cd_geo',s36.cd_geo),TALL?30:26,'Young Serif',400)+12,py+(TALL?64:54),'scenario value',{size:16,fill:C.ink3});
 s+=T(cx,py+(TALL?88:74),`People reading alone ${hc('cd_m1',s36.cd_m1)}.`,{size:16,fill:C.ink3});
 s+=T(cx,py+(TALL?108:90),`Output reading alone ${hc('cd_output_only',s36.cd_output_only)}.`,{size:16,fill:C.ink3});
 y=py+ph+(TALL?34:28);

 // table geometry
 const RH=TALL?24.2:20.6,RK=84,SP=98,NM=192,A0=372,A1=860,VAL=966,BND=X1;
 const LO=4,HI=Math.log10(2e7),ax=v=>A0+(Math.log10(Math.max(v,1e4))-LO)/(HI-LO)*(A1-A0);
 const head=(yy,a,b,c,d)=>{s+=T(RK,yy,'#',{size:16,w:700,fill:C.ink3,anchor:'end'});s+=T(SP,yy,a,{size:16,w:700,fill:C.ink3});s+=T(NM,yy,'Economy',{size:16,w:700,fill:C.ink3});s+=T(VAL,yy,b,{size:16,w:700,fill:C.ink3,anchor:'end'});s+=T(BND,yy,c,{size:16,w:700,fill:C.ink3,anchor:'end'});if(d)s+=d};
 // axis labels on top
 const ticks=[[1e4,'10k'],[1e5,'100k'],[1e6,'1M'],[1e7,'10M']];
 head(y,'Span','Base','Low to high',ticks.map(([v,l])=>MONO(ax(v),y,l,{size:16,fill:C.ink3,anchor:'middle',ls:0})).join(''));
 const gridTop=y+8;
 y+=RH*0.9;
 const rowsTop=y;
 // rows: estimates
 est.forEach((c,i)=>{const cy=y+i*RH;
  if(i%2===0)s+=`<rect x="${X0}" y="${f(cy-RH/2)}" width="${X1-X0}" height="${f(RH)}" fill="${C.panel}" opacity=".7"/>`;
  s+=T(RK,cy+6,String(c.rank24),{size:17,w:700,anchor:'end'});
  if(c.rank24_span[0]!==c.rank24_span[1])s+=MONO(SP,cy+6,span(c.rank24_span),{size:16,fill:C.ink3,ls:0});
  s+=T(NM,cy+6,name(c),{size:17,w:600});
  const xl=ax(c.eeh.low),xh=ax(c.eeh.high),xm=ax(c.eeh.mid);
  s+=`<line x1="${f(xl)}" y1="${f(cy)}" x2="${f(xh)}" y2="${f(cy)}" stroke="${C.accText}" stroke-width="2.2" stroke-linecap="round"/><line x1="${f(xl)}" y1="${f(cy-5)}" x2="${f(xl)}" y2="${f(cy+5)}" stroke="${C.accText}" stroke-width="2"/><line x1="${f(xh)}" y1="${f(cy-5)}" x2="${f(xh)}" y2="${f(cy+5)}" stroke="${C.accText}" stroke-width="2"/>`;
  s+=`<circle cx="${f(xm)}" cy="${f(cy)}" r="${TALL?6.5:5.5}" fill="${C.acc}" stroke="${C.ink}" stroke-width="1.3"/>`;
  s+=T(VAL,cy+6,S(c,'mid'),{size:17,w:700,anchor:'end'});
  s+=MONO(BND,cy+6,`${S(c,'low')} to ${S(c,'high')}`,{size:16,fill:C.ink2,anchor:'end',ls:0});
 });
 y+=est.length*RH+(TALL?12:8);
 // range section header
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
  if(noData(c)){s+=T(A0,cy+6,'no national adoption data',{size:16,fill:C.ink3});return}
  const xl=ax(c.eeh.low),xh=ax(c.eeh.high),xm=ax(c.eeh.mid);
  s+=`<rect x="${f(xl)}" y="${f(cy-6)}" width="${f(xh-xl)}" height="12" fill="url(#hp)" stroke="${C.accText}" stroke-width="1.2"/>`;
  s+=`<line x1="${f(xm)}" y1="${f(cy-10)}" x2="${f(xm)}" y2="${f(cy+10)}" stroke="${C.ink}" stroke-width="2.6" stroke-linecap="round"/>`;
  s+=T(VAL,cy+6,S(c,'mid'),{size:17,w:500,fill:C.ink2,anchor:'end'});
  s+=MONO(BND,cy+6,`${S(c,'low')} to ${S(c,'high')}`,{size:16,fill:C.ink2,anchor:'end',ls:0});
 });
 const gridBot=y+rng.length*RH-RH/2;
 // grid lines behind (inserted at the start of the table)
 const grid=ticks.map(([v])=>`<line x1="${f(ax(v))}" y1="${f(gridTop)}" x2="${f(ax(v))}" y2="${f(gridBot)}" stroke="${C.line}" stroke-width="1" stroke-dasharray="2 4"/>`).join('');
 y+=rng.length*RH+(TALL?12:6);
 // legend
 const ly=y;let lx=X0;
 s+=`<line x1="${lx}" y1="${ly-6}" x2="${lx+34}" y2="${ly-6}" stroke="${C.accText}" stroke-width="2.2"/><circle cx="${lx+17}" cy="${ly-6}" r="5.5" fill="${C.acc}" stroke="${C.ink}" stroke-width="1.3"/>`;
 lx+=44;const t1='Dot is the base calculation. Line runs low to high.';s+=T(lx,ly,t1,{size:16,fill:C.ink2});lx+=mw(t1,16)+28;
 s+=`<rect x="${lx}" y="${ly-12}" width="34" height="12" fill="url(#hp)" stroke="${C.accText}" stroke-width="1.2"/><line x1="${lx+20}" y1="${ly-16}" x2="${lx+20}" y2="${ly}" stroke="${C.ink}" stroke-width="2.6"/>`;
 lx+=44;s+=T(lx,ly,L.range,{size:16,fill:C.ink2});
 s+=T(X0,ly+(TALL?26:22),'Log scale. '+L.unit,{size:16,fill:C.ink3});s+=T(X1,ly+(TALL?26:22),'Span is the rank over the 34 scenarios I ran.',{size:16,fill:C.ink2,anchor:'end'});
 s+=footer(H);
 // pen note left of the US whisker
 const us=est[0],uy=rowsTop,ux=ax(us.eeh.low);
 s+=HAND(ux-34,uy+6,'first of the 24',{size:TALL?21:18,rot:-2,anchor:'end'});
 s+=B.arrow(ux-30,uy,ux-20,uy-4,ux-8,uy,{s:1.1,sw:2});
 return grid+s;
}
ready(()=>mount(build()));
})();
