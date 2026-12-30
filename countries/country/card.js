// One pager per economy. The page sets window.ISO. Reads window.EEH only.
// Printed numbers come from the display strings of the data file (K.dv). Copy comes from the section 8 templates
// and the claim list in the data file. No model value is computed here. Raw fields only size the drawings.
(function(){
const K=window.K,{B,C,D,L,W,H,T,SER,MONO,HAND,mw,fmt,words,pct,span,name,sentenceName,noData,title,para,footer,mount,ready,f,dv,claimText,isAll34,TIE,SCEN_NOTE}=K;
const TALL=H===1500;
const c=K.byIso[window.ISO];
const EST=c.kind==='estimate',ND=noData(c);
const v1=v=>v>=1?v.toFixed(1):v.toFixed(2);
// two significant figures, the style of the display strings, for fields the display block does not carry yet
const sig2=v=>{const x=Number(v.toPrecision(2));return x>=1e6?String(+(x/1e6).toFixed(1))+'M':x>=1e3?String(+(x/1e3).toFixed(1))+'k':String(x)};
// display strings
const S={mid:dv(c,'eeh_mid',c.eeh.mid,fmt),low:dv(c,'eeh_low',c.eeh.low,fmt),high:dv(c,'eeh_high',c.eeh.high,fmt),
 p100:dv(c,'per100_mid',c.per100.mid,v1),p100lo:dv(c,'per100_low',c.per100.low,v1),p100hi:dv(c,'per100_high',c.per100.high,v1),
 Amid:dv(c,'A_mid',c.A.mid,fmt),Alo:dv(c,'A_low',c.A.low,fmt),Ahi:dv(c,'A_high',c.A.high,fmt),
 Pmid:dv(c,'P_mid',c.P.mid,sig2),Plo:dv(c,'P_low',c.P.low,sig2),Phi:dv(c,'P_high',c.P.high,sig2)};
const inTie=TIE.includes(c.iso3);
const tieOthers=TIE.filter(i=>i!==c.iso3).map(i=>(['USA','GBR','ARE','NLD'].includes(i)?'the ':'')+name(K.byIso[i]));
const moves=sp=>sp[0]===sp[1]?`it stays at ${sp[0]}`:`it moves from ${sp[0]} to ${sp[1]}`;

// claims that apply to this economy, by id (section 8.1). Texts come from the data file.
const SPEC={USA:[2,9,19,13,15],KOR:[10,22,4],SGP:[22],ARE:[22],CHN:[20,11,12,13],IND:[21]};
function claimIds(){let ids=[...(SPEC[c.iso3]||[])];if(!EST)ids.push(14);return ids}
// claim 25 (the jobs line) is fixed text in the footer of every card, see K.footer
const tailIds=()=>EST?[18]:[];
function flagLines(){const out=[];for(const fl of c.flags){
 if(fl==='range'||fl===K.NODATA)continue;
 if(/^hours missing/.test(fl))out.push(`This version assumes ${Number(K.D.meta.unit_hours).toLocaleString('en-US')} annual hours. National hours candidates are registered and tested separately because their coverage and definitions need review.`);
 else if(/^A is a small flagged figure/.test(fl))out.push('The agent figure here is small and flagged. The spend key carries no checked information for this economy.');
 else if(/^A high uncapped/.test(fl))out.push('The high end of the agent figure has no cap.');
 else out.push(fl)}return out}
// templates, section 8.1
function lead(){
 if(ND)return `${sentenceName(c)} has no national adoption data. I show no figure.`;
 if(!EST)return `${sentenceName(c)} sits between ${S.low} and ${S.high}. I cannot rank it.`;
 return `${sentenceName(c)} has about ${S.mid} AI employees in my base calculation, ${S.p100} for every 100 full time workers. Rank ${c.rank24} of the 24 economies I can estimate.`}
const autoLine=()=>`About ${S.Amid} of them are agents working on their own (spend conversion scenario, ${S.Alo} to ${S.Ahi}).`;

// iso drawing: 100 workers as beige cubes, AI employees per 100 as a pink stack (hatched = assisted, solid = autonomous)
function iso(ox,oy,u){const I=B.makeIso({x:ox,y:oy},u);let s='';
 s+=I.plate(-0.3,-0.3,10.4,10.4,{h:0.3});
 const cells=[];for(let i=0;i<10;i++)for(let j=0;j<10;j++)cells.push([i,j]);
 cells.sort((a,b)=>(a[0]+a[1])-(b[0]+b[1]));
 cells.forEach(([i,j])=>{s+=I.box(i+0.12,j+0.12,0,0.76,0.76,0.76,B.PAL.beige)});
 const tx=11.4,ty=3.9,bw=1.1,CU=0.76,GAP=0.14;
 s+=I.plate(tx-0.3,ty-0.3,bw+0.6,bw+0.6,{h:0.3});
 const HP={t:'url(#hp)',l:'url(#hp)',r:'url(#hp)'};
 const seg=(z0,h,pal,o={})=>I.box(tx,ty,z0,bw,bw,h,pal,o);
 const ghost=(z0,h)=>{const P=I.P,st=`fill="none" stroke="${C.accText}" stroke-width="1.4" stroke-dasharray="4 3"`;
  return `<polygon points="${I.pts([P(tx,ty+bw,z0),P(tx+bw,ty+bw,z0),P(tx+bw,ty+bw,z0+h),P(tx,ty+bw,z0+h)])}" ${st}/><polygon points="${I.pts([P(tx+bw,ty,z0),P(tx+bw,ty+bw,z0),P(tx+bw,ty+bw,z0+h),P(tx+bw,ty,z0+h)])}" ${st}/><polygon points="${I.pts([P(tx,ty,z0+h),P(tx+bw,ty,z0+h),P(tx+bw,ty+bw,z0+h),P(tx,ty+bw,z0+h)])}" ${st}/>`};
 if(ND){s+=ghost(0,CU);return {s,I,tx,ty,bw,top:CU}}
 // pieces in AI employee units, one unit = one cube of height CU. Range economies: hatched up to the low end, dashed up to the high end.
 const Pv=EST?c.per100.P:c.per100.low,Av=EST?c.per100.A:0,ghostTo=EST?0:c.per100.high;
 const pieces=[[0,Pv,HP],[Pv,Pv+Av,B.PAL.agent]];
 const zOf=v=>Math.floor(v)*(CU+GAP)+(v-Math.floor(v))*CU;
 let top=0;const n=Math.ceil(Math.max(Pv+Av,ghostTo,0.01));
 for(let k=0;k<n;k++){
  for(const [a,b,pal] of pieces){const lo=Math.max(a,k),hi=Math.min(b,k+1);if(hi-lo<=1e-6)continue;s+=seg(zOf(lo),(hi-lo)*CU,pal);top=Math.max(top,zOf(lo)+(hi-lo)*CU)}
  if(ghostTo>0){const lo=Math.max(Pv,k),hi=Math.min(ghostTo,k+1);if(hi-lo>1e-6){s+=ghost(zOf(lo),(hi-lo)*CU);top=Math.max(top,zOf(lo)+(hi-lo)*CU)}}
 }
 return {s,I,tx,ty,bw,top};
}
const rule=(y,seed)=>`<path d="${B.wline(56,y,W-56,y,seed,0.8)}" fill="none" stroke="${C.line}" stroke-width="1.5"/>`;

function build(){
 let s='';const X0=56,X1=W-56,MID=640;
 let y=TALL?62:50;
 s+=title(X0,y,TALL?34:28,{oneLine:true}).svg;y+=TALL?96:76;
 s+=SER(X0,y,name(c),{size:TALL?80:62,ls:'-0.01em'});
 const tag=EST?`ESTIMATE   RANK ${c.rank24} OF 24`:(ND?'RANGE   NO RANK   NO NATIONAL ADOPTION DATA':'RANGE   NO RANK');
 y+=TALL?38:30;
 s+=MONO(X0,y,tag,{size:16,fill:EST?C.ink2:C.accText,ls:2});
 if(!ND||TALL)s+=MONO(X1,y,L.basis,{size:16,fill:C.ink3,anchor:'end',ls:0});
 y+=TALL?20:14;s+=rule(y,71);

 // block A: the number (left) and the iso picture (right)
 const ay=y+(TALL?24:16);
 let ly=ay+(TALL?84:66);
 if(ND){
  s+=SER(X0,ly,'No figure',{size:TALL?76:60,fill:C.ink3});ly+=TALL?44:36;
  s+=para(X0,ly,lead(),MID-X0-40,{size:TALL?20:18,w:600}).svg;
 }else if(EST){
  s+=SER(X0,ly,S.mid,{size:TALL?104:82});ly+=TALL?44:34;
  s+=T(X0,ly,L.total,{size:TALL?22:19,w:700});ly+=TALL?32:26;
  s+=T(X0,ly,`Low ${S.low} to high ${S.high}`,{size:TALL?20:18,fill:C.ink2});ly+=TALL?30:24;
  s+=T(X0,ly,L.unit,{size:16,fill:C.ink3});
 }else{
  s+=SER(X0,ly,`${S.low} to ${S.high}`,{size:TALL?72:58});ly+=TALL?40:32;
  s+=T(X0,ly,L.total+' A range, no rank.',{size:TALL?22:19,w:700});ly+=TALL?30:24;
  const bx0=X0,bx1=MID-60,lo=Math.log10(c.eeh.low),hi=Math.log10(c.eeh.high),bxv=v=>bx0+(Math.log10(v)-lo)/(hi-lo)*(bx1-bx0);
  s+=`<rect x="${bx0}" y="${f(ly-8)}" width="${bx1-bx0}" height="16" fill="url(#hp)" stroke="${C.accText}" stroke-width="1.3"/>`;
  s+=`<line x1="${f(bxv(c.eeh.mid))}" y1="${f(ly-14)}" x2="${f(bxv(c.eeh.mid))}" y2="${f(ly+14)}" stroke="${C.ink}" stroke-width="3" stroke-linecap="round"/>`;
  ly+=TALL?36:30;
  s+=T(X0,ly,`${L.range} Tick ${S.mid}.`,{size:16,fill:C.ink2});ly+=TALL?24:21;
  s+=T(X0,ly,'Log scale. '+L.unit,{size:16,fill:C.ink3});
 }
 const u=TALL?20:15,ix=MID+150,iy=ay+(TALL?16:8);
 const pic=iso(ix,iy,u);s+=pic.s;
 const P=pic.I.P,fc=P(10.1,10.1,-0.3),tp=P(pic.tx+pic.bw,pic.ty+pic.bw*0.5,pic.top);
 s+=HAND(fc[0],fc[1]+(TALL?36:30),'100 full time workers',{size:TALL?22:19,rot:-2,anchor:'middle'});
 const aiTxt=ND?'no figure':EST?`${S.p100} AI employees`:`${S.p100lo} to ${S.p100hi}`;
 const ax=tp[0]+36,ay2=tp[1]-(TALL?26:22);
 s+=HAND(ax,ay2,aiTxt,{size:TALL?22:19,rot:-4});
 s+=B.arrow(ax+8,ay2+8,ax-2,ay2+20,tp[0]+6,tp[1]+4,{s:1.1,sw:2});
 if(!EST&&!ND)s+=HAND(ax,ay2+(TALL?28:24),'AI employees, range',{size:TALL?20:17,rot:-4});
 y=ay+(TALL?304:250);

 // block B: assisted and autonomous
 s+=rule(y,73);y+=TALL?40:32;
 s+=T(X0,y,'Assisted and autonomous',{size:TALL?24:20,w:700});
 if(!ND){
  s+=T(X1,y,EST?'Split at the base calculation':'Split at the scenario value',{size:16,fill:C.ink3,anchor:'end'});
  y+=TALL?22:16;
  const bh=TALL?30:24,bw=X1-X0,wP=bw*c.P.mid/(c.P.mid+c.A.mid);
  s+=`<rect x="${X0}" y="${y}" width="${f(wP)}" height="${bh}" fill="url(#hp)" stroke="${C.accText}" stroke-width="1.3"/><rect x="${f(X0+wP)}" y="${y}" width="${f(Math.max(3,bw-wP))}" height="${bh}" fill="${C.acc}" stroke="${C.ink}" stroke-width="1.3"/>`;
  y+=bh+(TALL?30:26);
  s+=`<rect x="${X0}" y="${y-14}" width="22" height="16" fill="url(#hp)" stroke="${C.accText}" stroke-width="1.2"/>`;
  s+=T(X0+32,y,EST?`Assisted ${S.Pmid}. People working with AI, from what they report.`:`Assisted ${S.Plo} to ${S.Phi}. People working with AI, from what they report.`,{size:TALL?19:17,w:600});y+=TALL?30:25;
  s+=`<rect x="${X0}" y="${y-14}" width="22" height="16" fill="${C.acc}" stroke="${C.ink}" stroke-width="1.2"/>`;
  s+=T(X0+32,y,`Autonomous ${S.Amid}. Agents working on their own. ${L.A}`,{size:TALL?19:17,w:600});y+=TALL?30:25;
  const al=para(X0,y,[autoLine(),claimText(8)].filter(Boolean).join(' '),X1-X0,{size:16,fill:C.ink2,lh:22});s+=al.svg;y+=al.h-4;
 }else{y+=TALL?34:28;s+=T(X0,y,'No figure. The scenario values stay in the data file and on the method page.',{size:TALL?19:17,fill:C.ink2});y+=TALL?10:6}
 y+=TALL?22:14;

 // block C: per worker and rank (left), the 2x2 (right)
 s+=rule(y,79);const cy0=y;y+=TALL?40:32;
 s+=T(X0,y,'Per 100 full time workers',{size:TALL?24:20,w:700});y+=TALL?60:48;
 if(ND){s+=SER(X0,y,'No figure',{size:TALL?52:42,fill:C.ink3});y+=TALL?36:28}
 else if(EST){
  s+=SER(X0,y,S.p100,{size:TALL?60:48});
  s+=T(X0+mw(S.p100,TALL?60:48,'Young Serif',400)+14,y,`low ${S.p100lo} to high ${S.p100hi}`,{size:18,fill:C.ink2});y+=TALL?38:30;
  if(inTie){s+=para(X0,y,`Per worker it is one of three that lead, with ${tieOthers.join(' and ')}. They are too close to put in order.`,MID-X0-30,{size:TALL?19:17,w:600,lh:TALL?26:22}).svg;y+=TALL?52:44}
  else{s+=T(X0,y,`Per worker it ranks ${c.rank24_per100} of 24 in the base calculation.`,{size:TALL?19:17,w:600});y+=TALL?26:22;
   s+=T(X0,y,`Across the 34 scenarios I ran ${moves(c.rank24_per100_span)}.`,{size:TALL?18:16,fill:C.ink2});y+=TALL?30:24}
  s+=T(X0,y,`By size it ranks ${c.rank24} of 24. Across the 34 scenarios ${moves(c.rank24_span)}.`,{size:TALL?18:16,fill:C.ink2});y+=TALL?8:6;
 }else{
  s+=SER(X0,y,`${S.p100lo} to ${S.p100hi}`,{size:TALL?52:42});y+=TALL?38:30;
  s+=T(X0,y,'Range. No rank.',{size:TALL?19:17,w:600});y+=TALL?26:22;
  s+=T(X0,y,`Tick ${S.p100}, scenario value.`,{size:TALL?18:16,fill:C.ink2});y+=TALL?8:6;
 }
 y+=TALL?30:22;
 const qp=K.qpt(c);
 const xs=v=>qp&&qp[v]!=null?(typeof qp[v]==='number'?String(Math.round(qp[v]))+'%':String(qp[v]).replace(/%?$/,'%')):null;
 const adopt=ND?'Adoption here is a regional imputation, so it carries the status no national adoption data.'
  :EST?(c.adoption_status==='official'?`${dv(c,'adoption_pct',c.a.mid*100,v=>String(Math.round(v)))}% use AI at work in an official survey. The model carries that rate to all employed people.`:`${dv(c,'adoption_pct',c.a.mid*100,v=>String(Math.round(v)))}% of employed people use AI at work (${c.adoption_status}).`)
  :`${xs('x_low_pct')||pct(c.a.low)} to ${xs('x_high_pct')||pct(c.a.high)} of employed people use AI at work (${c.adoption_status}).`;
 const ad=para(X0,y,adopt,MID-X0-30,{size:16,fill:C.ink2,lh:22});s+=ad.svg;y+=ad.h;
 const qx0=MID+70,qx1=X1-4,qy0=cy0+(TALL?44:34),qy1=qy0+(TALL?250:196);
 s+=T(qx0-60,qy0-10,'On the 2x2',{size:16,w:700,fill:C.ink3});
 s+=window.QUAD({x0:qx0,y0:qy0+8,x1:qx1,y1:qy1,mini:true,focus:c.iso3,fs:16}).svg;
 y=Math.max(y,qy1+34)+(TALL?10:4);

 // block D: what I can say
 s+=rule(y,83);y+=TALL?40:30;
 s+=T(X0,y,'What I can say',{size:TALL?24:20,w:700});
 // the scenario note prints once, on the heading row, when any listed claim holds over the 34 scenarios
 if(claimIds().some(isAll34))s+=T(X1,y,SCEN_NOTE,{size:16,fill:C.ink3,anchor:'end'});
 y+=TALL?32:26;
 // priority order: lead, claims, flag lines, claim 18, robots. On a fixed size capture the drop is strict:
 // once one line drops, every later line drops too. On the web page the card grows to fit.
 const lines=[lead(),...claimIds().map(id=>claimText(id,{noNote:true})).filter(Boolean),...flagLines(),...tailIds().map(id=>claimText(id,{noNote:true})).filter(Boolean)];
 if(c.robots&&c.robots.stock_2024!=null)lines.push(`${c.robots.stock_2024.toLocaleString('en-US')} industrial robots were in operation in 2024 (IFR, a figure we could not check at source).`);
 else if(claimText(24))lines.push(claimText(24));
 const maxY=K.CAPTURE?H-K.FOOT_H-(TALL?14:4):1e9,lh=TALL?25:21;let dropped=[];
 for(const ln of lines){const pp=para(X0+22,y,ln,X1-X0-22,{size:TALL?18:16,lh});
  if(dropped.length||y+pp.h-lh>maxY){dropped.push(ln);continue}
  s+=`<circle cx="${X0+6}" cy="${f(y-6)}" r="3.5" fill="${C.acc}"/>`+pp.svg;y+=pp.h+(TALL?6:4)}
 window.__dropped=dropped;
 const Hh=K.CAPTURE?H:Math.max(H,Math.ceil(y+K.FOOT_H+(TALL?10:4)));
 s+=footer(Hh);
 return {s,Hh};
}
ready(()=>{const r=build();mount(r.s,r.Hh);});
})();
