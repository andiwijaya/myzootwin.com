import test from 'node:test';
import assert from 'node:assert/strict';
import {advance,checkSave,badSave} from './helpers/park-train.mjs';
import {life,stages,age,partnerId,subjectId,relatives} from '../src/game/park/life.ts';
import {route,nurseryCare} from '../src/game/park/nursery-path.ts';
import {fieldGuide} from '../src/game/park/field-notes.ts';
import {manage} from './helpers/park-staff.mjs';
import {preparedZebraCare} from './helpers/zebra-care-play.mjs';
import {seed,career,construct} from './helpers/park-visits.mjs';
import {readBaselineStates} from '../scripts/qa/zebra/baseline-fixtures.mjs';
import {createSimulation} from '../src/game/core/simulation.ts';
import {brush} from '../src/game/park/planner.ts';
import {acquire} from './helpers/park-land.mjs';
import {familyCheck,stepFamily,validFamily} from '../src/game/park/family.ts';
function scene(s,plots=1){
 const sim=createSimulation(s);sim.setSpeed(1);
 construct(sim,{...brush('dirt',{x:0,z:7}),tool:'sweep',toX:-22});
 for(const x of [-14,-23].slice(0,plots))construct(sim,brush('nursery',{x,z:8},2));
 return sim;
}
const base=id=>acquire(career.prepare(readBaselineStates().find(r=>r.id===id).state),[1]);
const request=(sim,q)=>{
    const {command,operation}=sim.landView();
    return {command,operation,...q};
};
function execute(sim,action){
    const q=request(sim,action);
    const r=sim.prepareParkEdit(q);
    assert.ok(r.ok,JSON.stringify([q,r.reason]));
    const disk=career.parse(career.serialize(r.state));assert.ok(disk.ok,disk.path);
    assert.ok(sim.acceptCommittedParkEdit(disk.value,q));
    assert.equal(sim.acceptCommittedParkEdit(disk.value,q),false);
    assert.equal(sim.prepareParkEdit(q).reason,'stale');
    return q;
}
function pair(sim,mother='',father='',lot=0){
    const p=sim.parkFamily(mother,father,lot);
    assert.equal(p.issue,null,[mother,father,p.issue].join(' '));
    return execute(sim,p.q);
}
function rejected(sim,q,reason){
    const before=sim.snapshot(),result=sim.prepareParkEdit(request(sim,q));
    assert.equal(result.reason,reason,JSON.stringify(q));
    assert.deepEqual(sim.snapshot(),before);
}
test('a reserved pen cannot be sold, closed, undone or overbooked, but its family can move',()=>{
    const sim=scene(base('v2-earned'));
    try{
        const mother='elephant-ayu',q=pair(sim,mother);
        const pen=sim.parkLots().find(l=>l.id===q.nursery);
        assert.equal(q.father,partnerId('elephas-maximus'));
        assert.equal(sim.parkNests().length,0);
        assert.equal(sim.parkFamily(mother,'',0).issue,'pending');
        for(const [who,why,code] of [['elephant-nara','space','limit'],['macaw-1','quiet','locked']]){
            const v=sim.parkFamily(who,'',0);
            assert.equal(v.issue,why);
            rejected(sim,v.q,code);
        }
        const move={...brush('nursery',{x:-23,z:8},2),tool:'move',source:pen.id};
        for(const tool of ['undo','remove','hours']){
            assert.equal(sim.previewEdit({...move,tool}).reason,tool==='hours'?'invalid':'familyHome');
        }
        construct(sim,move);
        const r=checkSave(sim);
        assert.equal(r.park.layout.lots.find(l=>l.id===q.nursery).x,-23);
        assert.equal(r.park.family[0].lot,q.nursery);
        assert.equal(sim.parkFamily(mother,'',0).issue,'pending');
        badSave(r,p=>p.family[0].lot=1);
        badSave(r,p=>p.family[0].father='macaw-2');
        badSave(r,p=>p.family[0].born=p.family[0].conceived);
        badSave(r,p=>p.family[0].mother='elephant-wild');
        badSave(r,p=>p.family[0].extra=true);
        badSave(r,p=>p.family.push(p.family[0]));
        badSave(r,p=>p.names=[{id:subjectId(p.family[0]),label:'Early'}]);
        badSave(r,p=>p.layout.lots.find(l=>l.id===q.nursery).closed=true);
    }finally{sim.dispose()}
});

