// 360 LIFE AI co-host ("Bapi vs AI Bapi"): the screen split exactly in half. Left: the host video (centred on
// hostCenterX). Right: the AI co-host clip, fitted whole (never cropped, so any provider watermark stays visible)
// over a blurred copy of itself, with its label, captions and an optional Telugu meaning line (a translation,
// marked "అర్థం:", never presented as what was spoken). While a segment with audio plays, its voice is heard and
// the host track is muted; otherwise the host's own audio plays. Caption times are frames relative to the segment.
// Without host footage (base: null, e.g. a text-chat test), the left half shows the host's questions as Telugu
// cards (questions: [{text, from, dur, kicker?}]). Validate props with cohost-props.mjs before rendering.
// Episode turns: baseStartFrom starts the host clip at that frame (a different stretch of the
// listening clip per turn); hostGrade applies the episode's own CinematicGrade to the host half so it matches the
// graded episode around the turn.
import React from 'react';
import {AbsoluteFill,Composition,Img,OffthreadVideo,Sequence,registerRoot,staticFile,useCurrentFrame,useVideoConfig} from 'remotion';
// telugu-creator-toolkit: the private editor's CinematicGrade is not included. hostGrade is still validated by
// cohost-props.mjs, but this template renders the host half ungraded.
const CinematicGrade=({children}:{children:React.ReactNode})=><>{children}</>;

const NAVY='#0B1C2C',AMBER='#FFD166',INK='#FFFFFF',TEAL='#4FD1C5';
const FONT='Nirmala UI, Segoe UI, sans-serif';
type Cap={text:string,meaning?:string,at:number,end:number};
type Seg={clip:string,from:number,dur:number,audio:boolean,captions:Cap[]};
const inSeg=(f:number,s:Seg)=>f>=s.from&&f<s.from+s.dur;
const Badge=({text,bg,fg,dot,on,f}:any)=><div style={{display:'flex',alignItems:'center',gap:12,fontFamily:FONT,fontWeight:700,fontSize:44,color:INK}}>
 <span style={{width:22,height:22,borderRadius:'50%',background:on?dot:'#7f93a8',boxShadow:on?`0 0 ${12+8*Math.sin(f/4)}px ${dot}`:'none'}}/>
 <span style={{background:bg,color:fg,borderRadius:10,padding:'2px 16px'}}>{text}</span></div>;

// Captions under the AI clip (all layouts): Telugu line + optional meaning line.
const CapBlock=({cap,w}:{cap:Cap,w:number})=><div style={{textAlign:'center',fontFamily:FONT,textShadow:'0 2px 8px #000c'}}>
 <div style={{fontWeight:700,color:INK,lineHeight:1.3,fontSize:Math.max(42,Math.min(58,w*1.6/Math.max(10,cap.text.length)))}}>{cap.text}</div>
 {cap.meaning&&<div style={{marginTop:14,fontWeight:600,color:AMBER,lineHeight:1.3,fontSize:Math.max(32,Math.min(40,w*1.4/Math.max(10,cap.meaning.length+6)))}}>అర్థం: {cap.meaning}</div>}
</div>;

