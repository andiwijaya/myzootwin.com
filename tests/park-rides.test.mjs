import assert from 'node:assert/strict';
import test from 'node:test';
import {createSimulation} from '../src/game/core/simulation.ts';
import {rides,rideKinds,RETURN_TICKS} from '../src/game/park/rides.ts';
import {brush} from '../src/game/park/planner.ts';
import {front} from '../src/game/park/catalog.ts';
import {returnDoor} from '../src/game/park/ride-layout.ts';
import {withRide,lotCommand,rideCommand,service,street} from './helpers/park-rides.mjs';
import {advance,operate,checkSave,badSave,railwaySeed} from './helpers/park-train.mjs';
import {requestRide} from '../src/game/park/ride-service.ts';
import {seed,construct} from './helpers/park-visits.mjs';
import {expansionSeed} from './helpers/park-expansion.mjs';
import {manage} from './helpers/park-staff.mjs';
import {seatAt,worldSeat,rideProgress} from '../src/game/park/ride-motion.ts';
import {DISEMBARK} from '../src/game/park/fares.ts';
import {circuit} from '../src/game/park/railway.ts';

const expected=['playground','slide','swings','carousel','miniTrain','wheel','dodgems','treehouse',
    'boats','splash','zipline','trail','cableCar','coaster','waterPark'];
const remove=l=>({...brush(l.kind,l,l.turn),tool:'remove',source:l.id});
const boarded=(sim,id)=>sim.parkVisitView().actors.filter(a=>a.trip?.place===id&&a.phase==='aboard');
const egress=sim=>{
    if(sim.visitorView().open)sim.visitors(false);
    for(let i=0;i<2400&&sim.visitorView().active;i++)advance(sim,1);
    const f=checkSave(sim).park.flow;
    assert.equal(sim.visitorView().active,0);assert.equal(f.entered,f.departed);
};
test('amusement catalogue, protected land and unlocked foot access from a real road',()=>{
    assert.deepEqual(rideKinds,expected);
    const sim=createSimulation(railwaySeed());
    try{
        street(sim,0,7,-17,7);
        assert.equal(sim.rideSite('coaster',1),null);
        const choice=sim.rideSite('playground',1);
        assert.ok(choice);
        assert.equal(sim.previewEdit(brush('coaster',{x:-17,z:8},2)).reason,'locked');
        construct(sim,choice);
        checkSave(sim);
    }finally{sim.dispose()}
});

let moving;
function untilFull(sim,lot){
    const k=lot.kind,r=rides[k],id=lot.id;
    assert.ok(sim.visitors(true));
    let reserve,wait,previous;
    for(let i=1;i<=5000;i++){
        advance(sim,1);
        const unit=sim.driveView(id);
        if(unit.walk&&!reserve)reserve=checkSave(sim);
        if(unit.line&&!wait)wait=checkSave(sim);
        if(!unit.left&&unit.line===r.seats)previous=checkSave(sim);
        if(unit.onboard.length===r.seats){
            assert.ok(reserve&&wait&&previous,k+' did not fill the waiting area');
            assert.equal(unit.left,r.duration);
            const saved=checkSave(sim),users=boarded(sim,id);
            assert.equal(previous.tick+1,saved.tick);
            assert.equal(users.length,r.seats);
            assert.equal(new Set(users.map(a=>a.trip.seat)).size,r.seats);
            assert.equal(new Set(users.map(a=>a.serial)).size,r.seats);
            for(const a of users){
                const old=previous.park.flow.guests.find(v=>v.serial===a.serial);
                assert.equal(old.phase,'platform');
                assert.deepEqual(old.at,front(lot));
                assert.equal(old.wallet-a.wallet,r.fare);
                const fares=saved.park.fares.receipts.filter(v=>v.guest===a.serial);
                assert.equal(fares.length,1);assert.equal(fares[0].mode,k);
                assert.equal(fares[0].tick,saved.tick);
            }
            return saved;
        }
    }
    assert.fail('did not board at capacity '+k);
}

