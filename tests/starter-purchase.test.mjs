import assert from 'node:assert/strict';
import test from 'node:test';
import { createInitialState } from '../src/game/core/initial-state.ts';
import { createSimulation } from '../src/game/core/simulation.ts';
import { parkCodec } from '../src/game/persistence/save-v6.ts';
import { refundable } from '../src/game/economy/refunds.ts';
import { totals } from '../src/game/economy/journal.ts';

const codec=parkCodec('career');
const game=(amount=1500)=>{
    const s=createInitialState();
    if(amount<1500){
        s.currency=amount;
        s.ledger.push({id:'qa-budget',operationId:'qa-budget',kind:'maintenance',amount:amount-1500,
            balanceAfter:amount,tick:0,relatedId:null});
    }
    return createSimulation(codec.prepare(s));
};
const capture=sim=>codec.serialize(sim.snapshot());
const apply=(sim,q)=>{
    const before=capture(sim);
    const plan=sim.prepareStarter(q);
    assert.equal(plan.ok,true,plan.reason);
    assert.equal(capture(sim),before);
    const readback=codec.parse(codec.serialize(plan.state));
    assert.equal(readback.ok,true);
    assert.equal(sim.acceptCommittedStarter(readback.value,q),true);
    return plan;
};

for(const [anchor,count,price,remaining] of [[{x:4,z:4},5,375,1145],[{x:10,z:12},12,480,1040]]){
    test('paid starter at '+JSON.stringify(anchor)+' has exact receipts, one adoption and one Q01',()=>{
        const sim=game();
        try{
            const before=capture(sim);
            const plan=sim.starterQuote(anchor);
            assert.equal(plan.habitatCost,300);
            assert.equal(plan.missing.length,count);
            assert.equal(plan.pathCost,15*count);
            assert.equal(plan.total,price);
            assert.equal(plan.after,1500-price);
            assert.equal(capture(sim),before);
            const candidate=apply(sim,plan);
            const built=capture(sim);
            assert.equal(sim.snapshot().park.nextOperation,2);
            assert.equal(sim.commandRevision(),count+2);
            assert.equal(sim.snapshot().currency,plan.after);
            assert.equal(sim.onboardingView().stage,'claim');
            assert.equal(sim.snapshot().missions.rewards.length,0);
            assert.equal(refundable(sim.snapshot(),plan.habitatId)[0].amount,300);
            for(const p of plan.missing)assert.equal(refundable(sim.snapshot(),'path-'+p.x+'-'+p.z)[0].amount,15);
            assert.equal(sim.acceptCommittedStarter(candidate.state,plan),false);
            assert.equal(sim.prepareStarter(plan).ok,false);
            assert.equal(capture(sim),built);
            assert.ok(sim.claimMission({id:'Q01',command:sim.commandRevision()}).ok);
            assert.equal(sim.snapshot().currency,remaining);
            assert.equal(sim.starterQuote(),null);
            const cold=createSimulation(codec.parse(capture(sim)).value);
            try{
                assert.equal(cold.claimMission({id:'Q01',command:cold.commandRevision()}).ok,false);
                assert.equal(cold.snapshot().currency,remaining);
            }finally{cold.dispose()}
        }finally{sim.dispose()}
    });
}

test('quote and cancellation stay local, modified selection or receipts fail atomically, then correct plan succeeds',()=>{
    const sim=game();
    try{
        const before=capture(sim);
        const q=sim.starterQuote();
        assert.notDeepEqual(sim.starterAlternative(q).anchor,q.anchor);
        assert.equal(sim.starterQuote({x:1,z:8}),null);
        assert.equal(sim.starterQuote({x:9,z:4}),null);
        const cold=createSimulation(codec.parse(capture(sim)).value);
        try{
            assert.equal(cold.snapshot().world.habitats.length,0);
            assert.equal(cold.onboardingView().stage,'habitat');
        }finally{cold.dispose()}
        for(const change of [
            p=>p.revision++,p=>p.command++,p=>p.serial++,p=>p.total--,p=>p.after++,
            p=>p.route.splice(1,1),p=>p.missing.push({...p.missing[0]}),p=>p.missing.pop(),
            p=>p.missing[0].x++,p=>p.footprint[0].z++,p=>p.anchor.x=-1,p=>p.habitatId='habitat-wrong'
        ]){
            const altered=structuredClone(q);
            change(altered);
            assert.equal(sim.prepareStarter(altered).ok,false);
            assert.equal(capture(sim),before);
            assert.equal(sim.prepareStarter(q).ok,true);
        }
        const bad=sim.prepareStarter(q).state;
        bad.park.nextOperation++;
        assert.equal(sim.acceptCommittedStarter(bad,q),false);
        assert.equal(capture(sim),before);
        sim.setPaused(true);
        assert.equal(sim.prepareStarter(q).ok,false);
        assert.equal(capture(sim),before);
        sim.setPaused(false);
        apply(sim,q);
    }finally{sim.dispose()}
});

test('one coin short pays nothing and an exact budget can pay the complete route',()=>{
    for(const amount of [374,375]){
        const sim=game(amount);
        try{
            const before=capture(sim),q=sim.starterQuote();
            if(amount===374){
                assert.deepEqual(sim.prepareStarter(q),{ok:false,reason:'funds'});
                assert.equal(capture(sim),before);
            }else{
                apply(sim,q);
                assert.equal(sim.snapshot().currency,0);
                assert.equal(sim.onboardingView().stage,'claim');
            }
        }finally{sim.dispose()}
    }
});

test('manual and batch work together, a stale route fails and individual refunds remain reversible',()=>{
    const sim=game();
    const edit=n=>'edit-'+n.toString(16).padStart(32,'0');
    try{
        const q=sim.starterQuote();
        assert.ok(sim.buildHabitat(q.anchor,'habitat-built-manually',sim.commandRevision()).ok);
        const route=sim.starterQuote();
        assert.equal(route.type,'route');
        assert.equal(route.total,75);
        assert.ok(sim.buildPath(route.missing[0],sim.commandRevision()).ok);
        const before=capture(sim);
        assert.equal(sim.prepareStarter(q).ok,false);
        assert.equal(sim.prepareStarter(route).ok,false);
        assert.equal(capture(sim),before);
        const reduced=sim.starterQuote();
        assert.equal(reduced.total,60);
        assert.equal(reduced.habitatCost,0);
        apply(sim,reduced);
        assert.equal(sim.snapshot().currency,1125);
        const remove=sim.quoteRemoval({kind:'path',cell:reduced.missing[0]});
        assert.equal(remove.quote.refund,15);
        assert.equal(sim.remove(remove.quote,edit(1)).ok,true);
        assert.equal(sim.snapshot().currency,1140);
        assert.equal(sim.onboardingView().stage,'path');
        assert.equal(sim.undo(edit(2),sim.commandRevision()).ok,true);
        assert.equal(sim.undo(edit(2),sim.commandRevision()).ok,false);
        assert.equal(sim.onboardingView().stage,'claim');
        assert.equal(sim.snapshot().currency,1125);
        assert.equal(Object.values(totals(sim.snapshot()).amounts).reduce((a,n)=>a+n,0),1125);
    }finally{sim.dispose()}
});