// layout "full" (owner, 1 Nov 2026): AI Bapi alone on the whole screen; the clip fitted whole, label and captions over it.
// layout "call": AI Bapi in a video-call window (header with name and call timer, decorative call buttons) and Bapi
// as a small "camera off" tile with his photo (hostPhoto, a still from the episode); no listening clip needed.
const Solo=(props:any)=>{
 const f=useCurrentFrame(),{width,height}=useVideoConfig(),segs:Seg[]=props.segments,call=props.layout==='call';
 const cur=segs.find((s)=>inSeg(f,s)),local=cur?f-cur.from:0,caps=cur?.captions??[];
 const ci=caps.findIndex((c,i)=>local>=c.at&&local<Math.min(caps[i+1]?.at??Infinity,c.end+15));
 const cap=ci>=0?caps[ci]:null,aiTalking=!!(cur?.audio&&ci>=0);
 const W=call?width*0.68:width,H=W*9/16,L=(width-W)/2,T=call?height*0.07:0;
 const secs=Math.floor(local/30),timer=`${String(Math.floor(secs/60)).padStart(2,'0')}:${String(secs%60).padStart(2,'0')}`;
 const Btn=({c,children}:any)=><div style={{width:84,height:84,borderRadius:'50%',background:c,display:'flex',alignItems:'center',justifyContent:'center',boxShadow:'0 4px 14px #0008'}}>{children}</div>;
 return <AbsoluteFill style={{background:call?`radial-gradient(circle at 50% 40%,#16314a,${NAVY} 70%)`:'black'}}>
  {segs.map((s,i)=><Sequence key={i} from={s.from} durationInFrames={s.dur} layout="none">
   {!call&&<OffthreadVideo src={staticFile(s.clip)} muted style={{position:'absolute',inset:0,width,height,objectFit:'cover',filter:'blur(28px) brightness(0.5)'}}/>}
   <div style={{position:'absolute',left:L,top:T,width:W,height:H,overflow:'hidden',borderRadius:call?22:0,
     border:call?`3px solid ${aiTalking?TEAL:'rgba(255,255,255,0.18)'}`:'none',boxShadow:call?(aiTalking?`0 0 ${18+8*Math.sin(f/4)}px ${TEAL}`:'0 10px 30px #000a'):'none'}}>
    <OffthreadVideo src={staticFile(s.clip)} muted={!s.audio} style={{width:'100%',height:'100%',objectFit:'contain'}}/>
   </div>
  </Sequence>)}
  {call?<>
   <div style={{position:'absolute',left:L+24,top:T+20,display:'flex',alignItems:'center',gap:14,background:'#0009',borderRadius:12,padding:'6px 18px',fontFamily:FONT,fontWeight:700,fontSize:38,color:INK}}>
    <span style={{width:18,height:18,borderRadius:'50%',background:'#e5484d'}}/>{props.label??'ఏఐ బాపి'}<span style={{color:'#b8c7d6',fontWeight:600,fontSize:32}}>{timer}</span></div>
   {props.hostPhoto&&<div style={{position:'absolute',right:width*0.012,top:T+H-260,width:300,height:250,borderRadius:16,background:'#1d3247',border:'2px solid rgba(255,255,255,0.25)',display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:10,boxShadow:'0 8px 24px #000a'}}>
    <Img src={staticFile(props.hostPhoto)} style={{width:140,height:140,borderRadius:'50%',objectFit:'cover',border:`3px solid ${TEAL}`}}/>
    <div style={{fontFamily:FONT,fontWeight:700,fontSize:32,color:INK}}>{props.hostLabel??'బాపి'}</div></div>}
   {cap?<div style={{position:'absolute',left:L,width:W,top:T+H+18}}><CapBlock cap={cap} w={W*0.6}/></div>
    :<div style={{position:'absolute',left:0,width,top:T+H+40,display:'flex',justifyContent:'center',gap:40}}>
     <Btn c="#2c4560"><svg width="40" height="40" viewBox="0 0 24 24" fill={INK}><path d="M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.9V21h2v-2.1a7 7 0 0 0 6-6.9z"/></svg></Btn>
     <Btn c="#2c4560"><svg width="40" height="40" viewBox="0 0 24 24" fill={INK}><path d="M17 10.5V7a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-3.5l4 4v-11z"/></svg></Btn>
     <Btn c="#e5484d"><svg width="44" height="44" viewBox="0 0 24 24" fill={INK}><path d="M12 9c-1.6 0-3.15.25-4.6.72v3.1c0 .39-.23.74-.56.9-.98.49-1.87 1.12-2.66 1.85a1 1 0 0 1-1.41-.02L.29 13.08a1 1 0 0 1 0-1.41C3.34 8.78 7.46 7 12 7s8.66 1.78 11.71 4.67a1 1 0 0 1 0 1.41l-2.48 2.48a1 1 0 0 1-1.41.02 11.3 11.3 0 0 0-2.66-1.85 1 1 0 0 1-.56-.9v-3.1C15.15 9.25 13.6 9 12 9z"/></svg></Btn>
    </div>}
  </>:<>
   <div style={{position:'absolute',left:36,top:30}}><Badge text={props.label??'ఏఐ బాపి'} bg={AMBER} fg={NAVY} dot={TEAL} on={aiTalking} f={f}/></div>
   {cap&&<div style={{position:'absolute',left:width*0.12,width:width*0.76,bottom:height*0.07,background:'#000a',borderRadius:14,padding:'14px 24px'}}><CapBlock cap={cap} w={width*0.6}/></div>}
  </>}
 </AbsoluteFill>;};

