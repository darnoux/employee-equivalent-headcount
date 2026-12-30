// Slope chart: rank by total against rank per 100 full time workers, the 24 estimated economies. Range economies in a side list.
// Every printed figure is a rank field or a display string from the data file.
(function(){
const K=window.K,{INK,GREY,BAR,W,H,X0,X1,D,f,T,mw,flagText,nameOf,noData,dv,head,footer,notes,mount}=K;
const est=D.order.rank24.map(i=>D.countries.find(c=>c.iso3===i));
const rng=D.order.range_alpha.map(i=>D.countries.find(c=>c.iso3===i));
const TIE=(D.countries.find(c=>Array.isArray(c.per100_tie_group))||{}).per100_tie_group||[];
const LIGHT='#C4C3BE';
const ln=(x1,y1,x2,y2,c,w)=>`<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
const dot=(x,y,c)=>`<circle cx="${f(x)}" cy="${f(y)}" r="4.5" fill="${c}"/>`;
function build(){
 let s='';
 const h=head('Rank by AI employee headcount against rank per 100 full time workers. The 24 estimated economies.');s+=h.svg;
 let y=h.bottom+46;
 s+=ln(X0+8,y-6,X0+42,y-6,BAR,3);s+=T(X0+52,y,'Ranks higher per worker',{size:16,w:600,fill:INK});
 const gx=X0+52+mw('Ranks higher per worker',16,600)+36;
 s+=ln(gx,y-6,gx+34,y-6,LIGHT,2);s+=T(gx+44,y,'Ranks lower or the same per worker',{size:16,w:500,fill:GREY});
 y+=52;
 // column geometry
 const FL=74,NL=92,VL=292,RKL=334,LX=352,RX=546,RKR=564,FR=604,NR=622,VR=850,SIDE=884;
 s+=T(RKL,y,'By total',{size:18,w:800,anchor:'end'});s+=T(RKR,y,'Per 100 workers',{size:18,w:800});
 y+=26;
 s+=T(NL,y,'Country',{size:16,w:700,fill:GREY})+T(VL,y,'AI employees',{size:16,w:700,fill:GREY,anchor:'end'})+T(RKL,y,'#',{size:16,w:700,fill:GREY,anchor:'end'});
 s+=T(RKR,y,'#',{size:16,w:700,fill:GREY})+T(NR,y,'Country',{size:16,w:700,fill:GREY})+T(VR,y,'Per 100',{size:16,w:700,fill:GREY,anchor:'end'});
 y+=12;const top=y;s+=ln(X0,y,VR,y,'#D9D7D0',1);
 const RH=37.5,y0=y+28,yr=k=>y0+(k-1)*RH;
 let back='',front='';
 est.forEach(c=>{const up=c.rank24_per100<c.rank24,ya=yr(c.rank24),yb=yr(c.rank24_per100);
  const seg=ln(LX,ya,RX,yb,up?BAR:LIGHT,up?2.6:1.6)+dot(LX,ya,up?BAR:'#9C9A94')+dot(RX,yb,up?BAR:'#9C9A94');
  if(up)front+=seg;else back+=seg;
  if(c.rank24%2===1)s+=`<rect x="${X0-8}" y="${f(ya-RH/2+2)}" width="${LX-X0-2}" height="${f(RH-4)}" rx="6" fill="#F2F1EC"/>`;
  if(c.rank24_per100%2===1)s+=`<rect x="${RX+8}" y="${f(yb-RH/2+2)}" width="${VR-RX}" height="${f(RH-4)}" rx="6" fill="#F2F1EC"/>`;
 });
 est.forEach(c=>{const up=c.rank24_per100<c.rank24,ya=yr(c.rank24),yb=yr(c.rank24_per100);
  s+=flagText(c.iso3,FL,ya,22)+T(NL,ya+6.5,nameOf(c),{size:18,w:up?800:600})+T(VL,ya+6.5,dv(c,'eeh_mid'),{size:18,w:600,fill:INK,anchor:'end'})+T(RKL,ya+6.5,String(c.rank24),{size:18,w:700,fill:GREY,anchor:'end'});
  s+=T(RKR,yb+6.5,String(c.rank24_per100),{size:18,w:700,fill:GREY})+flagText(c.iso3,FR,yb,22)+T(NR,yb+6.5,nameOf(c),{size:18,w:up?800:600})+T(VR,yb+6.5,dv(c,'per100'),{size:18,w:600,fill:INK,anchor:'end'});
 });
 // tie bracket, no text
 const ty=TIE.map(i=>est.find(c=>c.iso3===i)).filter(Boolean).map(c=>yr(c.rank24_per100));
 if(ty.length>1){const t0=Math.min(...ty)-12,t1=Math.max(...ty)+12;s+=`<path d="M${VR+6} ${f(t0)} h7 V${f(t1)} h-7" fill="none" stroke="${INK}" stroke-width="1.8"/>`}
 const yEnd=yr(24)+RH/2+4;s+=ln(X0,yEnd,VR,yEnd,'#D9D7D0',1);
 // range economies, compact side list
 let sy=top-38;const SR=X1;
 s+=`<rect x="${SIDE}" y="${f(sy-30)}" width="${SR-SIDE+8}" height="${f(yEnd-sy+30)}" rx="10" fill="#F2F1EC"/>`;
 s+=T(SIDE+14,sy,'Range economies*',{size:18,w:800});sy+=38;
 s+=T(SR-72,sy,'Total',{size:16,w:700,fill:GREY,anchor:'end'})+T(SR-6,sy,'Per 100',{size:16,w:700,fill:GREY,anchor:'end'});sy+=36;
 rng.forEach(c=>{s+=flagText(c.iso3,SIDE+26,sy-6,20)+T(SIDE+42,sy,nameOf(c),{size:16,w:700});
  if(noData(c)){sy+=24;s+=T(SIDE+42,sy,'no national data',{size:16,w:500,fill:GREY})}
  else{s+=T(SR-72,sy,dv(c,'eeh_mid'),{size:16,w:600,anchor:'end'})+T(SR-6,sy,dv(c,'per100'),{size:16,w:600,anchor:'end'})}
  sy+=36});
 s+=T(SIDE+14,yEnd-16,'* Scenario value, no rank',{size:16,w:500,fill:GREY});
 window.__sideBottom=sy;
 s=back+front+s;
 const n=notes(yEnd);s+=n.svg;
 s+=footer(K.FOOTY,'save it before your 2027 headcount plan');
 return s;
}
mount(build);
})();
