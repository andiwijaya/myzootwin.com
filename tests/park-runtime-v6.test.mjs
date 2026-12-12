import { acquire,buy } from './helpers/park-land.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialState } from '../src/game/core/initial-state.ts';
import { createSimulation } from '../src/game/core/simulation.ts';
import { parkCodec } from '../src/game/persistence/save-v6.ts';
import { validateSaveV5 } from '../src/game/persistence/save-v5.ts';
import { createCommonEngineClock } from '../src/game/core/common-engine-clock.ts';
import { readBaselineStates } from '../scripts/qa/zebra/baseline-fixtures.mjs';
import { preparedZebraCare } from './helpers/zebra-care-play.mjs';

test('checkpoint input stays strict despite the in-memory park extension',()=>{
    const codec=parkCodec('career');
    const decoded=codec.prepare(createInitialState());
    assert.equal(validateSaveV5(decoded).ok,false);
    assert.equal(codec.parse(JSON.stringify(decoded)).ok,false);
    const wire=JSON.parse(codec.serialize(decoded));
    assert.equal(wire.schemaVersion,6);
    assert.equal(validateSaveV5(wire.zoo).ok,true);
    assert.equal(codec.parse(JSON.stringify(wire)).ok,true);
});

test('beginning a new career, paying for paths, claiming Q01 and reloading preserve the exact park and currency',()=>{
    const codec=parkCodec('career');
    const decoded=codec.prepare(createInitialState());
    decoded.park.nextOperation=10;
    const sim=createSimulation(decoded);
    try{
        assert.ok(sim.buildHabitat({x:4,z:4},'habitat-park-roundtrip',sim.commandRevision()).ok);
        let i=0;
        while(sim.onboardingView().stage==='path'){
            assert.ok(i++<15);
            assert.ok(sim.buildPath(sim.onboardingView().target,sim.commandRevision()).ok);
        }
        assert.equal(i,5);
        assert.ok(sim.claimMission({id:'Q01',command:sim.commandRevision()}).ok);
        assert.equal(sim.snapshot().currency,1145);
        const savedLand=buy(sim,[1,4,5]);
        assert.equal(savedLand.currency,985);
        assert.deepEqual(savedLand.park.parcels,[0,1,4,5]);
        assert.equal(savedLand.park.nextOperation,13);
        sim.birds('welcome');
        for(let i=0;i<6;i++)sim.advance(100);
        sim.setPaused(true);
        const frozen=sim.snapshot(),wire=codec.serialize(frozen);
        sim.advance(60_000);
        assert.equal(codec.serialize(sim.snapshot()),wire);
        assert.deepEqual(frozen.park,savedLand.park);
        assert.equal(frozen.animals.filter(a=>a.position).length,2);
        const reopened=codec.parse(wire);
        assert.ok(reopened.ok);
        assert.deepEqual(reopened.value,frozen);
        const other=createSimulation(reopened.value);
        try{
            assert.deepEqual(other.snapshot(),frozen);
            assert.equal(other.onboardingView().stage,'done');
            assert.equal(other.claimMission({id:'Q01',command:other.commandRevision()}).ok,false);
        }finally{other.dispose()}
    }finally{sim.dispose()}
});

