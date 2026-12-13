import test from 'node:test';
import assert from 'node:assert/strict';
import {readBaselineStates} from '../scripts/qa/zebra/baseline-fixtures.mjs';
import {career} from './helpers/park-visits.mjs';
import {createSimulation} from '../src/game/core/simulation.ts';
import {elephants} from '../src/game/core/species.ts';
import {reconcileElephantWelfare} from '../src/game/animals/elephants/welfare.ts';
import {groundPointAllowed,ELEPHANT_GROUND} from '../src/game/animals/elephants/ground.ts';
import {elephantBodyFrameAllowed} from '../src/game/animals/elephants/body-clearance.ts';

function blockedHerd(){
    // Real obstruction from a long-running park, replayed on the small
    // two-habitat map with the same six supplies in the same cells.
    const s=career.prepare(readBaselineStates().find(v=>v.id==='v2-earned').state);
    const poses=[[5,13.5,-2.061592653589793],[6.5,12.5,2.8469908169871965]];
    elephants(s.animals).forEach((a,i)=>{
        const [x,z,heading]=poses[i];
        Object.assign(a,{hunger:100,thirst:100,currentBehavior:'idle',target:null,targetResourceId:null,position:{x,z},
            motion:{phase:'idle',heading,sequence:20,ticksLeft:4+i,waypoints:[],waypointIndex:0}});
    });
    reconcileElephantWelfare(s);
    const r=career.parse(career.serialize(s));
    assert.equal(r.ok,true,r.path);return r.value;
}
const shape=a=>({position:a.position,heading:a.motion.heading});
test('critical pair finds a legal pivot before reversing, without moving through fences or each other',()=>{
    const s=blockedHerd(),h=s.world.habitats.find(h=>h.kind==='elephant-grove');
    let sim=createSimulation(s),pivot=false,reverse=false;
    const initial=elephants(s.animals);
    try{
        let pair=initial;
        for(let i=0;i<1600;i++){
            const old=pair.map(shape);
            assert.equal(sim.advance(100),1);
            pair=sim.elephantSnapshot().animals;
            assert.equal(pair.length,2);
            assert.ok(elephantBodyFrameAllowed(old[0],shape(pair[0]),old[1],shape(pair[1])));
            for(const [j,a] of pair.entries()){
                const step=a.motion.lastStep;
                assert.ok(groundPointAllowed(s.world,h,a.position,[pair[1-j].position]));
                assert.ok(Math.abs(step.heading)<=ELEPHANT_GROUND.turn+1e-7);
                assert.ok(Math.hypot(step.x,step.z)<=ELEPHANT_GROUND.speed+1e-7);
                if(a.motion.backing){reverse=true;assert.ok(Math.abs(step.heading)<1e-7)}
                if(!pivot&&a.currentBehavior==='idle'&&Math.abs(step.heading)>.05){
                    pivot=true;
                    assert.deepEqual(old[j].position,a.position);
                    const saved=sim.snapshot();
                    sim.dispose();sim=createSimulation(career.parse(career.serialize(saved)).value);
                    assert.deepEqual(sim.elephantSnapshot().animals,pair);
                }
            }
            if(pair.every((a,j)=>a.foodEaten>initial[j].foodEaten&&a.waterDrunk>initial[j].waterDrunk))break;
        }
        for(const [i,a] of pair.entries()){
            assert.ok(a.foodEaten>initial[i].foodEaten,a.id+' must eat');
            assert.ok(a.waterDrunk>initial[i].waterDrunk,a.id+' must drink');
        }
        assert.ok(pivot&&reverse);
        assert.equal(career.parse(career.serialize(sim.snapshot())).ok,true);
    }finally{sim.dispose()}
});

import {preparedZebraCare} from './helpers/zebra-care-play.mjs';
import {actionText,fieldGuide,careName} from '../src/game/park/field-notes.ts';
import {residentView,INTERVAL} from '../src/game/park/residents.ts';
import {advance} from './helpers/park-train.mjs';
import {subjectPoint} from '../src/game/render3d/subject.ts';
import {Box3,Group,OrthographicCamera,Vector3} from 'three';

