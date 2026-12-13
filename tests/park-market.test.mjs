import test from 'node:test';
import assert from 'node:assert/strict';
import {career,construct,until} from './helpers/park-visits.mjs';
import {starterPark,stallSite,operation,run,atCounter,verifyBalance} from './helpers/park-market.mjs';
import {createSimulation} from '../src/game/core/simulation.ts';
import {compactFinance} from '../src/game/economy/journal.ts';
import {debit} from '../src/game/economy/spending.ts';
import {landReserve} from '../src/game/park/land.ts';
import {isBranch,termsFor,recipe,charge,ORDER_TICK,HANDOFF_TICK} from '../src/game/park/menu.ts';
import {assess,checkout} from '../src/game/park/market.ts';
import {front} from '../src/game/park/catalog.ts';
import {brush} from '../src/game/park/planner.ts';
import {parkModel} from '../src/game/render3d/park-objects.ts';
import {servicePose,createParkPeople} from '../src/game/render3d/park-people.ts';

const cart=brush('fruit',{x:-4,z:5});
const tick=(sim,n)=>{for(let i=0;i<n;i++)sim.advance(100)};
const latest=sim=>sim.parkMarket('fruit').stats;
const select=sim=>sim.parkLots().find(isBranch);
function rejectBad(state,...changes){
    const raw=career.serialize(state);
    for(const change of changes){
        const dirty=JSON.parse(raw);
        change(dirty.park,dirty.zoo);
        const check=career.parse(JSON.stringify(dirty));
        assert.equal(check.ok,false,String(change));
        assert.equal(check.code,'invalid-state',String(change));
        assert.equal(career.parse(raw).ok,true);
    }
}

test('the cart requires a claimed Q03 and a legal door, and only the first relocation of the business is free',()=>{
    const locked=stallSite({cart:null,seed:starterPark('v1-midQ02')});
    try{
        assert.equal(locked.parkMarket('fruit').level,2);
        assert.equal(locked.previewEdit(cart).reason,'locked');
        assert.equal(locked.shopSite('fruit',1),null);
    }finally{locked.dispose()}
    const sim=stallSite({cart:null});
    try{
        assert.equal(sim.parkMarket('fruit').level,3);
        assert.equal(sim.previewEdit({...cart,z:4}).reason,'service');
        const spot=sim.shopSite('fruit',1);
        assert.equal(spot.samples,0);assert.equal(spot.hits,0);
        assert.equal(sim.previewEdit(spot.draft).price,60);
        const before=sim.economyView().balance;
        construct(sim,cart);
        const source=select(sim).id;
        const move={...cart,tool:'move',source,x:-7};
        assert.equal(sim.previewEdit(move).price,0);
        construct(sim,move);
        assert.equal(sim.parkMarket('fruit').move,8);
        const back={...move,x:-4};
        assert.equal(sim.previewEdit(back).price,8);
        construct(sim,back);
        assert.equal(sim.economyView().balance,before-68);
        construct(sim,{...cart,tool:'undo'});
        assert.equal(select(sim).x,-7);
        assert.equal(sim.economyView().balance,before-68);
        construct(sim,{...move,tool:'remove'});
        assert.equal(sim.economyView().balance,before-8);
        construct(sim,{...cart,tool:'undo'});
        assert.equal(sim.parkMarket('fruit').move,8);
        assert.equal(sim.economyView().moving,8);
        assert.equal(latest(sim).fees,8);
        verifyBalance(sim);
    }finally{sim.dispose()}
});

test('placement favours traffic observed on real edges and does not insert a free cart',()=>{
    const sim=stallSite({cart:null});
    try{
        const start=sim.parkLots();
        assert.ok(sim.visitors(true));
        tick(sim,410);
        const spot=sim.shopSite('fruit',1);
        assert.ok(spot.samples&&spot.samples<=128);
        assert.ok(spot.hits);
        assert.deepEqual(start,sim.parkLots());
        const door=front({...spot.draft,id:1});
        assert.equal(spot.hits,sim.snapshot().park.flow.trail.filter(p=>Math.abs(p.x-door.x)+Math.abs(p.z-door.z)<=3).length);
        assert.equal(sim.previewEdit(spot.draft).price,60);
        assert.equal(sim.shopSite('fruit',13),null);
        verifyBalance(sim);
    }finally{sim.dispose()}
});

