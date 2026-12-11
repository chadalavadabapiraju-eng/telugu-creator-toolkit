import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {planSeries,asset} from '../plan.mjs';
const base=JSON.parse(fs.readFileSync(new URL('../../../examples/series/day.synthetic.json',import.meta.url),'utf8'));
const copy=()=>structuredClone(base);
test('one frame schedule drives panel and reordered reel props',()=>{
 const c=copy();c.reelOrder.reverse();const p=planSeries(c);
 assert.equal(p.duration,60);assert.equal(p.longProps.segments[1].from,30);
 assert.equal(p.reelProps.segments[0].panel,1);assert.equal(p.reelProps.segments[1].from,30);
 assert.equal(p.longProps.segments[1].clip,'ai-1.mp4');
 assert.equal(p.planHash,planSeries(c).planHash);
 c.segments[0].captions[0].text='మార్పు';assert.notEqual(planSeries(c).planHash,p.planHash);
});
test('rejects machine paths, traversal and URLs',()=>{for(const x of ['/etc/a','../a','x/../a','C:/private/a','x\\a','https://example.com/x'])assert.throws(()=>asset(x));});
test('rejects invalid timing and overlapping captions',()=>{
 for(const frames of [0,-1,1.2,Infinity]){const c=copy();c.segments[0].frames=frames;assert.throws(()=>planSeries(c));}
 const c=copy();c.segments[0].captions.push({at:1,end:20,text:'మాట'});assert.throws(()=>planSeries(c),/overlap/);
});
test('requires disclosure and listening footage for AI',()=>{
 const c=copy();c.segments[1].aiDisclosure=false;assert.throws(()=>planSeries(c),/Disclosure/);
 c.segments[1].aiDisclosure=true;delete c.segments[1].listening;assert.throws(()=>planSeries(c));
});
test('rejects unknown reel ids, duplicate segment ids, bad face centres and bad panels',()=>{
 let c=copy();c.reelOrder=['missing'];assert.throws(()=>planSeries(c));
 c=copy();c.segments[1].id='intro';assert.throws(()=>planSeries(c));
 c=copy();c.segments[0].centerX=2;assert.throws(()=>planSeries(c));
 c=copy();c.panels.push(c.panels[0]);assert.throws(()=>planSeries(c));
});
