import {createHash} from 'node:crypto';
import path from 'node:path';
export const FPS=30;
const fail=m=>{throw new Error(m);};
const integer=(v,name)=>{if(!Number.isSafeInteger(v)||v<0)fail(`${name} must be a nonnegative integer frame`);return v;};
export function asset(v){
 if(typeof v!=='string'||!v||v.includes('\\')||v.includes(':')||v.startsWith('/')||v.split('/').some(p=>!p||p==='.'||p==='..'))fail('asset must be a relative POSIX path without traversal');
 return v;
}
export function planSeries(config){
 if(!config||config.version!==1||config.fps!==FPS)fail('version 1 and fps 30 required');
 if(!Array.isArray(config.panels)||config.panels.length!==3)fail('exactly three panels required');
 if(config.panels[0].kind!=='host'||config.panels.slice(1).some(p=>!['clip','placeholder'].includes(p.kind)))fail('panel 0 must be host; other panels clip or placeholder');
 const panels=config.panels.map(p=>{
  if(typeof p.label!=='string'||!p.label.trim()||!/^#[0-9a-f]{6}$/i.test(p.color??''))fail('panel label and hex color required');
  return {kind:p.kind,label:p.label,color:p.color,...(p.kind==='host'?{base:'host.mp4'}:{})};
 });
 if(!Array.isArray(config.segments)||!config.segments.length)fail('segments required');
 const ids=new Set();let duration=0;const assets=new Set();
 const segments=config.segments.map(s=>{
  if(typeof s.id!=='string'||!s.id||ids.has(s.id))fail('unique segment id required');ids.add(s.id);
  if(!['host','ai'].includes(s.kind))fail('kind must be host or ai');
  const panel=integer(s.panel,'panel');if(panel>2||((s.kind==='host')!==(panel===0)))fail('segment kind/panel mismatch');
  if(s.kind==='ai'&&(panels[panel].kind!=='clip'||s.aiDisclosure!==true))fail('AI clip panel and explicit aiDisclosure required');
  const src=asset(s.src);assets.add(src);const startFrame=integer(s.startFrame,'startFrame'),frames=integer(s.frames,'frames');if(frames===0)fail('frames must be positive');
  const captions=(s.captions??[]).map(c=>{
   const at=integer(c.at,'caption at'),end=integer(c.end,'caption end');
   if(end<=at||end>frames||typeof c.text!=='string'||!c.text.trim())fail('caption outside segment or missing text');
   return {at,end,text:c.text};
  });
  if(captions.some((c,i)=>i>0&&c.at<captions[i-1].end))fail('captions overlap or are unordered');
  const seg={id:s.id,kind:s.kind,src,startFrame,frames,panel,captions,from:duration,centerX:s.centerX??0.5};
  if(!Number.isFinite(seg.centerX)||seg.centerX<0||seg.centerX>1)fail('centerX must be between 0 and 1');
  if(s.kind==='ai'){
   if(typeof s.label!=='string'||!s.label.includes('ఏఐ'))fail('AI label must visibly include ఏఐ');seg.label=s.label;
   seg.listening={src:asset(s.listening?.src),startFrame:integer(s.listening?.startFrame,'listening start')};assets.add(seg.listening.src);
  }
  duration+=frames;if(!Number.isSafeInteger(duration))fail('timeline exceeds safe integer range');return seg;
 });
 const reelIds=config.reelOrder??segments.map(s=>s.id);
 if(!Array.isArray(reelIds)||!reelIds.length||reelIds.some(id=>!ids.has(id))||new Set(reelIds).size!==reelIds.length)fail('reelOrder must contain known unique IDs');
 let at=0;
 const reelSegments=reelIds.map(id=>{const s=segments.find(s=>s.id===id),r={...s,from:at};at+=s.frames;return r;});
 const longProps={duration,layout:'columns',hostSpeaking:true,panels,segments:segments.map((s,i)=>({panel:s.panel,from:s.from,dur:s.frames,audio:s.kind==='ai',captions:s.captions,...(s.kind==='ai'?{clip:`ai-${i}.mp4`,label:s.label}:{})})),overlays:[]};
 const reelProps={duration:at,base:'reel-base.mp4',labels:panels.map(p=>p.label),colors:panels.map(p=>p.color),segments:reelSegments.map(s=>({panel:s.panel,from:s.from,dur:s.frames,captions:s.captions,...(s.label?{label:s.label}:{})})),overlays:[]};
 const plan={fps:FPS,duration,assets:[...assets].sort(),segments,reelSegments,longProps,reelProps};
 return {...plan,planHash:createHash('sha256').update(JSON.stringify(plan)).digest('hex')};
}
export function contained(root,relative){const p=path.resolve(root,asset(relative));if(!p.startsWith(path.resolve(root)+path.sep))fail('path escapes root');return p;}