test('no sale before observation, one frozen quote through payment, handover, seated consumption, departure and reload',()=>{
    const sim=stallSite(),people=createParkPeople({width:24,height:26});
    try{
        assert.ok(sim.visitors(true));
        const first=until(sim,v=>v.actors.some(a=>a.phase==='watch')).actors[0];
        assert.equal(first.merchant,null);
        assert.equal(latest(sim).buyers,0);
        const near=atCounter(sim,ORDER_TICK-1),source=select(sim).id;
        assert.equal(near.id,first.id);
        assert.ok(near.animal>0);
        assert.equal(near.merchant.price,5);
        assert.equal(sim.previewEdit({...cart,tool:'move',source,x:-7}).reason,'busy');
        run(sim,'price');run(sim,'item');
        assert.equal(latest(sim).unit,4);
        const old=sim.snapshot();
        const other=createSimulation(career.parse(career.serialize(old)).value);
        try{
            sim.setPaused(true);
            tick(sim,25);assert.deepEqual(sim.snapshot(),old);
            assert.equal(sim.prepareParkEdit(operation(sim,'mode')).reason,'paused');
            sim.setPaused(false);
            for(const game of [sim,other])tick(game,1);
            assert.deepEqual(sim.snapshot(),other.snapshot());
        }finally{other.dispose()}
        const after=sim.snapshot();
        const sold=after.park.market.receipts[0];
        assert.equal(sold.item,0);
        assert.equal(sold.price,5);
        assert.equal(sold.guest,first.serial);
        assert.equal(sold.number,1);
        assert.equal(after.park.flow.guests.find(v=>v.serial===first.serial).wallet,near.wallet-5);
        assert.equal(after.park.accounts.amounts.sales,5);
        assert.equal(after.park.accounts.amounts.inventory,2);
        const unchanged=structuredClone(after);
        assert.equal(checkout(after,after.park.flow.guests.find(v=>v.serial===first.serial),select(sim)),null);
        assert.deepEqual(after,unchanged);
        verifyBalance(sim);
        const copy=createSimulation(career.parse(career.serialize(after)).value);
        try{
            const actor=()=>copy.parkVisitView().actors.find(a=>a.id===first.id);
            tick(copy,8);
            const paying=servicePose(actor(),2000);
            assert.ok(paying.exchange>0);assert.equal(paying.carry,null);
            tick(copy,3);assert.equal(actor().needs.hydration,near.needs.hydration);
            tick(copy,1);assert.equal(actor().merchant.elapsed,HANDOFF_TICK);
            assert.equal(servicePose(actor(),2400).carry,'coconut');
            assert.equal(actor().needs.hydration,Math.min(100,near.needs.hydration+54));
            tick(copy,15);
            const seated=servicePose(actor(),3900);
            assert.ok(seated.knee>1.2&&seated.hips<paying.hips);
            assert.ok(Math.hypot(seated.x-paying.x,seated.z-paying.z)>.7);
            people.update(copy.parkVisitView(),3900,false);
            assert.ok(people.group.children.some(m=>m.name==='Visitor coconut'&&m.count===1));
            until(copy,v=>v.actors.some(a=>a.id===first.id&&a.phase==='home'));
            verifyBalance(copy);
            assert.equal(copy.parkMarket('fruit').stats.recent.filter(r=>r.guest===first.serial).length,1);
            assert.ok(copy.visitors(false));
            until(copy,v=>!v.actors.length);verifyBalance(copy);
            assert.equal(copy.parkVisitView().entered,copy.parkVisitView().departed);
        }finally{copy.dispose()}
        const update=p=>p.flow.guests.find(g=>g.serial===first.serial);
        rejectBad(after,p=>update(p).wallet++,p=>update(p).order.number=0,p=>update(p).order.item=1,
            p=>update(p).elapsed--,p=>update(p).order.place=99,p=>delete update(p).order,
            p=>p.market.receipts[0].guest++,p=>p.market.receipts[0].post--,
            (_p,z)=>z.ledger.find(e=>e.relatedId?.startsWith('park-sales-')).relatedId='park-sales-1-1',
            p=>{p.market.first[0].guest=1;p.market.receipts[0].guest=1},
            p=>p.market.receipts[0].price=7,p=>p.market.chains[0].stock++,
            p=>p.market.chains[0].visits++,p=>p.market.chains[0].misses.stock++,
            p=>p.accounts.amounts.sales++,p=>p.market.claimed=true,p=>p.flow.trail.push({x:-100,z:7}),
            p=>p.market.unknown=1,p=>p.flow.guests=null);
        assert.ok(compactFinance(after,[],true));
        assert.ok(career.parse(career.serialize(after)).ok);
    }finally{people.dispose();sim.dispose()}
});

