import assert from 'node:assert/strict';
import test from 'node:test';
import { createSimulation } from '../src/game/core/simulation.ts';
import { createInitialState } from '../src/game/core/initial-state.ts';
import { initialPark } from '../src/game/core/park-state.ts';
import { parkCodec } from '../src/game/persistence/save-v6.ts';
import { validateSaveV5 } from '../src/game/persistence/save-v5.ts';
import { debit,economyView } from '../src/game/economy/spending.ts';
import { compactFinance } from '../src/game/economy/journal.ts';
import { readBaselineStates } from '../scripts/qa/zebra/baseline-fixtures.mjs';
import { landCell,parcelAt,survey,boundsOf,inLand } from '../src/game/park/land.ts';
import { toScene,sceneToCell } from '../src/game/world/scene-coordinates.ts';
import { preparedZebraCare } from './helpers/zebra-care-play.mjs';
import { acquire,buy } from './helpers/park-land.mjs';

const codec=parkCodec('career'),fresh=()=>codec.prepare(createInitialState());
const core=acquire(fresh(),[]);
const load=s=>codec.parse(codec.serialize(s)).value;
const west={x:-1,z:9};
const max=Array.from({length:15},(_,i)=>i+1);
const quote=(sim,id=1)=>survey(sim.landView(),id).offer;

test('9,984 cells have unique, stable world and scene coordinates, including seams and negative indices',()=>{
    const seen=new Set();
    for(let id=0;id<16;id++){
        const a=boundsOf(id);
        for(let dx=0;dx<a.width;dx++)for(let dz=0;dz<a.height;dz++){
            const p={x:a.x+dx,z:a.z+dz};
            assert.equal(parcelAt(p),id);
            const here=toScene(p,core.world);
            assert.deepEqual(sceneToCell(here,core.world),p);
            seen.add(JSON.stringify(here));
        }
    }
    assert.equal(seen.size,9984);
    for(const point of [{x:-73,z:2},{x:-1,z:-79},{x:24,z:14},{x:-20,z:26},{x:0,z:0.2},{x:NaN,z:0},null]){
        assert.equal(parcelAt(point),-1);
        assert.equal(landCell(core,point),'bounds');
    }
    for(const n of [-1,16,0.5,'1',Infinity])assert.throws(()=>boundsOf(n),RangeError);
    assert.equal(parcelAt({x:-24,z:-26}),5);
    assert.equal(parcelAt({x:-25,z:-27}),10);
    assert.deepEqual(boundsOf(0),{x:0,z:0,width:24,height:26});
});

test('unchanged approach, occupied aviary, creek, paths, future extension and free west seam are distinct',()=>{
    const old=createInitialState();
    assert.deepEqual(toScene(old.world.gate,old.world),toScene(core.world.gate,core.world));
    assert.equal(landCell({...old,park:initialPark('career')},{x:12,z:10}),'reserved');
    assert.equal(landCell(core,core.world.habitats[0].cells[0]),'occupied');
    assert.equal(landCell(core,{x:0,z:0}),'occupied');
    assert.equal(landCell(core,core.world.gate),'path');
    assert.equal(landCell(core,core.world.tiles.find(t=>t.terrain==='creek').cell),'creek');
    assert.equal(landCell(core,west),'unowned');
    assert.equal(inLand(core.park,west),false);
    const s=acquire(core,[1]);
    for(let x=-6;x<0;x++)assert.equal(landCell(s,{x,z:8}),'entry');
    assert.equal(landCell(s,west),'free');
    assert.equal(inLand(s.park,west),true);
    assert.equal(landCell(s,{x:-7,z:8}),'free');
    assert.equal(landCell(s,{x:0,z:9}),'free');
    assert.deepEqual(s.world,core.world);
});

test('unclaimed, diagonal, isolated, duplicate, stale, repriced, invalid, cancelled, tampered and paused purchases have no effects',()=>{
    const locked=createSimulation(fresh());
    assert.equal(locked.prepareLand(quote(locked)).reason,'locked');
    locked.dispose();
    const sim=createSimulation(core);
    try{
        const old=sim.snapshot(),q=quote(sim);
        for(const [offer,reason] of [[quote(sim,0),'owned'],[quote(sim,5),'edge'],[quote(sim,2),'edge'],
            [quote(sim,16),'bounds'],[{...q,command:q.command-1},'stale'],[{...q,operation:0},'stale'],
            [{...q,price:1},'stale'],[{...q,free:true},'invalid'],[null,'invalid']]){
            assert.equal(sim.prepareLand(offer).reason,reason);
            assert.deepEqual(sim.snapshot(),old);
        }
        const cancelled=sim.prepareLand(q);
        assert.ok(cancelled.ok);
        assert.deepEqual(sim.snapshot(),old);
        cancelled.state.currency++;
        assert.equal(sim.acceptCommittedLand(cancelled.state,q),false);
        const wrong=sim.prepareLand(quote(sim,4));
        assert.equal(sim.acceptCommittedLand(wrong.state,q),false);
        sim.setPaused(true);
        assert.equal(sim.prepareLand(q).reason,'paused');
        assert.deepEqual(sim.snapshot(),old);
        sim.setPaused(false);
        const events=[];
        sim.subscribe(e=>events.push(e.type));
        const result=sim.prepareLand(q);
        assert.equal(sim.acceptCommittedLand(load(result.state),q),true);
        assert.equal(sim.acceptCommittedLand(result.state,q),false);
        assert.deepEqual(events,['economy-changed']);
        const paid=sim.snapshot();
        assert.equal(paid.currency,old.currency-50);
        assert.equal(sim.prepareLand(q).reason,'stale');
        assert.equal(sim.prepareLand(quote(sim)).reason,'owned');
        assert.equal(sim.prepareLand(quote(sim,5)).ok,true);
        assert.deepEqual(sim.snapshot(),paid);
    }finally{sim.dispose()}
});

