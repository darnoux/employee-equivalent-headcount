// Company ranking card in the look of the country charts. It borrows text, emblem, hatch, audit and mount from countries/winner/kit.js.
// Two cards from one script. window.MODE 'total' sorts by AI employees, 'per100' by AI employees per 100 staff.
// One list, largest first. A row without a rank is hatched, with an asterisk. The image keeps every ranked row and the largest rows without
// a rank, as many as fit at a readable size. A line under the title says how many are left out.
// Every printed figure is a display string from data/companies.js, which scripts/build-agents.mjs writes.
(function(){
const {INK,GREY,BAR,WHISK,X0,X1,f,T,mw,esc,emblem,hatchDef,mount}=window.K;
const SANS='"Inter Tight","Inter",system-ui,sans-serif';
const C=window.COMPANIES,REPO='github.com/darnoux/employee-equivalent-headcount',NOTE='#A63D1E';
const TOT=window.MODE!=='per100',ALL=TOT?C.total:C.per100;
const FREE=C.image_rows-ALL.filter(r=>r.rank).length,ROWS=ALL.filter((r,i)=>r.rank||ALL.slice(0,i).filter(x=>!x.rank).length<FREE);
const OUT=ALL.length-ROWS.length,LEFT=OUT?`Shown: every company with a rank and the largest without one. ${OUT} more without a rank are in the README.`:'';
const TITLE=['Which company has the most',TOT?'AI employees?':'AI employees per 100 staff?'],SUB=C.subtitle;
const DEFS=[...C.definition,...C.floors.split(/(?<=left out\.) /)];
// main column follows the order of the card, the other figure sits next to it
const val=r=>TOT?r.fte:r.per100,main=TOT?'fte':'per100',other=TOT?'per100':'fte';
const HEAD=TOT?['AI employees, log scale','AI employees','Per 100 staff']:['AI employees per 100 staff, log scale','Per 100','AI employees'];
const LO=TOT?10:0.1,HI=TOT?1e5:1000,BX0=424,BX1=790,COLR=912,COLA=1036,COLS=X1,NAMEX=112;
const TICKS=TOT?[[10,'10'],[100,'100'],[1e3,'1,000'],[1e4,'10,000'],[1e5,'100,000']]:[[0.1,'0.1'],[1,'1'],[10,'10'],[100,'100'],[1000,'1,000']];
const bx=v=>BX0+(Math.log10(Math.min(Math.max(v,LO),HI))-Math.log10(LO))/(Math.log10(HI)-Math.log10(LO))*(BX1-BX0);
ROWS.forEach((r,i)=>{const M=window.__miss=window.__miss||[];
 if(val(r).low<LO||val(r).high>HI)M.push('off the axis '+r.id);
 if(i&&val(ROWS[i-1]).mid<val(r).mid)M.push('order '+r.id)});
const whisker=(xl,xh,y)=>`<g stroke="${WHISK}" stroke-width="2"><line x1="${f(xl)}" y1="${f(y)}" x2="${f(xh)}" y2="${f(y)}"/><line x1="${f(xl)}" y1="${f(y-7)}" x2="${f(xl)}" y2="${f(y+7)}"/><line x1="${f(xh)}" y1="${f(y-7)}" x2="${f(xh)}" y2="${f(y+7)}"/></g>`;
function list(y0,rh){
 let s='';const yEnd=y0+ROWS.length*rh;
 TICKS.forEach(([v,l])=>{const x=bx(v);s+=`<line x1="${f(x)}" y1="${y0}" x2="${f(x)}" y2="${yEnd+4}" stroke="#E4E2DC" stroke-width="1.2"/>`+T(x,yEnd+24,l,{size:16,w:600,fill:GREY,anchor:'middle'})});
 ROWS.forEach((r,i)=>{
  const top=y0+i*rh,cy=top+rh/2,by=r.note?cy-10:cy,un=!r.rank;
  if(i%2===0)s+=`<rect x="${X0-8}" y="${top+1}" width="${X1-X0+16}" height="${rh-2}" rx="8" fill="#F2F1EC"/>`+TICKS.map(([v])=>`<line x1="${f(bx(v))}" y1="${top+1}" x2="${f(bx(v))}" y2="${top+rh-1}" stroke="#E4E2DC" stroke-width="1.2"/>`).join('');
  if(!un)s+=T(92,cy+8,String(r.rank),{size:24,w:800,fill:GREY,anchor:'end'});
  s+=T(NAMEX,cy-2,r.name+(un?'*':''),{size:23,w:800});
  s+=T(NAMEX,cy+20,un?r.reason:r.program,{size:16,w:500,fill:GREY});
  s+=`<rect x="${BX0}" y="${f(by-11)}" width="${f(bx(val(r).mid)-BX0)}" height="22" rx="3" fill="${un?'url(#hat)':BAR}" opacity="0.9"/>`;
  s+=whisker(bx(val(r).low),bx(val(r).high),by);
  if(r.note)s+=T(BX0,cy+20,r.note,{size:16,w:700,fill:NOTE});
  s+=T(COLR,cy+9,r.display[main],{size:26,w:800,anchor:'end'});
  s+=T(COLA,cy+8,r.display[other],{size:20,w:600,anchor:'end'});
  s+=T(COLS,cy+8,r.display.staff,{size:20,w:600,fill:GREY,anchor:'end'});
 });
 // one callout says what the whisker reads, on the first row with room
 const say=r=>`range ${r.display[main+'_low']} to ${r.display[main+'_high']}`,i=ROWS.findIndex(r=>!r.note&&bx(val(r).high)+30+mw(say(r),16,600)<BX1);
 if(i>=0){const x=bx(val(ROWS[i]).high),y=y0+i*rh+rh/2;s+=`<line x1="${f(x+6)}" y1="${y}" x2="${f(x+18)}" y2="${y}" stroke="${WHISK}" stroke-width="1.2"/>`+T(x+23,y+5.5,say(ROWS[i]),{size:16,w:600,fill:GREY})}
 return {svg:s,bottom:yEnd+24};
}
function build(){
 let s=`<defs>${hatchDef('hat','#C9D1EA','#1F3A93',2.2)}</defs>`;
 TITLE.forEach((t,i)=>{s+=`<text x="${X0}" y="${96+i*62}" font-family='${SANS}' font-weight="800" font-size="56" letter-spacing="-0.02em" fill="${i?BAR:INK}">${esc(t)}</text>`});
 s+=T(X0+2,196,SUB,{size:21,w:500,fill:GREY})+(LEFT?T(X0+2,221,LEFT,{size:17,w:500,fill:GREY}):'')+emblem();
 const h=(x,t,anchor)=>T(x,254,t,{size:16,w:700,fill:GREY,anchor});
 s+=h(92,'#','end')+h(NAMEX,'Company')+h(BX0,HEAD[0])+h(COLR,HEAD[1],'end')+h(COLA,HEAD[2],'end')+h(COLS,'Staff','end');
 const a=list(268,923/ROWS.length);s+=a.svg;
 // the asterisk, right under the list
 let ns=19;while(mw(C.unranked_note,ns,700)>X1-X0-8)ns-=0.5;
 s+=T(X0+8,a.bottom+40,C.unranked_note,{size:ns,w:700});
 // legend
 const ly=a.bottom+76;let lx=X0+8;
 const item=(mark,t)=>{s+=mark(lx)+T(lx+44,ly,t,{size:17,w:500,fill:GREY});lx+=44+mw(t,17,500)+30};
 item(x=>`<rect x="${x}" y="${ly-14}" width="34" height="16" rx="3" fill="${BAR}" opacity="0.9"/>`,'Bar: mid estimate');
 item(x=>whisker(x,x+34,ly-6),'Whisker: low to high estimate');
 item(x=>`<rect x="${x}" y="${ly-14}" width="34" height="16" rx="3" fill="url(#hat)" opacity="0.9"/>`,'Hatched: no rank');
 // definition and method
 let dy=ly+40,size=22;while(DEFS.some(t=>mw(t,size,700)>X1-X0-8))size-=0.5;
 DEFS.forEach(t=>{s+=T(X0+8,dy,t,{size,w:700});dy+=28});
 s+=`<text x="${X0+8}" y="${dy+9}" font-family='${SANS}' font-size="27" letter-spacing="-0.01em"><tspan font-weight="600" fill="${INK}">Method </tspan><tspan font-weight="800" fill="${BAR}">${REPO}</tspan></text>`;
 if(dy+9>1470)(window.__miss=window.__miss||[]).push('method row too low '+(dy+9));
 window.__bottom=dy+9;
 return s;
}
mount(build);
})();
