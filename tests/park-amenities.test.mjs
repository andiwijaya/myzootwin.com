import assert from 'node:assert/strict';
import test from 'node:test';
import { amenitiesZoo,until,career,construct } from './helpers/park-visits.mjs';
import { createSimulation } from '../src/game/core/simulation.ts';
import { compactFinance } from '../src/game/economy/journal.ts';
import { debit } from '../src/game/economy/spending.ts';
import { landReserve } from '../src/game/park/land.ts';
import { brush,plan } from '../src/game/park/planner.ts';
import { catalog } from '../src/game/park/catalog.ts';
import { amenities,amenityList,condition,receive,benefit } from '../src/game/park/amenities.ts';
import { createParkPeople,servicePose } from '../src/game/render3d/park-people.ts';

const serving=({actors})=>actors.some(v=>v.phase==='serve');
const headingHome=({actors})=>actors.some(v=>v.phase==='home');
for(const kind of amenityList)test('a paid animal visit continues to '+kind+' with the same person and a single measurable effect',()=>{
    const spec=amenities[kind];
    const full=condition(100),before=structuredClone(full);
    assert.equal(benefit(full,kind),0);
    assert.equal(receive(full,kind),0);
    assert.deepEqual(full,before);
    const low=condition(46);
    const change=benefit(low,kind);
    assert.equal(change,Math.min(54,spec.points));
    assert.equal(receive(low,kind),change);
    assert.equal(low[spec.need],46+change);
    const sim=amenitiesZoo([kind]);
    try{
        assert.equal(catalog[kind].family,'facility');
        const active=until(sim,serving);
        const a=active.actors.find(p=>p.phase==='serve');
        assert.equal(a.site.kind,kind);
        const state=sim.snapshot();
        assert.equal(state.visitors.some(g=>g.id===a.id),false);
        assert.ok(sim.visitorView().ids.includes(a.id));
        assert.equal(sim.visitorView().ids.filter(id=>id===a.id).length,1);
        const admission=state.admissions.find(item=>item.visitorId===a.id);
        assert.ok(admission);
        assert.equal(state.ledger.filter(e=>e.relatedId===admission.id).length,1);
        const remove={...brush(kind,{x:0,z:0}),tool:'remove',source:a.site.id};
        assert.equal(sim.previewEdit(remove).reason,'busy');
        const settled=servicePose({...a,use:.5},250);
        assert.ok(settled.badge);
        assert.notEqual(settled.z,servicePose({...a,use:0},250).z);
        assert.equal(settled.hidden,['wc','prayer','aid'].includes(kind));
        assert.deepEqual(servicePose({...a,use:.5},0,true),servicePose({...a,use:.5},830,true));
        const render=createParkPeople(state.world);
        render.update({...active,actors:[{...a,use:.5}]},490,false);
        assert.ok(render.group.children.some(m=>m.name==='Visitor note'&&m.count===1));
        for(const mesh of render.group.children)assert.ok(mesh.instanceMatrix.array.every(Number.isFinite));
        render.dispose();assert.equal(render.group.children.length,0);
        const activeBefore=career.serialize(state);
        sim.setPaused(true);sim.advance(45_000);
        assert.equal(career.serialize(sim.snapshot()),activeBefore);
        sim.setPaused(false);
        const cold=createSimulation(career.parse(activeBefore).value);
        try{
            const after=until(sim,headingHome,spec.duration+1);
            assert.equal(after.usage[0].count,1);
            assert.equal(after.usage[0].gain,change);
            const done=after.actors.find(v=>v.id===a.id);
            assert.equal(done.needs[spec.need]-a.needs[spec.need],change);
            assert.equal(done.animal,a.animal);
            assert.equal(done.score,change);
            until(cold,headingHome,spec.duration+1);
            assert.deepEqual(cold.snapshot(),sim.snapshot());
            assert.equal(sim.snapshot().admissions.filter(entry=>entry.visitorId===a.id).length,1);
            sim.visitors(false);
            const final=until(sim,v=>!v.actors.length,240);
            assert.equal(final.entered,final.departed);assert.deepEqual(final.usage,after.usage);
            assert.ok(sim.previewEdit(remove).quote);
            construct(sim,remove);
            assert.equal(sim.parkLots().some(l=>l.kind===kind),false);
            assert.ok(career.parse(career.serialize(sim.snapshot())).ok);
        }finally{cold.dispose()}
    }finally{sim.dispose()}
});

