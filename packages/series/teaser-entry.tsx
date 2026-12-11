// Long-video cold-open teaser: reel hook + 4-5 shock moments, black beats, news flashes,
// then the full video starts. items play back to back:
//  {kind:'host', src, dur, caption}            host full frame, slow push-in
//  {kind:'clip', src, dur, caption, label}     AI clip fitted whole (✦ watermark kept) over a blurred copy, label on top
//  {kind:'news', text, sub, dur}               headline flash (verified facts only); optional whoosh sound
// props: {items, whoosh?: file in your public folder (none if absent), badge?: badge text on news flashes,
//  default "నిజం" ("fact"): the badge asserts the headline was verified, so use verified facts only}
//  {kind:'blank', dur}                         black, silent
import React from 'react';
import {AbsoluteFill,Audio,Composition,OffthreadVideo,Sequence,registerRoot,staticFile,useCurrentFrame} from 'remotion';
const FONT='Nirmala UI, Segoe UI, sans-serif',AMBER='#FFD166',RED='#E53935';
type It={kind:'host'|'clip'|'news'|'blank',src?:string,dur:number,caption?:string,label?:string,text?:string,sub?:string};
const Cap=({t}:{t?:string})=>t?<div style={{position:'absolute',left:120,right:120,bottom:70,textAlign:'center',fontFamily:FONT,fontWeight:800,fontSize:60,lineHeight:1.3,color:'#fff',textShadow:'0 3px 12px #000,0 0 4px #000'}}>{t}</div>:null;
const Item=({it,whoosh,badge}:{it:It,whoosh?:string,badge:string})=>{const f=useCurrentFrame();
 if(it.kind==='blank')return <AbsoluteFill style={{background:'#000'}}/>;
 if(it.kind==='host')return <AbsoluteFill style={{background:'#000',overflow:'hidden'}}>
  <OffthreadVideo src={staticFile(it.src!)} style={{width:'100%',height:'100%',transform:`scale(${1.04+0.06*f/it.dur})`,filter:'contrast(1.08) saturate(0.85)'}}/>
  <AbsoluteFill style={{boxShadow:'inset 0 0 220px #000'}}/><Cap t={it.caption}/></AbsoluteFill>;
 if(it.kind==='clip')return <AbsoluteFill style={{background:'#000'}}>
  <OffthreadVideo src={staticFile(it.src!)} muted style={{position:'absolute',inset:0,width:'100%',height:'100%',objectFit:'cover',filter:'blur(30px) brightness(0.45)'}}/>
  <OffthreadVideo src={staticFile(it.src!)} style={{position:'absolute',inset:0,width:'100%',height:'100%',objectFit:'contain'}}/>
  <div style={{position:'absolute',top:28,left:0,right:0,textAlign:'center'}}><span style={{fontFamily:FONT,fontWeight:700,fontSize:40,background:'#4FD1C5',color:'#0B1C2C',borderRadius:10,padding:'2px 16px'}}>{it.label}</span></div>
  <Cap t={it.caption}/></AbsoluteFill>;
 const s=Math.min(1,f/5);return <AbsoluteFill style={{background:'#000',alignItems:'center',justifyContent:'center'}}>
  {whoosh&&<Audio src={staticFile(whoosh)} volume={0.7}/>}
  <div style={{transform:`scale(${1.25-0.25*s})`,opacity:s,textAlign:'center',fontFamily:FONT}}>
   <div style={{display:'inline-block',background:RED,color:'#fff',fontWeight:800,fontSize:44,padding:'4px 26px',borderRadius:8}}>{badge}</div>
   <div style={{marginTop:24,fontWeight:900,fontSize:96,color:AMBER,lineHeight:1.25,maxWidth:1600}}>{it.text}</div>
   {it.sub&&<div style={{marginTop:18,fontWeight:600,fontSize:36,color:'#b0bec5'}}>{it.sub}</div>}</div></AbsoluteFill>;};
const Teaser=({items,whoosh,badge='నిజం'}:{items:It[],whoosh?:string,badge?:string})=>{let at=0;return <AbsoluteFill style={{background:'#000'}}>
 {items.map((it,k)=>{const from=at;at+=it.dur;return <Sequence key={k} from={from} durationInFrames={it.dur}><Item it={it} whoosh={whoosh} badge={badge}/></Sequence>;})}</AbsoluteFill>;};
const Root=()=> <Composition id="Teaser" component={Teaser as any} width={1920} height={1080} fps={30} durationInFrames={30}
 defaultProps={{items:[]}} calculateMetadata={({props}:any)=>({durationInFrames:props.items.reduce((a:number,i:It)=>a+i.dur,0)})}/>;
registerRoot(Root);