test('three distinct buyers pay 15 for 6 of stock, earning 9 with a 20-order payback and one permanent accessible canopy',()=>{
    const sim=stallSite();
    try{
        assert.equal(sim.prepareParkEdit(operation(sim,'claim')).reason,'locked');
        run(sim,'mode');
        const empty=sim.snapshot();
        const stale=run(sim,'pack');
        assert.equal(empty.currency-sim.snapshot().currency,12);
        assert.equal(sim.prepareParkEdit(stale).reason,'stale');
        assert.equal(latest(sim).stock,6);assert.equal(latest(sim).remaining,20);
        sim.visitors(true);
        until(sim,()=>latest(sim).buyers===3,2300);
        const row=latest(sim),m=sim.parkMarket('fruit');
        assert.equal(row.earnings,9);assert.equal(row.income,15);
        assert.equal(row.purchases,12);assert.equal(row.materials,6);assert.equal(row.stock,3);
        assert.equal(row.remaining,17);assert.ok(row.forecast>0);
        assert.ok(row.passers>=3);
        assert.equal(new Set(m.guests).size,3);
        assert.equal(row.unit,5);assert.equal(row.margin,3);assert.ok(row.rate>0&&row.rate<=100);
        assert.equal(sim.economyView().grants,empty.ledger.filter(e=>e.kind==='reward').reduce((a,e)=>a+e.amount,0)+
            empty.economy.checkpoint.totals.reward+empty.economy.checkpoint.totals.starter+
            empty.ledger.filter(e=>e.kind==='starter').reduce((a,e)=>a+e.amount,0));
        const pending=sim.snapshot();
        const q=operation(sim,'claim'),prepared=sim.prepareParkEdit(q);
        assert.ok(prepared.ok);
        assert.equal(sim.parkCanopy(),false);
        const tampered=structuredClone(prepared.state);
        tampered.park.market.claimed=false;
        assert.equal(sim.acceptCommittedParkEdit(tampered,q),false);
        assert.deepEqual(sim.snapshot(),pending);
        const reloaded=createSimulation(career.parse(career.serialize(pending)).value);
        try{
            assert.equal(reloaded.parkCanopy(),false);
            run(reloaded,'claim');
            assert.ok(reloaded.parkCanopy());
            assert.equal(reloaded.economyView().balance,pending.currency);
            assert.equal(reloaded.prepareParkEdit(q).reason,'stale');
            assert.equal(reloaded.prepareParkEdit(operation(reloaded,'claim')).reason,'unchanged');
            verifyBalance(reloaded);
            const award=reloaded.snapshot();
            rejectBad(award,p=>p.market.first[2].guest=p.market.first[0].guest,
                p=>p.market.first[1].number=p.market.first[0].number,p=>p.market.first.pop(),
                p=>p.market.receipts[1].guest=p.market.receipts[0].guest,p=>p.market.receipts.reverse());
            const base=parkModel('fruit'),extra=parkModel('fruit',10,true);
            assert.ok(extra.attributes.position.count>base.attributes.position.count);
            assert.ok(extra.boundingBox.max.x<=1.52&&extra.boundingBox.min.x>=-1.52);
            assert.ok(extra.boundingBox.max.z<=1.02&&extra.boundingBox.min.z>=-1.02);
            base.dispose();extra.dispose();
        }finally{reloaded.dispose()}
    }finally{sim.dispose()}
});