test('frontage, footprint, gate queue and ride noise are checked in both build orders',()=>{
    for(const first of [false,true]){
        const sim=createSimulation(base('v3-earned'));
        try{
            const nursery=brush('nursery',{x:-14,z:8},2);
            const close=brush('slide',{x:-19,z:8},2);
            assert.equal(sim.previewEdit(nursery).reason,'service');
            construct(sim,{...brush('dirt',{x:0,z:7}),tool:'sweep',toX:-22});
            assert.equal(sim.previewEdit({...nursery,x:-11}).reason,'entry');
            construct(sim,first?nursery:close);
            assert.equal(sim.previewEdit(first?close:nursery).reason,'noise');
            if(first)construct(sim,{...close,x:-23});
            checkSave(sim);
        }finally{sim.dispose()}
    }
});

test('parents require the same species, welfare, an active home and an adult partner',()=>{
    const sim=scene(base('v3-earned'));
    try{
        const q=sim.parkFamily('lion-sena','lion-raka',0).q;
        const s=sim.snapshot();
        assert.equal(familyCheck(s,q),null);
        for(const id of ['lion-tala','macaw-2','lion-sena',partnerId('ara-ararauna')]){
            rejected(sim,{...q,father:id},id.startsWith('partner-')?'missing':'locked');
        }
        rejected(sim,{...q,mother:'lion-raka'},'locked');
        rejected(sim,{...q,nursery:0},'invalid');
        rejected(sim,{...q,nursery:1},'missing');
        rejected(sim,{...q,child:'x'},'invalid');
        sim.setPaused(true);
        rejected(sim,q,'paused');sim.setPaused(false);
        for(const who of [q.mother,q.father]){
            const copy=structuredClone(s),a=copy.animals.find(a=>a.id===who);
            a.welfare=64;assert.equal(familyCheck(copy,q),'care');
            a.welfare=65;assert.equal(familyCheck(copy,q),null);
            a.habitatId=null;assert.equal(familyCheck(copy,q),'care');
        }
        pair(sim,q.mother,q.father);
        const raw=checkSave(sim),r=raw.park.family[0];
        raw.tick=r.conceived+life['panthera-leo'].arrival;
        const a=raw.animals.find(a=>a.id===q.father);
        a.welfare=64;stepFamily(raw);assert.equal(r.born,null);
        a.welfare=65;raw.tick++;stepFamily(raw);assert.equal(r.born,raw.tick);
        raw.tick++;stepFamily(raw);assert.equal(r.born,raw.tick-1);
    }finally{sim.dispose()}
});
test('every species has five life phases, species-appropriate meals, water, rest and bounded growth',()=>{
    for(const [kind,l] of Object.entries(life)){
        const cuts=[0,l.young,l.juvenile,l.adult,l.senior];
        for(const [i,t] of cuts.entries()){
            assert.equal(age(kind,t),stages[i]);
            if(i)assert.equal(age(kind,t-1),stages[i-1]);
        }
        for(let lane=0;lane<l.room;lane++){
            const active=new Set();
            for(const offset of [0,l.adult,l.senior]){
                let old=route(kind,offset,lane);
                for(let tick=offset;tick<offset+810;tick++){
                    const p=route(kind,tick,lane),care=nurseryCare(kind,tick,lane);
                    assert.ok([p.x,p.z,p.yaw,p.scale,p.travel].every(Number.isFinite));
                    assert.ok(p.scale>=old.scale&&p.scale<=1&&p.scale>=.4);
                    assert.ok(Math.abs(p.x)<2.6&&Math.abs(p.z)<2.6);
                    assert.ok(Math.hypot(old.x-p.x,old.z-p.z)<.12);
                    assert.ok(Object.values(care).every(n=>Number.isInteger(n)&&n>=60&&n<=100));
                    assert.ok(fieldGuide[kind].actions.includes(p.action));
                    active.add(p.action);
                    old=p;
                }
            }
            for(const a of ['drink','rest','wander',kind==='equus-quagga'?'graze':kind==='giraffa-sp'?'browse':'eat']){
                assert.ok(active.has(a),kind+' '+a);
            }
        }
    }
});

