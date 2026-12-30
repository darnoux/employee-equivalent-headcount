// The 2x2 card. Reads window.EEH only. Section 6 of method O-1.2.0.
(function(){
const {B,C,D,L,W,H,T,SER,MONO,HAND,mw,title,para,footer,mount,ready,f}=window.K;
const TALL=H===1500;
function build(){
 let s='';const X0=56,X1=W-56;
 let y=TALL?56:0;
 if(TALL)s+=MONO(X0,y,'FIGURE 3   ADOPTION AND AGENTS, ALL 36 ECONOMIES',{size:16,fill:C.ink3,ls:2});
 y+=62;
 const tt=title(X0,y,TALL?54:42,{});s+=tt.svg;y+=tt.h+(TALL?20:10);
 const sub=para(X0,y,'The horizontal axis shows AI use at work. The vertical axis shows modelled agent work. The dashed lines mark the medians of the 24 estimated economies.',X1-X0,{size:TALL?19:17,fill:C.ink2,lh:TALL?26:22});s+=sub.svg;y+=sub.h;
 s+=MONO(X0,y+(TALL?4:0),L.basis,{size:16,fill:C.ink3,ls:0});y+=TALL?30:18;
 const px0=X0+116,px1=X1-8,py0=y,py1=TALL?1210:938;
 const q=window.QUAD({x0:px0,y0:py0,x1:px1,y1:py1,fs:TALL?17:16});s+=q.svg;window.__miss=q.missing;
 // legend
 let ly=py1+(TALL?100:90),lx=X0;
 const item=(draw,txt)=>{s+=draw(lx,ly-6);lx+=26;s+=T(lx,ly,txt,{size:16,fill:C.ink2});lx+=mw(txt,16)+30};
 item((x,y)=>`<circle cx="${x+8}" cy="${y}" r="7" fill="${C.acc}" stroke="${C.ink}" stroke-width="1.5"/>`,'Estimate. Its side holds under the band and key runs');
 item((x,y)=>`<circle cx="${x+8}" cy="${y}" r="7" fill="${C.paper}" stroke="${C.ink}" stroke-width="2"/><circle cx="${x+8}" cy="${y}" r="2.7" fill="${C.acc}"/>`,'Estimate that changes side in some band or key run');
 ly+=TALL?28:24;lx=X0;
 item((x,y)=>`<line x1="${x-4}" y1="${y}" x2="${x+20}" y2="${y}" stroke="${C.accText}" stroke-width="1.6" opacity=".6"/><circle cx="${x+8}" cy="${y}" r="7" fill="${C.paper}" stroke="${C.accText}" stroke-width="2" stroke-dasharray="3 2.5"/>`,'Range economy. Bars show its range on each axis');
 ly+=TALL?28:24;lx=X0;
 s+=T(lx,ly,'The number beside each name is assisted AI employees per 100 full time workers. For range economies it is a scenario value.',{size:16,fill:C.ink2});
 ly+=TALL?24:22;
 s+=T(lx,ly,'Agent work. '+L.A,{size:16,fill:C.ink3});
 s+=footer(H);
 return s;
}
ready(()=>mount(build()));
})();