const CoHost=(props:any)=>{
 if(props.layout==='full'||props.layout==='call')return <Solo {...props}/>;
 const f=useCurrentFrame(),{width,height}=useVideoConfig(),segs:Seg[]=props.segments,half=width/2;
 const cur=segs.find((s)=>inSeg(f,s)),local=cur?f-cur.from:0,caps=cur?.captions??[];
 const ci=caps.findIndex((c,i)=>local>=c.at&&local<Math.min(caps[i+1]?.at??Infinity,c.end+15));
 const aiTalking=!!(cur?.audio&&ci>=0);
 const hostX=Math.max(0,Math.min(width-half,(props.hostCenterX??0.5)*width-half/2));
 const vw=half*0.92,vh=vw*9/16,vtop=height*0.15;
 const cap=ci>=0?caps[ci]:null;
 return <AbsoluteFill style={{backgroundColor:'black'}}>
  {/* left half: host */}
  <div style={{position:'absolute',left:0,top:0,width:half,height,overflow:'hidden',background:`linear-gradient(160deg,#10263a,${NAVY})`}}>
   {props.base?(()=>{const v=<OffthreadVideo src={staticFile(props.base)} startFrom={props.baseStartFrom??0} volume={(k:number)=>segs.some((s)=>s.audio&&inSeg(k,s))?0:1}
    style={{position:'absolute',left:-hostX,top:0,width,height}}/>;return props.hostGrade?<CinematicGrade>{v}</CinematicGrade>:v;})()
   :(props.questions??[]).filter((q:any)=>f>=q.from&&f<q.from+q.dur).map((q:any,i:number)=>
    // no host footage (text-chat test): the host's question as a Telugu card
    <div key={i} style={{position:'absolute',left:half*0.08,top:height*0.25,width:half*0.84,fontFamily:FONT,color:INK,opacity:Math.min(1,(f-q.from)/10)}}>
     <div style={{fontSize:34,color:TEAL,fontWeight:700,marginBottom:22}}>{q.kicker??'ప్రశ్న'}</div>
     <div style={{fontSize:Math.max(46,Math.min(64,1500/Math.max(10,q.text.length))),fontWeight:700,lineHeight:1.35}}>{q.text}</div>
    </div>)}
   <div style={{position:'absolute',left:28,top:24}}><Badge text={props.hostLabel??'బాపి'} bg={TEAL} fg={NAVY} dot={TEAL} on={!aiTalking&&!!cur} f={f}/></div>
  </div>
  {/* right half: AI co-host */}
  <div style={{position:'absolute',left:half,top:0,width:half,height,overflow:'hidden',background:NAVY}}>
   {segs.map((s,i)=><Sequence key={i} from={s.from} durationInFrames={s.dur} layout="none">
    <OffthreadVideo src={staticFile(s.clip)} muted style={{position:'absolute',left:-half*0.5,top:-height*0.1,width:half*2,height:height*1.2,objectFit:'cover',filter:'blur(28px) brightness(0.55)'}}/>
    <div style={{position:'absolute',left:(half-vw)/2,top:vtop,width:vw,height:vh,borderRadius:14,overflow:'hidden',boxShadow:'0 8px 24px #000a',border:'1px solid rgba(255,255,255,0.18)'}}>
     <OffthreadVideo src={staticFile(s.clip)} muted={!s.audio} style={{width:'100%',height:'100%',objectFit:'contain'}}/>
    </div>
   </Sequence>)}
   <div style={{position:'absolute',left:28,top:24}}><Badge text={props.label??'ఏఐ బాపి'} bg={AMBER} fg={NAVY} dot={TEAL} on={aiTalking} f={f}/></div>
   {cap&&<div style={{position:'absolute',left:(half-vw)/2,width:vw,top:vtop+vh+height*0.04,textAlign:'center',fontFamily:FONT,textShadow:'0 2px 8px #000c'}}>
    <div style={{fontWeight:700,color:INK,lineHeight:1.3,fontSize:Math.max(42,Math.min(54,vw*1.6/Math.max(10,cap.text.length)))}}>{cap.text}</div>
    {cap.meaning&&<div style={{marginTop:14,fontWeight:600,color:AMBER,lineHeight:1.3,fontSize:Math.max(32,Math.min(38,vw*1.4/Math.max(10,cap.meaning.length+6)))}}>అర్థం: {cap.meaning}</div>}
   </div>}
  </div>
  <div style={{position:'absolute',left:half-2,top:0,width:4,height,background:`linear-gradient(${TEAL},${AMBER})`,boxShadow:`0 0 18px ${TEAL}`}}/>
 </AbsoluteFill>;};

const Root=()=> <Composition id="CoHost" component={CoHost} width={1920} height={1080} fps={30} durationInFrames={30}
 defaultProps={{base:'base.mp4',width:1920,height:1080,duration:30,label:'ఏఐ బాపి',hostLabel:'బాపి',hostCenterX:0.5,segments:[]}}
 calculateMetadata={({props}:any)=>({durationInFrames:props.duration,width:props.width,height:props.height})}/>;
registerRoot(Root);
