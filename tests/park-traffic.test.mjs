import test from 'node:test';
import assert from 'node:assert/strict';
import { seed,career,construct,until,amenitiesZoo } from './helpers/park-visits.mjs';
import { stepArrivals } from '../src/game/visitors/arrivals.ts';
import { doorAvailable,reservations,streetPosition,EDGE_TICKS } from '../src/game/park/traffic.ts';
import { stepParkVisits,validFlow,pickStop,visitView } from '../src/game/park/guests.ts';
import { createSimulation } from '../src/game/core/simulation.ts';
import { brush } from '../src/game/park/planner.ts';
import { condition } from '../src/game/park/amenities.ts';
function road(sim,k,x,z,toX=x,toZ=z){
    construct(sim,{...brush(k,{x,z}),tool:'sweep',toX,toZ});
}
function fork(){
    const sim=createSimulation(seed());
    road(sim,'dirt',0,7,-14);
    road(sim,'paverWide',-4,6,-9);
    construct(sim,brush('tower',{x:-14,z:5}));
    sim.visitors(true);
    return sim;
}

const hours=l=>({...brush(l.kind,l),source:l.id,tool:'hours'});
const removing=l=>({...hours(l),tool:'remove'});

test('a guest replans at a fork, holds its seat and access cells, finishes service during closure, then frees the site',()=>{
    const sim=fork();
    try{
        const first=until(sim,v=>v.actors.some(a=>a.phase==='walk')).actors[0];
        const tower=sim.parkLots().find(l=>l.kind==='tower');
        const shortcut=sim.parkLots().find(l=>l.x===-7&&l.z===7);
        const later={...brush('tower',{x:-12,z:5}),source:tower.id,tool:'move'};
        assert.equal(sim.previewEdit(later).reason,'busy');
        assert.equal(sim.previewEdit(hours(shortcut)).reason,'invalid');
        construct(sim,removing(shortcut));
        let via=false;
        const serving=until(sim,v=>{
            const a=v.actors.find(g=>g.id===first.id);
            if(Math.floor(a.at.z)===6&&Math.floor(a.at.x)===-7){
                const detour=sim.parkLots().find(l=>l.x===-7&&l.z===6);
                assert.equal(sim.previewEdit(removing(detour)).reason,'busy');
                via=true;
            }
            return a.phase==='serve';
        },450);
        assert.ok(via);
        assert.ok(serving.actors.some(v=>v.id!==first.id&&v.phase!=='serve'));
        assert.equal(sim.previewEdit(removing(tower)).reason,'busy');
        assert.equal(sim.previewEdit(hours(tower)).price,0);
        construct(sim,hours(tower));
        const closed=career.parse(career.serialize(sim.snapshot()));
        assert.ok(closed.ok);
        assert.equal(pickStop(closed.value.park,condition(10)),undefined);
        const cold=createSimulation(closed.value);
        try{
            for(let n=0;n<500;n++){sim.advance(100);cold.advance(100)}
            assert.deepEqual(sim.snapshot(),cold.snapshot());
        }finally{cold.dispose()}
        sim.visitors(false);
        const final=until(sim,v=>!v.actors.length,700);
        assert.equal(final.usage.length,1);assert.equal(final.usage[0].count,1);
        assert.equal(final.entered,final.departed);
        construct(sim,later);
        const moved=sim.parkLots().find(l=>l.id===tower.id);
        assert.ok(moved.closed);assert.equal(moved.x,-12);
        construct(sim,hours(moved));
        assert.equal(pickStop(sim.snapshot().park,condition(10)).id,tower.id);
        sim.visitors(true);
        const back=until(sim,v=>v.usage[0].count===2);
        assert.ok(back.entered>final.entered);
        assert.ok(career.parse(career.serialize(sim.snapshot())).ok);
    }finally{sim.dispose()}
});

test('an active observation records occupied samples across reload and cancellation never credits an incomplete visit',()=>{
    for(const cancel of [true,false]){
        const sim=amenitiesZoo(['bench']);
        try{
            until(sim,v=>v.actors.some(a=>a.phase==='watch'));
            for(let i=0;i<14;i++)sim.advance(100);
            const mid=sim.snapshot(),v=mid.park.flow.guests[0];
            assert.equal(v.elapsed,14);assert.equal(v.occupied,14);
            const stored=career.serialize(mid);
            for(const bad of [a=>a.lane=0,a=>a.occupied=16,a=>a.welfare=1e6,a=>a.elapsed=30,a=>a.paid--,a=>a.wait=1]){
                const wire=JSON.parse(stored);bad(wire.park.flow.guests[0]);
                assert.equal(career.parse(JSON.stringify(wire)).ok,false,String(bad));
                assert.ok(career.parse(stored).ok);
            }
            const cold=createSimulation(career.parse(stored).value);
            try{
                if(cancel)cold.visitors(false);
                for(let n=0;n<16;n++)cold.advance(100);
                const s=cold.snapshot();
                assert.equal(s.visitorFlow.viewedTotal-mid.visitorFlow.viewedTotal,cancel?0:1);
                const f=s.visitorFlow.feedback.recent[0];
                assert.equal(f.reason,cancel?'closed':'none');
                assert.equal(f.samples,cancel?14:30);
                assert.equal(f.visitorId,'arrival-'+v.serial);
                if(!cancel)assert.equal(s.missions.objectives.viewingEvidence.visitorId,f.visitorId);
                assert.equal(s.admissions.length,mid.admissions.length);
                assert.ok(career.parse(career.serialize(s)).ok);
            }finally{cold.dispose()}
        }finally{sim.dispose()}
    }
});

