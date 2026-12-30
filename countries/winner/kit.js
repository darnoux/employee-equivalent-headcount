// Shared helpers for the winner cards, 1200 x 1500. Text, flags, house footer, overlap audit. Prints display strings only.
(function(){
const INK='#141414',GREY='#6F6E69',FAINT='#A8A6A0',BAR='#1F3A93',WHISK='#7A7974',SANS='"Inter Tight","Inter",system-ui,sans-serif',EMO='"Apple Color Emoji"';
const W=1200,H=1500,X0=56,X1=W-64,FOOTY=H-60,URLY=H-122,EMX=920;
const D=window.EEH,L=D.meta.labels;
// The footer identity comes from ../_kit/house.js (window.HOUSE: name, brands, photo, save, url). Plain mode draws
// no footer and points the method row at the repository. It is on when HOUSE is null or the page has ?plain=1.
const HOUSE=window.HOUSE||null,PLAIN=!HOUSE||new URLSearchParams(location.search).get('plain')==='1';
const REPO='github.com/darnoux/employee-equivalent-headcount';
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;');
const f=v=>(+v).toFixed(1);
const T=(x,y,s,o={})=>`<text${o.cls?` class="${o.cls}"`:''} x="${f(x)}" y="${f(y)}" font-family='${o.font||SANS}' font-weight="${o.w||700}" font-size="${o.size||20}" fill="${o.fill||INK}" text-anchor="${o.anchor||'start'}"${o.ls!=null?` letter-spacing="${o.ls}"`:''}${o.op!=null?` opacity="${o.op}"`:''}${o.rot!=null?` transform="rotate(${o.rot} ${f(x)} ${f(y)})"`:''}>${esc(s)}</text>`;
let MC;const mw=(s,size,w,ls=0)=>{MC=MC||document.createElement('canvas').getContext('2d');MC.font=`${w} ${size}px "Inter Tight"`;return MC.measureText(s).width+ls*size*String(s).length};
const ISO2={USA:'US',CHN:'CN',DEU:'DE',JPN:'JP',GBR:'GB',IND:'IN',FRA:'FR',RUS:'RU',ITA:'IT',BRA:'BR',CAN:'CA',KOR:'KR',MEX:'MX',AUS:'AU',ESP:'ES',TUR:'TR',IDN:'ID',NLD:'NL',SAU:'SA',CHE:'CH',POL:'PL',TWN:'TW',BEL:'BE',ARG:'AR',ISR:'IL',ARE:'AE',SGP:'SG',IRL:'IE',NOR:'NO',NZL:'NZ',QAT:'QA',NGA:'NG',PAK:'PK',BGD:'BD',VNM:'VN',ETH:'ET',IRN:'IR'};
const flag=iso=>[...ISO2[iso]].map(c=>String.fromCodePoint(0x1F1E6+c.charCodeAt(0)-65)).join('');
const SHORT={USA:'USA',GBR:'UK',ARE:'UAE',KOR:'South Korea',TWN:'Taiwan',SAU:'Saudi Arabia',NLD:'Netherlands',CHE:'Switzerland',NZL:'New Zealand',CHN:'China',RUS:'Russia',VNM:'Vietnam',TUR:'Türkiye'};
const nameOf=r=>SHORT[r.iso3]||r.name;
const flagText=(iso,x,y,size,o={})=>`<text class="emo" x="${f(x)}" y="${f(y+size*0.36)}" font-family='${EMO}' font-size="${size}" text-anchor="middle"${o.op!=null?` opacity="${o.op}"`:''}>${flag(iso)}</text>`;
const noData=c=>c.card_show_figure===false;
// display string from the data file. A missing key is counted and shown as a visible gap.
const dv=(c,k)=>{const v=c.display&&c.display[k];if(v==null){(window.__miss=window.__miss||[]).push(c.iso3+':'+k);return '?'}return String(v)};
const claim=id=>{const c=D.claims.find(x=>x.id===id);if(!c||c.print_ok!==true){(window.__miss=window.__miss||[]).push('claim'+id);return null}return c.text};
// wrap words to a width
function wrap(text,width,size,w){const out=[];let line='';for(const word of String(text).split(' ')){const t=line?line+' '+word:word;if(mw(t,size,w)>width&&line){out.push(line);line=word}else line=t}if(line)out.push(line);return out}
// headline: one plain question, the measure name in navy. One line when it fits at 46 px or more, else two lines.
const TITLE_A='Which country has the highest',TITLE_B='Employee Equivalent Headcount?';
function head(sub,y=96){let s='';const full=TITLE_A+' '+TITLE_B;let size=54;
 const tsp=(t1,t2)=>`<tspan fill="${INK}">${esc(t1)}</tspan><tspan fill="${BAR}">${esc(t2)}</tspan>`;
 const open=(yy,sz)=>`<text x="${X0}" y="${yy}" font-family='${SANS}' font-weight="800" font-size="${sz}" letter-spacing="-0.02em">`;
 while(mw(full,size,800,-0.02)>X1-X0&&size>46)size-=1;
 if(mw(full,size,800,-0.02)<=X1-X0){s+=open(y,size)+tsp(TITLE_A+' ',TITLE_B)+'</text>'}
 else{size=56;s+=open(y,size)+`<tspan fill="${INK}">${esc(TITLE_A)}</tspan></text>`;y+=62;s+=open(y,size)+`<tspan fill="${BAR}">${esc(TITLE_B)}</tspan></text>`}
 const lines=wrap(sub,EMX-20-X0,21,500);lines.forEach((l,i)=>{s+=T(X0+2,y+40+i*28,l,{size:21,w:500,fill:GREY})});
 s+=emblem();
 return {svg:s,bottom:y+40+(lines.length-1)*28}}
// two significant figures, same rule as fmtSig in compute.mjs (used only where the data has no display string)
const sig2=x=>Number(x.toPrecision(2));
function fmtSig(x){const a=Math.abs(x);const t=v=>{const r=sig2(v);return Math.abs(r)>=100?String(r):r.toPrecision(2)};if(a>=1e6)return t(x/1e6)+'M';if(a>=1e3){const k=sig2(x/1e3);return k>=1000?t(x/1e6)+'M':t(x/1e3)+'k'}return t(x)}
// house footer (only with HOUSE and not plain): photo ring, name, brands left. HOUSE.save and HOUSE.share lines right.
function footer(y){
 if(PLAIN)return '';
 let s='';const R=X1,save=HOUSE.save,share=HOUSE.share;
 s+=`<clipPath id="ftc"><circle cx="${X0+44}" cy="${y}" r="34"/></clipPath><image href="${esc(HOUSE.photo)}" x="${X0+10}" y="${y-34}" width="68" height="68" clip-path="url(#ftc)"/><circle cx="${X0+44}" cy="${y}" r="36" fill="none" stroke="#D9D4C7" stroke-width="3"/>`;
 s+=T(X0+96,y-6,HOUSE.name,{size:28,w:800});
 s+=T(X0+96,y+26,HOUSE.brands,{size:22,w:500,fill:GREY});
 const sw=mw(save,26,800),rw=mw(share,22,500);
 const bx=R-sw-34;
 s+=`<path d="M${f(bx)} ${y-30} h18 v26 l-9 -7 l-9 7 z" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>`;
 s+=T(R,y-8,save,{size:26,w:800,anchor:'end'});
 const rx=R-rw-34,ry=y+18;
 s+=`<g fill="none" stroke="${GREY}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M${f(rx)} ${ry-2} v-5 a4 4 0 0 1 4 -4 h12 l-3 -3 M${f(rx+16)} ${ry-11} l-3 3"/><path d="M${f(rx+20)} ${ry} v5 a4 4 0 0 1 -4 4 h-12 l3 3 M${f(rx+4)} ${ry+9} l3 -3"/></g>`;
 s+=T(R,y+26,share,{size:22,w:500,fill:GREY,anchor:'end'});
 return s;
}
// the note block: the EEH definition (two lines) and the method link on its own row right above the house footer.
// Every other caveat lives on the method page.
function notes(y,foot){let s='';const d1=URLY-70,d2=URLY-40;
 if(foot){s+=T(X0+8,d1-30,foot,{size:16,w:500,fill:GREY})}
 if(y>d1-(foot?56:26))(window.__miss=window.__miss||[]).push('chart runs into the definition: '+y);
 s+=`<text x="${X0+8}" y="${d1}" font-family='${SANS}' font-size="22" font-weight="700"><tspan fill="${BAR}">Employee Equivalent Headcount (EEH)</tspan><tspan fill="${INK}"> = the work AI does, counted in full time employees.</tspan></text>`;
 s+=T(X0+8,d2,'One EEH is 1,736 hours of output a year.',{size:22,w:700});
 s+=`<text x="${X0+8}" y="${URLY}" font-family='${SANS}' font-size="27" letter-spacing="-0.01em"><tspan font-weight="600" fill="${INK}">${PLAIN?'Method ':'Method and ranges at '}</tspan><tspan font-weight="800" fill="${BAR}">${esc(PLAIN?REPO:HOUSE.url)}</tspan></text>`;
 return {svg:s,bottom:URLY}}
// top right emblem in the book look: one human cube in a pen ring = a stepped pyramid of AI employee cubes (the EEH).
function emblem(){const B=window.BK;if(!B)return '';
 const NAVY={t:'#9AABE0',l:'#1F3A93',r:'#14276A'},HUM={t:'#FFFDF9',l:'#F1ECE2',r:'#DCD4C4'};
 let s=`<filter id="wob" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="7"/><feDisplacementMap in="SourceGraphic" scale="2.2"/></filter><g filter="url(#wob)">`;
 // human
 const hx=964,hy=86,hs=30;
 s+=B.cube(hx,hy,hs,HUM,{ink:INK,sw:1.8});
 s+=B.ring(hx-41,hy-36,82,96,1,{c:B.COL.pen,sw:2.6});
 // equals sign in pen
 s+=`<path d="${B.wline(1014,104,1032,103,3,0.8)} ${B.wline(1014,116,1032,115,9,0.8)}" fill="none" stroke="${B.COL.pen}" stroke-width="2.8" stroke-linecap="round"/>`;
 // pyramid 4x4, 3x3, 2x2, 1
 const ps=15,k=.866*ps,px=1090,py=80;
 for(let z=0;z<4;z++){const n=4-z,o=z/2;const cells=[];for(let i=0;i<n;i++)for(let j=0;j<n;j++)cells.push([i+o,j+o]);
  cells.sort((a,b)=>(a[0]+a[1])-(b[0]+b[1])||a[0]-b[0]).forEach(([i,j])=>{s+=B.cube(px+(i-j)*k,py+(i+j)*ps/2-z*ps,ps,NAVY,{ink:INK,sw:1.2})})}
 s+='</g>';
 s+=`<text x="${hx}" y="186" font-family="Architects Daughter" font-size="19" fill="${B.COL.pen}" text-anchor="middle">one human</text>`;
 s+=`<text x="${px}" y="186" font-family="Architects Daughter" font-size="19" fill="${B.COL.pen}" text-anchor="middle">EEH</text>`;
 return s}
const hatchDef=(id,bg,ln,sw=2.4)=>`<pattern id="${id}" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="${bg}"/><line x1="0" y1="0" x2="0" y2="7" stroke="${ln}" stroke-width="${sw}"/></pattern>`;
// audit on rendered SVG text: every pair of text boxes, minimum size, off canvas
function audit(svg){
 const t=[...svg.querySelectorAll('text')].map(e=>{const b=e.getBBox();const emo=e.classList.contains('emo');const pad=emo?5:3;return {s:e.textContent,emo,skip:e.classList.contains('noaudit'),size:+e.getAttribute('font-size'),rot:e.hasAttribute('transform'),x1:b.x+(emo?3:0),x2:b.x+b.width-(emo?3:0),y1:b.y+pad,y2:b.y+b.height-pad}});
 const out=[],flagFlag=[];
 for(let i=0;i<t.length;i++)for(let j=i+1;j<t.length;j++){const a=t[i],b=t[j];if(a.skip||b.skip||a.rot||b.rot)continue;if(a.x1<b.x2&&b.x1<a.x2&&a.y1<b.y2&&b.y1<a.y2){(a.emo&&b.emo?flagFlag:out).push(a.s+' x '+b.s)}}
 const small=t.filter(x=>!x.emo&&x.size<15).map(x=>x.s+' '+x.size);
 const off=t.filter(x=>!x.rot&&(x.x1<0||x.x2>W||x.y1<0||x.y2>H)).map(x=>x.s);
 return {overlaps:out,flagFlag,small,off};
}
function mount(build){
 const go=()=>{const el=document.getElementById('s');
  el.innerHTML=`<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="position:absolute;left:0;top:0">${build()}</svg>`;
  const a=audit(el.querySelector('svg'));window.__overlaps=a.overlaps.concat(a.flagFlag.map(x=>'FLAG '+x),(window.__ambig||[]).map(x=>'AMBIG '+x));window.__small=a.small;window.__off=a.off;window.__miss=window.__miss||[];window.__ready=true};
 Promise.all([document.fonts.load('800 54px "Inter Tight"'),document.fonts.load('700 18px "Inter Tight"'),document.fonts.load('500 16px "Inter Tight"'),document.fonts.load('19px "Architects Daughter"'),new Promise(r=>{if(PLAIN)return r();const i=new Image();i.onload=i.onerror=r;i.src=HOUSE.photo})]).then(go);
}
window.K={PLAIN,emblem,EMX,FOOTY,URLY,INK,GREY,FAINT,BAR,WHISK,W,H,X0,X1,D,L,esc,f,T,mw,flag,flagText,nameOf,noData,dv,claim,wrap,head,fmtSig,footer,notes,hatchDef,audit,mount};
})();
