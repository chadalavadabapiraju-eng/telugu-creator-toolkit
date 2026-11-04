// Cartoon story scenes (telugu-creator-toolkit v0.2; from the 360 LIFE editor, 3 Nov 2026). SOURCE-ONLY TEMPLATE: needs your own
// Remotion project; register ToonScene as template "toon" yourself (it is not wired into long-broll-entry.tsx). Scene kinds
// and label/param counts are NOT validated before render.
// A 2D cartoon host acts out a story beat, drawn in code (no stock, no AI media). Labels are timed from L[i].at, but some
// scenes start revealing a label a few frames early (stairs: at - 12), and the day-cycle scene draws a decorative "z".
// Template "toon", p.kind = salary | stairs | doors | phone | daycycle | offer | weights. viewBox 1000 x H.
import React from 'react';
import {interpolate,Easing,useCurrentFrame,useVideoConfig} from 'remotion';

const NAVY='#0B1C2C',AMBER='#FFD166',INK='#FFFFFF',TEAL='#4FD1C5',DIM='#7f93a8',RED='#FF6B6B',SKIN='#B9845A',HAIR='#1b1410',SHIRT='#cfe3f7',STRIPE='#5b8fc9',PANTS='#3b4a5c';
const FONT='Nirmala UI, Segoe UI, sans-serif';
const cl={extrapolateLeft:'clamp' as const,extrapolateRight:'clamp' as const};
const ip=(f:number,a:number[],b:number[],e?:any)=>interpolate(f,a,b,e?{...cl,easing:e}:cl);
const vlen=(t:string)=>t.replace(/[ఀ-ఃా-్ౕౖ‌‍]/g,'').length;
const fit=(t:string,w:number,max:number)=>Math.min(max,w/Math.max(2,vlen(t))*1.05);
const T=({x,y,s=40,c=INK,o=1,w=700,a='middle',children}:any)=><text x={x} y={y} fontSize={s} fill={c} opacity={o} fontWeight={w} textAnchor={a} fontFamily={FONT} dominantBaseline="middle" stroke={NAVY} strokeWidth={s*0.12} paintOrder="stroke">{children}</text>;
const pop=(f:number,at:number)=>ip(f,[at,at+6,at+12],[0,1.18,1]);
const Bubble=({x,y,w,h,o=1,sc=1,tail='down',children}:any)=><g opacity={o} transform={`translate(${x},${y}) scale(${sc})`}>
 <rect x={-w/2} y={-h/2} width={w} height={h} rx={h/2.4} fill={INK}/>
 {tail==='down'?<path d={`M-18 ${h/2-4} L0 ${h/2+30} L18 ${h/2-4} Z`} fill={INK}/>:<path d={`M${-w/2+6} -14 L${-w/2-30} 6 L${-w/2+6} 14 Z`} fill={INK}/>}
 {children}</g>;
const Rupee=({x,y,r,o=1}:any)=><g opacity={o}><path d={`M${x-r} ${y+r*0.9} Q${x-r*1.15} ${y-r*0.5} ${x-r*0.35} ${y-r*0.85} L${x+r*0.35} ${y-r*0.85} Q${x+r*1.15} ${y-r*0.5} ${x+r} ${y+r*0.9} Z`} fill={AMBER} stroke="#b8902e" strokeWidth={4}/>
 <path d={`M${x-r*0.35} ${y-r*0.85} L${x-r*0.5} ${y-r*1.15} L${x+r*0.5} ${y-r*1.15} L${x+r*0.35} ${y-r*0.85}`} fill={AMBER} stroke="#b8902e" strokeWidth={4}/>
 <text x={x} y={y+r*0.2} fontSize={r*0.9} fill={NAVY} fontWeight={800} textAnchor="middle" dominantBaseline="middle" fontFamily={FONT}>₹</text></g>;

