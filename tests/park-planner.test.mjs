import test from 'node:test';
import assert from 'node:assert/strict';
import { createSimulation } from '../src/game/core/simulation.ts';
import { createInitialState } from '../src/game/core/initial-state.ts';
import { parkCodec } from '../src/game/persistence/save-v6.ts';
import { compactFinance } from '../src/game/economy/journal.ts';
import { economyView,debit } from '../src/game/economy/spending.ts';
import { catalog,front,footprint } from '../src/game/park/catalog.ts';
import { plan,brush,lotAt,previewCells } from '../src/game/park/planner.ts';
import { network,findWay } from '../src/game/park/paths.ts';
import { acquire } from './helpers/park-land.mjs';

const codec=parkCodec('career');
const seed=acquire(codec.prepare(createInitialState()),[1]);
const road={...brush('dirt',{x:0,z:7}),tool:'sweep',toX:-6};
const flower=brush('border',{x:-8,z:6}),seat=brush('bench',{x:-6,z:6});
const undo={...road,tool:'undo'};
const action=(tool,source,kind,x,z,turn=0)=>({...brush(kind,{x,z},turn),tool,source});
const target=(tool,id,x=-8,z=6,turn=0)=>action(tool,id,'border',x,z,turn);
function use(sim,d){
    const proposal=sim.previewEdit(d);
    assert.equal(proposal.reason,null,JSON.stringify(d)+' '+proposal.reason);
    const q=proposal.quote;
    const prepared=sim.prepareParkEdit(q);
    assert.ok(prepared.ok,prepared.reason);
    const wire=codec.serialize(prepared.state),decoded=codec.parse(wire);
    assert.ok(decoded.ok);
    assert.ok(sim.acceptCommittedParkEdit(decoded.value,q));
    return sim.snapshot();
}
function run(steps){
    const sim=createSimulation(seed);
    try{for(const step of steps)use(sim,step);return sim.snapshot()}
    finally{sim.dispose()}
}

test('preview states are detached, an elbow is priced once and only a reachable, whole stroke posts',()=>{
    const sim=createSimulation(seed);
    try{
        const before=sim.snapshot(),draft={...road,toZ:4};
        const view=sim.previewEdit(draft);
        assert.equal(view.price,20);
        assert.equal(view.ghost.length,10);
        assert.deepEqual(footprint(view.ghost[6]),[{x:-6,z:7}]);
        view.ghost[0].x=-8;
        assert.deepEqual(sim.snapshot(),before);
        const s=use(sim,draft),net=network(s);
        const route=findWay(net,s.world.gate,{x:-6,z:4});
        assert.equal(route.length,12);
        assert.deepEqual(findWay(net,route.at(-1),s.world.gate),route.toReversed());
        assert.deepEqual(s.world,before.world);
        assert.equal(s.currency,before.currency-20);
        assert.equal(sim.previewEdit(draft).reason,'occupied');
        assert.equal(sim.previewEdit({...road,x:-3,z:0,toZ:0,toX:-3}).reason,'access');
        assert.equal(sim.previewEdit({...road,toX:-49}).reason,'limit');
        assert.equal(sim.previewEdit({...road,x:-25,toX:-25}).reason,'unowned');
        assert.equal(sim.previewEdit(brush('dirt',{x:-1,z:8})).reason,'entry');
        assert.equal(sim.previewEdit(brush('dirt',{x:1,z:8})).reason,'path');
        assert.equal(sim.previewEdit(brush('dirt',{x:9,z:1})).reason,'creek');
        assert.equal(sim.previewEdit(brush('dirt',{x:0,z:0})).reason,'occupied');
        assert.equal(sim.previewEdit(brush('border',{x:5,z:9})).reason,'reserved');
        assert.equal(sim.previewEdit(brush('border',{x:-1,z:9})).reason,'reserved');
        assert.equal(sim.previewEdit(brush('border',{x:-8,z:25},1)).reason,'bounds');
        assert.equal(sim.previewEdit(brush('border',{x:0.5,z:6})).reason,'invalid');
        assert.deepEqual(sim.snapshot(),s);
        assert.deepEqual(use(sim,undo).park.layout.lots,[]);
        assert.equal(sim.snapshot().currency,before.currency);
        assert.equal(sim.previewEdit(undo).reason,'undo');
    }finally{sim.dispose()}
});

test('move, rotate, copy, recover, refund and reload keep identity, grant classification and cash invariant',()=>{
    const sim=createSimulation(seed);
    try{
        const base=economyView(seed);
        use(sim,flower);
        const turn=use(sim,target('rotate',1));
        assert.deepEqual(footprint(turn.park.layout.lots[0]),[{x:-8,z:6},{x:-8,z:7}]);
        use(sim,target('move',1,-10,6,1));
        const clone=use(sim,target('copy',1,-7,4,0));
        assert.equal(clone.currency,seed.currency-12);
        const detached=sim.parkLots();
        detached[0].x=12;
        assert.equal(sim.parkLots()[0].x,-10);
        assert.equal(lotAt(sim.parkLots(),{x:-6,z:4}).id,2);
        assert.equal(sim.previewEdit(target('move',1,-7,4,1)).reason,'occupied');
        assert.equal(sim.previewEdit(target('move',1,-10,6,1)).reason,'unchanged');
        const sold=use(sim,target('remove',1));
        assert.equal(sold.currency,seed.currency-6);
        const now=economyView(sold);
        assert.equal(now.grants,base.grants);
        assert.equal(now.operatingNet,base.operatingNet);
        assert.equal(now.net,base.net-6);
        assert.equal(now.construction,base.construction+12);
        assert.equal(now.refunds,base.refunds+6);
        assert.equal(sim.previewEdit(target('remove',1)).reason,'missing');
        assert.ok(compactFinance(sold,[],true));
        const next=createSimulation(codec.parse(codec.serialize(sold)).value);
        try{
            assert.equal(economyView(next.snapshot()).net,now.net);
            const restored=use(next,undo);
            assert.deepEqual(restored.park.layout.lots,clone.park.layout.lots);
            assert.equal(restored.currency,clone.currency);
            assert.equal(next.previewEdit(undo).reason,'undo');
        }finally{next.dispose()}
    }finally{sim.dispose()}
});

