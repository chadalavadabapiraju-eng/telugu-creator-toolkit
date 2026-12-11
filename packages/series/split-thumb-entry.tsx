// "Now vs later" urgency thumbnail (1280x720, id SplitThumb) and matching Shorts/Reels cover (1080x1920, id
// SplitCover). Warm "now" side with two character cards and a speech bubble | red crack | cold "later" side with one
// card (only colour-graded grey/blue, never altered) and a bubble; the host cut-out in the middle; the episode's
// quote big at the top. Used for the 360 LIFE 100-days series (Day 2). No yellow: urgency comes from the split.
// Rules: bubbles should be lines the characters actually say in the video; AI frames are shown whole (9:16 cards,
// so a generator's watermark stays) with an "(ఏఐ)" label in the card's own label text. The label strip covers the
// top of each image and the border/rounded corners trim its edges: check by eye that the generator's watermark (Flow:
// ✦ bottom-right) is not covered; nothing here reserves a watermark region automatically.
// Images come from your Remotion public folder: frames of the video and a cut-out of the host (see
// packages/publish/cutout.py).
import React from 'react';
import {AbsoluteFill,Composition,Img,registerRoot,staticFile} from 'remotion';

const FONT='Nirmala UI, Segoe UI, sans-serif', RED='#E5202E';
type CardSpec={src:string,label:string};
type Props={badge:string,quote:[string,string],nowLabel:string,laterLabel:string,now:[CardSpec,CardSpec],later:CardSpec,
 nowBubble:string,laterBubble:string,host:string};
const stroke=(w:number,c='#000')=>({WebkitTextStroke:`${w}px ${c}`,paintOrder:'stroke fill' as any});
const Card=({src,l,x,y,w,r=0,sad=false,border='#fff'}:any)=> <div style={{position:'absolute',left:x,top:y,width:w,height:w*16/9,borderRadius:16,overflow:'hidden',
 border:`6px solid ${border}`,boxShadow:'0 14px 30px rgba(0,0,0,0.7)',transform:`rotate(${r}deg)`}}>
 <Img src={staticFile(src)} style={{width:'100%',height:'100%',objectFit:'cover',filter:sad?'grayscale(1) brightness(0.85) contrast(1.1)':'saturate(1.15)'}}/>
 {sad&&<div style={{position:'absolute',inset:0,background:'rgba(40,80,150,0.28)'}}/>}
 <div style={{position:'absolute',left:0,right:0,top:0,fontSize:Math.min(w/12,(w-10)/(String(l).length*0.55)),fontWeight:800,color:'#fff',background:'rgba(0,0,0,0.75)',textAlign:'center',padding:'3px 0',whiteSpace:'nowrap'}}>{l}</div></div>;
// Text fitting (rough width estimate per character): bubbles shrink to fit maxW, but never below 60% of their size;
// below that they wrap (growing upwards). Card labels shrink to the card width.
const est=(t:string,fs:number)=>String(t).length*fs*0.55+40;
const Bubble=({text,x,y,size=30,tail='left',bg='#fff',fg='#111',maxW=560,up=true}:any)=>{const fit=Math.min(size,size*maxW/est(text,size));
 const wrap=fit<size*0.6,fs=wrap?Math.max(size*0.6,Math.min(size,size*2*maxW/est(text,size))):fit;
 // up: a wrapped bubble keeps its bottom edge where a one-line bubble would end (it sits above a card: never cover the
// card's AI label); up=false grows downwards (bubble below a card: never cover the card's watermark corner)
 return <div style={{position:'absolute',left:x,top:wrap&&up?y+size*1.36+16:y,transform:wrap&&up?'translateY(-100%)':undefined,fontSize:fs,fontWeight:900,color:fg,background:bg,
 border:'4px solid #111',borderRadius:24,padding:'4px 16px',whiteSpace:wrap?'normal':'nowrap',maxWidth:wrap?maxW:undefined,lineHeight:wrap?1.25:undefined,boxShadow:'0 5px 0 #111'}}>{text}
 <div style={{position:'absolute',bottom:-20,[tail]:30,width:0,height:0,borderLeft:'12px solid transparent',borderRight:'12px solid transparent',borderTop:'20px solid #111'}}/></div>;};
const Host=({src,h,x,bottom=-30}:any)=> <Img src={staticFile(src)} style={{position:'absolute',left:x,bottom,height:h,
 filter:'drop-shadow(4px 0 0 #fff) drop-shadow(-4px 0 0 #fff) drop-shadow(0 -4px 0 #fff) drop-shadow(0 0 40px rgba(229,32,46,0.6))'}}/>;