// ---- the character. mood: happy | sad | neutral | angry | scared | sleep | wow. arms: degrees from straight down.
export const Toon=({x,y,s=1,mood='neutral',walk=0,armL=15,armR=-15,bob=0,lean=0,sit=false,o=1,f=0}:any)=>{
 const blink=(f%96)<4&&mood!=='sleep'?0.15:1,sw=Math.sin(walk)*24,leg=(d:number)=>sit?`M${d*12} 38 L${d*12+44} 40 L${d*12+44} 92`:`M${d*12} 38 L${d*12+Math.sin(walk+(d>0?Math.PI:0))*22} 96`;
 const arm=(side:number,deg:number)=>{const a=(deg)*Math.PI/180,sx=side*30,sy=-28,ex=sx+Math.sin(a)*58*side*-1,ey=sy+Math.cos(a)*58;return <g><line x1={sx} y1={sy} x2={ex} y2={ey} stroke={SHIRT} strokeWidth={17} strokeLinecap="round"/><circle cx={ex} cy={ey} r={10} fill={SKIN}/></g>;};
 const brow=mood==='angry'?<g stroke={HAIR} strokeWidth={4.5} strokeLinecap="round"><line x1={-22} y1={-98} x2={-7} y2={-91}/><line x1={22} y1={-98} x2={7} y2={-91}/></g>:mood==='sad'||mood==='scared'?<g stroke={HAIR} strokeWidth={4} strokeLinecap="round"><line x1={-22} y1={-92} x2={-8} y2={-98}/><line x1={22} y1={-92} x2={8} y2={-98}/></g>:<g stroke={HAIR} strokeWidth={4} strokeLinecap="round"><line x1={-22} y1={-97} x2={-8} y2={-99}/><line x1={22} y1={-97} x2={8} y2={-99}/></g>;
 const eyes=mood==='sleep'?<g stroke={NAVY} strokeWidth={3.5} fill="none"><path d="M-21 -84 Q-15 -80 -9 -84"/><path d="M9 -84 Q15 -80 21 -84"/></g>
  :<g fill={NAVY} transform={`translate(0,-84) scale(1,${blink}) translate(0,84)`}><ellipse cx={-15} cy={-84} rx={mood==='wow'||mood==='scared'?6:4.5} ry={mood==='wow'||mood==='scared'?7.5:5.5}/><ellipse cx={15} cy={-84} rx={mood==='wow'||mood==='scared'?6:4.5} ry={mood==='wow'||mood==='scared'?7.5:5.5}/></g>;
 const mouth=mood==='happy'?<path d="M-13 -62 Q0 -48 13 -62" stroke={NAVY} strokeWidth={4} fill="#7a2b2b"/>:mood==='sad'?<path d="M-11 -56 Q0 -64 11 -56" stroke={INK} strokeWidth={4} fill="none"/>
  :mood==='wow'||mood==='scared'?<ellipse cx={0} cy={-59} rx={7} ry={9} fill="#5a1f1f"/>:mood==='angry'?<path d="M-11 -58 L11 -58" stroke={INK} strokeWidth={4.5}/>:mood==='sleep'?<ellipse cx={0} cy={-60} rx={4} ry={3} fill="#5a1f1f"/>:<path d="M-10 -59 Q0 -55 10 -59" stroke={INK} strokeWidth={4} fill="none"/>;
 return <g opacity={o} transform={`translate(${x},${y+bob}) scale(${s}) rotate(${lean})`}>
  <g stroke={PANTS} strokeWidth={17} strokeLinecap="round" fill="none"><path d={leg(-1)}/><path d={leg(1)}/></g>
  <rect x={-34} y={-46} width={68} height={92} rx={22} fill={SHIRT}/>
  {[-22,-8,6,20].map((dx)=><line key={dx} x1={dx} y1={-42} x2={dx} y2={42} stroke={STRIPE} strokeWidth={4} opacity={0.75}/>)}
  {arm(-1,armL)}{arm(1,armR)}
  <rect x={-9} y={-56} width={18} height={14} fill={SKIN}/>
  <ellipse cx={0} cy={-80} rx={30} ry={34} fill={SKIN}/>
  <path d="M-30 -78 Q-32 -46 0 -40 Q32 -46 30 -78 Q24 -60 12 -64 Q0 -58 -12 -64 Q-24 -60 -30 -78 Z" fill={HAIR}/>
  {[[-28,-104,15],[-12,-116,16],[6,-118,16],[22,-108,15],[33,-92,11],[-34,-90,11],[-2,-108,13]].map(([cx,cy,r],i)=><circle key={i} cx={cx} cy={cy} r={r} fill={HAIR}/>)}
  {brow}{eyes}{mouth}
  {mood==='angry'&&<g opacity={0.35+0.35*Math.sin(f/3)}><ellipse cx={-20} cy={-70} rx={7} ry={4} fill={RED}/><ellipse cx={20} cy={-70} rx={7} ry={4} fill={RED}/></g>}
 </g>;};