function request(sim,resident,action='observe',label=''){
    const {command,operation}=sim.landView();
    return {resident,action,label,command,operation};
}
function record(sim,id,action='observe',label=''){
    const q=request(sim,id,action,label);
    const result=sim.prepareParkEdit(q);
    assert.ok(result.ok,JSON.stringify([q,result.reason]));
    const disk=career.parse(career.serialize(result.state));
    assert.ok(disk.ok);
    assert.ok(sim.acceptCommittedParkEdit(disk.value,q));
    assert.equal(sim.acceptCommittedParkEdit(disk.value,q),false);
    assert.equal(sim.prepareParkEdit(q).reason,'stale');
    return sim.parkResidents().find(r=>r.id===id);
}
const baseline=version=>career.prepare(readBaselineStates().find(f=>f.id===version).state);
test('all fourteen residents keep identities, language, different preferences and their own care labels',()=>{
    const old=preparedZebraCare();
    let sim=createSimulation(career.prepare(old.snapshot()));old.dispose();
    try{
        const base=sim.snapshot(),rows=sim.parkResidents();
        assert.equal(rows.length,14);
        assert.equal(new Set(rows.map(a=>a.name)).size,14);
        assert.equal(new Set(rows.map(a=>a.trait[0])).size,14);
        assert.equal(new Set(rows.map(a=>a.trait[1])).size,14);
        for(const [index,row] of rows.entries()){
            const {id,kind,name,trait,species,home,favourite,action,gain,welfare}=row;
            assert.ok(home);assert.ok(kind.every(Boolean)&&trait.every(Boolean));
            assert.ok(fieldGuide[species].actions.includes(favourite));
            assert.ok(actionText[favourite].every(Boolean));
            assert.equal(gain,5+(welfare>=70?2:0)+(favourite===action?5:0));
            assert.equal(record(sim,id).value,gain);
            const label='Kawan '+(index+1);
            assert.deepEqual(record(sim,id,'rename',label),{...row,visits:1,remaining:INTERVAL,value:gain,gain:0,label});
            assert.equal(sim.prepareParkEdit(request(sim,id)).reason,'locked');
            assert.equal(sim.parkResidents().find(a=>a.id===id).name,name);
        }
        const cards=[...sim.elephantCareView().residents,...sim.giraffeCareView().residents,
            ...sim.zebraCareView().residents,...sim.lionCareView().residents];
        for(const a of cards){
            const expected=sim.parkResidents().find(r=>r.id===a.id);
            assert.equal(careName(a),expected.label+' ('+expected.name+')');
        }
        const after=sim.snapshot();
        assert.deepEqual(after.animals,base.animals);
        assert.equal(after.currency,base.currency);
        assert.deepEqual(after.ledger,base.ledger);
        assert.equal(after.park.names.length,14);
        const expected=sim.parkResidents();
        sim.dispose();sim=createSimulation(career.parse(career.serialize(after)).value);
        assert.deepEqual(sim.parkResidents(),expected);
        const tampered=sim.parkResidents();
        tampered[0].kind[1]='Fake';tampered[6].trait[0]='Fake';tampered[10].value=90;
        assert.deepEqual(sim.parkResidents(),expected);
        assert.ok(sim.renameMacaws([{id:'macaw-2',label:'Koko'}]));
        assert.equal(sim.snapshot().park.names.length,13);
        assert.equal(sim.birdsView().birds[1].nickname,'Koko');
        assert.deepEqual(sim.parkResidents().filter(a=>a.species!=='ara-ararauna'),
            expected.filter(a=>a.species!=='ara-ararauna'));
    }finally{sim.dispose()}
});

test('reserve, return and walking after a restart retain the same name and bond without a free visit',()=>{
    let sim=createSimulation(baseline('v1-midQ02'));
    try{
        const id='macaw-1';
        const named=record(sim,id,'rename','Pélangi 北');
        const initial=record(sim,id);
        assert.equal(initial.value,named.gain);
        assert.equal(sim.birdsView().birds.find(a=>a.id===id).nickname,'Pélangi 北');
        assert.ok(sim.birds('reserve'));
        assert.equal(sim.prepareParkEdit(request(sim,id)).reason,'missing');
        assert.equal(sim.parkResidents().find(a=>a.id===id).home,null);
        const frozen=career.serialize(sim.snapshot());sim.dispose();
        sim=createSimulation(career.parse(frozen).value);
        assert.ok(sim.birds('welcome'));
        const p=sim.snapshot().animals.find(a=>a.id===id).position;
        let moved=false;
        for(let t=1;t<INTERVAL;t++){
            advance(sim,1);
            const q=sim.birdSnapshot().animals.find(a=>a.id===id);
            if(q.position.x!==p.x||q.position.z!==p.z)moved=true;
        }
        assert.ok(moved);
        assert.equal(sim.prepareParkEdit(request(sim,id)).reason,'locked');
        assert.equal(sim.parkResidents().find(r=>r.id===id).remaining,1);
        advance(sim,1);
        const next=record(sim,id);
        assert.equal(next.label,named.label);assert.equal(next.visits,2);assert.ok(next.value>initial.value);
        const reset=record(sim,id,'rename','');
        assert.equal(reset.label,'');assert.equal(reset.name,named.name);assert.equal(reset.value,next.value);
        assert.equal(sim.birdsView().birds.find(a=>a.id===id).nickname,undefined);
    }finally{sim.dispose()}
});

