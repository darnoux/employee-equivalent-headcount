// Ranking card, all 36 economies in one list. MODE total sorts by AI employees, MODE worker by AI employees per 100 full time workers.
// Range economies sit at their scenario value with no rank. Every printed figure is a display string from the data file.
(function(){
const K=window.K,{INK,GREY,BAR,WHISK,W,H,X0,X1,D,L,f,T,mw,flagText,nameOf,noData,dv,claim,head,footer,notes,hatchDef,mount}=K;
const MODE=window.MODE||'total',TOT=MODE==='total';
const val=c=>TOT?c.eeh:c.per100;
const rankOf=c=>TOT?c.rank24:c.rank24_per100;
const placed=D.countries.filter(c=>!noData(c)).sort((a,b)=>val(b).mid-val(a).mid);
// the order must agree with the rank fields of the 24
const est=placed.filter(c=>c.kind==='estimate');est.forEach((c,i)=>{if(rankOf(c)!==i+1)(window.__miss=window.__miss||[]).push('rank order '+c.iso3)});
const nod=D.countries.filter(noData).sort((a,b)=>nameOf(a).localeCompare(nameOf(b)));
const rows=[...placed,...nod];
const LO=TOT?1e3:0.01,HI=TOT?2e7:10;
const BX0=272,BX1=846,COLA=980,COLP=X1;
const bx=v=>BX0+(Math.log10(Math.min(Math.max(v,LO),HI))-Math.log10(LO))/(Math.log10(HI)-Math.log10(LO))*(BX1-BX0);
const TICKS=TOT?[[1e3,'1k'],[1e4,'10k'],[1e5,'100k'],[1e6,'1M'],[1e7,'10M']]:[[0.01,'0.01'],[0.1,'0.1'],[1,'1'],[10,'10']];
const lowKey=TOT?'eeh_low':'per100_low',highKey=TOT?'eeh_high':'per100_high';
function build(){
 let s='';
 const sub=TOT?'AI employee headcount by economy, 2026.':'AI employee headcount per 100 full time workers.';
 const h=head(sub);s+=h.svg;
 const Y0=h.bottom+92,RH=26;
 const hy=Y0-36;
 s+=T(92,hy,'#',{size:16,w:700,fill:GREY,anchor:'end'});
 s+=T(132,hy,'Country',{size:16,w:700,fill:GREY});
 s+=T(BX0,hy,TOT?'AI employees, log scale':'AI employees per 100 full time workers, log scale',{size:16,w:700,fill:GREY});
 s+=T(COLA,hy,'AI employees',{size:16,w:700,fill:GREY,anchor:'end'});
 s+=T(COLP,hy,'Per 100',{size:16,w:700,fill:GREY,anchor:'end'});
 const yEnd=Y0+(rows.length-1)*RH+RH/2;
 TICKS.forEach(([v,l])=>{const x=bx(v);s+=`<line x1="${f(x)}" y1="${Y0-RH/2}" x2="${f(x)}" y2="${f(yEnd)}" stroke="#E4E2DC" stroke-width="1.2"/>`+T(x,yEnd+22,l,{size:16,w:600,fill:GREY,anchor:'middle'})});
 rows.forEach((c,i)=>{
  const cy=Y0+i*RH,rng=c.kind==='range',nd=noData(c);
  if(i%2===0)s+=`<rect x="${X0-8}" y="${f(cy-RH/2+1)}" width="${X1-X0+16}" height="${f(RH-2)}" rx="6" fill="#F2F1EC"/>`;
  if(!rng)s+=T(92,cy+6.5,String(rankOf(c)),{size:18,w:700,fill:GREY,anchor:'end'});
  s+=flagText(c.iso3,112,cy,22);
  s+=T(132,cy+6.5,nameOf(c)+(rng?'*':''),{size:18,w:700,fill:INK});
  if(nd){s+=T(BX0,cy+6,'no national adoption data',{size:16,w:500,fill:GREY});return}
  const v=val(c);
  s+=`<rect x="${BX0}" y="${f(cy-8)}" width="${f(bx(v.mid)-BX0)}" height="16" rx="3" fill="${BAR}" opacity="0.9"/>`;
  const xl=bx(v.low),xh=bx(v.high);
  s+=`<g stroke="${WHISK}" stroke-width="1.8"><line x1="${f(xl)}" y1="${f(cy)}" x2="${f(xh)}" y2="${f(cy)}"/><line x1="${f(xl)}" y1="${f(cy-6)}" x2="${f(xl)}" y2="${f(cy+6)}"/><line x1="${f(xh)}" y1="${f(cy-6)}" x2="${f(xh)}" y2="${f(cy+6)}"/></g>`;
  s+=T(COLA,cy+6.5,dv(c,'eeh_mid'),{size:18,w:TOT?800:600,fill:INK,anchor:'end'});
  s+=T(COLP,cy+6.5,dv(c,'per100'),{size:18,w:TOT?600:800,fill:INK,anchor:'end'});
 });
 // whisker callout on the first estimate row with free room right of its whisker
 const fits=(c,i)=>{const xh=bx(val(c).high),w=mw(`scenario range ${dv(c,lowKey)} to ${dv(c,highKey)}`,15,600);return xh+20+w<COLA-mw(dv(c,'eeh_mid'),18,800)-20};
 const fi=rows.findIndex((c,i)=>c.kind==='estimate'&&fits(c,i)),c0=rows[fi],cy0=Y0+fi*RH,xh0=bx(val(c0).high);
 const ct=`scenario range ${dv(c0,lowKey)} to ${dv(c0,highKey)}`;
 s+=`<line x1="${f(xh0+6)}" y1="${f(cy0)}" x2="${f(xh0+16)}" y2="${f(cy0)}" stroke="${WHISK}" stroke-width="1.2"/>`+T(xh0+20,cy0+5,ct,{size:15,w:600,fill:GREY});
 // legend
 let ly=yEnd+51,lx=X0+8;
 s+=`<rect x="${lx}" y="${ly-13}" width="34" height="15" rx="3" fill="${BAR}" opacity="0.9"/>`;lx+=44;
 let t='Bar: base estimate';s+=T(lx,ly,t,{size:16,w:500,fill:GREY});lx+=mw(t,16,500)+28;
 s+=`<g stroke="${WHISK}" stroke-width="1.8"><line x1="${lx}" y1="${ly-6}" x2="${lx+34}" y2="${ly-6}"/><line x1="${lx}" y1="${ly-12}" x2="${lx}" y2="${ly}"/><line x1="${lx+34}" y1="${ly-12}" x2="${lx+34}" y2="${ly}"/></g>`;lx+=44;
 t='Whisker: low to high over the scenarios';s+=T(lx,ly,t,{size:16,w:500,fill:GREY});lx+=mw(t,16,500)+28;
 s+=T(lx,ly,'* Range economy, placed at a scenario value with no rank',{size:16,w:500,fill:GREY});
 const n=notes(ly);s+=n.svg;
 s+=footer(K.FOOTY,'save it before your 2027 headcount plan');
 window.__values=rows.map(c=>[c.iso3,c.kind==='range'?'range':rankOf(c),noData(c)?'':dv(c,'eeh_mid'),noData(c)?'':dv(c,'per100')]);
 window.__notesBottom=n.bottom;
 return s;
}
mount(build);
})();
