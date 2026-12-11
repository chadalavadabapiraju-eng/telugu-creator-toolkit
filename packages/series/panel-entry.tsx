// Three-person panel (used for the 360 LIFE 100-days series): the host + two AI characters (e.g. an anime one and a
// realistic one), each labelled as AI on screen. Layouts: three columns, host in the middle, or debate.
// - kind "host": the host's recording, cropped (never stretched) to the column around centerX.
// - kind "clip": an AI clip fitted whole (never cropped, so Google's watermark stays) over a blurred copy of itself.
// - kind "placeholder": a column waiting for its Flow clip.
// segments: [{panel, clip?, from, dur, audio, captions:[{text, meaning?, at, end}]}] (caption frames from the segment start).
// While a segment with audio plays, that clip's voice is heard and the host track is muted. The speaking column glows.
import React from 'react';
import {AbsoluteFill,Composition,Img,Loop,OffthreadVideo,Sequence,registerRoot,staticFile,useCurrentFrame,useVideoConfig} from 'remotion';

const NAVY='#0B1C2C',AMBER='#FFD166',INK='#FFFFFF',TEAL='#4FD1C5';
const FONT='Nirmala UI, Segoe UI, sans-serif';
type Cap={text:string,meaning?:string,at:number,end:number};
type Seg={panel:number,clip?:string,from:number,dur:number,audio:boolean,captions:Cap[],label?:string};
type Panel={kind:'host'|'clip'|'placeholder',label:string,color:string,base?:string,centerX?:number,note?:string,
 idle?:{src:string,image?:boolean}};