test('profile bonuses use actual behaviour, stay bounded, and do not advance while paused',()=>{
    const s=baseline('v1-midQ02');
    // Probe both sides of each score boundary separately from the live clock.
    const a=s.animals.find(a=>a.id==='macaw-1');
    for(const [behavior,welfare,want] of [['eat',69,5],['eat',70,7],['perch',69,10],['perch',70,12]]){
        a.currentBehavior=behavior;a.welfare=welfare;
        assert.equal(residentView(s).find(r=>r.id===a.id).gain,want);
    }
    const sim=createSimulation(baseline('v1-midQ02'));
    try{
        let next=record(sim,a.id);
        sim.setPaused(true);
        assert.equal(sim.prepareParkEdit(request(sim,a.id,'rename','Ada')).reason,'paused');
        assert.equal(sim.advance(60_000),0);
        assert.equal(sim.parkResidents().find(r=>r.id===a.id).remaining,INTERVAL);
        sim.setPaused(false);sim.setSpeed(10);
        while(next.value<100){
            assert.ok(next.visits<20);
            for(let t=0;t<INTERVAL/10;t++)assert.equal(sim.advance(100),10);
            const before=sim.parkResidents().find(r=>r.id===a.id);
            next=record(sim,a.id);
            assert.equal(next.value,before.value+before.gain);
        }
        assert.equal(next.value,100);
        assert.equal(sim.prepareParkEdit(request(sim,a.id)).reason,'limit');
        const after=career.parse(career.serialize(sim.snapshot()));
        assert.equal(after.ok,true);
        assert.equal(residentView(after.value).find(r=>r.id===a.id).value,100);
    }finally{sim.dispose()}
});

test('renaming validates both the offered command and the committed candidate without touching the current book',()=>{
    const sim=createSimulation(baseline('v2-earned'));
    try{
        const id='elephant-ayu',q=request(sim,id,'rename','Ayu Kecil'),base=sim.snapshot();
        for(const [key,value,reason] of [
            ['resident','missing','missing'],['resident',null,'invalid'],['action','stroke','invalid'],
            ['operation',q.operation+1,'stale'],['command',q.command-1,'stale'],['label','<b>','invalid'],
            ['label','x'.repeat(25),'invalid'],['label','  Ayu','invalid'],['label','A\u0301yu','invalid'],
            ['label','A\u202eyu','invalid'],['label',1,'invalid'],['tick',0,'invalid']
        ]){
            assert.equal(sim.prepareParkEdit({...q,[key]:value}).reason,reason,key);
            assert.ok(sim.prepareParkEdit(q).ok);assert.deepEqual(sim.snapshot(),base);
        }
        const candidate=sim.prepareParkEdit(q);
        candidate.state.park.names[0].id='elephant-nara';
        assert.ok(!sim.acceptCommittedParkEdit(candidate.state,q));
        assert.deepEqual(sim.snapshot(),base);
        assert.equal(record(sim,id,'rename',q.label).label,q.label);
        assert.equal(sim.prepareParkEdit(request(sim,id,'rename',q.label)).reason,'unchanged');
    }finally{sim.dispose()}
});

test('individual V6 corruption, duplicate awards, impossible activities and time travel fail independently',()=>{
    const sim=createSimulation(baseline('v2-earned'));
    try{
        const id='elephant-ayu';
        record(sim,id);record(sim,'elephant-nara');advance(sim,INTERVAL);record(sim,id);
        const raw=career.serialize(sim.snapshot());
        const mutations=[
            p=>p.bonds=null,p=>p.bonds=[],p=>p.bonds.push(p.bonds[0]),
            (_,b)=>b.id='ghost',(_,b)=>b.visits=[],(_,b)=>b.visits[1].tick--,
            (p,_b,v)=>v.operation=p.nextOperation,(_,_b,v)=>v.command=0,(_,_b,v)=>v.action='roar',
            (_,_b,v)=>v.tick=-1,(_,_b,v)=>v.welfare=101,(_,_b,v)=>v.reward=5,
            (p,_b,v)=>p.bonds[1].visits[0].operation=v.operation,(_,b)=>b.visits[1].tick++
        ];
        for(const fn of mutations){
            const {park}=JSON.parse(raw);
            const b=park.bonds[0];
            fn(park,b,b.visits[0]);
            const result=career.parse(JSON.stringify({...JSON.parse(raw),park}));
            assert.equal(result.ok,false,String(fn));assert.equal(result.path,'$.park.bonds');
            assert.equal(career.parse(raw).ok,true);
        }
    }finally{sim.dispose()}
});

test('screen labels follow both moving world bounds and the macaw rig, hiding on exit',()=>{
    const camera=new OrthographicCamera(-2,2,2,-2,.1,20);
    camera.position.z=5;camera.updateMatrixWorld();
    const aviary=new Group(),bird=new Group();bird.name='macaw-2';aviary.add(bird);
    const bounds=new Map([['elephant-ayu',new Box3(new Vector3(-1,0,-1),new Vector3(1,1,1))]]);
    const point=id=>subjectPoint(id,camera,bounds,aviary);
    assert.equal(point('elephant-ayu').x,.5);
    assert.ok(point('elephant-ayu').y<point('macaw-2').y);
    bird.position.x=1;aviary.updateMatrixWorld();
    assert.equal(point('macaw-2').x,.75);
    bird.visible=false;assert.equal(point('macaw-2'),null);
    camera.position.x=20;camera.updateMatrixWorld();assert.equal(point('elephant-ayu'),null);
    assert.equal(point('ghost'),null);
});
