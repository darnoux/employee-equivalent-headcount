// Shared helpers for the O-1.2.0 country cards. Reads window.EEH and window.BK. Computes no model value.
(function(){
const B=window.BK,C=B.COL,D=window.EEH,L=D.meta.labels;
const qs=new URLSearchParams(location.search);
const W=1200,H=qs.get('h')==='1200'?1200:1500,CAPTURE=qs.get('capture')==='1';
const FONT={serif:'"Young Serif"',sans:'"Space Grotesk"',mono:'"Geist Mono"',hand:'"Architects Daughter"'};
const f=B.f,esc=B.esc;

// text in the book faces. o: size, w, fill, anchor, ls, cls, op, rot
function T(x,y,s,o={}){const fam=o.font||'Space Grotesk';
 return `<text${o.cls?` class="${o.cls}"`:''} x="${f(x)}" y="${f(y)}" font-family="${fam}" font-weight="${o.w||(fam==='Young Serif'||fam==='Architects Daughter'?400:500)}" font-size="${o.size||18}" fill="${o.fill||C.ink}" text-anchor="${o.anchor||'start'}"${o.ls!=null?` letter-spacing="${o.ls}"`:''}${o.op!=null?` opacity="${o.op}"`:''}${o.rot!=null?` transform="rotate(${o.rot} ${f(x)} ${f(y)})"`:''}>${esc(s)}</text>`}
const SER=(x,y,s,o={})=>T(x,y,s,{...o,font:'Young Serif'});
const MONO=(x,y,s,o={})=>T(x,y,s,{...o,font:'Geist Mono',ls:o.ls!=null?o.ls:1});
const HAND=(x,y,s,o={})=>T(x,y,s,{...o,font:'Architects Daughter',fill:o.fill||C.pen,rot:o.rot!=null?o.rot:-2}).replace('<text ','<text stroke="#FBF8F2" stroke-width="5" stroke-linejoin="round" paint-order="stroke" ');
let MC;function mw(s,size,font='Space Grotesk',w=500,ls=0){MC=MC||document.createElement('canvas').getContext('2d');MC.font=`${w} ${size}px "${font}"`;return MC.measureText(s).width+ls*String(s).length}

// numbers
function fmt(v){if(v==null)return 'n/a';const a=Math.abs(v);
 if(a>=1e7)return (v/1e6).toFixed(1)+'M';if(a>=1e6)return (v/1e6).toFixed(2)+'M';if(a>=1e4)return Math.round(v/1e3)+'k';if(a>=1e3)return (v/1e3).toFixed(1)+'k';return String(Math.round(v))}
function words(v){if(v==null)return 'n/a';const x=Number(v.toPrecision(2));if(x>=1e6)return String(+(x/1e6).toFixed(2))+' million';return x.toLocaleString('en-US')}
const p100=v=>v==null?'n/a':v>=1?v.toFixed(1):v>=0.1?v.toFixed(2):v>=0.01?v.toFixed(3):v.toFixed(4);
const pct=v=>(v*100).toFixed(1).replace(/\.0$/,'')+'%';
const span=s=>s?(s[0]===s[1]?String(s[0]):`${s[0]} to ${s[1]}`):'';

// names
const SHORT={USA:'United States',GBR:'United Kingdom',ARE:'UAE',KOR:'South Korea',TWN:'Taiwan',SAU:'Saudi Arabia',NZL:'New Zealand',RUS:'Russia',VNM:'Vietnam'};
const THE=new Set(['USA','GBR','ARE','NLD']);
const name=c=>SHORT[c.iso3]||c.name;
const sentenceName=c=>(THE.has(c.iso3)?'The ':'')+name(c);
const byIso=Object.fromEntries(D.countries.map(c=>[c.iso3,c]));
const NODATA='no national adoption data';
const noData=c=>c.card_show_figure===false||c.adoption_status===NODATA;

// Schema O-1.2.0 additions. Read when present, placeholders otherwise.
// dv: preformatted display string for an economy. Tries display.key, display.a.b, then formats the raw field (placeholder only).
function dv(c,key,raw,fmtFn){const d=c.display;if(d){if(d[key]!=null)return String(d[key]);const [a,b]=key.split('_');if(b&&d[a]&&d[a][b]!=null)return String(d[a][b]);
 const alt={per100_mid:['per100'],per100:['per100_mid']}[key];if(alt)for(const k of alt)if(d[k]!=null&&typeof d[k]!=='object')return String(d[k])}
 window.__placeholders=(window.__placeholders||0)+1;return fmtFn(raw)}
const showFigure=c=>c.card_show_figure===false?false:c.adoption_status!==NODATA;
const TIE=(D.per100_tie_group||(D.order&&D.order.per100_tie_group)||((D.countries.find(c=>Array.isArray(c.per100_tie_group))||{}).per100_tie_group)||['ARE','KOR','SGP']);
const SCEN_NOTE='34 scenarios, one assumption changed at a time.';
const scenNote=cl=>cl&&(cl.scenario_note||(/every scenario/.test(cl.text)?SCEN_NOTE:null));
const claimObj=id=>D.claims.find(x=>x.id===id);
// claim text as printed on a card: claim 12 carries the India note; an every scenario claim carries the scenario note
// o.noNote leaves the scenario note off; the caller then prints it once (see isAll34)
function claimText(id,o={}){const cl=claimObj(id);if(!cl||cl.render==='method page only'||cl.print_ok===false)return null;let t=cl.text;
 if(cl.india_sentence&&!t.includes(cl.india_sentence))t+=' '+cl.india_sentence;
 else if(id===12&&!/India/.test(t))t+=' At the top of its range India would pass China\'s scenario value.';
 const n=scenNote(cl);if(n&&!o.noNote&&!t.includes(n))t+=' ('+n.replace(/\.$/,'')+')';return t}
const isAll34=id=>{const cl=claimObj(id);return !!(cl&&cl.print_ok!==false&&(cl.scope==='all34'||scenNote(cl)))};
const orderRank24=()=>D.order&&D.order.rank24?D.order.rank24.map(i=>byIso[i]):D.countries.filter(c=>c.kind==='estimate').sort((a,b)=>a.rank24-b.rank24);
const orderRange=()=>D.order&&D.order.range_alpha?D.order.range_alpha.map(i=>byIso[i]):D.countries.filter(c=>c.kind==='range').sort((a,b)=>name(a).localeCompare(name(b)));
const qpt=c=>(D.exhibits.quadrant.points&&D.exhibits.quadrant.points[c.iso3])||(c.quadrant&&c.quadrant.x_pct!=null?c.quadrant:null);

// pink hand drawn underline (one stroke, slight lift at the end)
function underline(x1,x2,y,seed=7){const d=B.wline(x1-4,y+2,x2+6,y-3,seed,1.4);
 return `<path d="${d}" fill="none" stroke="${C.acc}" stroke-width="5" stroke-linecap="round" opacity=".92"/>`}
// title: two lines in Young Serif with the underline on "AI employees"
function title(x,y,size,o={}){const l1='How many AI employees',l2='does your country have?';
 let s='';const lh=size*1.14;
 if(o.oneLine){const t=L.title;s+=SER(x,y,t,{size});const a=x+mw('How many ',size,'Young Serif',400),b=a+mw('AI employees',size,'Young Serif',400);s+=underline(a,b,y+size*0.2);return {svg:s,h:size*1.25}}
 s+=SER(x,y,l1,{size,ls:'-0.01em'});s+=SER(x,y+lh,l2,{size,ls:'-0.01em'});
 const a=x+mw('How many ',size,'Young Serif',400),b=a+mw('AI employees',size,'Young Serif',400);
 s+=underline(a,b,y+size*0.22);
 return {svg:s,h:lh+size*0.36}}
// wrap text to width
function wrap(text,width,size,font='Space Grotesk',w=500){const out=[];let line='';
 for(const word of String(text).split(/\s+/)){const t=line?line+' '+word:word;if(mw(t,size,font,w)>width&&line){out.push(line);line=word}else line=t}
 if(line)out.push(line);return out}
function para(x,y,text,width,o={}){const size=o.size||18,lh=o.lh||Math.round(size*1.4),font=o.font||'Space Grotesk';
 const lines=wrap(text,width,size,font,o.w||500);let s='';lines.forEach((ln,i)=>{s+=T(x,y+i*lh,ln,{...o,size,font})});return {svg:s,h:lines.length*lh,n:lines.length}}
// light footer: rule, the label footer line, a small heyarnoux.com
// the jobs line is fixed text (meta.labels.jobs_line_rule): it prints in the footer of every card and export, never in a droppable block
const JOBS=L.jobs_line||'The figure counts hours of work. It says nothing about jobs lost.';
const FOOT_H=78;
function footer(Hh,extra){const y=Hh-26;let s=`<path d="${B.wline(56,y-52,W-56,y-52,91,0.8)}" fill="none" stroke="${C.line}" stroke-width="1.5"/>`;
 s+=T(56,y-26,JOBS,{size:16,w:700,fill:C.ink2});
 s+=T(56,y,extra||L.footer,{size:16,fill:C.ink3});
 s+=MONO(W-56,y,'heyarnoux.com',{size:16,fill:C.ink3,anchor:'end'});return s}
// patterns: pink hatch for assisted work
const DEFS=`<defs><pattern id="hp" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="${C.accTint}"/><line x1="0" y1="0" x2="0" y2="7" stroke="${C.acc}" stroke-width="2"/></pattern><pattern id="hpl" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="${C.accTint}"/><line x1="0" y1="0" x2="0" y2="8" stroke="${C.acc}" stroke-width="1.4" opacity=".55"/></pattern></defs>`;

// audit: overlapping text boxes, text under 16px, text off canvas
function audit(svg,Hh){const t=[...svg.querySelectorAll('text')].map(e=>{const b=e.getBBox();const pad=Math.max(3,(+e.getAttribute("font-size"))*0.2);
  // getBBox ignores rotate: large rotations (the axis captions) get their box rotated here; small pen note tilts are left as is
  let r={x1:b.x,x2:b.x+b.width,y1:b.y+pad,y2:b.y+b.height-pad};
  const m=(e.getAttribute('transform')||'').match(/rotate\(([-\d.]+) ([-\d.]+) ([-\d.]+)\)/);
  if(m&&Math.abs(+m[1])>=45){const a=+m[1]*Math.PI/180,cx=+m[2],cy=+m[3],P=(x,y)=>[cx+(x-cx)*Math.cos(a)-(y-cy)*Math.sin(a),cy+(x-cx)*Math.sin(a)+(y-cy)*Math.cos(a)];
   const q=[P(r.x1,r.y1),P(r.x2,r.y1),P(r.x1,r.y2),P(r.x2,r.y2)];r={x1:Math.min(...q.map(v=>v[0])),x2:Math.max(...q.map(v=>v[0])),y1:Math.min(...q.map(v=>v[1])),y2:Math.max(...q.map(v=>v[1]))}}
  return {s:e.textContent,skip:e.classList.contains('noaudit'),size:+e.getAttribute('font-size'),...r}});
 const out=[];for(let i=0;i<t.length;i++)for(let j=i+1;j<t.length;j++){const a=t[i],b=t[j];if(a.skip||b.skip)continue;if(a.x1<b.x2&&b.x1<a.x2&&a.y1<b.y2&&b.y1<a.y2)out.push(a.s+' x '+b.s)}
 const small=t.filter(x=>x.size<16).map(x=>x.s+' '+x.size);
 const off=t.filter(x=>!x.skip).filter(x=>x.x1<0||x.x2>W||x.y1<0||x.y2>Hh).map(x=>x.s);
 return {overlaps:out,small,off}}

function mount(svgBody,Hh=H){const el=document.getElementById('s');el.style.height=Hh+'px';
 el.innerHTML=`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${Hh}" viewBox="0 0 ${W} ${Hh}">${DEFS}<rect width="${W}" height="${Hh}" fill="${C.paper}"/>${svgBody}</svg>`;
 const a=audit(el.querySelector('svg'),Hh);window.__overlaps=a.overlaps;window.__small=a.small;window.__off=a.off;
 window.__text=[...el.querySelectorAll('svg text')].map(t=>t.textContent).join('\n');
 const wrapEl=document.getElementById('wrap');
 if(CAPTURE){document.body.classList.add('capture');wrapEl.style.width=W+'px';wrapEl.style.height=Hh+'px'}
 else{const fit=()=>{const k=Math.min(1,(window.innerWidth-16)/W);el.style.transform=`scale(${k})`;wrapEl.style.width=(W*k)+'px';wrapEl.style.height=(Hh*k)+'px'};fit();window.addEventListener('resize',fit)}
 window.__ready=true}
function ready(fn){Promise.all([document.fonts.load('400 40px "Young Serif"'),document.fonts.load('500 18px "Space Grotesk"'),document.fonts.load('700 18px "Space Grotesk"'),document.fonts.load('500 16px "Geist Mono"'),document.fonts.load('400 20px "Architects Daughter"')]).then(fn)}

window.K={isAll34,JOBS,FOOT_H,dv,showFigure,TIE,SCEN_NOTE,scenNote,claimObj,claimText,orderRank24,orderRange,qpt,B,C,D,L,W,H,CAPTURE,T,SER,MONO,HAND,mw,fmt,words,p100,pct,span,name,sentenceName,byIso,NODATA,noData,underline,title,wrap,para,footer,mount,ready,f,esc};
})();