test('grilled corn on the value menu improves hunger once, even when closing immediately after the sale',()=>{
    const sim=stallSite();
    try{
        run(sim,'item');run(sim,'price');
        sim.visitors(true);
        const actor=atCounter(sim,ORDER_TICK);
        assert.equal(actor.merchant.item,1);
        assert.equal(actor.merchant.price,4);
        construct(sim,{...cart,tool:'hours',source:select(sim).id});
        tick(sim,HANDOFF_TICK-ORDER_TICK);
        const served=sim.parkVisitView().actors.find(a=>a.id===actor.id);
        assert.equal(served.needs.satiety,Math.min(100,actor.needs.satiety+49));
        assert.equal(served.needs.hydration,actor.needs.hydration);
        assert.equal(servicePose(served,0,true).carry,'corn');
        assert.equal(latest(sim).earnings,2);
        tick(sim,180);assert.equal(latest(sim).buyers,1);assert.ok(latest(sim).misses.closed>0);
        verifyBalance(sim);
        construct(sim,{...cart,tool:'hours',source:select(sim).id});
        until(sim,()=>latest(sim).buyers>=2);
        verifyBalance(sim);
    }finally{sim.dispose()}
});

test('closing the stand before payment clears a pending order, and the next visitor can be served',()=>{
    const sim=stallSite();
    try{
        sim.visitors(true);
        const first=atCounter(sim,ORDER_TICK-1);
        const source=select(sim).id;
        construct(sim,{...cart,source,tool:'hours'});
        tick(sim,1);
        const next=sim.parkVisitView().actors.find(a=>a.id===first.id);
        assert.equal(next.wallet,first.wallet);assert.equal(next.merchant,null);
        const stats=latest(sim);
        assert.equal(stats.purchased,0);assert.equal(stats.buyers,0);assert.ok(stats.misses.closed);
        verifyBalance(sim);
        construct(sim,{...cart,source,tool:'hours'});
        atCounter(sim,ORDER_TICK);
        assert.equal(latest(sim).buyers,1);verifyBalance(sim);
    }finally{sim.dispose()}
});

test('manual mode reports missed sales, respects capacity and reserves, and never purchases inventory on a failed offer',()=>{
    const sim=stallSite();
    try{
        run(sim,'mode');
        sim.visitors(true);tick(sim,320);
        assert.ok(latest(sim).misses.stock>=1);
        assert.equal(latest(sim).purchased,0);assert.equal(latest(sim).buyers,0);
        for(let i=0;i<5;i++)run(sim,'pack');
        assert.equal(sim.prepareParkEdit(operation(sim,'pack')).reason,'limit');
        assert.equal(latest(sim).stock,30);
        atCounter(sim,ORDER_TICK);
        assert.equal(latest(sim).stock,29);
        assert.equal(latest(sim).purchases,60);
        verifyBalance(sim);
    }finally{sim.dispose()}
    const source=stallSite();
    try{
        for(const delta of [-1,0]){
            const s=source.snapshot(),cash=landReserve(s)+12+delta;
            assert.equal(debit(s,s.currency-cash,'supplies','expenditure','reserve-check'),null);
            s.economy.nextCommand++;
            const low=createSimulation(s);
            try{
                if(delta<0){
                    const before=low.snapshot();
                    assert.equal(low.prepareParkEdit(operation(low,'pack')).reason,'funds');
                    assert.deepEqual(low.snapshot(),before);
                }else{
                    run(low,'pack');assert.equal(low.economyView().balance,landReserve(s));
                }
                verifyBalance(low);
            }finally{low.dispose()}
        }
    }finally{source.dispose()}
});

