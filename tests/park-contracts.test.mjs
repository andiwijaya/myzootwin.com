import assert from 'node:assert/strict';
import test from 'node:test';
import {career,seed,until} from './helpers/park-visits.mjs';
import {stallSite,run,operation} from './helpers/park-market.mjs';
import {railway,operate,advance,checkSave,badSave} from './helpers/park-train.mjs';
import {createSimulation} from '../src/game/core/simulation.ts';
import {railLine,DWELL} from '../src/game/park/train.ts';
import {briefs} from '../src/game-entry/park-contracts.ts';
import {contracts,contractView,prepareChoice} from '../src/game/park/contracts.ts';

const row=(sim,key)=>sim.parkContracts().rows.find(r=>r.key===key);
function request(sim,contract,action='collect'){
    const {command,operation}=sim.landView();
    return {command,operation,action,contract};
}
function commit(sim,q){
    const next=sim.prepareParkEdit(q);
    assert.ok(next.ok,JSON.stringify({q,why:next.reason}));
    const disk=career.parse(career.serialize(next.state));
    assert.ok(disk.ok);
    assert.ok(sim.acceptCommittedParkEdit(disk.value,q));
    assert.equal(sim.prepareParkEdit(q).reason,'stale');
    assert.equal(sim.acceptCommittedParkEdit(disk.value,q),false);
}
function collect(sim,key){
    const before=sim.snapshot();
    assert.ok(row(sim,key).ready&&!row(sim,key).claimed);
    commit(sim,request(sim,key));
    const after=checkSave(sim);
    assert.equal(after.currency,before.currency);
    assert.deepEqual(after.ledger,before.ledger);
    assert.ok(row(sim,key).claimed);
    assert.equal(sim.prepareParkEdit(request(sim,key)).reason,'unchanged');
    const cold=createSimulation(after);
    try{
        assert.ok(row(cold,key).claimed);
        assert.equal(cold.prepareParkEdit(request(cold,key)).reason,'unchanged');
    }finally{cold.dispose()}
    return after;
}
function photo(sim,subject,hasImage=true){
    const a=sim.parkResidents().find(r=>r.id===subject);
    const {tick}=sim.parkJournal();
    const {command,operation}=sim.landView();
    const picture=hasImage?operation.toString(16).padStart(32,'0'):null;
    commit(sim,{command,operation,action:a.action,tick,subject,picture});
    return a.action;
}
const count=(sim,key)=>row(sim,key).checked.length;

test('players can change or clear a tracked goal without forfeiting evidence and without changing funds',()=>{
    const sim=createSimulation(seed());
    try{
        assert.deepEqual(Object.keys(briefs),[...contracts]);
        for(const v of Object.values(briefs)){
            for(const pair of [v.name,v.task,v.prize]){
                assert.ok(pair.every(Boolean));assert.notEqual(pair[0],pair[1]);
            }
            assert.ok(v.path.startsWith('M'));
        }
        const q=request(sim,'photo','pin');
        for(const [key,value,why] of [
            ['contract','other','invalid'],['action','other','invalid'],['amount',2,'invalid'],
            ['command',q.command-1,'stale'],['operation',q.operation+1,'stale'],
            ['contract','tour','locked'],['contract','fruit','locked']
        ]){
            assert.equal(sim.prepareParkEdit({...q,[key]:value}).reason,why);
            assert.ok(sim.prepareParkEdit(q).ok);
        }
        sim.setPaused(true);assert.equal(sim.prepareParkEdit(q).reason,'paused');
        sim.setPaused(false);commit(sim,q);assert.equal(sim.parkContracts().pin,'photo');
        photo(sim,'macaw-1');
        const cold=createSimulation(checkSave(sim));
        try{
            assert.equal(cold.parkContracts().pin,'photo');
            commit(cold,request(cold,'photo','pin'));
            assert.equal(cold.parkContracts().pin,null);
            assert.equal(count(cold,'photo'),1);
            assert.equal(cold.prepareParkEdit(request(cold,'photo')).reason,'locked');
        }finally{cold.dispose()}
    }finally{sim.dispose()}
});