test('a paid purchase leaves basic care and refill money available exactly at the threshold',()=>{
    for(const [balance,ok] of [[201,false],[202,true]]){
        const s=structuredClone(core);
        assert.equal(debit(s,s.currency-balance,'supplies','fee','test-expense'),null);
        s.economy.nextCommand++;
        const sim=createSimulation(load(s));
        try{
            assert.equal(sim.landView().reserve,152);
            const result=sim.prepareLand(quote(sim));
            assert.equal(result.ok,ok);
            if(ok)assert.equal(load(result.state).currency,152);
            else assert.equal(result.reason,'funds');
            assert.deepEqual(sim.snapshot(),s);
        }finally{sim.dispose()}
    }
});

test('V1 in progress and mature V5 retain their gate, residents, IDs, welfare and daily cash flow across investment and compaction',()=>{
    const mature=preparedZebraCare();
    const v5=mature.snapshot();
    mature.dispose();
    const v1=readBaselineStates().find(f=>f.id==='v1-midQ02').state;
    for(const [source,ids,cost] of [[v1,[4,5,1],160],[v5,max,1080]]){
        const before=codec.parse(JSON.stringify(source)).value;
        const sim=createSimulation(before);
        try{
            const base=sim.snapshot(),a=economyView(base);
            const paid=buy(sim,ids);
            assert.deepEqual(paid.world,base.world);
            assert.deepEqual(paid.animals,base.animals);
            assert.deepEqual(paid.visitors,base.visitors);
            assert.equal(sim.landView().paid,cost);
            assert.equal(sim.landView().balance,base.currency-cost);
            assert.deepEqual(paid.park.parcels,[0,...ids]);
            assert.ok(validateSaveV5(JSON.parse(codec.serialize(paid)).zoo).ok);
            const b=economyView(paid);
            assert.equal(b.operatingNet,a.operatingNet);
            assert.equal(b.supplies,a.supplies);
            assert.equal(b.construction,a.construction+cost);
            assert.equal(b.spent,a.spent+cost);
            assert.equal(b.net,a.net-cost);
            assert.ok(compactFinance(paid,[],true));
            const reopened=createSimulation(load(paid));
            try{
                assert.deepEqual(reopened.snapshot(),paid);
                assert.equal(reopened.landView().paid,cost);
                assert.equal(reopened.economyView().construction,b.construction);
                assert.equal(reopened.prepareLand(quote(reopened,1)).reason,'owned');
                if(source===v1)assert.deepEqual(load(buy(reopened,[2])).park.parcels,[0,4,5,1,2]);
            }finally{reopened.dispose()}
        }finally{sim.dispose()}
    }
});

test('a parcel cannot be introduced or detached from its deed or posted expense in a V6 payload',()=>{
    const good=codec.serialize(acquire(core,[1,5]));
    for(const corrupt of [
        d=>delete d.park.deeds,d=>d.park.parcels.push(4),d=>d.park.parcels.reverse(),
        d=>d.park.deeds.reverse(),d=>d.park.deeds[0].command++,d=>d.park.deeds[0].tick++,
        d=>d.park.deeds[0].cost++,d=>d.park.deeds[0].price=0,d=>d.park.deeds[0].operation++,
        d=>d.zoo.ledger.at(-1).relatedId='no-deed',d=>d.park.nextOperation--,
        d=>{d.park.parcels=[0];delete d.park.deeds},
    ]){
        const d=JSON.parse(good);
        corrupt(d);
        assert.equal(codec.parse(JSON.stringify(d)).ok,false,String(corrupt));
        assert.ok(codec.parse(good).ok);
    }
    const unpaid=JSON.parse(codec.serialize(core));
    unpaid.park.parcels.push(1);
    assert.equal(codec.parse(JSON.stringify(unpaid)).ok,false);
});