// overlays: title strip, small tag on the host panel, or a verse card on the host panel.
type Ov={kind:'title'|'tag'|'card'|'broll',fromYear?:number,text:string,sub?:string,meaning?:string,scene?:string,labels?:string[],from:number,dur:number};
// B-roll: a code-drawn scene covering the host panel while the host's voice and captions continue.
const pop=(l:number,at:number)=>Math.max(0,Math.min(1,(l-at)/8));
const Broll=({o,f,W,H}:{o:Ov,f:number,W:number,H:number})=>{const l=f-o.from,fade=Math.min(1,l/8,(o.dur-l)/8);
 const T=(x:number,y:number,txt:string,size:number,col=INK,op=1)=><text x={x} y={y} textAnchor="middle" fontFamily={FONT} fontWeight={800} fontSize={size} fill={col} opacity={op} stroke="#0B1C2C" strokeWidth={size/9} paintOrder="stroke">{txt}</text>;
 const lab=o.labels??[];let body:React.ReactNode=null;
 if(o.scene==='notebook'){body=<g><rect x={W*0.12} y={H*0.1} width={W*0.76} height={H*0.68} rx={14} fill="#FFF8E1" stroke="#C9A96E" strokeWidth={6}/>
  {[0,1,2,3,4,5,6,7].map(i=><line key={i} x1={W*0.16} x2={W*0.84} y1={H*(0.2+i*0.07)} y2={H*(0.2+i*0.07)} stroke="#B8D4E8" strokeWidth={3}/>)}
  <line x1={W*0.22} x2={W*0.22} y1={H*0.1} y2={H*0.78} stroke="#E57373" strokeWidth={4}/>
  {[0,1,2,3].map(i=><g key={i} opacity={pop(l,8+i*14)}>{T(W*0.5,H*(0.19+i*0.14),`${lab[0]??''}: ●●●●●`,40,'#37474F')}{T(W*0.5,H*(0.26+i*0.14),`${lab[1]??''}: ●●●●●`,40,'#37474F')}</g>)}
  <g opacity={pop(l,o.dur*0.55)} transform={`rotate(-10 ${W/2} ${H*0.5})`}><rect x={W*0.2} y={H*0.4} width={W*0.6} height={H*0.17} rx={16} fill="none" stroke="#E53935" strokeWidth={10}/>{T(W*0.5,H*0.52,o.text,84,'#E53935')}</g></g>;}
 if(o.scene==='years'){ // counts up from o.fromYear (default 2016) for 10 years
 const yr=Math.min(10,Math.floor(l/(o.dur*0.75)*10));body=<g>
  <rect x={W*0.25} y={H*0.14} width={W*0.5} height={H*0.46} rx={20} fill="#FFFFFF" stroke="#90A4AE" strokeWidth={6}/>
  <rect x={W*0.25} y={H*0.14} width={W*0.5} height={H*0.12} rx={20} fill="#E53935"/>
  {[0.35,0.5,0.65].map((x,i)=><rect key={i} x={W*x-8} y={H*0.11} width={16} height={H*0.06} rx={8} fill="#546E7A"/>)}
  <text x={W/2} y={H*0.5} textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={150} fill="#263238">{(o.fromYear??2016)+yr}</text>
  {T(W/2,H*0.74,o.text,72,AMBER)}
  {T(W/2,H*0.84,`+${yr}`,52,INK,0.8)}</g>;}
 if(o.scene==='hunt'){const icon=(i:number,x:number)=>{const op=pop(l,i*o.dur*0.2),cy=H*0.42;return <g key={i} opacity={op} transform={`translate(${x} ${cy}) scale(${0.6+0.4*op})`}>
   {i===0&&<g><rect x={-70} y={-80} width={140} height={150} rx={18} fill="#B0BEC5" stroke="#78909C" strokeWidth={6}/><rect x={-80} y={-100} width={160} height={30} rx={10} fill="#90A4AE"/></g>}
   {i===1&&<g><path d="M-75 70 V-20 Q0 -110 75 -20 V70 Z" fill="#FFB74D" stroke="#E65100" strokeWidth={6}/><circle cx={0} cy={25} r={16} fill="#FFEB3B"/><path d="M0 0 q-10 -18 0 -34 q10 16 0 34" fill="#FF7043"/></g>}
   {i===2&&<g><rect x={-95} y={-10} width={190} height={60} rx={16} fill="#81D4FA" stroke="#0277BD" strokeWidth={6}/><rect x={-85} y={-35} width={70} height={30} rx={12} fill="#FFFFFF" stroke="#0277BD" strokeWidth={4}/></g>}
   {T(0,-120,'?',90,AMBER)}{T(0,130,lab[i]??'',30)}</g>;};
  const mx=W*(0.2+0.6*((l/o.dur*2)%1));body=<g>{[0,1,2].map(i=>icon(i,W*(0.2+i*0.3)))}
   <g transform={`translate(${mx} ${H*0.66})`}><circle r={40} fill="none" stroke={INK} strokeWidth={10}/><line x1={28} y1={28} x2={70} y2={70} stroke={INK} strokeWidth={14} strokeLinecap="round"/></g>
   {T(W/2,H*0.16,lab[3]??'',64,AMBER)}{T(W/2,H*0.86,o.text,60)}</g>;}
 if(o.scene==='share'){body=<g><rect x={W*0.3} y={H*0.06} width={W*0.4} height={H*0.8} rx={36} fill="#111" stroke="#455A64" strokeWidth={8}/>
  <rect x={W*0.32} y={H*0.1} width={W*0.36} height={H*0.72} rx={18} fill="#ECE5DD"/>
  <rect x={W*0.32} y={H*0.1} width={W*0.36} height={H*0.09} rx={18} fill="#00897B"/>{T(W/2,H*0.165,o.text,34)}
  {[0,1,2].map(i=><g key={i} opacity={pop(l,10+i*25)}><rect x={W*(i%2?0.36:0.42)} y={H*(0.24+i*0.17)} width={W*0.22} height={H*0.12} rx={14} fill={i%2?'#FFFFFF':'#DCF8C6'}/>
   <polygon points={`${W*(i%2?0.44:0.5)},${H*(0.27+i*0.17)} ${W*(i%2?0.44:0.5)},${H*(0.33+i*0.17)} ${W*(i%2?0.49:0.55)},${H*(0.30+i*0.17)}`} fill="#E53935"/></g>)}
  {T(W*0.8,H*0.5,'➜',90,AMBER,pop(l,20))}</g>;}
 return <div style={{position:'absolute',inset:0,opacity:fade,background:`radial-gradient(circle at 50% 40%,#1f4466,${NAVY} 80%)`}}>
  <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>{body}</svg></div>;};