test('only real photo records for three different actions unlock gold, with one claim and exact V6 validation',()=>{
    const sim=railway();
    try{
        const id='macaw-1';
        photo(sim,id,false);assert.equal(count(sim,'photo'),0);advance(sim,1);
        commit(sim,request(sim,'photo','pin'));
        const first=photo(sim,id);
        advance(sim,1);
        const same=sim.parkResidents().find(a=>a.action===first);
        assert.ok(same);photo(sim,same.id);assert.equal(count(sim,'photo'),1);
        commit(sim,request(sim,'tour','pin'));assert.equal(sim.parkContracts().pin,'tour');
        const distinct=new Set([first]);
        for(let k=0;k<120&&distinct.size<3;k++){
            advance(sim,1);
            const next=sim.parkResidents().find(a=>a.home&&!distinct.has(a.action));
            if(!next)continue;
            assert.equal(sim.prepareParkEdit(request(sim,'photo')).reason,'locked');
            distinct.add(photo(sim,next.id));
            assert.equal(count(sim,'photo'),distinct.size);
        }
        assert.equal(distinct.size,3);
        const completed=collect(sim,'photo');
        assert.equal(sim.parkContracts().pin,'tour');
        assert.ok(sim.parkJournal().gilt);
        assert.ok(!sim.parkJournal().sunset);
        assert.equal(sim.prepareParkEdit(request(sim,'photo','pin')).reason,'unchanged');
        for(const edit of [
            p=>p.passport.pin='ghost',p=>p.passport.awards=null,p=>p.passport.awards.push(p.passport.awards[0]),
            p=>p.passport.awards[0].key='fruit',p=>p.passport.awards[0].operation--,
            p=>p.passport.awards[0].command--,p=>p.passport.awards[0].tick++,
            p=>p.journal.at(-1).picture=null,p=>p.passport.awards[0].extra=1
        ])badSave(completed,edit);
    }finally{sim.dispose()}
});

test('one buyer cannot count twice and either the stand or the badge can award the same canopy once',()=>{
    const sim=stallSite();
    try{
        commit(sim,request(sim,'fruit','pin'));
        run(sim,'mode');run(sim,'pack');sim.visitors(true);
        until(sim,()=>count(sim,'fruit')===2);
        assert.equal(sim.prepareParkEdit(request(sim,'fruit')).reason,'locked');
        until(sim,()=>count(sim,'fruit')===3);
        const base=checkSave(sim);
        badSave(base,p=>p.market.first[1].guest=p.market.first[0].guest);
        assert.equal(new Set(row(sim,'fruit').checked.map(x=>x[0])).size,3);
        collect(sim,'fruit');
        assert.ok(sim.parkCanopy());assert.equal(sim.parkContracts().pin,null);
        assert.equal(sim.prepareParkEdit(operation(sim,'claim')).reason,'unchanged');
        const copy=createSimulation(base);
        try{
            run(copy,'claim');
            assert.equal(copy.parkContracts().pin,null);
            assert.ok(row(copy,'fruit').claimed);
            assert.equal(copy.prepareParkEdit(request(copy,'fruit')).reason,'unchanged');
            assert.deepEqual(checkSave(copy),checkSave(sim));
        }finally{copy.dispose()}
    }finally{sim.dispose()}
});

test('two sightings from different laps or interrupted by a closure never form a single tour',()=>{
    const sim=railway();
    try{
        const line=railLine(sim.parkTrain()),ticks=line.length+line.stops.length*(DWELL-1);
        advance(sim,1);
        const first=sim.trainNotes()[0].habitat;
        operate(sim,'spot',{label:first});
        assert.equal(count(sim,'tour'),1);
        assert.equal(sim.railQuote({rail:'revisit',label:first}).reason,'safari');
        for(const reason of ['close','fault','platform']){
            const interrupted=createSimulation(checkSave(sim));
            try{
                if(reason==='platform'){
                    operate(interrupted,'platform',{index:0});assert.equal(count(interrupted,'tour'),1);
                    operate(interrupted,'platform',{index:1});
                }else operate(interrupted,reason);
                assert.equal(count(interrupted,'tour'),0);
                assert.equal(interrupted.prepareParkEdit(request(interrupted,'tour')).reason,'locked');
                checkSave(interrupted);
            }finally{interrupted.dispose()}
        }
        advance(sim,ticks-2);
        assert.equal(count(sim,'tour'),1);checkSave(sim);
        advance(sim,1);
        assert.equal(count(sim,'tour'),0);checkSave(sim);
        advance(sim,76);
        const other=sim.trainNotes().find(n=>n.habitat!==first);
        assert.ok(other);
        operate(sim,'spot',{label:other.habitat});
        assert.equal(count(sim,'tour'),1);assert.equal(sim.parkContracts().lap,2);
        assert.equal(sim.prepareParkEdit(request(sim,'tour')).reason,'locked');
        advance(sim,1);
        operate(sim,'revisit',{label:first});
        assert.equal(count(sim,'tour'),2);collect(sim,'tour');
    }finally{sim.dispose()}
});

