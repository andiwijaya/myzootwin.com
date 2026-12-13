import assert from 'node:assert/strict';
import {preparedZebraCare} from './zebra-care-play.mjs';
import {zebraAccessView} from '../../src/game/world/zebra-access.ts';
import {validateSaveV5} from '../../src/game/persistence/save-v5.ts';
import {createSimulation} from '../../src/game/core/simulation.ts';
import {career} from './park-visits.mjs';
export function fiveSeed(){
 const sim=preparedZebraCare();
 try{
   for(let i=0;i<8&&!zebraAccessView(sim.snapshot()).connected;i++)assert.ok(sim.buildPath(zebraAccessView(sim.snapshot()).path.cell,sim.commandRevision()).ok);
   assert.ok(zebraAccessView(sim.snapshot()).connected);
   sim.visitors(false);
   for(let n=0;n<6000&&sim.visitorView().active;n++)sim.advance(100);
   assert.equal(sim.visitorView().active,0);
   const s=sim.snapshot();assert.ok(validateSaveV5(s).ok);assert.equal(s.animals.length,14);return s;
 }finally{sim.dispose()}
}
import {acquire} from './park-land.mjs';
import {construct} from './park-visits.mjs';
import {network,findWay} from '../../src/game/park/paths.ts';
import {brush} from '../../src/game/park/planner.ts';
import {stepArrivals} from '../../src/game/visitors/arrivals.ts';
import {doorAvailable,reservations,streetPosition,EDGE_TICKS,WAIT_LIMIT,TOUR_LIMIT} from '../../src/game/park/traffic.ts';
import {stepParkVisits,validFlow} from '../../src/game/park/guests.ts';
import {retireClosedProofs,totals} from '../../src/game/economy/journal.ts';
import {amenities} from '../../src/game/park/amenities.ts';
export function longPath(wide){
    const sim=createSimulation(acquire(career.prepare(fiveSeed()),[1,2]));
    try{
        const paint=(kind,x,z,toX=x,toZ=z,turn=0)=>construct(sim,{...brush(kind,{x,z},turn),tool:'sweep',toX,toZ});
        const street=wide?'dirtWide':'dirt';
        paint(street,0,7,-6);
        paint('river',-7,7);
        paint(wide?'rope':'bridge',-7,7);
        paint(street,-8,7,-46);
        for(let i=0;i<4;i++){
            const x=i%2?-8:-46,toX=i%2?-46:-8,z=8+i*2;
            paint(street,x,z,x,z+1);
            paint(street,x+Math.sign(toX-x),z+1,toX);
        }
        paint('bench',-9,14,-46);
        paint('bench',-9,16,-20,16,2);
        const state=sim.snapshot();
        assert.ok(career.parse(career.serialize(state)).ok);
        return state;
    }finally{sim.dispose()}
}

const quantile=(a,p)=>a.slice().sort((x,y)=>x-y)[Math.ceil(p*a.length)-1];
/** Exogenous demand only. Animal needs and costs are held fixed to isolate
 * visitor traffic. No pre-filled seats, invented ticket credits or culling.
 * All movement, gate transactions, families, services and returns are real. */
