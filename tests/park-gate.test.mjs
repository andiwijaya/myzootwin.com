import test from 'node:test';
import {seed} from './helpers/park-visits.mjs';
import {stepArrivals,arrivalPosition,crossesDoor} from '../src/game/visitors/arrivals.ts';
import {visitTargetForState} from '../src/game/visitors/graph.ts';
import {ownsCorridor} from '../src/game/visitors/navigation.ts';
import {attractionView} from '../src/game/visitors/attraction.ts';
import assert from 'node:assert/strict';

const base=seed();
function corridor(dir){
 const s=structuredClone(base),w=s.world,g=w.gate;
 for(const t of w.tiles){
   const {x,z}=t.cell;
   t.path=(x===g.x&&z===g.z)||(z===g.z+dir&&x>=g.x&&x<=5);
 }
 const h=w.habitats[0];h.cells=[{x:6,z:g.z+dir}];h.viewingCell={x:5,z:g.z+dir};
 for(const a of s.animals)a.welfare=35;
 s.visitorFlow.open=true;
 return s;
}
function next(s){s.tick++;s.gameTimeMs=s.tick*100;return stepArrivals(s)}

// Exercise both directions on the actual gate step. Synthetic terrain and
// fixed animal welfare isolate the gate decision from habitat construction.
function gateTrial(dir,scenario){
 const s=corridor(dir),f=s.visitorFlow,g=s.world.gate;
 const ticks=scenario==='return'?295:149;
 // A southbound departure turns 180 degrees before crossing the gate.
 // Offset the warmup for return, so the identical probe clock samples
 // the last step into gate center in both cases.
 const shift=scenario==='return'&&dir<0?14:0;
 s.tick+=shift;
 for(let n=shift;n<ticks;n++)next(s);
 const v=s.visitors[0];
 assert.equal(v.phase,scenario==='return'?'leaving':'viewing');
 assert.equal(v.entry.status,'paid');
 if(scenario==='full'||scenario==='one'){
    for(const slot of scenario==='full'?[0,2]:[0]){
        const serial=f.nextSerial++;
        s.visitors.push({id:'arrival-'+serial,phase:'arrival',position:arrivalPosition(g,slot,0),
            route:[{...g}],routeIndex:0,satisfaction:null,experience:{samples:0,occupiedSamples:0,welfareHundredths:0,feedback:null},
            entry:{status:'pending',tick:null,reason:'none'},admissionId:null,arrival:{serial,slot,spawnTick:s.tick},journey:null});
    }
 }
 const n=f.nextSerial,count=s.visitors.length;
 f.cooldownTicks=scenario==='cooldown'?12:0;
 const old=f.cooldownTicks;
 next(s);
 assert.ok(ownsCorridor(v));
 const {x,z}=v.position;
 const spawned=f.nextSerial>n;
 const atDoor=Math.abs(x-g.x-.5)<.66&&Math.abs(z-g.z-.5)<.66;
 const legacyZ=z>g.z-.16;
 const a=attractionView(s);
 const reason=spawned?'spawned':count>=3?'full':old?'cooldown':atDoor?'local occupancy':legacyZ?'Z only, outside gate':'unknown';
 if(scenario==='return')assert.equal(atDoor,true);
 const slot=spawned?s.visitors.at(-1).arrival.slot:null;
 let closest=Infinity;
 if(scenario==='empty'||scenario==='one'||scenario==='full'){
   for(let i=0;i<205;i++){
    for(const p of s.visitors)for(const q of s.visitors)if(p.id!==q.id){
     closest=Math.min(closest,Math.hypot(p.position.x-q.position.x,p.position.z-q.position.z));
    }
    next(s);
   }
 }
 return {gate:g,dir,scenario,tick:base.tick+ticks+1,nodes:visitTargetForState(s).route.length,welfare:a.welfare,interval:a.intervalTicks,old,count,x,z,atDoor,legacyZ,spawned,slot,reason,closest:Number.isFinite(closest)?Number(closest.toFixed(4)):null};
}
function surveyGate(){return ['empty','one','full','return','cooldown'].flatMap(s=>[-1,1].map(d=>gateTrial(d,s)))}

test('mirrored approach, same cooldown, graph, elapsed time, welfare and one paid visitor',()=>{
 const rows=surveyGate();
 for(const row of rows){
   const allow=row.scenario==='one'||row.scenario==='empty';
   assert.equal(row.spawned,allow,JSON.stringify(row));
   assert.equal(row.nodes,6);
   assert.equal(row.welfare,35);
   assert.equal(row.interval,406);
   if(allow)assert.equal(row.slot,row.scenario==='one'?2:0);
   if(row.closest!==null)assert.ok(row.closest>=.18);
   const pair=rows.find(v=>v.scenario===row.scenario&&v.dir!==row.dir);
   for(const item of ['tick','count','old','spawned','slot','reason','atDoor'])assert.equal(row[item],pair[item]);
 }
});
test('gate footprint protects both ends and both sides with local extent only',()=>{
 const g={x:1,z:8};
 for(const axis of ['x','z'])for(const offset of [-1,1]){
   const mid={x:g.x+.5,z:g.z+.5};
   for(const [delta,want] of [[.659,true],[.661,false],[10,false]]){
      assert.equal(crossesDoor(g,{...mid,[axis]:mid[axis]+offset*delta}),want);
   }
 }
});