const Ground=({H,y=0.86}:any)=><line x1={40} y1={H*y} x2={960} y2={H*y} stroke="#2f4a66" strokeWidth={6} strokeLinecap="round"/>;

// m01 - two people, two packages: who is happy?
const Salary=({L,H,p,f}:any)=>{const gy=H*0.93-192,bag=(i:number)=>{const at=L[i].at,drop=ip(f,[at,at+16],[-H*0.6,0],Easing.bounce);return drop;};
 const q=L[2]?.at??1e9,shrug=ip(f,[q,q+10],[0,1]);
 return <g><Ground H={H} y={0.93}/>
  {[0,1].map(i=>{const x=i?740:260,tag=i?p.rightTag:p.leftTag,big=i?0.75:1.35,armUp=f>L[i].at+10?-150:15;
   return <g key={i}><T x={x} y={H*0.1} s={44} c={i?AMBER:INK} o={ip(f,[tag.at,tag.at+10],[0,1])}>{tag.text}</T>
    <Toon x={x} y={gy} s={2} f={f} mood={f>q?'neutral':f>L[i].at+16?(i?'happy':'wow'):'neutral'} armL={f>L[i].at+10?160:15+shrug*60} armR={f>L[i].at+10?-160:-15-shrug*60} bob={Math.sin(f/9+i)*3}/>
    <g transform={`translate(0,${bag(i)})`} opacity={ip(f,[L[i].at,L[i].at+4],[0,1])}><Rupee x={x} y={gy-300} r={46*big}/></g>
    <T x={x} y={H*0.2} s={fit(L[i].text,420,46)} c={AMBER} o={ip(f,[L[i].at,L[i].at+10],[0,1])}>{L[i].text}</T>
    <T x={x+110} y={gy-260} s={80} c={TEAL} o={shrug}>?</T></g>;})}
  {L[2]&&<g transform={`translate(500,${H*0.31}) scale(${pop(f,q)})`}><rect x={-440} y={-46} width={880} height={92} rx={46} fill={AMBER}/><T x={0} y={0} s={fit(L[2].text,820,48)} c={NAVY}>{L[2].text}</T></g>}</g>;};

