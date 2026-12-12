import assert from 'node:assert/strict';
import test from 'node:test';
import {career,construct} from './helpers/park-visits.mjs';
import {stallSite,run,verifyBalance} from './helpers/park-market.mjs';
import {staffBase,manage,staffAction} from './helpers/park-staff.mjs';
import {createSimulation} from '../src/game/core/simulation.ts';
import {professions,jobs,belowQuarter,interval,budget,roster} from '../src/game/park/roles.ts';
import {landReserve} from '../src/game/park/land.ts';
import {brush} from '../src/game/park/planner.ts';
import {createParkPeople} from '../src/game/render3d/park-people.ts';

const fixtures=new Map();
function start(id='v4-earned'){
    if(!fixtures.has(id))fixtures.set(id,staffBase(id));
    return structuredClone(fixtures.get(id));
}
function ticks(sim,n){
    for(let i=0;i<n;i++)assert.equal(sim.advance(100),1);
}
function denied(sim,k,action,expected,changes){
    const before=sim.snapshot();
    assert.equal(sim.prepareParkEdit(staffAction(sim,k,action,changes)).reason,expected);
    assert.deepEqual(sim.snapshot(),before);
}
const staff=k=>v=>v.park.staff.team.find(w=>w.role===k);
function corrupt(sim,edit){
    const source=career.serialize(sim.snapshot()),bad=JSON.parse(source);
    edit(bad);
    assert.equal(career.parse(JSON.stringify(bad)).ok,false,String(edit));
    assert.equal(career.parse(source).ok,true);
}
const road={...brush('dirt',{x:0,z:7}),tool:'sweep',toX:-6};
const count=(sim,k)=>sim.parkStaff(k).row.count;
test('strict 24 / 25 / 26 percent, full task reserve, last coin, and no task while stopped',()=>{
    assert.equal(belowQuarter(24,100),true);
    assert.equal(belowQuarter(25,100),false);
    assert.equal(belowQuarter(26,100),false);
    assert.equal(belowQuarter(0,0),false);
    const state=start(),r=roster();
    const base=landReserve(state),amount=5;
    r.reserve=state.currency-base-amount;
    assert.equal(budget(state,r,amount),null);
    r.reserve++;assert.equal(budget(state,r,amount),'funds');r.reserve--;
    assert.equal(budget(state,r,amount),null);
    const sim=createSimulation(state);
    try{
        manage(sim,'keeper','hire',{zone:0});
        assert.equal(sim.parkStaff('keeper').next.price,4);
        manage(sim,'keeper','budget',{cap:amount,reserve:r.reserve+1});
        ticks(sim,25);
        assert.equal(sim.parkStaff('keeper').reason,'funds');
        assert.equal(count(sim,'keeper'),0);
        manage(sim,'keeper','budget',{cap:amount-1,reserve:r.reserve});
        ticks(sim,5);assert.equal(sim.parkStaff('keeper').reason,'limit');assert.equal(count(sim,'keeper'),0);
        manage(sim,'keeper','budget',{cap:amount,reserve:r.reserve});
        const before=sim.snapshot();
        sim.setPaused(true);assert.equal(sim.advance(1000),0);assert.deepEqual(sim.snapshot(),before);
        denied(sim,'keeper','stop','paused');sim.setPaused(false);
        ticks(sim,5);
        const after=sim.parkStaff('keeper');
        assert.equal(after.spent,amount);assert.equal(after.row.count,1);
        assert.equal(after.wages,1);assert.equal(after.refills,4);
        assert.equal(sim.economyView().balance,after.floor);
        manage(sim,'keeper','stop');
        ticks(sim,60);assert.equal(count(sim,'keeper'),1);verifyBalance(sim);
    }finally{sim.dispose()}
});

test('a player refill just before dispatch cancels a pending job, and the inverse invalidates the old quote',()=>{
    const base=createSimulation(start('v2-earned'));
    let seed,kind;
    try{
        manage(base,'keeper','hire');
        manage(base,'keeper','budget',{cap:0});
        for(let i=0;i<1400;i++){
            ticks(base,1);
            const v=base.parkStaff('keeper');
            if(v.queue===1&&v.next.subject.match(/^(feeder|water)-/)){
                seed=base.snapshot();kind=v.next.subject.startsWith('water')?'water':'food';break;
            }
        }
        assert.ok(seed);verifyBalance(base);
    }finally{base.dispose()}
    for(const playerFirst of [true,false]){
        const sim=createSimulation(seed);
        try{
            const before=sim[kind+'View']();
            assert.ok(belowQuarter(before.stock,before.capacity));
            manage(sim,'keeper','budget',{cap:50});
            const q=sim.commandRevision();
            if(playerFirst)assert.ok(sim[kind]('refill',before.revision,q).ok);
            ticks(sim,5);
            if(!playerFirst)assert.equal(sim[kind]('refill',before.revision,q).ok,false);
            assert.equal(count(sim,'keeper'),playerFirst?0:1);
            const v=sim[kind+'View']();
            assert.ok(v.stock>before.stock);
            assert.equal(sim.economyView().wages,playerFirst?0:1);
            verifyBalance(sim);
        }finally{sim.dispose()}
    }
});