test('shared ancestors and direct kin include half siblings, cousins and partner animals',()=>{
    const records=[
        {operation:1,mother:'A',father:'B'},{operation:2,mother:'C',father:'B'},
        {operation:3,mother:'D',father:'E'},{operation:4,mother:'young-1',father:'F'},
        {operation:5,mother:'G',father:'young-2'}
    ];
    for(const [a,b] of [['young-1','young-2'],['young-1','B'],['B','young-5'],['young-4','young-5'],['young-2','young-5']]){
        assert.ok(relatives(a,b,records));
        assert.ok(relatives(b,a,records));
    }
    assert.equal(relatives('young-3','young-4',records),false);
    assert.ok(relatives('young-1','young-1',records));
});

test('two lion litters reserve separate lanes and cannot produce a sibling pairing at maturity',()=>{
    const sim=scene(base('v3-earned'),2);
    try{
        const a=pair(sim,'lion-sena','lion-raka');
        const b=pair(sim,'lion-tala','lion-raka',a.nursery);
        assert.equal(a.nursery,b.nursery);
        const state=checkSave(sim),rows=state.park.family,l=life['panthera-leo'];
        state.tick+=l.arrival;stepFamily(state);
        assert.ok(rows.every(r=>r.born===state.tick));
        const id=subjectId(rows[0]),brother=subjectId(rows[1]),nest=state.park.layout.lots.at(-1).id;
        const q={mother:id,father:partnerId('panthera-leo'),nursery:nest};
        assert.equal(familyCheck(state,q),'age');
        state.tick+=l.adult;
        assert.equal(familyCheck(state,{...q,father:brother}),'related');
        assert.equal(familyCheck(state,{...q,father:'lion-raka'}),'related');
        assert.equal(familyCheck(state,{...q,nursery:a.nursery}),'space');
        assert.equal(familyCheck(state,q),null);
        const row={mother:id,father:brother,lot:nest,operation:state.park.nextOperation++,
            command:state.economy.nextCommand++,conceived:state.tick,born:null};
        rows.push(row);
        assert.equal(validFamily(state,state.park),false);
        row.father=q.father;assert.equal(validFamily(state,state.park),true);
        rows.pop();
        state.tick+=l.senior-l.adult;
        assert.equal(familyCheck(state,q),'age');
    }finally{sim.dispose()}
});

test('cold restart on either side of a hatching produces exactly one resident and preserves the family',()=>{
    let sim=scene(seed(),2);
    try{
        const {command,operation}=pair(sim);
        const q={mother:'macaw-1',father:'macaw-2',nursery:24};
        const initial=sim.overviewView().animals;
        assert.equal(checkSave(sim).park.family[0].command,command);
        assert.equal(sim.parkNests().length,0);
        rejected(sim,q,'locked');
        const id=subjectId({operation});
        advance(sim,349);
        const before=checkSave(sim);
        assert.equal(before.park.family[0].born,null);
        sim.setPaused(true);assert.equal(sim.advance(1000),0);
        assert.equal(sim.parkNests().length,0);
        sim.dispose();sim=createSimulation(before);
        advance(sim,1);
        const birth=checkSave(sim);
        assert.equal(birth.park.family[0].born,before.tick+1);
        const after=sim.parkNests();
        assert.equal(after.length,1);
        assert.equal(after[0].id,id);assert.equal(after[0].ticks,0);
        assert.equal(sim.overviewView().animals,initial+1);
        const row=sim.parkResidents().at(-1);
        assert.deepEqual([row.name,row.mother,row.father,row.stage],['Nila','Biru','Kuning','baby']);
        sim.dispose();sim=createSimulation(birth);
        assert.deepEqual(sim.parkNests(),after);
        assert.deepEqual(sim.parkResidents().at(-1),row);
        advance(sim,1);
        assert.equal(sim.parkNests().length,1);assert.equal(sim.parkNests()[0].ticks,1);
        execute(sim,{resident:id,action:'observe',label:''});
        execute(sim,{resident:id,action:'rename',label:'Embun'});
        execute(sim,{resident:q.mother,action:'rename',label:'Angkasa'});
        const moved=sim.parkLots().find(l=>l.id===q.nursery);
        construct(sim,{...brush('nursery',{x:-15,z:8},2),tool:'move',source:moved.id});
        assert.equal(sim.parkNests()[0].x,-15);
        const copy=checkSave(sim);
        sim.dispose();sim=createSimulation(copy);
        const saved=sim.parkResidents().at(-1);
        assert.deepEqual([saved.label,saved.mother,saved.visits],['Embun','Angkasa',1]);
        assert.equal(saved.id,id);assert.equal(saved.home,'nursery-24');
        badSave(copy,p=>p.bonds[0].visits[0].tick=p.family[0].born-1);
        badSave(copy,p=>p.bonds[0].visits[0].operation=operation);
        badSave(copy,p=>p.family[0].born=null);
        badSave(copy,p=>p.family[0].born--);
        const l=life[row.species];
        for(const stage of stages.slice(1)){
            let ticks=l[stage]-sim.parkNests()[0].ticks;
            sim.setSpeed(10);
            while(ticks>=10){assert.equal(sim.advance(100),10);ticks-=10}
            sim.setSpeed(1);advance(sim,ticks);
            const state=checkSave(sim);
            sim.dispose();sim=createSimulation(state);
            assert.deepEqual(state.park.family,birth.park.family);
            assert.equal(sim.parkResidents().at(-1).stage,stage);
            assert.equal(sim.parkResidents().at(-1).label,'Embun');
        }
    }finally{sim.dispose()}
});

