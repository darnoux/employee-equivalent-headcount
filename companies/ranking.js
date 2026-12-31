// Company ranking card in the look of the country charts. It borrows text, emblem, hatch, audit and mount from countries/winner/kit.js.
// Six ranked companies on top, the unranked ones in their own block below, on the same log axis.
// Every printed figure is a display string from data/companies.js, which scripts/build-agents.mjs writes.
(function(){
const {INK,GREY,BAR,WHISK,X0,X1,f,T,mw,esc,wrap,emblem,hatchDef,mount}=window.K;
const SANS='"Inter Tight","Inter",system-ui,sans-serif';
const C=window.COMPANIES,REPO='github.com/darnoux/employee-equivalent-headcount',NOTE='#A63D1E';
const TITLE=['Which company has the most','AI employees per 100 staff?'],SUB='One public statement per company about one agent program. 2026.';
const DEFS=['One AI employee is the accepted work one full time person does in a year (1,736 paid hours, OECD 2025).',C.floors];
const LO=0.1,HI=1000,BX0=424,BX1=804,COLR=904,COLA=1032,COLS=X1,NAMEX=112;
const TICKS=[[0.1,'0.1'],[1,'1'],[10,'10'],[100,'100'],[1000,'1,000']];
const bx=v=>BX0+(Math.log10(Math.min(Math.max(v,LO),HI))-Math.log10(LO))/(Math.log10(HI)-Math.log10(LO))*(BX1-BX0);
const all=[...C.ranked,...C.unranked];
all.forEach(r=>{if(r.per100.low<LO||r.per100.high>HI)(window.__miss=window.__miss||[]).push('off the axis '+r.id)});
const whisker=(xl,xh,y)=>`<g stroke="${WHISK}" stroke-width="2"><line x1="${f(xl)}" y1="${f(y)}" x2="${f(xh)}" y2="${f(y)}"/><line x1="${f(xl)}" y1="${f(y-7)}" x2="${f(xl)}" y2="${f(y+7)}"/><line x1="${f(xh)}" y1="${f(y-7)}" x2="${f(xh)}" y2="${f(y+7)}"/></g>`;
function block(rows,y0,rh,ranked){
 let s='';const yEnd=y0+rows.length*rh;
 TICKS.forEach(([v,l])=>{const x=bx(v);s+=`<line x1="${f(x)}" y1="${y0}" x2="${f(x)}" y2="${yEnd+4}" stroke="#E4E2DC" stroke-width="1.2"/>`+T(x,yEnd+24,l,{size:16,w:600,fill:GREY,anchor:'middle'})});
 rows.forEach((r,i)=>{
  const top=y0+i*rh,cy=top+rh/2,by=r.note?cy-10:cy;
  if(i%2===0)s+=`<rect x="${X0-8}" y="${top+1}" width="${X1-X0+16}" height="${rh-2}" rx="8" fill="#F2F1EC"/>`+TICKS.map(([v])=>`<line x1="${f(bx(v))}" y1="${top+1}" x2="${f(bx(v))}" y2="${top+rh-1}" stroke="#E4E2DC" stroke-width="1.2"/>`).join('');
  if(ranked)s+=T(92,cy+8,String(r.rank),{size:24,w:800,fill:GREY,anchor:'end'});
  const nx=ranked?NAMEX:X0+8;
  s+=T(nx,cy-2,r.name,{size:23,w:800});
  s+=T(nx,cy+20,ranked?r.program:r.reason,{size:17,w:500,fill:GREY});
  s+=`<rect x="${BX0}" y="${f(by-11)}" width="${f(bx(r.per100.mid)-BX0)}" height="22" rx="3" fill="${ranked?BAR:'url(#hat)'}" opacity="0.9"/>`;
  const xh=bx(r.per100.high);s+=whisker(bx(r.per100.low),xh,by);
  if(r.note)s+=T(BX0,cy+20,r.note,{size:16,w:700,fill:NOTE});
  s+=T(COLR,cy+9,r.display.per100,{size:26,w:800,anchor:'end'});
  s+=T(COLA,cy+8,r.display.fte,{size:20,w:600,anchor:'end'});
  s+=T(COLS,cy+8,r.display.staff,{size:20,w:600,fill:GREY,anchor:'end'});
 });
 // one callout says what the whisker reads, on the first plain row with room
 if(ranked){const i=rows.findIndex(r=>{const t=`range ${r.display.per100_low} to ${r.display.per100_high}`;return !r.note&&bx(r.per100.high)+24+mw(t,16,600)<BX1});
  if(i>=0){const r=rows[i],x=bx(r.per100.high),y=y0+i*rh+rh/2;s+=`<line x1="${f(x+6)}" y1="${y}" x2="${f(x+18)}" y2="${y}" stroke="${WHISK}" stroke-width="1.2"/>`+T(x+23,y+5.5,`range ${r.display.per100_low} to ${r.display.per100_high}`,{size:16,w:600,fill:GREY})}}
 return {svg:s,bottom:yEnd+24};
}
function heads(y,label){
 return T(BX0,y,'AI employees per 100 staff, log scale',{size:16,w:700,fill:GREY})+T(COLR,y,'Per 100',{size:16,w:700,fill:GREY,anchor:'end'})
  +T(COLA,y,'AI employees',{size:16,w:700,fill:GREY,anchor:'end'})+T(COLS,y,'Staff',{size:16,w:700,fill:GREY,anchor:'end'})+label;
}
function build(){
 let s=`<defs>${hatchDef('hat','#C9D1EA','#1F3A93',2.2)}</defs>`;
 TITLE.forEach((t,i)=>{s+=`<text x="${X0}" y="${96+i*62}" font-family='${SANS}' font-weight="800" font-size="56" letter-spacing="-0.02em" fill="${i?BAR:INK}">${esc(t)}</text>`});
 s+=T(X0+2,198,SUB,{size:21,w:500,fill:GREY})+emblem();
 s+=heads(252,T(92,252,'#',{size:16,w:700,fill:GREY,anchor:'end'})+T(NAMEX,252,'Company',{size:16,w:700,fill:GREY}));
 const a=block(C.ranked,268,73,true);s+=a.svg;
 const uy=a.bottom+34;
 s+=`<line x1="${X0-8}" y1="${uy-14}" x2="${X1+8}" y2="${uy-14}" stroke="${INK}" stroke-width="2"/>`+T(X0+8,uy+18,C.unranked_label,{size:22,w:800});
 const b=block(C.unranked,uy+34,63,false);s+=b.svg;
 // legend
 const ly=b.bottom+40;let lx=X0+8;
 const item=(mark,t)=>{s+=mark(lx)+T(lx+44,ly,t,{size:17,w:500,fill:GREY});lx+=44+mw(t,17,500)+30};
 item(x=>`<rect x="${x}" y="${ly-14}" width="34" height="16" rx="3" fill="${BAR}" opacity="0.9"/>`,'Bar: mid estimate');
 item(x=>whisker(x,x+34,ly-6),'Whisker: low to high estimate');
 item(x=>`<rect x="${x}" y="${ly-14}" width="34" height="16" rx="3" fill="url(#hat)" opacity="0.9"/>`,'Hatched: mid estimate, unranked');
 // definition and method
 let dy=ly+44,size=22;while(mw(DEFS[0],size,700)>X1-X0-8)size-=0.5;
 DEFS.forEach(t=>{s+=T(X0+8,dy,t,{size,w:700});dy+=31});
 s+=`<text x="${X0+8}" y="${dy+9}" font-family='${SANS}' font-size="27" letter-spacing="-0.01em"><tspan font-weight="600" fill="${INK}">Method </tspan><tspan font-weight="800" fill="${BAR}">${REPO}</tspan></text>`;
 if(dy+9>1470)(window.__miss=window.__miss||[]).push('method row too low '+(dy+9));
 window.__bottom=dy+9;
 return s;
}
mount(build);
})();