test('a facility needs a connected front, leaving access and any occupied approach protected',()=>{
    const sim=createSimulation(seed);
    try{
        assert.equal(sim.previewEdit(seat).reason,'service');
        use(sim,road);
        const before=sim.previewEdit(seat);
        assert.deepEqual(front(before.ghost[0]),{x:-6,z:7});
        assert.deepEqual(previewCells(before.ghost),[{x:-6,z:6},{x:-6,z:7}]);
        const snapshot=use(sim,seat);
        const remove=action('remove',7,'dirt',-6,7);
        assert.equal(sim.previewEdit(remove).reason,'service');
        assert.equal(sim.previewEdit(action('remove',4,'dirt',-3,7)).reason,'access');
        assert.equal(sim.previewEdit(action('rotate',8,'bench',-6,6)).reason,'service');
        const release=action('remove',8,'bench',-6,6);
        const reserved=structuredClone(snapshot);
        reserved.visitors=[{position:{x:-5.5,z:7.5},route:[],routeIndex:0}];
        assert.equal(plan(reserved,release).reason,'busy');
        reserved.visitors=[{position:{x:-2.5,z:7.5},route:[{x:-6,z:7}],routeIndex:0}];
        assert.equal(plan(reserved,release).reason,'busy');
        reserved.visitors[0].routeIndex=1;
        assert.equal(plan(reserved,release).reason,null);
        assert.deepEqual(sim.snapshot(),snapshot);
        use(sim,release);use(sim,remove);
        assert.equal(sim.parkLots().length,6);
    }finally{sim.dispose()}
});

test('a paused writer, bad revision, changed cost and cancelled or duplicated saves never charge the player',()=>{
    const sim=createSimulation(seed);
    try{
        const q=sim.previewEdit(road).quote,start=sim.snapshot();
        for(const [key,v] of [['command',0],['operation',1],['price',0]]){
            assert.equal(sim.prepareParkEdit({...q,[key]:v}).reason,'stale');
        }
        assert.equal(sim.prepareParkEdit({...q,draft:{...q.draft,free:true}}).reason,'invalid');
        sim.setPaused(true);
        assert.equal(sim.prepareParkEdit(q).reason,'paused');
        sim.setPaused(false);
        const prepared=sim.prepareParkEdit(q);
        assert.ok(prepared.ok);
        assert.deepEqual(sim.snapshot(),start);
        assert.equal(sim.acceptCommittedParkEdit(prepared.state,sim.previewEdit(flower).quote),false);
        assert.deepEqual(sim.snapshot(),start);
        assert.ok(sim.acceptCommittedParkEdit(prepared.state,q));
        assert.equal(sim.acceptCommittedParkEdit(prepared.state,q),false);
        assert.equal(sim.prepareParkEdit(q).reason,'stale');
        const low=structuredClone(seed);
        assert.equal(debit(low,low.currency-165,'supplies','fee','test-expense'),null);
        low.economy.nextCommand++;
        assert.equal(plan(low,road).reason,'funds');
        assert.equal(plan(low,{...road,toX:-5}).reason,null);
    }finally{sim.dispose()}
});

test('tampered lot, service, credit, undo and account records each fail independently',()=>{
    const state=run([road,seat,flower,target('remove',9)]);
    const valid=codec.serialize(state);
    const check=modify=>{
        const wire=JSON.parse(valid);
        modify(wire,wire.park.layout,wire.park.accounts);
        assert.equal(codec.parse(JSON.stringify(wire)).ok,false,String(modify));
        assert.ok(codec.parse(valid).ok);
    };
    for(const change of [
        (_w,l)=>l.lots[0].id=4,(_w,l)=>l.lots[1].turn=4,(_w,l)=>l.lots[3].kind='invisible',
        (_w,l)=>l.lots[7].turn=1,(_w,l)=>l.lots[5].x=-7,(_w,l)=>l.lots[0].x=-25,
        (_w,l)=>l.lots[0].x=1,(_w,l)=>l.lots[0].free=1,(_w,l)=>l.next=7,
        (_w,l)=>l.undo.restore[0].id=2,(_w,l)=>l.undo.restore.push(l.lots[0]),(_w,l)=>l.undo.remove=[4],
        (_w,_l,b)=>b.serial++,(_w,_l,b)=>b.amounts.construction++,(_w,_l,b)=>b.amounts.resale--,
        w=>delete w.park.accounts,w=>delete w.park.layout,w=>w.zoo.ledger.at(-1).relatedId='park-resale-0',
        w=>w.zoo.ledger.at(-1).id='park-flow-11'
    ])check(change);
    assert.equal(catalog.bench.price,10);
});