// m02 - climbing society's stairs; at the turn they collapse
const Stairs=({L,H,p,f}:any)=>{const n=L.length,sw=200,sh=H*0.13,x0=130,y0=H*0.9,fall=p.backAt??1e9,k=ip(f,[fall,fall+30],[0,1],Easing.in(Easing.quad));
 const step=(i:number)=>({x:x0+sw*i+sw/2,y:y0-sh*(i+1)});let pos={x:60,y:y0},mood='happy';
 L.forEach((l:any,i:number)=>{const a=step(i-1>=0?i-1:0),b=step(i),t=ip(f,[l.at,l.at+14],[0,1]);if(f>=l.at){const from=i?a:{x:60,y:y0};pos={x:from.x+(b.x-from.x)*t,y:from.y+(b.y-from.y)*t-Math.sin(t*Math.PI)*60};}});
 if(k>0){pos={x:pos.x+k*40,y:pos.y+k*(y0-pos.y)};mood='scared';}
 return <g><Ground H={H} y={0.9}/>
  {L.map((l:any,i:number)=>{const b=step(i),drop=k*(H*0.35+i*40),rot=k*(i%2?14:-14);return <g key={i} transform={`translate(0,${drop}) rotate(${rot} ${b.x} ${b.y})`} opacity={ip(f,[l.at-12,l.at],[0,1])*(1-k*0.85)}>
   <rect x={b.x-sw/2} y={b.y} width={sw-6} height={y0-b.y} fill="#13283d" stroke={AMBER} strokeWidth={5}/>
   <T x={b.x} y={b.y+44} s={fit(l.text,sw-30,40)} c={i===n-1?AMBER:INK}>{l.text}</T></g>;})}
  {L[n-1]&&f>L[n-1].at+14&&k===0&&[0,1,2,3,4].map(i=><circle key={i} cx={step(n-1).x-80+i*40} cy={step(n-1).y-H*0.3-((f*3+i*37)%90)} r={6} fill={i%2?AMBER:TEAL}/>)}
  <Toon x={pos.x} y={pos.y-134} s={1.4} f={f} mood={mood} walk={f/3} armL={k?150:30} armR={k?-150:-30} lean={k*-25}/>
  {p.back&&<g transform={`translate(500,${H*0.18}) scale(${pop(f,fall)})`}><rect x={-300} y={-44} width={600} height={88} rx={20} fill={RED}/><T x={0} y={0} s={fit(p.back,560,46)} c={INK}>{p.back}</T></g>}</g>;};

// m04 - knocking on doors that close one by one; energy drains
const Doors=({L,H,f}:any)=>{const xs=[190,500,810],gy=H*0.82;let tx=40,mood='happy',knock=0;
 L.forEach((l:any,i:number)=>{const arrive=ip(f,[l.at-40,l.at-4],[i?xs[i-1]+70:40,xs[i]-70]);if(f>=l.at-40){tx=arrive;}if(f>=l.at){mood=i===0?'neutral':'sad';knock=ip(f,[l.at,l.at+6,l.at+12,l.at+18],[0,1,0,1]);}});
 const last=L[L.length-1].at,slump=ip(f,[last+20,last+40],[0,1]);
 return <g><Ground H={H} y={0.82+0.04}/>
  {L.map((l:any,i:number)=>{const shut=f>=l.at+10;return <g key={i} opacity={ip(f,[l.at-50,l.at-38],[0.35,1])}>
   <rect x={xs[i]-95} y={gy-H*0.45} width={190} height={H*0.49} rx={10} fill="#1d3550" stroke="#6d89a6" strokeWidth={5}/>
   <circle cx={xs[i]+60} cy={gy-H*0.2} r={9} fill={AMBER}/>
   <T x={xs[i]} y={gy-H*0.52} s={fit(l.text,300,42)} c={shut?RED:INK} o={ip(f,[l.at,l.at+8],[0,1])}>{l.text}</T>
   {shut&&<g transform={`translate(${xs[i]},${gy-H*0.24}) scale(${pop(f,l.at+10)})`} stroke={RED} strokeWidth={16} strokeLinecap="round"><line x1={-50} y1={-50} x2={50} y2={50}/><line x1={50} y1={-50} x2={-50} y2={50}/></g>}</g>;})}
  <Toon x={tx} y={H*0.86-120} s={1.25} f={f} mood={slump?'sad':mood} walk={f/3.2} armR={knock?-130+knock*-20:-15} armL={15} lean={slump*10} bob={slump*14}/></g>;};

