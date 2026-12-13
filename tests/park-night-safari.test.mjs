import test from 'node:test';
import assert from 'node:assert/strict';
import {itinerary,quietWindow,awake,gap,validWalk,nightOf} from '../src/game/park/night-safari.ts';
import {wildlifeId} from '../src/game/park/regions.ts';
import {createInitialState} from '../src/game/core/initial-state.ts';
import {createSimulation} from '../src/game/core/simulation.ts';
import {parkCodec} from '../src/game/persistence/save-v6.ts';
import {brush} from '../src/game/park/planner.ts';

const codec=parkCodec('sandbox');
const beforeDusk=6249;
const advance=(sim,count)=>{for(let i=0;i<count;i++)assert.equal(sim.advance(100),1)};
const note=(sim,kind)=>{
    const {command,operation}=sim.landView();
    const subject=wildlifeId(kind),a=sim.parkResidents().find(v=>v.id===subject);
    return {command,operation,subject,action:a.action,tick:sim.parkJournal().tick,safari:true,picture:null};
};
const apply=(sim,q)=>{
    const result=sim.prepareParkEdit(q);
    assert.ok(result.ok,JSON.stringify({q,error:result.reason}));
    assert.ok(sim.acceptCommittedParkEdit(result.state,q));
    assert.ok(!sim.acceptCommittedParkEdit(result.state,q));
};
function project(sim,d){
    const offer=sim.previewEdit(d);
    assert.equal(offer.reason,null,JSON.stringify(d)+' '+offer.reason);apply(sim,offer.quote);
}
const reopen=sim=>{
    const saved=sim.snapshot(),validated=codec.parse(codec.serialize(saved));
    assert.ok(validated.ok);assert.deepEqual(validated.value,saved);
    sim.dispose();return createSimulation(validated.value);
};

test('the 19:30 opening includes midnight, ends exactly at 05:00 and returns on a different date',()=>{
    assert.equal(nightOf(6249),null);
    assert.equal(nightOf(6250),1);
    assert.equal(nightOf(8500),1);
    assert.equal(nightOf(10999),1);
    assert.equal(nightOf(11000),null);
    assert.equal(nightOf(18250),2);
    for(const s of ['rest','perch','idle','seek-rest','seek-shade'])assert.ok(!awake(s));
    const sample={id:'lion-raka',action:'roar',welfare:60,home:'rock',stage:'adult',species:'panthera-leo',mother:null,born:null};
    const line=change=>itinerary(8500,[],[{...sample,...change}],new Set()).available.length;
    assert.equal(line({}),1);
    for(const change of [{welfare:59},{action:'rest'},{home:null},{stage:'baby'},{mother:'Cempaka'}])assert.equal(line(change),0);
    const entry={tick:8500,safari:true,picture:null,action:'roar',subject:'lion-raka'};
    const members=new Map([[sample.id,sample]]);
    assert.ok(!validWalk([entry],members,false));
    assert.ok(validWalk([entry],members,true));
    assert.ok(!validWalk([entry,{...entry,tick:9500}],members,true));
    assert.ok(validWalk([entry,{...entry,tick:18250}],members,true));
});

test('three distinct stops require awake animals and quiet intervals, preserve care and survive a cold return',()=>{
    let sim=createSimulation(codec.prepare(createInitialState()));
    try{
        advance(sim,beforeDusk-71);
        const tapir=brush('tapir',{x:-22,z:1});
        project(sim,tapir);
        project(sim,brush('sumatranTiger',{x:-14,z:1}));
        project(sim,brush('hippo',{x:-22,z:10},2));
        project(sim,brush('ray',{x:-14,z:10},2));
        advance(sim,71);
        assert.equal(sim.prepareParkEdit(note(sim,'tapir')).reason,'locked');
        advance(sim,1);
        const gate={...tapir,source:sim.parkLots().find(l=>l.kind==='tapir').id,tool:'hours'};
        project(sim,gate);
        assert.equal(sim.prepareParkEdit(note(sim,'tapir')).reason,'locked');
        project(sim,gate);
        const q=note(sim,'tapir');
        assert.equal(sim.prepareParkEdit({...q,picture:'a'.repeat(32)}).reason,'locked');
        assert.equal(sim.prepareParkEdit({...q,safari:false}).reason,'invalid');
        apply(sim,q);
        const option=key=>sim.parkHabitats().find(a=>a.kind==='tapir').choices.find(c=>c.q.action===key);
        assert.equal(option('play').issue,'quiet');
        assert.equal(option('play').remaining,gap);
        assert.equal(sim.prepareParkEdit(option('play').q).reason,'locked');
        const feeding=option('food');
        assert.equal(feeding.issue,null);
        apply(sim,feeding.q);
        sim=reopen(sim);
        sim.setPaused(true);sim.advance(60000);
        assert.equal(sim.parkJournal().tick,6250);
        assert.equal(sim.prepareParkEdit(note(sim,'hippo')).reason,'paused');
        sim.setPaused(false);advance(sim,gap-1);
        assert.equal(option('play').remaining,1);
        assert.equal(sim.prepareParkEdit(note(sim,'sumatranTiger')).reason,'locked');
        advance(sim,1);
        assert.equal(option('play').issue,null);
        assert.equal(sim.prepareParkEdit(note(sim,'tapir')).reason,'locked');
        apply(sim,note(sim,'sumatranTiger'));advance(sim,gap);
        apply(sim,note(sim,'hippo'));
        sim=reopen(sim);advance(sim,gap);
        const walk=sim.parkJournal().entries;
        assert.equal(walk.length,3);
        assert.ok(walk.every(e=>e.safari===true&&!e.picture));
        assert.equal(quietWindow(walk,11000,'hippo'),0);
        assert.equal(sim.prepareParkEdit(note(sim,'ray')).reason,'locked');
        assert.equal(sim.landView().balance,1500-feeding.price);
        for(const change of [
            a=>a[0].tick=6249,a=>a[1].tick=a[0].tick+1,a=>a[2].action='rest',
            a=>a[1].safari=false,a=>a[0].picture='b'.repeat(32),a=>a[2].subject=a[0].subject
        ]){
            const s=sim.snapshot();change(s.park.journal);
            assert.throws(()=>codec.serialize(s));
        }
    }finally{sim.dispose()}
});