for(const k of expected)test(k+': access, full load, fares, motion, recovery, maintenance, reopening and removal',()=>{
    const {sim,lot}=withRide(expansionSeed(),k);
    const id=lot.id,r=rides[k];
    try{
        const start=untilFull(sim,lot),cohort=boarded(sim,id),info=sim.driveView(id);
        if(k==='playground')moving={lot,start};
        assert.equal(info.onboard.length,r.seats);
        assert.equal(info.earnings,r.fare*info.paid);
        assert.equal(info.spent,r.operating*info.starts);
        assert.equal(sim.previewEdit(remove(lot)).reason,'busy');
        assert.equal(sim.prepareParkEdit(rideCommand(sim,id,'repair')).reason,'busy');
        const collision={...brush(lot.kind,{x:lot.x-1,z:lot.z},lot.turn),source:id,tool:'move'};
        assert.equal(sim.previewEdit(collision).reason,'busy');
        assert.deepEqual(sim.snapshot(),start);
        const exit=returnDoor(lot);
        assert.equal(info.exit.x,exit.x);
        const end=sim.parkLots().find(d=>d.x===exit.x&&d.z===exit.z);
        assert.ok(sim.previewEdit(remove(end)).reason);
        const replay=createSimulation(start);
        try{
            replay.setPaused(true);
            const frozen=replay.snapshot();
            assert.equal(replay.advance(500),0);assert.deepEqual(frozen,replay.snapshot());
            assert.equal(replay.prepareParkEdit(rideCommand(replay,id,'fault')).reason,'paused');
            replay.setPaused(false);
            replay.setSpeed(10);
            for(let i=0;i<Math.floor(r.duration/10);i++)assert.equal(replay.advance(100),10);
            replay.setSpeed(1);advance(replay,r.duration%10);
            const normal=checkSave(replay);
            const left=normal.park.flow.guests.filter(g=>g.trip?.place===id&&g.phase==='alight');
            assert.equal(left.length,r.seats);
            for(const g of left){
                const row=normal.park.fares.receipts.find(a=>a.number===g.trip.number);
                assert.equal(row.end-row.tick,r.duration);assert.deepEqual(g.at,exit);
            }
            assert.equal(normal.park.fair.units[0].returning,RETURN_TICKS);
        }finally{replay.dispose()}
        let frames=0;
        for(let j=1;j<=Math.floor(r.duration/2);j++){
            advance(sim,1);
            if(j<DISEMBARK)continue;
            const row=sim.driveView(id);
            for(const a of boarded(sim,id)){
                const where=seatAt(k,a.trip.seat,rideProgress(row));
                const position=worldSeat(lot,where);
                assert.deepEqual(a.travel.start,position);
                frames++;
            }
        }
        assert.ok(frames>r.seats*30);
        const interrupted=service(sim,id,'fault');
        assert.ok(interrupted.park.fair.units[0].fault);
        const left=sim.driveView(id).left;
        lotCommand(sim,lot,'hours');
        assert.ok(sim.driveView(id).closed);
        sim.visitors(false);
        advance(sim,left-1);
        assert.equal(boarded(sim,id).length,r.seats);
        advance(sim,1);
        const safe=checkSave(sim);
        for(const actor of cohort){
            const v=safe.park.flow.guests.find(g=>g.serial===actor.serial);
            assert.equal(v.phase,'alight');assert.deepEqual(v.at,exit);
            const ticket=safe.park.fares.receipts.filter(a=>a.guest===actor.serial);
            assert.equal(ticket.length,1);
            assert.equal(ticket[0].end,start.tick+r.duration);
            assert.equal(v.wallet,actor.wallet);
        }
        assert.equal(sim.driveView(id).paid,info.paid);
        advance(sim,DISEMBARK);
        assert.ok(checkSave(sim).park.flow.guests.filter(g=>cohort.some(a=>a.serial===g.serial)).every(g=>g.phase==='home'));
        egress(sim);
        assert.equal(sim.previewEdit(remove(lot)).reason,'serviceDue');
        const cost=sim.economyView().balance;
        service(sim,id,'repair');
        assert.equal(sim.economyView().balance,cost-r.service);
        assert.equal(sim.driveView(id).wear,0);
        assert.equal(sim.prepareParkEdit(rideCommand(sim,id,'repair')).reason,'unchanged');
        lotCommand(sim,lot,'hours');
        assert.ok(!sim.driveView(id).closed&&!sim.driveView(id).fault);
        const amount=sim.economyView().balance;
        const archived=lotCommand(sim,lot,'remove');
        assert.equal(archived.currency,amount+r.price);
        assert.equal(archived.park.fair.history[0].paid,info.paid);
        assert.equal(sim.driveView(id),null);
        construct(sim,{...brush(k,lot),tool:'undo'});
        assert.equal(sim.driveView(id).paid,0);
        assert.equal(checkSave(sim).currency,amount);
    }finally{sim.dispose()}
});

