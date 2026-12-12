import assert from 'node:assert/strict';
import test from 'node:test';
import {createHash} from 'node:crypto';
import {career,until} from './helpers/park-visits.mjs';
import {starterPark,shoppingPark,stallSite,atCounter,verifyBalance,run,operation} from './helpers/park-market.mjs';
import {brush} from '../src/game/park/planner.ts';
import {createSimulation} from '../src/game/core/simulation.ts';
import {assess,counter} from '../src/game/park/market.ts';
import {shops,termsFor,choices,charge,recipe,response,affinity,ORDER_TICK,HANDOFF_TICK} from '../src/game/park/menu.ts';
import {catalog,front} from '../src/game/park/catalog.ts';
import {careerLevel} from '../src/game/park/progress.ts';
import {createParkPeople,servicePose} from '../src/game/render3d/park-people.ts';
import {handheld} from '../src/game/render3d/park-market-goods.ts';
import {parkModel} from '../src/game/render3d/park-objects.ts';

const advance=(sim,n)=>{for(let i=0;i<n;i++)assert.equal(sim.advance(100),1)};
const brands=['iceCream','grill','coffee','court','souvenir','studio','balloons','toys'];
test('a distinct sculpted product for each choice, prices above inventory cost, kiosks occupy their planned bays',()=>{
    assert.deepEqual(shops,['fruit',...brands]);
    const hashes=new Set(),descriptions=new Set();
    for(const k of shops){
        const model=parkModel(k),plot=catalog[k];
        assert.ok(model.boundingBox.min.x>=-plot.width/2-.02&&model.boundingBox.max.x<=plot.width/2+.02);
        assert.ok(model.boundingBox.min.z>=-plot.depth/2-.02&&model.boundingBox.max.z<=plot.depth/2+.02);
        model.dispose();
        assert.ok(termsFor[k].cost<charge(k,true));
        assert.equal(choices(k),2);
        for(const i of [0,1]){
            const product=recipe(k,i),item=handheld(product.goods);
            assert.ok(product.id&&product.en);
            descriptions.add(product.id);
            const h=createHash('sha256');
            for(const name of ['position','color']){
                const arr=item.attributes[name].array;
                assert.ok(arr.every(Number.isFinite)&&arr.length>60);
                h.update(arr);
            }
            hashes.add(h.digest('hex'));item.dispose();
        }
    }
    assert.equal(hashes.size,18);assert.equal(descriptions.size,18);
});