for(const k of professions)test(k+' uses a connected zone, suspends on disconnect and stops without a charge',()=>{
    const sim=createSimulation(start());
    try{
        denied(sim,k,'hire','invalid',{zone:15});
        denied(sim,k,'hire','access',{zone:1});
        construct(sim,road);
        const q=manage(sim,k,'hire',{zone:1});
        assert.equal(sim.prepareParkEdit(q).reason,'stale');
        denied(sim,k,'hire','unchanged',{zone:1});
        const v=sim.parkStaff(k);assert.equal(v.row.zone,1);
        assert.notEqual(v.reason,'access');
        construct(sim,{...road,tool:'undo'});
        ticks(sim,210);assert.equal(sim.parkStaff(k).reason,'access');
        assert.equal(count(sim,k),0);
        manage(sim,k,'stop');denied(sim,k,'start','access');
        manage(sim,k,'assign',{zone:-1});
        manage(sim,k,'start');manage(sim,k,'stop');
        ticks(sim,210);assert.equal(count(sim,k),0);assert.equal(sim.economyView().wages,0);
        assert.equal(sim.parkStaff(k).reason,'off');
        verifyBalance(sim);
        corrupt(sim,s=>staff(k)(s).zone=13);
        corrupt(sim,s=>staff(k)(s).trained=true);
        corrupt(sim,s=>s.park.staff.team.push({...staff(k)(s)}));
    }finally{sim.dispose()}
});

test('keeper leads the manager, a manual kiosk only uses its seller, and reserve contention protects animal supplies',()=>{
    const sim=stallSite({seed:start()});
    try{
        run(sim,'mode');
        for(const k of ['manager','vendor','keeper'])manage(sim,k,'hire');
        manage(sim,'keeper','budget',{cap:5});
        ticks(sim,90);
        assert.equal(count(sim,'keeper'),1);assert.equal(count(sim,'manager'),0);
        assert.equal(count(sim,'vendor'),0);assert.equal(sim.parkMarket('fruit').stats.stock,0);
        assert.match(sim.parkStaff('keeper').row.last.subject,/water/);
        manage(sim,'keeper','budget',{cap:500});
        ticks(sim,300);
        const report=sim.parkStaff('vendor');
        assert.equal(report.row.goods,24);assert.equal(report.row.count,2);
        assert.equal(sim.parkStaff('manager').row.goods,0);
        assert.equal(sim.parkMarket('fruit').stats.stock,12);
        assert.ok(count(sim,'manager')>0);
        verifyBalance(sim);
    }finally{sim.dispose()}
});

test('eight real professions work through save/load, earn one wage per completed job and train once',()=>{
    const sim=stallSite({seed:start()}),rig=createParkPeople({width:24,height:26});
    try{
        construct(sim,brush('palm',{x:-1,z:6}));
        run(sim,'mode');
        for(const k of professions)manage(sim,k,'hire');
        denied(sim,'mechanic','train','locked');denied(sim,'guide','train','locked');
        manage(sim,'keeper','budget',{cap:400});
        assert.ok(sim.visitors(true));
        const seen=new Set();
        for(let i=0;i<950;i++){
            ticks(sim,1);
            if(i%10===0){
                const view=sim.parkVisitView();
                for(const m of view.staff)seen.add(m.role);
                rig.update(view,100*i,false);
                for(const mesh of rig.group.children){
                    assert.ok(mesh.count<=mesh.instanceMatrix.count);
                    assert.ok(mesh.instanceMatrix.array.every(Number.isFinite));
                }
            }
        }
        assert.deepEqual(seen,new Set(professions));
        const s=sim.snapshot(),copy=createSimulation(career.parse(career.serialize(s)).value);
        try{
            let wages=0;
            for(const k of professions){
                const w=staff(k)(s);
                assert.ok(w.count>0&&w.gain>0,k);
                const payment=s.ledger.find(e=>e.id==='park-flow-'+w.last.post);
                if(payment)assert.equal(payment.amount,-jobs[k].wage);
                wages+=jobs[k].wage*w.count;
            }
            assert.equal(wages,s.park.accounts.amounts.wages);
            assert.equal(wages,sim.economyView().wages);verifyBalance(sim);
            ticks(copy,120);ticks(sim,120);assert.deepEqual(copy.snapshot(),sim.snapshot());
        }finally{copy.dispose()}
        corrupt(sim,s=>s.park.accounts.amounts.wages++);
        corrupt(sim,s=>staff('cleaner')(s).count++);
        corrupt(sim,s=>staff('keeper')(s).last.post--);
        corrupt(sim,s=>staff('mechanic')(s).last.subject='invented');
        corrupt(sim,s=>s.park.staff.outlay=9999);
        corrupt(sim,s=>s.park.staff.team[0].last.tick++);
        // Exercise the accelerated clock on a normal open zoo through the
        // level-24 training gate. Let every worker use the live queue.
        sim.setSpeed(10);
        for(let n=0;n<320&&sim.parkStaff('guide').level<24;n++){
            for(let i=0;i<10;i++)assert.equal(sim.advance(100),10);
        }
        assert.ok(sim.parkStaff('guide').level>=24);
        manage(sim,'keeper','budget',{cap:999});
        let training=0;
        for(const role of professions){
            const prior=sim.parkStaff(role);
            const q=manage(sim,role,'train');
            const now=sim.parkStaff(role);
            assert.equal(interval(prior.row),interval(now.row)*2);
            training+=jobs[role].tuition;
            assert.equal(sim.economyView().training,training);
            assert.equal(sim.prepareParkEdit(q).reason,'stale');
            denied(sim,role,'train','unchanged');
        }
        verifyBalance(sim);
    }finally{sim.dispose();rig.dispose()}
});