function active(){
    if(!moving){
        const {sim,lot}=withRide(expansionSeed(),'playground');
        try{moving={lot,start:untilFull(sim,lot)}}finally{sim.dispose()}
    }
    return moving;
}
test('ride timers, phantom seats and forged activity never validate, originals reopen',()=>{
    const {start}=active();
    for(const change of [
        p=>p.fair.units[0].left--,p=>p.fair.units[0].wear=9,p=>p.fair.units[0].returning=3,
        p=>p.fair.units[0].starts++,p=>p.fair.units[0].paid++,p=>p.fair.units[0].kind='slide',
        p=>p.fair.units.push(p.fair.units[0]),p=>delete p.fair,
        p=>p.fares.receipts.at(-1).guest++,p=>p.fares.receipts.at(-1).price++,
        p=>p.fares.receipts.at(-1).mode='train',p=>p.fares.receipts.at(-1).place++,
        p=>p.flow.guests.find(g=>g.phase==='aboard').trip.seat=99,
        p=>p.accounts.amounts.ridecost++,p=>p.accounts.amounts.fares++
    ])badSave(start,change);
});

test('technician respects zones, budget and player repair races for working vehicles',()=>{
    const {lot,start}=active();
    const m=createSimulation(start);
    try{
        service(m,lot.id,'fault');
        m.visitors(false);
        manage(m,'mechanic','hire',{zone:0});
        advance(m,260);
        assert.ok(m.driveView(lot.id).fault);
        manage(m,'mechanic','assign',{zone:1});
        manage(m,'mechanic','budget',{cap:0});
        advance(m,65);
        assert.equal(m.parkStaff('mechanic').reason,'limit');
        assert.ok(m.driveView(lot.id).fault);
        manage(m,'mechanic','budget',{cap:90});
        const q=rideCommand(m,lot.id,'repair');
        advance(m,65);
        assert.equal(m.driveView(lot.id).fault,false);
        assert.equal(m.prepareParkEdit(q).reason,'unchanged');
        assert.equal(m.parkStaff('mechanic').row.servicing,rides.playground.service);
        assert.equal(m.driveView(lot.id).repairs,1);checkSave(m);
    }finally{m.dispose()}
    const rail=createSimulation(railwaySeed());
    try{
        const route=circuit(false);
        operate(rail,'roads',{route});operate(rail,'build',{route});
        manage(rail,'mechanic','hire',{zone:1});
        operate(rail,'open');advance(rail,46);operate(rail,'fault');
        advance(rail,300);
        const s=checkSave(rail);
        assert.equal(s.park.train.run,'closed');assert.equal(s.park.train.fault,false);
        assert.equal(s.park.train.repairs,1);assert.equal(s.park.staff.team[0].last.subject,'rail-repair');
    }finally{rail.dispose()}
});

// Hold other constraints constant. Train-first parties already have
// their seats, every ride is idle, all remaining guests can pay.
function rotation(size,open){
    const s=seed();
    s.visitorFlow.open=true;
    const units=rideKinds.slice(0,size).map((kind,i)=>({lot:i+1,kind,wear:0,fault:false}));
    s.park.layout={lots:units.map(u=>({kind:u.kind,id:u.lot}))};
    s.park.fair={units};s.park.flow={guests:[]};s.park.train={run:open?'open':'closed'};
    const counts=Array(size).fill(0);
    for(let serial=1;serial<=size*3;serial++){
        if(open&&serial%3===0)continue;
        const v={serial,started:s.tick,wallet:30};
        assert.equal(requestRide(s,v),true);
        counts[v.trip.place-1]++;
    }
    return counts;
}
test('all three, six, nine, twelve and fifteen ride rotations receive guests alongside the train',()=>{
    for(const size of [3,6,9,12,15]){
        assert.deepEqual(rotation(size,false),Array(size).fill(3));
        assert.deepEqual(rotation(size,true),Array(size).fill(2));
    }
});