test('a controlled burst protects both ends, the full queue, crossing lanes and the paid exit to an empty gate',()=>{
    const sim=fork(),s=sim.snapshot();sim.dispose();
    const seen=new Set(),phases=new Set(),exited=new Set();
    let minimum=Infinity,full=0,paired=0;
    const previous=new Set();
    for(let n=0;n<2000;n++){
        // Inject demand, keeping actual arrivals, payments, routes and visitor clocks.
        if(n===1000)s.visitorFlow.open=false;
        s.tick++;s.gameTimeMs=s.tick*100;s.visitorFlow.cooldownTicks=0;
        stepArrivals(s,doorAvailable);stepParkVisits(s);
        const guests=s.park.flow?.guests??[],slots=reservations(guests);
        const ids=new Set(guests.map(v=>v.serial));
        assert.equal(slots.size,guests.length+guests.filter(v=>v.next).length);
        assert.equal(guests.length,ids.size);
        const active=guests.filter(v=>v.lot);
        assert.ok(active.length<=2);
        if(active.length===2){
            full++;
            assert.equal(pickStop(s.park,condition(20)),undefined);
        }
        if(guests.some(g=>g.phase==='serve')&&guests.some(g=>g.phase==='watch'))paired++;
        for(const id of previous)if(!ids.has(id)){exited.add(id);previous.delete(id)}
        for(const g of guests){
            assert.equal(exited.has(g.serial),false);
            phases.add(g.phase);seen.add(g.serial);previous.add(g.serial);
            if(g.next)assert.ok(g.progress>0&&g.progress<EDGE_TICKS);
            const a=streetPosition(g);
            for(const o of guests)if(o.serial>g.serial){
                const b=streetPosition(o);
                minimum=Math.min(minimum,Math.hypot(a.x-b.x,a.z-b.z));
            }
        }
        // Include the legacy entrance bays when checking park exits.
        for(const atGate of s.visitors)for(const g of guests){
            const a=atGate.position,b=streetPosition(g);
            minimum=Math.min(minimum,Math.hypot(a.x-b.x,a.z-b.z));
        }
        assert.ok(validFlow(s,s.park));
        if(n>=1000&&!guests.length&&!s.visitors.length)break;
    }
    assert.ok(minimum>=.18,String(minimum));
    assert.ok(full&&paired);
    assert.deepEqual(phases,new Set(['approach','watch','walk','line','serve','home','meet']));
    assert.equal(visitView(s).actors.length,0);
    assert.equal(s.visitors.length,0);
    assert.equal(seen.size,s.admissions.length);
    assert.deepEqual(exited,seen);
    assert.equal(new Set(s.admissions.map(a=>a.visitorId)).size,seen.size);
    assert.equal(s.park.flow.entered,s.park.flow.departed);
});

test('an admission stays put for its first tick while a returning guest advances',()=>{
    const gate={x:1,z:8};
    for(const z of [7,9])for(const dx of [-1,1]){
        const next={x:1,z};
        const fresh={at:gate,lane:0,next,toLane:0,progress:EDGE_TICKS/2};
        for(let progress=1;progress<EDGE_TICKS;progress++){
            const home={serial:543,at:{x:1+dx,z},lane:1,next,toLane:1,progress};
            const s={world:{gate},park:{flow:{guests:[home]}}};
            const admitted=doorAvailable(s,next);
            let nearest=Infinity;
            for(let i=0;i<=EDGE_TICKS;i++){
                const a=streetPosition(home,i+1),b=streetPosition(fresh,i);
                nearest=Math.min(nearest,Math.hypot(a.x-b.x,a.z-b.z));
            }
            if(z===7&&dx===-1&&progress===2){
                assert.ok(nearest<.18&&nearest>.179);
                assert.equal(admitted,false);
            }
            if(admitted)assert.ok(nearest>=.18,JSON.stringify({z,dx,progress,nearest}));
            if(progress===11)assert.ok(admitted);
        }
    }
    const next={x:1,z:7},guest={at:next,lane:0,serial:613,next:null,toLane:0,progress:0};
    assert.ok(!doorAvailable({world:{gate},park:{flow:{guests:[guest]}}},next));
    assert.ok(doorAvailable({world:{gate},park:{flow:{guests:[]}}},next));
});
