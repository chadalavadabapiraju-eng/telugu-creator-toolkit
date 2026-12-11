// Explicit local build; no model calls, publishing, or automatic approvals.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {planSeries,contained} from './plan.mjs';
const hash=p=>createHash('sha256').update(fs.readFileSync(p)).digest('hex');
export function fingerprint(plan,root){
 const files=plan.assets.map(name=>{const p=contained(root,name),real=fs.realpathSync(p),base=fs.realpathSync(root);if(!real.startsWith(base+path.sep)||!fs.statSync(real).isFile())throw new Error('asset symlink escapes root or is not a file');return {name,sha256:hash(real)};});
 return {planHash:plan.planHash,files};
}
function run(bin,args){const p=spawnSync(bin,args,{stdio:'inherit',shell:false});if(p.error)throw p.error;if(p.status!==0)throw new Error(`${bin} failed`);}
function probe(root,s){
 const p=spawnSync('ffprobe',['-v','error','-show_entries','format=duration:stream=codec_type,width,height','-of','json',contained(root,s.src)],{encoding:'utf8',shell:false});
 if(p.status!==0)throw new Error('ffprobe failed');const info=JSON.parse(p.stdout),v=info.streams.find(s=>s.codec_type==='video');
 if(!v||!Number.isFinite(Number(info.format.duration))||Number(info.format.duration)*30+0.001<s.startFrame+s.frames)throw new Error(`source too short: ${s.src}`);
 return info;
}
function trim(root,s,out,width,height,mode='contain',silent=false){
 const z=mode==='crop'?`scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height}:'max(0,min(iw-ow,iw*${s.centerX??.5}-ow/2))':(ih-oh)/2`:`scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2:color=black`;
 const args=['-v','error','-n','-ss',String(s.startFrame/30),'-i',contained(root,s.src),'-t',String(s.frames/30)];
 if(silent)args.push('-f','lavfi','-i','anullsrc=r=48000:cl=stereo');
 args.push('-map','0:v:0','-map',silent?'1:a:0':'0:a:0','-vf',`${z},fps=30,setsar=1`,'-frames:v',String(s.frames),'-c:v','libx264','-pix_fmt','yuv420p','-c:a','aac','-ar','48000','-ac','2','-af','apad','-t',String(s.frames/30),out);run('ffmpeg',args);
}
function concat(files,out){run('ffmpeg',['-v','error','-n',...files.flatMap(f=>['-i',f]),'-filter_complex',`${files.map((_,i)=>`[${i}:v:0][${i}:a:0]`).join('')}concat=n=${files.length}:v=1:a=1[v][a]`,'-map','[v]','-map','[a]','-c:v','libx264','-pix_fmt','yuv420p','-c:a','aac','-movflags','+faststart',out]);}
const args=process.argv.slice(2);
if(args.length<1){console.error('Usage: node packages/series/build.mjs config.json [--root media-dir --out NEW-directory --approval approval.json]');process.exit(1);}
for(let i=1;i<args.length;i+=2){if(!['--root','--out','--approval'].includes(args[i])||!args[i+1])throw new Error('unknown or incomplete option');if(args.indexOf(args[i])!==i)throw new Error('duplicate option');}
const cfg=JSON.parse(fs.readFileSync(args[0],'utf8')),plan=planSeries(cfg);
function option(n){const i=args.indexOf(n);if(i<0)return null;if(!args[i+1]||args[i+1].startsWith('--'))throw new Error(`missing ${n}`);return args[i+1];}
const root=option('--root'),out=option('--out'),approval=option('--approval');
if(!root&&!out&&!approval){console.log(JSON.stringify(plan,null,2));}
else{
 if(!root||!out)throw new Error('--root and --out required together');
 const expected=fingerprint(plan,root);
 if(!approval){console.log(JSON.stringify({...expected,approved:false,note:'Listen to sources, check captions, then explicitly approve this fingerprint. This is not final-render approval.'},null,2));}
 else{
  const accepted=JSON.parse(fs.readFileSync(approval,'utf8'));
  if(accepted.approved!==true||accepted.planHash!==expected.planHash||JSON.stringify(accepted.files)!==JSON.stringify(expected.files))throw new Error('approval missing or stale');
  for(const s of plan.segments){const info=probe(root,s);if(!info.streams.some(s=>s.codec_type==='audio'))throw new Error('speaking source needs audio');if(s.listening)probe(root,{...s,...s.listening});}
  // Output must be new. Never replace an existing job or mutate the source tree.
  if(fs.existsSync(out))throw new Error('output directory already exists');fs.mkdirSync(out,{recursive:true});const pub=path.join(out,'public');fs.mkdirSync(pub);const host=[],reels=new Map();
  for(const [i,s] of plan.segments.entries()){
   const h=path.join(pub,`host-${i}.mp4`);trim(root,s.kind==='ai'?{...s,...s.listening}:s,h,1920,1080,'contain',s.kind==='ai');host.push(h);
   if(s.kind==='ai')trim(root,s,path.join(pub,`ai-${i}.mp4`),1080,1920);
   const r=path.join(pub,`reel-${i}.mp4`);trim(root,s,r,1080,1920,s.kind==='ai'?'contain':'crop');reels.set(s.id,r);
  }
  concat(host,path.join(pub,'host.mp4'));concat(plan.reelSegments.map(s=>reels.get(s.id)),path.join(pub,'reel-base.mp4'));
  for(const [file,frames] of [['host.mp4',plan.duration],['reel-base.mp4',plan.reelProps.duration]]){
   const p=spawnSync('ffprobe',['-v','error','-count_frames','-select_streams','v:0','-show_entries','stream=nb_read_frames','-of','csv=p=0',path.join(pub,file)],{encoding:'utf8',shell:false});
   if(p.status!==0||Number(p.stdout.trim())!==frames)throw new Error('preview frame count does not match plan');
  }
  for(const [name,data] of [['long-props.json',plan.longProps],['reel-props.json',plan.reelProps],['build-fingerprint.json',expected]])fs.writeFileSync(path.join(out,name),JSON.stringify(data,null,2));
  console.log('Preview media and props built. Render templates, inspect outputs and record separate final approval. No publishing performed.');
 }
}