test('unearned careers cannot build any of the eight outlets, and acquired stores retain access',()=>{
    const sim=stallSite({cart:null,seed:starterPark()});
    try{
        const before=sim.snapshot();
        for(const k of brands){
            assert.equal(sim.parkMarket(k).permitted,false);
            assert.equal(sim.previewEdit(brush(k,{x:-4,z:5})).reason,'locked');
            assert.equal(sim.shopSite(k,1),null);
        }
        assert.deepEqual(before,sim.snapshot());
        assert.ok(careerLevel(shoppingPark())>=21);
    }finally{sim.dispose()}
});
for(const k of brands){
    test(k+' accepts the last place and declines the next, satisfied, over-budget, short of stock and closed guests',()=>{
        const sim=stallSite({seed:shoppingPark(),cart:k});
        try{
            const s=sim.snapshot(),row=counter(s.park,k),site=sim.parkLots().find(l=>l.kind===k);
            assert.equal(sim.parkMarket(k).permitted,true);
            assert.equal(sim.prepareParkEdit(operation(sim,'claim',k)).reason,'locked');
            const product=recipe(k,0),price=termsFor[k].price,places=termsFor[k].places;
            const guest={serial:101,party:0,wallet:price,needs:{[product.need]:71},at:front(site)};
            const check=why=>assert.equal(assess(s,guest,site,row,0),why);
            check(null);site.closed=true;check('closed');delete site.closed;check(null);
            guest.wallet--;check('wallet');guest.wallet++;check(null);
            guest.needs[product.need]++;check('satisfied');guest.needs[product.need]--;check(null);
            row.auto=false;check('stock');row.stock=places;check(null);
            if(k==='coffee'){
                const child={...guest,serial:4,party:3,needs:{energy:30,comfort:30}};
                assert.equal(assess(s,child,site,row,0),'unsuitable');
                row.item=1;
                assert.equal(assess(s,child,site,row,0),null);row.item=0;
            }
            for(let i=0;i<places;i++){
                check(null);s.park.flow.guests.push({lot:site.id,serial:i+1});
            }
            check('full');s.park.flow.guests.pop();check(null);
            verifyBalance(sim);
        }finally{sim.dispose()}
    });
    for(const item of [0,1])test(k+' sells '+recipe(k,item).en+' once through checkout, handoff, reaction, return and resume',()=>{
        const seed=shoppingPark(),sim=stallSite({cart:k,seed}),people=createParkPeople(seed.world);
        let copy;
        try{
            assert.equal(seed.currency-sim.snapshot().currency,catalog[k].price+22);
            const product=recipe(k,item),spec=termsFor[k];
            if(item){run(sim,'item',k);run(sim,'price',k)}
            run(sim,'mode',k);run(sim,'pack',k);
            assert.ok(sim.visitors(true));
            const first=atCounter(sim,ORDER_TICK-1,3200);
            const price=charge(k,!!item);
            assert.equal(first.merchant.shop,k);assert.equal(first.merchant.price,price);
            assert.equal(first.merchant.number,0);assert.equal(first.merchant.item,item);
            const before=sim.snapshot();
            sim.setPaused(true);sim.advance(100);assert.deepEqual(before,sim.snapshot());sim.setPaused(false);
            advance(sim,1);
            const paid=sim.snapshot();
            const {receipts,claimed}=paid.park.market;
            assert.equal(receipts.length,1);assert.equal(receipts[0].guest,first.serial);
            assert.equal(receipts[0].price,price);assert.equal(receipts[0].number,1);
            assert.equal(claimed,false);assert.deepEqual(paid.park.market.first,[]);
            const stats=sim.parkMarket(k).stats;
            assert.equal(stats.income,price);assert.equal(stats.earnings,price-spec.cost);
            assert.equal(stats.stock,5);assert.equal(stats.purchases,spec.cost*6);
            verifyBalance(sim);
            const raw=career.serialize(paid);
            for(const damage of [m=>m.receipts[0].price=charge(k,!item),m=>m.chains[0].item=2,m=>m.receipts[0].shop='fruit']){
                const dirty=JSON.parse(raw);
                damage(dirty.park.market);
                assert.equal(career.parse(JSON.stringify(dirty)).ok,false,String(damage));
                assert.equal(career.parse(raw).ok,true);
            }
            copy=createSimulation(career.parse(raw).value);
            const actor=()=>copy.parkVisitView().actors.find(a=>a.id===first.id);
            const pose=(reduced=false)=>servicePose(actor(),111,reduced);
            assert.equal(actor().wallet,first.wallet-price);
            advance(copy,6);assert.equal(pose().snap,k==='studio');assert.equal(pose(true).snap,false);
            assert.equal(pose().carry,null);
            advance(copy,HANDOFF_TICK-ORDER_TICK-7);
            assert.equal(actor().needs[product.need],first.needs[product.need]);
            advance(copy,1);
            assert.equal(actor().needs[product.need],Math.min(100,first.needs[product.need]+product.points));
            assert.deepEqual(actor().thought,response[k]);
            assert.equal(pose().carry,product.goods);
            people.update(copy.parkVisitView(),222,false);
            assert.ok(people.group.children.some(m=>m.name==='Visitor '+product.goods&&m.count));
            advance(copy,14);
            const after=pose();
            assert.equal(after.knee>1,!product.kept);
            advance(copy,spec.duration-HANDOFF_TICK-14);
            advance(sim,spec.duration-ORDER_TICK);
            assert.deepEqual(sim.snapshot(),copy.snapshot());
            assert.equal(actor().phase,'home');
            assert.equal(pose().carry,product.kept?product.goods:null);
            assert.equal(actor().wallet,first.wallet-price);
            assert.ok(copy.visitors(false));
            until(copy,v=>!v.actors.length,4200);
            assert.equal(copy.parkVisitView().entered,copy.parkVisitView().departed);
            assert.equal(copy.snapshot().park.market.receipts.filter(r=>r.guest===first.serial).length,1);
            verifyBalance(copy);
        }finally{people.dispose();sim.dispose();copy?.dispose()}
    });
}

test('preferences break close calls for the photographer, child and parent',()=>{
    for(const [role,k] of [['photographer','studio'],['child','balloons'],['family','toys']]){
        assert.ok(affinity(role,k)>affinity(role,'grill'));
    }
});