// m05 - relaxing at home, the phone keeps ringing with requests; temper rises
const Phone=({L,H,f}:any)=>{const gy=H*0.78,ang=L[L.length-1].at,angry=f>=ang,ring=Math.sin(f*1.6)*(f%40<24?6:0);
 const spots=[[620,H*0.2],[330,H*0.34],[660,H*0.46]];
 return <g><Ground H={H} y={0.9}/>
  <rect x={120} y={gy-10} width={420} height={70} rx={20} fill="#6b4a3a"/><rect x={120} y={gy-90} width={60} height={150} rx={18} fill="#6b4a3a"/><rect x={480} y={gy-90} width={60} height={150} rx={18} fill="#6b4a3a"/>
  <Toon x={330} y={gy-40} s={1.5} f={f} sit mood={angry?'angry':f>L[0].at?'neutral':'happy'} armL={angry?150:40} armR={angry?-150:-40} bob={angry?Math.sin(f)*3:0}/>
  <g transform={`translate(780,${gy+20}) rotate(${ring})`}><rect x={-46} y={-80} width={92} height={160} rx={16} fill={NAVY} stroke={INK} strokeWidth={5}/><rect x={-34} y={-62} width={68} height={110} rx={6} fill={f%30<15?TEAL:'#2f6f69'}/>
   {[0,1,2].map(i=><path key={i} d={`M${54+i*16} -40 Q${70+i*16} 0 ${54+i*16} 40`} stroke={AMBER} strokeWidth={5} fill="none" opacity={f%40<24?0.9-i*0.25:0}/>)}</g>
  {L.slice(0,-1).map((l:any,i:number)=>{const [bx,by]=spots[i%3],w=Math.max(300,vlen(l.text)*66);return <Bubble key={i} x={bx} y={by} w={w} h={100} sc={pop(f,l.at)} o={f>=l.at?1:0}><T x={0} y={0} s={fit(l.text,w-90,42)} c={NAVY}>{l.text}</T></Bubble>;})}
  {angry&&<g>{[0,1,2].map(i=><circle key={i} cx={300+i*30+Math.sin(f/4+i)*8} cy={gy-H*0.28-((f*2+i*30)%80)} r={14+i*3} fill={INK} opacity={0.5}/>)}
   <g transform={`translate(330,${H*0.1}) scale(${pop(f,ang)})`}><T x={0} y={0} s={64} c={RED}>{L[L.length-1].text}</T></g></g>}</g>;};