// Use the actual simulation clock and save reader for each rig, independently
// of the direct boundary tests above. Any deferred arrival still needs care.
for(const [fixture,mother] of [['v2-earned','elephant-ayu'],['v3-earned','lion-sena'],
    ['v4-earned','giraffe-dira'],['zebra','zebra-zuri']]){
    test(mother+' has one child with a complete profile, nest and stable identity',()=>{
        const old=fixture==='zebra'?preparedZebraCare():null;
        const sim=scene(old?acquire(career.prepare(old.snapshot()),[1]):base(fixture));
        old?.dispose();sim.setSpeed(1);
        try{
            const origin=sim.parkResidents().find(a=>a.id===mother);
            if(fixture==='zebra'){
                const v=sim.parkFamily(mother,'',0);
                assert.ok(origin.welfare<65);
                assert.equal(v.issue,'care');rejected(sim,v.q,'locked');
                manage(sim,'keeper','hire',{zone:0});
                for(let i=0;i<1100&&sim.parkFamily(mother,'',0).issue==='care';i++)advance(sim,1);
            }
            const q=pair(sim,mother),kind=origin.species;
            const length=life[kind].arrival;
            advance(sim,length-1);
            assert.equal(sim.parkNests().length,0);
            const before=checkSave(sim);
            advance(sim,1);
            if(fixture==='v4-earned'){
                assert.equal(sim.parkNests().length,0);
                assert.ok(sim.parkResidents().find(a=>a.id===mother).welfare<65);
                assert.equal(checkSave(sim).park.family[0].born,null);
                manage(sim,'keeper','hire',{zone:0});
            }
            for(let i=0;i<1100&&!sim.parkNests().length;i++)advance(sim,1);
            const after=checkSave(sim);
            assert.equal(sim.parkNests().length,1,mother+' welfare '+sim.parkResidents().find(a=>a.id===mother).welfare);
            const a=sim.parkNests()[0];
            assert.equal(a.id,subjectId(q));
            assert.equal(a.kind,kind);
            assert.equal(a.ticks,0);
            assert.ok(after.tick>=before.tick+1);
            assert.ok(sim.parkResidents().find(a=>a.id===mother).welfare>=65);
            const child=sim.parkResidents().at(-1);
            assert.equal(child.stage,'baby');
            assert.equal(child.mother,origin.name);
            assert.equal(child.species,kind);
            const newSession=createSimulation(after);
            try{
                assert.deepEqual(newSession.parkNests(),[a]);
                assert.deepEqual(newSession.parkResidents().at(-1),child);
                advance(newSession,3);
                assert.equal(newSession.parkNests().length,1);
            }finally{newSession.dispose()}
        }finally{sim.dispose()}
    });
}
