import assert from 'node:assert/strict';
import test from 'node:test';
import {railwaySeed,railway,advance,operate,badSave,checkSave} from './helpers/park-train.mjs';
import {createSimulation} from '../src/game/core/simulation.ts';
import {alignment,circuit} from '../src/game/park/railway.ts';
import {DWELL,INSPECTION,SEATS,UPKEEP,TARIFF,REPAIRS} from '../src/game/park/train.ts';
import {DISEMBARK} from '../src/game/park/fares.ts';
import {career} from './helpers/park-visits.mjs';
import {stallSite} from './helpers/park-market.mjs';

const at=(s,phase)=>s.park.flow.guests.filter(g=>g.phase===phase);
const actors=(sim,phase)=>sim.parkVisitView().actors.filter(a=>a.phase===phase);
const full=circuit(true),local=circuit(false);
let stops;
function queue(){
    if(stops)return stops;
    const sim=railway(full);
    try{
        operate(sim,'platform',{index:1});
        assert.ok(sim.visitors(true));
        const result={},trace=new Map();
        for(let i=1;i<1150;i++){
            advance(sim,1);
            const group=sim.parkVisitView().actors;
            assert.equal(new Set(group.map(v=>v.serial)).size,group.length);
            const t=sim.parkTrain(),n=group.filter(v=>v.phase==='aboard').length;
            for(const v of group){
                if(!trace.has(v.serial))trace.set(v.serial,[]);
                const path=trace.get(v.serial);
                if(path.at(-1)!==v.phase)path.push(v.phase);
            }
            if(!result.walk&&group.some(v=>v.phase==='transfer'))result.walk=checkSave(sim);
            if(!result.wait&&group.filter(v=>v.phase==='platform').length===SEATS)result.wait=checkSave(sim);
            if(!result.three&&n===SEATS-1)result.three=checkSave(sim);
            if(!result.board&&n===SEATS)result.board=checkSave(sim);
            if(!result.moving&&n===SEATS&&!t.left)result.moving=checkSave(sim);
            if(!result.exit&&group.filter(a=>a.phase==='alight').length===SEATS)result.exit=checkSave(sim);
            if(result.exit&&at(result.exit,'alight').every(v=>!group.some(g=>g.serial===v.serial)))break;
        }
        for(const k of ['walk','wait','three','board','moving','exit'])assert.ok(result[k],k);
        for(const v of at(result.exit,'alight')){
            const path=trace.get(v.serial);
            assert.deepEqual(path.slice(0,7),['approach','watch','transfer','platform','aboard','alight','home']);
        }
        stops=result;return result;
    }finally{sim.dispose()}
}

test('one admission per guest, four places, final seat, matching fares, reload, movement and safe unloading',()=>{
    const q=queue();
    assert.equal(q.wait.park.train.paid,0);
    assert.equal(q.three.park.train.paid,3);
    const riders=at(q.board,'aboard'),{receipts}=q.board.park.fares;
    assert.equal(riders.length,SEATS);
    assert.equal(new Set(riders.map(r=>r.trip.seat)).size,SEATS);
    assert.equal(q.board.park.train.paid,SEATS);
    assert.equal(q.board.park.accounts.amounts.fares,SEATS*TARIFF);
    for(const v of riders){
        const before=at(q.wait,'platform').find(g=>g.serial===v.serial);
        assert.ok(before);assert.equal(before.wallet-v.wallet,TARIFF);
        assert.equal(receipts.filter(f=>f.guest===v.serial).length,1);
        const after=at(q.exit,'alight').find(g=>g.serial===v.serial);
        assert.equal(v.paid,after.paid);
        assert.equal(after.trip.number,v.trip.number);
        assert.equal(after.wallet,v.wallet);
        assert.deepEqual(after.at,{x:-1,z:17});
    }
    const replay=createSimulation(q.moving),fast=createSimulation(q.moving);
    try{
        const diff=q.exit.tick-q.moving.tick;
        assert.ok(diff>0);
        replay.setPaused(true);
        const start=replay.snapshot();assert.equal(replay.advance(1000),0);
        assert.deepEqual(replay.snapshot(),start);
        const qClose=replay.railQuote({rail:'close'});
        assert.equal(replay.prepareParkEdit(qClose.quote).reason,'paused');
        replay.setPaused(false);
        advance(replay,diff);assert.deepEqual(checkSave(replay),q.exit);
        fast.setSpeed(10);
        for(let i=0;i<Math.floor(diff/10);i++)assert.equal(fast.advance(100),10);
        fast.setSpeed(1);advance(fast,diff%10);
        assert.deepEqual(checkSave(fast),q.exit);
    }finally{replay.dispose();fast.dispose()}
});