test('one circuit survives reload while the proof is incomplete and remains after dismantling the track',()=>{
    let sim=railway();
    try{
        for(let i=0;i<4;i++)operate(sim,'paint');
        assert.equal(sim.parkTrain().paint,0);
        advance(sim,1);
        const first=sim.trainNotes()[0].habitat;
        operate(sim,'spot',{label:first});
        assert.equal(count(sim,'tour'),1);
        assert.equal(sim.railQuote({rail:'revisit',label:'missing'}).reason,'safari');
        const partial=checkSave(sim);
        badSave(partial,p=>p.train.paint=4);
        badSave(partial,p=>p.train.trek.visits[0].left--);
        sim.dispose();sim=createSimulation(partial);
        advance(sim,76);
        const other=sim.trainNotes().find(n=>n.habitat!==first);
        assert.ok(other);
        operate(sim,'spot',{label:other.habitat});
        assert.equal(count(sim,'tour'),2);
        assert.equal(sim.railQuote({rail:'revisit',label:first}).reason,'safari');
        assert.equal(sim.parkTrain().seen.length,2);
        const completed=collect(sim,'tour');
        for(const edit of [
            (_,a)=>a.lap++,(_,a)=>a.tick++,(_,a)=>a.habitat='wrong',(_,a)=>a.x=90,
            (_,a)=>a.animal='missing',(_,a,b)=>b.habitat=a.habitat,(_,a,b)=>b.step=a.step,
            (_,a,b)=>b.operation=a.operation,t=>t.visits.pop(),t=>t.route.nodes.pop()
        ])badSave(completed,p=>edit(p.train.trek,...p.train.trek.visits));
        for(let i=0;i<4;i++)operate(sim,'paint');
        assert.equal(sim.parkTrain().paint,4);checkSave(sim);
        operate(sim,'close');advance(sim,130);
        assert.equal(sim.parkTrain().run,'closed');
        operate(sim,'remove');
        const after=checkSave(sim);
        assert.deepEqual(after.park.train.trek,completed.park.train.trek);
        assert.ok(row(sim,'tour').claimed);
        assert.equal(sim.prepareParkEdit(request(sim,'tour')).reason,'unchanged');
    }finally{sim.dispose()}
});

test('the two habitat contract remains possible after the separate three-species crown',()=>{
    const sim=railway();
    try{
        const first=sim.trainNotes()[0].habitat;
        operate(sim,'spot',{label:first});
        assert.equal(count(sim,'tour'),0);
        advance(sim,75);
        for(const n of sim.trainNotes())if(n.habitat!==first)operate(sim,'spot',{label:n.habitat});
        assert.equal(sim.parkTrain().seen.length,3);assert.equal(count(sim,'tour'),1);
        advance(sim,1);
        operate(sim,'revisit',{label:first});
        assert.equal(sim.parkTrain().seen.length,3);assert.equal(count(sim,'tour'),2);
        collect(sim,'tour');
    }finally{sim.dispose()}
});

test('level 28 atlas counts photos of distinct animal areas separately from behaviour',()=>{
    const sim=railway();
    try{
        for(const id of ['macaw-1','macaw-2','elephant-ayu','lion-raka']){
            photo(sim,id);advance(sim,1);
            if(id==='macaw-2')assert.equal(count(sim,'atlas'),1);
        }
        assert.equal(count(sim,'atlas'),3);
        const claim=request(sim,'atlas');
        assert.equal(sim.prepareParkEdit(claim).reason,'locked');
        // Boundary only. The full-path run exercises this with earned visitor reviews.
        const state=sim.snapshot(),f=state.visitorFlow.feedback;
        f.scored=149;f.positive=0;
        state.tick+=12000; // let all accrued reviews count before probing the XP boundary
        state.gameTimeMs=state.tick*100;
        assert.equal(prepareChoice(state,claim).reason,'locked');
        f.scored=150;
        const r=prepareChoice(state,claim);assert.ok(r.ok);
        assert.ok(contractView(r.state).rows.find(v=>v.key==='atlas').claimed);
    }finally{sim.dispose()}
});