test('mature V5 residents, visitors and books survive V6 at 1x and 10x including the newly available gate',()=>{
    const prepared=preparedZebraCare();
    const old=prepared.snapshot();
    prepared.dispose();
    const codec=parkCodec('career');
    const decoded=codec.parse(JSON.stringify(old));
    assert.ok(decoded.ok);
    assert.deepEqual(JSON.parse(codec.serialize(decoded.value)).zoo,old);
    assert.equal(old.visitorFlow.nextSerial,39);
    assert.equal(old.visitors.length,1);
    assert.equal(old.visitors[0].id,'arrival-38');
    assert.deepEqual(old.visitors[0].position,{x:3.5,z:17.5});
    assert.deepEqual(old.world.gate,{x:1,z:8});
    // The old visitor is nine tiles south. Starting on the first live tick
    // V6 lets exactly one unpaid visitor approach the vacant door. The legacy
    // visit continues to own the corridor until it has finished returning.
    const expectedGuest=elapsed=>{
        const age=elapsed-1,queued=age>=20;
        return {
            id:'arrival-39',phase:queued?'queued':'arrival',
            position:{x:1.19,z:8+(queued ? .58 : .88-.30*age/20)},
            route:[{x:1,z:8}],routeIndex:0,satisfaction:null,
            experience:{samples:0,occupiedSamples:0,welfareHundredths:0,feedback:null},
            entry:{status:'pending',tick:null,reason:'none'},admissionId:null,
            arrival:{serial:39,slot:0,spawnTick:old.tick+1},
            journey:queued?{habitatId:null,heading:Math.PI,dwellTicks:0,queuedTicks:age-19,
                viewed:false,startedTick:null}:null
        };
    };
    for(const opened of [false,true]){
        const reference=createSimulation(old);
        const sim=createSimulation(decoded.value);
        const engine=createSimulation(decoded.value,undefined,createCommonEngineClock);
        try{
            if(!opened)for(const runtime of [reference,sim,engine])assert.ok(runtime.visitors(false));
            for(const speed of [1,10]){
                for(const runtime of [reference,sim,engine])runtime.setSpeed(speed);
                const before=sim.snapshot().tick;
                for(let i=0;i<10;i++){
                    assert.equal(reference.advance(100),speed);
                    assert.equal(sim.advance(100),speed);
                    for(let part=0;part<speed;part++)assert.equal(engine.advance(100/speed),1);
                    const actual=sim.snapshot(),expected=reference.snapshot();
                    assert.deepEqual(engine.snapshot(),actual);
                    assert.equal(actual.tick,before+(i+1)*speed);
                    if(opened){
                        assert.equal(expected.visitorFlow.nextSerial,39);
                        assert.equal(expected.visitorFlow.cooldownTicks,0);
                        const elapsed=actual.tick-old.tick;
                        expected.visitors.push(expectedGuest(elapsed));
                        expected.visitorFlow.nextSerial=40;
                        expected.visitorFlow.cooldownTicks=268-elapsed;
                    }
                    const wire=JSON.parse(codec.serialize(actual));
                    assert.deepEqual(wire.zoo,expected);
                    assert.deepEqual(wire.zoo.animals.map(a=>a.id),old.animals.map(a=>a.id));
                    assert.deepEqual(wire.park,decoded.value.park);
                    assert.equal(validateSaveV5(wire.zoo).ok,true);
                }
            }
        }finally{sim.dispose();reference.dispose();engine.dispose()}
    }
});

test('V6 Common Engine and native agree on care, time partitions, suspended frames and a cold switch',()=>{
    const source=readBaselineStates().find(f=>f.id==='v1-midQ02').state;
    const codec=parkCodec('career');
    const seed=codec.parse(JSON.stringify(source)).value;
    Object.assign(seed,acquire(seed,[1,5,9]));
    const native=createSimulation(seed);
    const engine=createSimulation(seed,undefined,createCommonEngineClock);
    try{
        const compare=()=>assert.deepEqual(engine.snapshot(),native.snapshot());
        for(const sim of [native,engine]){
            const before=sim.waterView(),command=sim.commandRevision();
            assert.equal(sim.water('refill',before.revision,command).ok,true);
            assert.equal(sim.water('refill',before.revision,command).ok,false);
            assert.ok(sim.waterView().stock>before.stock);
        }
        compare();
        for(const speed of [1,10]){
            native.setSpeed(speed);engine.setSpeed(speed);
            for(const dt of [99,1,25,450,75,200,50,100]){
                assert.equal(engine.advance(dt),native.advance(dt));
                compare();
            }
        }
        for(const sim of [native,engine]){
            sim.setPaused(true);
            const frozen=codec.serialize(sim.snapshot());
            assert.equal(sim.advance(60_000),0);
            assert.equal(sim.buildPath({x:4,z:7},sim.commandRevision()).ok,false);
            assert.equal(codec.serialize(sim.snapshot()),frozen);
            sim.setPaused(false);
        }
        assert.equal(engine.frame(65_000),native.frame(65_000));
        assert.equal(engine.frame(65_100),native.frame(65_100));
        compare();
        const wire=codec.serialize(engine.snapshot());
        const fallback=createSimulation(codec.parse(wire).value);
        try{
            assert.equal(codec.serialize(fallback.snapshot()),wire);
            assert.equal(fallback.frame(1_000_000),0);
            assert.equal(codec.serialize(fallback.snapshot()),wire);
            assert.equal(fallback.advance(100),engine.advance(100));
            assert.deepEqual(fallback.snapshot(),engine.snapshot());
        }finally{fallback.dispose()}
    }finally{native.dispose();engine.dispose()}
});