// m06 - evening wake-up, a course, all-night games: a loop - until GATE breaks it
const Daycycle=({L,H,p,f}:any)=>{const [ev,co,ni]=L.map((l:any)=>l.at),gate=p.crackAt??1e9,g=f>=gate;
 const phase=g?3:f>=ni?2:f>=co?1:0,sky=['#e9875a','#2c4f73','#0d1830','#1e5e77'][phase];
 const gy=H*0.8,up=ip(f,[gate,gate+30],[0,1],Easing.out(Easing.cubic));
 return <g><rect x={0} y={0} width={1000} height={H} fill={sky} opacity={0.55}/>
  {phase===0&&<circle cx={800} cy={H*0.3+ip(f,[ev,co],[0,80])} r={70} fill="#ffb347"/>}
  {phase===2&&<g><circle cx={820} cy={H*0.18} r={52} fill="#f3eccf"/><circle cx={846} cy={H*0.16} r={44} fill="#0d1830"/>{[0,1,2,3,4,5].map(i=><circle key={i} cx={(i*163)%900+50} cy={(i*97)%(H*0.3)+40} r={4} fill={INK} opacity={0.5+0.5*Math.sin(f/8+i)}/>)}</g>}
  <Ground H={H} y={0.86}/>
  <rect x={520} y={gy-10} width={330} height={20} rx={6} fill="#6b4a3a"/><rect x={540} y={gy+10} width={16} height={H*0.06} fill="#6b4a3a"/><rect x={814} y={gy+10} width={16} height={H*0.06} fill="#6b4a3a"/>
  {phase===1&&<g><rect x={600} y={gy-110} width={170} height={100} rx={8} fill="#1b2a3a" stroke={INK} strokeWidth={4}/><rect x={612} y={gy-98} width={146} height={76} fill={TEAL} opacity={0.7+0.3*Math.sin(f/5)}/><path d={`M640 ${gy-80} L700 ${gy-60} L640 ${gy-40} Z`} fill={INK}/></g>}
  {phase===2&&<g><rect x={560} y={gy-160} width={260} height={150} rx={8} fill="#111" stroke="#555" strokeWidth={5}/><rect x={572} y={gy-148} width={236} height={126} fill={f%10<5?'#ff5d5d':'#ffb347'} opacity={0.75}/></g>}
  <Toon x={g?500:400} y={gy-60-up*H*0.08} s={1.6} f={f} sit={phase===1||phase===2} mood={g?'happy':phase===0?'sleep':phase===2?'wow':'neutral'} armL={phase===0?170:phase===2?70:40} armR={phase===0?-170:phase===2?-70:-40} lean={phase===0?Math.sin(f/10)*4:0}/>
  {phase===0&&<T x={460} y={H*0.42-((f*1.5)%60)} s={46} c={INK} o={0.8}>z</T>}
  {L.map((l:any,i:number)=>{const on=phase===i;return <g key={i} transform={`translate(${170+i*330},${H*0.08})`} opacity={f>=l.at?(on?1:0.45):0}><rect x={-150} y={-38} width={300} height={76} rx={38} fill={on?AMBER:'#13283d'} stroke={AMBER} strokeWidth={3}/><T x={0} y={0} s={fit(l.text,270,40)} c={on?NAVY:INK}>{l.text}</T></g>;})}
  {!g&&f>=ni&&<g transform={`translate(500,${H*0.2}) rotate(${f*6})`}><path d="M-60 0 A60 60 0 1 1 0 60" stroke={AMBER} strokeWidth={8} fill="none"/><path d="M0 60 L-16 44 M0 60 L-16 76" stroke={AMBER} strokeWidth={8}/></g>}
  {g&&<g><g transform={`translate(500,${H*0.36-up*H*0.12}) scale(${pop(f,gate)})`}><path d="M0 -70 L44 0 L18 0 L18 70 L-18 70 L-18 0 L-44 0 Z" fill={AMBER}/></g>
   <g transform={`translate(500,${H*0.18}) scale(${pop(f,gate+6)})`}><rect x={-230} y={-46} width={460} height={92} rx={46} fill={AMBER}/><T x={0} y={0} s={fit(p.crackLabel??'',420,50)} c={NAVY}>{p.crackLabel}</T></g>
   {[0,1,2,3,4,5,6,7].map(i=>{const a=i*Math.PI/4,d=ip(f,[gate,gate+24],[0,220]);return <circle key={i} cx={500+Math.cos(a)*d} cy={H*0.36+Math.sin(a)*d} r={7} fill={i%2?TEAL:AMBER} opacity={1-ip(f,[gate+16,gate+30],[0,1])}/>;})}</g>}</g>;};

