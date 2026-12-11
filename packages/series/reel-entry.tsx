// Vertical reel overlay (1080x1920): full-screen speaker video (base.mp4, already cut fast following a
// reel-cut-plan.mjs plan) + speaker label (AI labelled "(ఏఐ)"), Telugu captions just above the bottom-20% safe line,
// a small tag and a verse card. Captions never cover the face; AI clips are shown whole (Google's ✦ stays visible).
import React from 'react';
import {AbsoluteFill,Composition,OffthreadVideo,registerRoot,staticFile,useCurrentFrame} from 'remotion';

const NAVY='#0B1C2C',AMBER='#FFD166',INK='#FFFFFF',FONT='Nirmala UI, Segoe UI, sans-serif';
type Cap={text:string,at:number,end:number};
type Seg={panel:number,from:number,dur:number,captions:Cap[],label?:string};
type Ov={kind:'tag'|'card'|'title',text:string,sub?:string,meaning?:string,from:number,dur:number,top?:number};

const Reel=(props:any)=>{
 const f=useCurrentFrame(),segs:Seg[]=props.segments;
 const cur=segs.find((s)=>f>=s.from&&f<s.from+s.dur),local=cur?f-cur.from:0,caps=cur?.captions??[];
 const ci=caps.findIndex((c,i)=>local>=c.at&&local<Math.min(caps[i+1]?.at??Infinity,c.end+12));
 const cap=ci>=0?caps[ci]:null;
 const pop=cap?Math.min(1,(local-cap.at)/4):1;
 return <AbsoluteFill style={{background:NAVY}}>
  <OffthreadVideo src={staticFile(props.base)} style={{width:1080,height:1920}}/>
  {cur&&<div style={{position:'absolute',left:40,top:150,fontFamily:FONT,fontWeight:800,fontSize:46,color:NAVY,
   background:props.colors?.[cur.panel]??AMBER,borderRadius:14,padding:'4px 20px'}}>{cur.label??props.labels?.[cur.panel]??''}</div>}
  {((props.overlays??[]) as Ov[]).filter((o)=>f>=o.from&&f<o.from+o.dur).map((o,k)=>o.kind==='title'
   ?<div key={k} style={{position:'absolute',left:50,width:980,top:o.top??1000,fontFamily:FONT,textAlign:'center',fontWeight:800,fontSize:52,lineHeight:1.32,
     color:INK,background:'rgba(11,28,44,0.85)',border:`3px solid ${AMBER}`,borderRadius:20,padding:'16px 24px'}}>{o.text}</div>
   :o.kind==='tag'
   ?<div key={k} style={{position:'absolute',right:40,top:156,fontFamily:FONT,fontWeight:700,fontSize:34,color:NAVY,background:AMBER,borderRadius:12,padding:'6px 16px'}}>{o.text}</div>
   :<div key={k} style={{position:'absolute',left:50,width:980,top:o.top??930,fontFamily:FONT,textAlign:'center',background:'rgba(11,28,44,0.88)',border:`3px solid ${AMBER}`,borderRadius:20,padding:'20px 26px'}}>
     <div style={{fontWeight:800,fontSize:46,color:AMBER,lineHeight:1.35}}>{o.text}</div>
     {o.meaning&&<div style={{marginTop:10,fontWeight:600,fontSize:38,color:INK,lineHeight:1.35}}>{o.meaning}</div>}
     {o.sub&&<div style={{marginTop:10,fontWeight:600,fontSize:30,color:'#9fb4c8'}}>{o.sub}</div>}</div>)}
  {cap&&<div style={{position:'absolute',left:50,width:980,bottom:1920*0.21,textAlign:'center',fontFamily:FONT,fontWeight:800,
   fontSize:62,lineHeight:1.3,color:INK,textShadow:'0 0 10px #000,0 4px 14px #000,0 0 4px #000',transform:`scale(${0.92+0.08*pop})`}}>{cap.text}</div>}
 </AbsoluteFill>;};

const Root=()=> <Composition id="Reel" component={Reel} width={1080} height={1920} fps={30} durationInFrames={30}
 defaultProps={{duration:30,segments:[],labels:[],colors:[],base:'base.mp4'}}
 calculateMetadata={({props}:any)=>({durationInFrames:props.duration})}/>;
registerRoot(Root);
