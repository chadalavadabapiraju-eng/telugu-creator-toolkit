import React from 'react';
import {AbsoluteFill,Composition,Img,registerRoot,staticFile} from 'remotion';
type Props={title:string,before:string,after:string,left?:string,right?:string,person?:string,aiLabel?:string};
const Thumbnail=(p:Props)=><AbsoluteFill style={{background:'linear-gradient(110deg,#873e1c,#141c35)',fontFamily:'Nirmala UI, sans-serif',color:'white',padding:45}}>
 <div style={{fontSize:76,fontWeight:900,textAlign:'center',zIndex:2}}>{p.title}</div>
 <div style={{display:'flex',flex:1,justifyContent:'space-between',gap:35,marginTop:25}}>
  {[p.left,p.right].map((src,i)=><div key={i} style={{width:'46%',position:'relative',border:`5px solid ${i?'#9DB4D6':'#FFB86B'}`,borderRadius:20,overflow:'hidden',background:'#101726'}}>
   {src&&<Img src={staticFile(src)} style={{width:'100%',height:'100%',objectFit:'contain'}}/>}
   <div style={{position:'absolute',top:15,left:15,right:15,fontSize:42,fontWeight:800,background:'#111c',padding:10}}>{i?p.after:p.before}</div>
   {p.aiLabel&&<div style={{position:'absolute',bottom:12,left:15,fontSize:24,background:'#111'}}>{p.aiLabel}</div>}
  </div>)}
 </div>
 {p.person&&<Img src={staticFile(p.person)} style={{position:'absolute',height:'65%',bottom:0,left:'35%',width:'30%',objectFit:'contain'}}/>}
</AbsoluteFill>;
const defaults:Props={title:'కల్పిత ఉదాహరణ',before:'ఇప్పుడు',after:'తర్వాత'};
registerRoot(()=> <><Composition id="U1" component={Thumbnail} width={1280} height={720} fps={30} durationInFrames={1} defaultProps={defaults}/><Composition id="C1" component={Thumbnail} width={1080} height={1920} fps={30} durationInFrames={1} defaultProps={defaults}/></>);