const SplitThumb=(p:Props)=> <AbsoluteFill style={{fontFamily:FONT,overflow:'hidden',background:'#000'}}>
 <div style={{position:'absolute',left:0,top:0,width:640,height:720,background:'radial-gradient(circle at 40% 60%,#7A3B12,#1A0A04 80%)'}}/>
 <div style={{position:'absolute',left:640,top:0,width:640,height:720,background:'radial-gradient(circle at 60% 60%,#1D3557,#05080F 80%)'}}/>
 <svg style={{position:'absolute',left:600,top:0}} width="80" height="720"><path d="M40 0 L22 120 L52 210 L18 330 L56 450 L24 570 L44 720" stroke={RED} strokeWidth="8" fill="none"/></svg>
 <div style={{position:'absolute',left:0,right:0,top:14,textAlign:'center'}}>
  <span style={{fontSize:30,fontWeight:900,color:'#fff',background:RED,borderRadius:10,padding:'2px 14px',marginRight:12}}>{p.badge}</span>
  <div style={{fontSize:92,fontWeight:900,lineHeight:1.1,color:'#fff',...stroke(9)}}>{p.quote[0]} <span style={{color:RED,...stroke(9,'#fff')}}>{p.quote[1]}</span></div></div>
 <div style={{position:'absolute',left:40,top:150,fontSize:34,fontWeight:900,color:'#111',background:'#FFB86B',borderRadius:10,padding:'0 14px'}}>{p.nowLabel}</div>
 <div style={{position:'absolute',right:30,top:150,fontSize:34,fontWeight:900,color:'#fff',background:'#4A6FA5',borderRadius:10,padding:'0 14px',whiteSpace:'nowrap'}}>{p.laterLabel}</div>
 <Card src={p.now[0].src} l={p.now[0].label} x={30} y={300} w={200} r={-4}/>
 <Card src={p.now[1].src} l={p.now[1].label} x={250} y={320} w={180} r={3}/>
 <Bubble text={p.nowBubble} x={20} y={225} size={28} maxW={560}/>
 <Card src={p.later.src} l={p.later.label} x={1040} y={300} w={210} r={4} sad border="#9DB4D6"/>
 <Bubble text={p.laterBubble} x={1040} y={225} size={28} tail="right" bg="#DCE6F5" maxW={230}/>
 <Host src={p.host} h={520} x={420}/>
</AbsoluteFill>;

// Cover: warm "now" on top, cold "later" below; text sits in the middle band that survives the profile-grid crop.
const SplitCover=(p:Props)=> <AbsoluteFill style={{fontFamily:FONT,overflow:'hidden',background:'#000'}}>
 <div style={{position:'absolute',left:0,top:0,width:1080,height:960,background:'radial-gradient(circle at 50% 70%,#7A3B12,#1A0A04 80%)'}}/>
 <div style={{position:'absolute',left:0,top:960,width:1080,height:960,background:'radial-gradient(circle at 50% 30%,#1D3557,#05080F 80%)'}}/>
 <div style={{position:'absolute',left:0,right:0,top:300,textAlign:'center'}}>
  <span style={{fontSize:50,fontWeight:900,color:'#fff',background:RED,borderRadius:14,padding:'2px 22px'}}>{p.badge}</span>
  <div style={{fontSize:140,fontWeight:900,lineHeight:1.05,color:'#fff',marginTop:14,...stroke(10)}}>{p.quote[0]}</div>
  <div style={{fontSize:140,fontWeight:900,lineHeight:1.05,color:RED,...stroke(10,'#fff')}}>{p.quote[1]}</div></div>
 <div style={{position:'absolute',left:60,top:700,fontSize:44,fontWeight:900,color:'#111',background:'#FFB86B',borderRadius:12,padding:'0 18px'}}>{p.nowLabel}</div>
 <Card src={p.now[0].src} l={p.now[0].label} x={60} y={790} w={230} r={-4}/>
 <Card src={p.now[1].src} l={p.now[1].label} x={300} y={810} w={200} r={3}/>
 <div style={{position:'absolute',right:60,top:700,fontSize:44,fontWeight:900,color:'#fff',background:'#4A6FA5',borderRadius:12,padding:'0 18px',whiteSpace:'nowrap'}}>{p.laterLabel}</div>
 <Card src={p.later.src} l={p.later.label} x={780} y={790} w={240} r={4} sad border="#9DB4D6"/>
 <Bubble text={p.nowBubble} x={50} y={1240} size={44} maxW={680} up={false}/>
 <Bubble text={p.laterBubble} x={760} y={1255} size={44} tail="right" bg="#DCE6F5" maxW={320} up={false}/>
 <Host src={p.host} h={820} x={250} bottom={-60}/>
</AbsoluteFill>;

// Placeholder props (invented text, your own image file names).
const demo:Props={badge:'రోజు 1/100',quote:['"ఇది ఒక','ఉదాహరణ!"'],nowLabel:'ఇప్పుడు',laterLabel:'పదేళ్ళ తర్వాత',
 now:[{src:'card-a.png',label:'పాత్ర 1 (ఏఐ)'},{src:'card-b.png',label:'పాత్ర 2 (ఏఐ)'}],later:{src:'card-c.png',label:'పాత్ర 2 (ఏఐ)'},
 nowBubble:'అంతా బాగుంది!',laterBubble:'ఏమో...',host:'host-cut.png'};
const Root=()=> <>
 <Composition id="SplitThumb" component={SplitThumb as any} width={1280} height={720} fps={30} durationInFrames={1} defaultProps={demo}/>
 <Composition id="SplitCover" component={SplitCover as any} width={1080} height={1920} fps={30} durationInFrames={1} defaultProps={demo}/>
</>;
registerRoot(Root);