export function stress(s,target,record){
    assert.ok(career.parse(career.serialize(s)).ok);
    const nav=network(s),g=s.world.gate;
    const reach=Math.max(...Array.from(nav.parent.keys(),tag=>findWay(nav,g,nav.paths.get(tag)).length-1));
    const longestService=Math.max(...Object.values(amenities).map(k=>k.duration));
    const minSpeed=1/EDGE_TICKS;
    // The oldest single-file return may need to clear two claims per
    // predecessor. Allow one whole additional trip and a full service wave.
    const deadline=2*Math.ceil((reach+2*(target+3))/minSpeed)+longestService+WAIT_LIMIT+120;
    const times=[],waiting=[],spawn=new Map(),admitted=new Map(),exits=new Set();
    const byHabitat={},roles=new Set(),prior=totals(s);
    let closed=0,t=0,active=new Set(),peak=0,peakQueue=0,peakHeld=0,maxWait=0,maxStay=0;
    let totalMoving=0,use=0,minimum=Infinity,crossed=0,secondLane=0,largestTick=0;
    const origin=s.tick;
    s.visitorFlow.open=true;
    for(;t<target*120+TOUR_LIMIT+deadline;){
        t++;s.tick++;s.gameTimeMs=s.tick*100;s.visitorFlow.cooldownTicks=0;
        const started=performance.now(),count=s.admissions.length;
        const views=stepArrivals(s,doorAvailable);
        views.push(...stepParkVisits(s));
        retireClosedProofs(s);
        const elapsed=performance.now()-started;
        times.push(elapsed);largestTick=Math.max(largestTick,elapsed);
        for(const e of views)byHabitat[e.habitatId]=(byHabitat[e.habitatId]??0)+1;
        const people=s.park.flow?.guests??[],gate=s.visitors;
        const keys=new Set(),slots=reservations(people),positions=[];
        assert.ok(gate.length<=3&&people.length<=target);
        assert.equal(slots.size,people.length+people.filter(v=>v.next).length);
        peakHeld=Math.max(peakHeld,slots.size);peak=Math.max(peak,people.length);peakQueue=Math.max(peakQueue,gate.length);
        for(const v of gate){
            const id=v.arrival.serial;
            if(!spawn.has(id))spawn.set(id,t);
            positions.push({id,phase:v.phase,...v.position});keys.add(id);
        }
        for(const v of people){
            assert.ok(spawn.has(v.serial));
            positions.push({id:v.serial,phase:v.phase,...streetPosition(v)});
            keys.add(v.serial);roles.add(v.phase);
            if(v.at.x===-7&&v.at.z===7)crossed++;
            if(v.lane===2||v.lane===3)secondLane++;
            if(v.phase!=='meet')maxWait=Math.max(maxWait,v.wait);
            maxStay=Math.max(maxStay,s.tick-v.started);
        }
        assert.equal(keys.size,people.length+gate.length);
        for(const id of keys)assert.ok(!exits.has(id));
        for(const id of active)if(!keys.has(id))exits.add(id);
        active=keys;
        if(s.admissions.length!==count){
            const a=s.admissions.at(-1),serial=Number(a.visitorId.slice(8));
            assert.ok(!closed&&!admitted.has(serial)&&spawn.has(serial));
            assert.equal(a.tick,s.tick);assert.equal(a.entry.price,10);
            admitted.set(serial,a.tick);waiting.push(t-spawn.get(serial));
        }
        let walkers=0;
        for(let a=0;a<positions.length;a++){
            const v=positions[a];
            assert.ok(Number.isFinite(v.x)&&Number.isFinite(v.z));
            if(['entering','approach','home','walk'].includes(v.phase))walkers++;
            for(let b=a+1;b<positions.length;b++){
                const w=positions[b],dx=v.x-w.x,dz=v.z-w.z;
                if(Math.abs(dx)>1||Math.abs(dz)>1)continue;
                const d=dx*dx+dz*dz;
                minimum=Math.min(minimum,d);
                if(d<.18**2)assert.fail(JSON.stringify({t,target,v,w,d:Math.sqrt(d)}));
            }
        }
        if(walkers){totalMoving+=walkers;use++}
        assert.ok(validFlow(s,s.park),'broken ownership at '+t);
        if(!closed&&people.length===target){
            closed=t;
            const snapshot=career.serialize(s);
            record?.(snapshot);
            s=career.parse(snapshot).value;
            s.visitorFlow.open=false;s.visitorFlow.cooldownTicks=0;
        }
        if(closed&&t>closed+deadline)assert.fail('drain exceeded bound '+JSON.stringify(people.slice(0,2)));
        if(closed&&!keys.size)break;
    }
    const end=totals(s);
    assert.ok(closed);
    assert.equal(active.size,0);
    assert.equal(exits.size,spawn.size);
    assert.equal(admitted.size,end.counts.ticket-prior.counts.ticket);
    assert.equal(end.amounts.ticket-prior.amounts.ticket,10*admitted.size);
    assert.equal(s.park.flow.entered,s.park.flow.departed);
    assert.equal(s.park.flow.entered,admitted.size);
    assert.equal(peak,target);assert.ok(maxWait<=deadline&&t-closed<=deadline);assert.ok(career.parse(career.serialize(s)).ok);
    return {origin,target,peak,peakQueue,peakHeld,reach,minSpeed,longestService,deadline,closed,drain:t-closed,
        ticks:t,minimum:Math.sqrt(minimum),maxWait,maxStay,crossed,secondLane,use,totalMoving,
        phases:[...roles],spawned:spawn.size,exited:exits.size,paid:admitted.size,paidExits:[...admitted.keys()].filter(k=>exits.has(k)).length,
        coins:end.amounts.ticket-prior.amounts.ticket,observations:byHabitat,services:s.park.flow.usage,
        waitTicks:{p50:quantile(waiting,.5),p95:quantile(waiting,.95)},
        stepMs:{p50:quantile(times,.5),p95:quantile(times,.95),max:largestTick,total:times.reduce((a,b)=>a+b,0)}};
}