test('individual capacity, stock, budget, need, accessibility and reserve failures have distinct causes',()=>{
    const sim=stallSite();
    try{
        sim.visitors(true);
        until(sim,v=>v.actors.some(a=>a.phase==='watch'));
        const state=sim.snapshot();
        const restore=()=>{
            const s=structuredClone(state),l=s.park.layout.lots.find(isBranch),v=s.park.flow.guests[0],row=s.park.market.chains[0];
            return {s,l,v,row,test:(distance=0)=>assess(s,v,l,row,distance)};
        };
        for(const [cause,mutate] of [
            ['closed',({l})=>l.closed=true],
            ['satisfied',({v})=>v.needs.hydration=72],
            ['wallet',({v})=>v.wallet=4],
            ['stock',({row})=>row.auto=false],
            ['cost',({s})=>s.currency=landReserve(s)+1],
            ['full',({s,l})=>s.park.flow.guests.push({lot:l.id},{lot:l.id})]
        ]){
            const item=restore();mutate(item);
            assert.equal(item.test(),cause);
            assert.equal(restore().test(),null);
        }
        const item=restore();
        assert.equal(item.test(27),'far');assert.equal(item.test(26),null);
        item.s.currency=landReserve(item.s)+2;
        assert.equal(item.test(),null);
        for(const i of [0,1]){
            item.row.item=i;
            const need=recipe('fruit',i).need;
            item.v.needs[need]=100;assert.equal(item.test(),'satisfied');
            item.v.needs[need]=71;
            for(const value of [false,true]){
                item.row.value=value;
                item.v.wallet=charge('fruit',value)-1;
                assert.equal(item.test(),'wallet');
                item.v.wallet++;assert.equal(item.test(),null);
            }
        }
        assert.equal(termsFor.fruit.places,2);
    }finally{sim.dispose()}
});

test('a family reloads with a paid order at the table and a second visitor on the queue shoulder',()=>{
    const sim=stallSite();
    try{
        assert.ok(sim.visitors(true));
        const group=until(sim,v=>v.actors.some(a=>a.phase==='line'),1750);
        const waiting=group.actors.find(a=>a.phase==='line');
        const paid=group.actors.find(a=>a.phase==='serve');
        assert.equal(waiting.party,paid.serial);
        assert.equal(paid.party,paid.serial);
        assert.ok(paid.merchant.number>0);
        assert.equal(waiting.merchant.number,0);
        assert.ok(latest(sim).misses.full>=1);
        const source=select(sim).id;
        assert.equal(sim.previewEdit({...cart,source,tool:'remove'}).reason,'busy');
        const before=sim.snapshot(),save=career.serialize(before);
        const restored=createSimulation(career.parse(save).value);
        const closing=createSimulation(career.parse(save).value);
        try{
            assert.deepEqual(restored.parkVisitView(),group);
            assert.equal(latest(sim).buyers,latest(closing).buyers);
            const first=latest(sim).buyers;
            assert.ok(closing.visitors(false));
            tick(closing,1);
            const cancelled=closing.parkVisitView().actors.find(a=>a.id===waiting.id);
            assert.equal(cancelled.wallet,waiting.wallet);
            assert.equal(cancelled.merchant,null);
            assert.equal(latest(closing).buyers,first);
            assert.equal(latest(closing).misses.closed,1);
            until(closing,v=>!v.actors.length);
            assert.equal(latest(closing).buyers,first);
            verifyBalance(closing);
            for(let i=0;i<120;i++){
                sim.advance(100);restored.advance(100);
                assert.deepEqual(sim.parkVisitView(),restored.parkVisitView());
            }
            assert.deepEqual(sim.snapshot(),restored.snapshot());
            for(const a of [paid,waiting]){
                const orders=sim.snapshot().park.market.receipts.filter(r=>r.guest===a.serial);
                assert.equal(orders.length,1);
                assert.equal(orders[0].price,a.merchant.price);
            }
            assert.ok(sim.visitors(false));
            until(sim,v=>!v.actors.length);
            run(sim,'claim');
            const evidence=sim.snapshot().park.market;
            construct(sim,{...cart,tool:'move',source,x:-7});
            construct(sim,{...cart,tool:'remove',source});
            assert.equal(sim.prepareParkEdit(operation(sim,'pack')).reason,'missing');
            construct(sim,{...cart,tool:'undo'});
            assert.ok(sim.parkCanopy());
            const after=sim.snapshot().park.market;
            assert.deepEqual(after.receipts,evidence.receipts);
            assert.deepEqual(after.first,evidence.first);
            assert.equal(after.serial,evidence.serial);
            assert.equal(sim.prepareParkEdit(operation(sim,'claim')).reason,'unchanged');
            verifyBalance(sim);
        }finally{restored.dispose();closing.dispose()}
    }finally{sim.dispose()}
});