const inSeg=(f:number,s:Seg)=>f>=s.from&&f<s.from+s.dur;
// layouts: columns, host-middle, debate (the host moderates on top).
type R={x:number,y:number,w:number,h:number};
const rectsFor=(layout:string,width:number,height:number):R[]=>{const G=18,B=height*0.78;
 if(layout==='host-middle'){const sw=520,mw=width-4*G-2*sw;return[{x:G+sw+G,y:G,w:mw,h:B-G},{x:G,y:G+60,w:sw,h:B-G-120},{x:width-G-sw,y:G+60,w:sw,h:B-G-120}];}
 if(layout==='debate'){const aw=740,cw=width-4*G-2*aw;return[{x:G+aw+G,y:G,w:cw,h:500},{x:G,y:G,w:aw,h:B-G},{x:width-G-aw,y:G,w:aw,h:B-G}];}
 const W=(width-G*4)/3;return[0,1,2].map((i)=>({x:G+i*(W+G),y:G,w:W,h:B-G}));};

const Panel3=(props:any)=>{
 const f=useCurrentFrame(),{width,height}=useVideoConfig(),panels:Panel[]=props.panels,segs:Seg[]=props.segments;
 const RS=rectsFor(props.layout??'columns',width,height),BAND=height*0.78;
 const cur=segs.find((s)=>inSeg(f,s)),local=cur?f-cur.from:0,caps=cur?.captions??[];
 const ci=caps.findIndex((c,i)=>local>=c.at&&local<Math.min(caps[i+1]?.at??Infinity,c.end+15));
 const cap=ci>=0?caps[ci]:null;
 const speaking=cur?.audio?cur.panel:(props.hostSpeaking?0:-1);
 const muteHost=(k:number)=>segs.some((s)=>s.audio&&inSeg(k,s))?0:1;
 return <AbsoluteFill style={{background:`radial-gradient(circle at 50% 30%,#16314a,${NAVY} 75%)`}}>
  {panels.map((p,i)=>{const {x:L,y:TOP,w:W,h:H}=RS[i],on=speaking===i;
   return <div key={i} style={{position:'absolute',left:L,top:TOP,width:W,height:H,borderRadius:18,overflow:'hidden',background:'#10263a',
     border:`3px solid ${on?p.color:'rgba(255,255,255,0.16)'}`,boxShadow:on?`0 0 ${20+8*Math.sin(f/4)}px ${p.color}`:'0 8px 24px #000a'}}>
    {p.kind==='host'&&p.base&&(()=>{const scale=H/height,vw=width*scale,x=Math.max(W-vw,Math.min(0,W/2-(p.centerX??0.5)*vw));
     return <OffthreadVideo src={staticFile(p.base)} volume={muteHost} style={{position:'absolute',left:x,top:0,width:vw,height:H}}/>;})()}
    {p.kind==='clip'&&p.idle&&!segs.some((s)=>s.panel===i&&s.clip&&inSeg(f,s))&&(p.idle.image
     ?<Img src={staticFile(p.idle.src)} style={{position:'absolute',left:0,top:0,width:W,height:H,objectFit:'contain'}}/>
     :<Loop durationInFrames={props.idleLoopFrames??230}><OffthreadVideo src={staticFile(p.idle.src)} muted style={{position:'absolute',left:0,top:0,width:W,height:H,objectFit:'contain'}}/></Loop>)}
    {p.kind==='clip'&&segs.filter((s)=>s.panel===i&&s.clip).map((s,k)=><Sequence key={k} from={s.from} durationInFrames={s.dur} layout="none">
     <OffthreadVideo src={staticFile(s.clip!)} muted style={{position:'absolute',left:-W*0.6,top:0,width:W*2.2,height:H,objectFit:'cover',filter:'blur(26px) brightness(0.5)'}}/>
     <OffthreadVideo src={staticFile(s.clip!)} muted={!s.audio} style={{position:'absolute',left:0,top:0,width:W,height:H,objectFit:'contain'}}/>
    </Sequence>)}
    {p.kind==='placeholder'&&<div style={{position:'absolute',inset:0,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:26}}>
     <svg width="220" height="260" viewBox="0 0 220 260"><circle cx="110" cy="80" r="62" fill="#2a4560"/><path d="M10 260c0-70 45-115 100-115s100 45 100 115z" fill="#2a4560"/><path d="M84 150l26 60 26-60" fill="none" stroke="#3f6080" strokeWidth="10"/></svg>
     <div style={{fontFamily:FONT,fontWeight:700,fontSize:34,color:'#9fb4c8'}}>{p.note}</div></div>}
    {p.kind==='host'&&((props.overlays??[]) as Ov[]).filter((o)=>o.kind==='broll'&&f>=o.from&&f<o.from+o.dur).map((o,k)=><Broll key={k} o={o} f={f} W={W} H={H}/>)}
    <div style={{position:'absolute',left:18,top:16,fontFamily:FONT,fontWeight:700,fontSize:36,background:p.color,color:NAVY,borderRadius:10,padding:'2px 14px'}}>{segs.find((s)=>s.panel===i&&s.label&&inSeg(f,s))?.label??p.label}</div>
   </div>;})}
  {props.layout==='debate'&&<div style={{position:'absolute',left:RS[0].x,width:RS[0].w,top:RS[0].y+RS[0].h+90,textAlign:'center',fontFamily:FONT,fontWeight:800,fontSize:96,color:AMBER,textShadow:'0 4px 18px #000c'}}>వర్సెస్</div>}
  {((props.overlays??[]) as Ov[]).filter((o)=>f>=o.from&&f<o.from+o.dur).map((o,k)=>{const h=RS[0];if(o.kind==='broll')return null;
   if(o.kind==='title')return <div key={k} style={{position:'absolute',left:h.x+20,width:h.w-40,top:h.y+70,textAlign:'center',fontFamily:FONT,fontWeight:800,fontSize:40,lineHeight:1.35,color:INK,background:'rgba(11,28,44,0.82)',border:`2px solid ${AMBER}`,borderRadius:14,padding:'12px 18px'}}>{o.text}</div>;
   if(o.kind==='tag')return <div key={k} style={{position:'absolute',right:width-(h.x+h.w)+16,top:h.y+16,fontFamily:FONT,fontWeight:700,fontSize:28,color:NAVY,background:AMBER,borderRadius:10,padding:'4px 14px'}}>{o.text}</div>;
   return <div key={k} style={{position:'absolute',left:h.x+30,width:h.w-60,top:h.y+h.h-260,fontFamily:FONT,textAlign:'center',background:'rgba(11,28,44,0.88)',border:`2px solid ${AMBER}`,borderRadius:16,padding:'14px 20px'}}>
    <div style={{fontWeight:800,fontSize:38,color:AMBER}}>{o.text}</div>
    {o.meaning&&<div style={{marginTop:8,fontWeight:600,fontSize:30,color:INK}}>{o.meaning}</div>}
    {o.sub&&<div style={{marginTop:8,fontWeight:600,fontSize:24,color:'#9fb4c8'}}>{o.sub}</div>}</div>;})}
  {cap&&cur&&<div style={{position:'absolute',left:width*0.06,width:width*0.88,top:BAND+22,textAlign:'center',fontFamily:FONT,textShadow:'0 2px 8px #000c'}}>
   <div style={{fontWeight:700,fontSize:52,lineHeight:1.3,color:INK}}><span style={{color:panels[cur.panel]?.color??AMBER}}>{cur.label??panels[cur.panel]?.label??''}: </span>{cap.text}</div>
   {cap.meaning&&<div style={{marginTop:10,fontWeight:600,fontSize:38,color:AMBER}}>అర్థం: {cap.meaning}</div>}
  </div>}
 </AbsoluteFill>;};

const Root=()=> <Composition id="Panel3" component={Panel3} width={1920} height={1080} fps={30} durationInFrames={30}
 defaultProps={{duration:30,panels:[],segments:[]}}
 calculateMetadata={({props}:any)=>({durationInFrames:props.duration})}/>;
registerRoot(Root);