// m07 - offer letter joy, then the same desk day after day
const Offer=({L,H,f}:any)=>{const [joy,q]=[L[0].at,L[1]?.at??1e9],later=f>=q,gy=H*0.82,jump=later?0:Math.abs(Math.sin((f-joy)/6))*-50*(f>=joy?1:0);
 return <g><Ground H={H} y={0.88}/>
  {!later&&f>=joy&&Array.from({length:22},(_,i)=><rect key={i} x={(i*97+f*(i%3+1))%1000} y={((i*61)+(f-joy)*(4+i%4))%(H*0.85)} width={14} height={22} fill={[AMBER,TEAL,RED,INK][i%4]} transform={`rotate(${f*5+i*30} ${(i*97)%1000} ${(i*61)%H})`} opacity={0.9}/>)}
  {later&&<g><rect x={560} y={gy-20} width={360} height={22} rx={6} fill="#6b4a3a"/><rect x={600} y={gy-140} width={180} height={120} rx={8} fill="#1b2a3a" stroke={INK} strokeWidth={4}/>
   <g transform={`translate(850,${H*0.55})`}><circle r={78} fill={INK}/><circle r={70} fill={NAVY}/><line x1={0} y1={0} x2={0} y2={-56} stroke={AMBER} strokeWidth={7} strokeLinecap="round" transform={`rotate(${f*24})`}/><line x1={0} y1={0} x2={38} y2={0} stroke={INK} strokeWidth={7} strokeLinecap="round" transform={`rotate(${f*2})`}/></g></g>}
  <Toon x={later?560:500} y={H*0.88-163+jump} s={1.7} f={f} sit={later} mood={later?'neutral':f>=joy?'happy':'neutral'} armL={later?50:f>=joy?165:15} armR={later?-50:f>=joy?-165:-15}/>
  {!later&&f>=joy&&<g transform={`translate(640,${H*0.88-163-250+jump}) rotate(12)`}><rect x={-60} y={-80} width={120} height={160} rx={8} fill={INK}/>{[0,1,2,3].map(i=><line key={i} x1={-40} y1={-50+i*26} x2={40} y2={-50+i*26} stroke={DIM} strokeWidth={6}/>)}<circle cx={30} cy={56} r={18} fill={TEAL}/></g>}
  <T x={500} y={H*0.1} s={fit(L[0].text,860,52)} c={INK} o={ip(f,[joy,joy+10],[0,1])*(later?0.45:1)}>{L[0].text}</T>
  {L[1]&&<g transform={`translate(500,${H*0.3}) scale(${pop(f,q)})`}><rect x={-440} y={-48} width={880} height={96} rx={48} fill={AMBER}/><T x={0} y={0} s={fit(L[1].text,820,50)} c={NAVY}>{L[1].text}</T></g>}</g>;};

// m08 - a small failure sack he can carry; a huge regret sack he is scared of
const Weights=({L,H,f}:any)=>{const [fa,re,ti]=[L[0].at,L[1]?.at??1e9,L[2]?.at??1e9],gy=H*0.86,drop=ip(f,[re,re+16],[-H*0.8,0],Easing.bounce),shake=f>=re&&f<re+18?Math.sin(f*3)*8:0;
 return <g transform={`translate(${shake},0)`}><Ground H={H} y={0.88}/>
  <g opacity={ip(f,[fa,fa+6],[0,1])}><ellipse cx={130} cy={gy-50} rx={62} ry={56} fill="#8a6a45" stroke="#5c452c" strokeWidth={5}/>   <T x={150} y={gy+40} s={fit(L[0].text,280,38)} c={INK}>{L[0].text}</T></g>
  <g transform={`translate(0,${drop})`} opacity={f>=re?1:0}><path d={`M560 ${gy} Q500 ${gy-420} 750 ${gy-450} Q1000 ${gy-420} 940 ${gy} Z`} fill="#3a2a3f" stroke="#1d1420" strokeWidth={6}/><path d={`M710 ${gy-450} L750 ${gy-500} L790 ${gy-450}`} fill="#3a2a3f" stroke="#1d1420" strokeWidth={6}/>
   <T x={750} y={gy-220} s={fit(L[1]?.text??'',300,64)} c={AMBER}>{L[1]?.text}</T></g>
  <Toon x={f>=re?400:300} y={H*0.88-144} s={1.5} f={f} mood={f>=re?'scared':'happy'} armL={f>=re?160:30} armR={f>=re?-160:-60} lean={f>=re?-8:0}/>
  {L[2]&&<g transform={`translate(500,${H*0.12}) scale(${pop(f,ti)})`}><rect x={-460} y={-48} width={920} height={96} rx={48} fill={AMBER}/><T x={0} y={0} s={fit(L[2].text,860,46)} c={NAVY}>{L[2].text}</T></g>}</g>;};

const KINDS:any={salary:Salary,stairs:Stairs,doors:Doors,phone:Phone,daycycle:Daycycle,offer:Offer,weights:Weights};
export const ToonScene=({L,H,p}:any)=>{const f=useCurrentFrame();useVideoConfig();const K=KINDS[p.kind];return K?<K L={L} H={H} p={p} f={f}/>:null;};