test('forged tickets, seats, timers and duplicate guest links cannot survive validation',()=>{
    const {moving,exit,wait}=queue();
    for(const change of [
        p=>p.fares.count++,p=>p.fares.receipts[0].price++,p=>p.fares.receipts[0].end=1,
        p=>p.fares.receipts[1].guest=p.fares.receipts[0].guest,
        p=>p.fares.receipts[1].post=p.fares.receipts[0].post,
        p=>p.flow.guests.find(g=>g.trip?.number).wallet++,
        p=>p.flow.guests.find(g=>g.trip?.number).trip.number++,
        p=>p.flow.guests.find(g=>g.trip?.number).trip.seat=4,
        p=>p.train.left=12,p=>p.train.run='closed',p=>p.train.open.fill(false),
        p=>p.train.paid++,p=>p.train.starts++,p=>p.train.wear=-1,p=>p.train.fault=true,
        p=>p.accounts.amounts.fares++,p=>delete p.fares,p=>delete p.train
    ])badSave(moving,change);
    badSave(wait,p=>p.flow.guests.find(g=>g.phase==='platform').trip.place=2);
    badSave(exit,p=>p.fares.receipts[0].to=0);
});

for(const stage of ['walk','wait','three','board','moving','exit'])test('closing during '+stage+' returns every guest once, with access and occupied blocks protected',()=>{
    const seed=queue()[stage],sim=createSimulation(seed);
    try{
        const t=seed.park.train,paid=t.paid;
        assert.equal(sim.railQuote({rail:'build',route:local}).reason,'busy');
        assert.equal(sim.railQuote({rail:'remove'}).reason,'busy');
        assert.deepEqual(sim.snapshot(),seed);
        if(stage==='board'||stage==='exit')operate(sim,'close');
        else if(stage==='wait'||stage==='moving')operate(sim,'platform',{index:0});
        else operate(sim,'fault');
        assert.ok(sim.visitors(false));
        const seen=new Set(),gone=new Set();
        for(let i=0;i<1800;i++){
            const visitors=sim.parkVisitView();
            const ids=new Set(visitors.actors.map(g=>g.serial));
            assert.equal(ids.size,visitors.actors.length);
            assert.equal(ids.size+visitors.departed,visitors.entered);
            for(const id of seen)if(!ids.has(id))gone.add(id);
            for(const id of ids){assert.ok(!gone.has(id));seen.add(id)}
            if(sim.parkTrain().run==='closed'&&!sim.visitorView().active)break;
            advance(sim,1);
            if(i===0||i===DISEMBARK||i===100||i===200)checkSave(sim);
        }
        assert.equal(sim.visitorView().active,0);
        assert.equal(seen.size,gone.size);
        const end=checkSave(sim);
        assert.equal(end.park.train.paid,paid);
        assert.equal(end.park.train.run,'closed');
        assert.equal(end.park.flow.entered,end.park.flow.departed);
        for(const r of end.park.fares?.receipts??[])assert.ok(r.end>r.tick&&r.to===1);
        if(end.park.train.fault){
            assert.equal(sim.railQuote({rail:'open'}).reason,'mechanic');
            assert.equal(operate(sim,'repair').price,REPAIRS);
            assert.equal(sim.railQuote({rail:'repair'}).reason,'unchanged');
        }
        if(!end.park.train.open.some(Boolean)){
            assert.equal(sim.railQuote({rail:'open'}).reason,'station');
            operate(sim,'platform',{index:0});
        }
        operate(sim,'open');advance(sim,1);assert.equal(sim.parkTrain().run,'open');checkSave(sim);
    }finally{sim.dispose()}
});

test('empty timetable stops for inspection, then restarts after one repair',()=>{
    const sim=railway(),line=alignment(local).line;
    try{
        const loop=line.length+line.stops.length*(DWELL-1);
        advance(sim,loop*INSPECTION+1);
        const t=sim.parkTrain();
        assert.equal(t.run,'closed');assert.equal(t.fault,true);
        assert.equal(t.wear,INSPECTION);
        assert.equal(t.paid,0);
        assert.equal(sim.economyView().railcost,INSPECTION*UPKEEP);
        operate(sim,'repair');
        assert.equal(sim.economyView().railcost,INSPECTION*UPKEEP+REPAIRS);
        operate(sim,'open');advance(sim,1);
        assert.equal(sim.parkTrain().wear,1);checkSave(sim);
    }finally{sim.dispose()}
});
test('one trip after refreshments, receipt survives boarding and a reload',()=>{
    const sim=stallSite({seed:railwaySeed()});
    try{
        operate(sim,'roads',{route:local});
        operate(sim,'build',{route:local});
        operate(sim,'open');
        sim.visitors(true);
        let rider;
        for(let i=0;i<1800;i++){
            advance(sim,1);
            if(actors(sim,'aboard').length)rider=sim.snapshot().park.flow.guests.find(g=>g.phase==='aboard'&&g.order?.number);
            if(rider)break;
        }
        assert.ok(rider);
        const s=checkSave(sim);
        assert.ok(s.park.market.receipts.some(r=>r.guest===rider.serial));
        assert.ok(s.park.fares.receipts.some(r=>r.guest===rider.serial));
        const text=career.serialize(s);
        assert.deepEqual(career.parse(text).value,s);
    }finally{sim.dispose()}
});
