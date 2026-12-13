import test from 'node:test';
import assert from 'node:assert/strict';
import { createSimulation } from '../src/game/core/simulation.ts';
import { createInitialState } from '../src/game/core/initial-state.ts';
import { parkCodec } from '../src/game/persistence/save-v6.ts';

const codec=parkCodec('career');
const snapshot=sim=>codec.serialize(sim.snapshot());
function started(amount=1500){
    const s=createInitialState();
    if(amount<1500){
        s.currency=amount;
        s.ledger.push({id:'qa-budget',operationId:'qa-budget',kind:'maintenance',amount:amount-1500,
            balanceAfter:amount,tick:0,relatedId:null});
    }
    const sim=createSimulation(codec.prepare(s));
    const q=sim.starterQuote(),p=sim.prepareStarter(q);
    assert.ok(p.ok&&sim.acceptCommittedStarter(p.state,q));
    assert.equal(sim.claimMission({id:'Q01',command:sim.commandRevision()}).ok,true);
    assert.ok(sim.birds('welcome'));
    return sim;
}
function buy(sim,choice,total){
    const before=snapshot(sim),cash=sim.snapshot().currency;
    const q=sim.careOffer(choice);
    assert.equal(q.total,total);
    const p=sim.prepareCareOffer(q);
    assert.equal(p.ok,true,p.reason);
    assert.equal(snapshot(sim),before);
    const candidate=codec.parse(codec.serialize(p.state)).value;
    assert.equal(sim.acceptCommittedCareOffer(candidate,q),true);
    assert.equal(sim.snapshot().currency,cash-total);
    const paid=snapshot(sim);
    assert.equal(sim.acceptCommittedCareOffer(candidate,q),false);
    assert.equal(sim.prepareCareOffer(q).ok,false);
    assert.equal(snapshot(sim),paid);
}

test('152 ZC kit buys one feeder and one bowl with actual starting portions, optional perch remains separate',()=>{
    const sim=started();
    try{
        const q=sim.careOffer('essentials');
        assert.deepEqual(q.lines.map(l=>l.cost),[80,8,60,4]);
        buy(sim,'essentials',152);
        assert.equal(sim.snapshot().currency,993);
        for(const v of [sim.foodView(),sim.waterView()])assert.equal(v.stock,v.capacity);
        assert.equal(sim.perchView().exists,false);
        for(const kind of ['essentials','food','water']){
            const empty=sim.careOffer(kind);
            assert.equal(empty.total,0);
            assert.deepEqual(sim.prepareCareOffer(empty),{ok:false,reason:'full'});
        }
        buy(sim,'perch',80);
        assert.equal(sim.perchView().exists,true);
        assert.equal(sim.missionView().care.fed,0);
        assert.equal(sim.missionView().care.watered,0);
        assert.equal(sim.claimMission({id:'Q02',command:sim.commandRevision()}).ok,false);
        let held=0;
        for(let i=0;i<1800&&held<50;i++){
            sim.advance(100);
            const care=sim.missionView().care;
            if(care.holding)held++;else held=0;
            if(held===49){
                assert.equal(sim.claimMission({id:'Q02',command:sim.commandRevision()}).ok,false);
                const before=snapshot(sim);
                sim.setPaused(true);sim.advance(2000);
                assert.equal(snapshot(sim),before);sim.setPaused(false);
            }
        }
        assert.equal(held,50);
        assert.ok(sim.missionView().care.animals.every(a=>a.welfare>=60&&a.fed&&a.watered));
        assert.equal(sim.claimMission({id:'Q02',command:sim.commandRevision()}).ok,true);
        const again=createSimulation(codec.parse(snapshot(sim)).value);
        try{
            assert.equal(again.claimMission({id:'Q02',command:again.commandRevision()}).ok,false);
            assert.equal(again.snapshot().currency,sim.snapshot().currency);
        }finally{again.dispose()}
    }finally{sim.dispose()}
});

test('existing equipment and remaining portions are never charged again by the kit',()=>{
    for(const [kind,cost,rest] of [['food',88,64],['water',64,88]]){
        const sim=started();
        try{
            const old=sim.careOffer('essentials');
            buy(sim,kind,cost);
            assert.equal(sim.prepareCareOffer(old).ok,false);
            buy(sim,'essentials',rest);
            assert.equal(sim.snapshot().currency,993);
            for(let i=0;i<1000&&sim.missionView().care.fed+sim.missionView().care.watered===0;i++)sim.advance(100);
            assert.ok(sim.missionView().care.fed+sim.missionView().care.watered>0);
            assert.ok(sim.foodView().stock>0&&sim.waterView().stock>0);
            assert.equal(sim.careOffer('essentials').total,0);
        }finally{sim.dispose()}
    }
    const sim=started();
    try{
        assert.ok(sim.food('place',0,sim.commandRevision()).ok);
        assert.ok(sim.water('place',0,sim.commandRevision()).ok);
        buy(sim,'essentials',12);
        assert.equal(sim.snapshot().currency,993);
    }finally{sim.dispose()}
});

test('one ZC short, stale cost and pause roll back the entire kit, exact funds succeed',()=>{
    for(const coins of [151,152]){
        const sim=started(375-20+coins);
        try{
            const before=snapshot(sim);
            const q=sim.careOffer('essentials');
            assert.equal(sim.prepareCareOffer({...q,total:0}).ok,false);
            sim.setPaused(true);
            assert.equal(sim.prepareCareOffer(q).ok,false);
            sim.setPaused(false);
            assert.equal(snapshot(sim),before);
            if(coins===151){
                assert.deepEqual(sim.prepareCareOffer(q),{ok:false,reason:'funds'});
                assert.equal(snapshot(sim),before);
            }else{
                buy(sim,'essentials',152);
                assert.equal(sim.snapshot().currency,0);
            }
        }finally{sim.dispose()}
    }
});