test('cold active service retains admission across finance compaction and rejects each broken park reference',()=>{
    const sim=amenitiesZoo(['bench','spring']);
    try{
        until(sim,serving);
        const state=sim.snapshot();
        const valid=career.serialize(state);
        for(const corrupt of [
            (_g,f)=>f.entered++,(_g,f)=>f.departed++,(g,f)=>f.guests.push({...g}),
            g=>g.serial=65012,g=>g.paid++,g=>g.lot=7000,g=>g.phase='arrived',
            g=>g.elapsed=400,g=>g.at.x--,g=>g.next={x:90,z:9},g=>g.needs.energy=120,
            g=>g.animal=102,g=>g.score=-1,g=>g.direction=6,g=>g.progress=1,
            (_g,f)=>f.usage.push({kind:'tree',count:1,gain:20})
        ]){
            const wire=JSON.parse(valid);
            corrupt(wire.park.flow.guests[0],wire.park.flow);
            assert.equal(career.parse(JSON.stringify(wire)).ok,false,String(corrupt));
            assert.ok(career.parse(valid).ok);
        }
        assert.ok(compactFinance(state,[],true));
        const cold=createSimulation(career.parse(career.serialize(state)).value);
        try{
            const after=until(cold,headingHome,80);
            assert.equal(after.usage[0].count,1);assert.equal(after.usage[0].kind,'bench');
            assert.equal(cold.economyView().ticketIncome,sim.economyView().ticketIncome);
        }finally{cold.dispose()}
    }finally{sim.dispose()}
});

test('closing entry en route cancels the service before any gain and returns the same visitor to the gate',()=>{
    const sim=amenitiesZoo(['picnic']);
    try{
        const first=until(sim,v=>v.actors.some(a=>a.phase==='walk'));
        sim.advance(100);
        const serial=first.actors[0].serial;
        sim.visitors(false);
        const cancel=until(sim,headingHome,8);
        assert.equal(cancel.actors[0].serial,serial);
        const final=until(sim,v=>!v.actors.length,160);
        assert.equal(final.departed,1);assert.deepEqual(final.usage,[]);
        assert.ok(career.parse(career.serialize(sim.snapshot())).ok);
    }finally{sim.dispose()}
});

for(const kind of ['info','carpark','aid','deck','tower'])test(kind+' requires a connected entrance and charges its exact build price above the care reserve',()=>{
    const {price,width,depth}=catalog[kind];
    const sim=amenitiesZoo([]);
    try{
        const draft=brush(kind,{x:-width-1,z:7-depth});
        assert.equal(sim.previewEdit(draft).reason,'service');
        construct(sim,{...brush('dirt',{x:-2,z:7}),tool:'sweep',toX:-width-1});
        assert.equal(sim.previewEdit(draft).quote.price,price);
        for(const short of [1,0]){
            const low=sim.snapshot();
            assert.equal(debit(low,low.currency-landReserve(low)-price+short,'supplies','fee','test-expense'),null);
            low.economy.nextCommand++;
            assert.ok(career.parse(career.serialize(low)).ok);
            const before=career.serialize(low);
            assert.equal(plan(low,draft).reason,short?'funds':null);
            assert.equal(career.serialize(low),before);
        }
        const initial=sim.snapshot().currency;
        construct(sim,draft);
        const ready=sim.snapshot();
        assert.equal(ready.currency,initial-price);
        assert.equal(ready.park.accounts.amounts.construction,price+catalog.dirt.price*(width+2));
        assert.ok(career.parse(career.serialize(ready)).ok);
    }finally{sim.dispose()}
});
