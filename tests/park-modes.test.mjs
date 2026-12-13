import test from 'node:test';
import assert from 'node:assert/strict';
import {IDBFactory} from 'fake-indexeddb';
import {createInitialState} from '../src/game/core/initial-state.ts';
import {createSimulation} from '../src/game/core/simulation.ts';
import {PARK_SLOTS} from '../src/game/core/park-state.ts';
import {parkCodec} from '../src/game/persistence/save-v6.ts';
import {createParkBackend} from '../src/game/persistence/park-backend.ts';
import {brush} from '../src/game/park/planner.ts';
import {catalog} from '../src/game/park/catalog.ts';
import {network} from '../src/game/park/paths.ts';
import {construct} from './helpers/park-visits.mjs';
import {operate} from './helpers/park-train.mjs';
import {circuit} from '../src/game/park/railway.ts';
import {startingCapital,challengeTicks} from '../src/game/park/modes.ts';
import {wildlife,hasPair} from '../src/game/park/regions.ts';
import {channelFor,selectedMode,modeLink,roundText} from '../src/game-entry/park-modes.ts';

const start=slot=>parkCodec(slot).prepare(createInitialState());
const play=slot=>createSimulation(start(slot));
function reload(s){
    const codec=parkCodec(s.park.slot),r=codec.parse(codec.serialize(s));
    assert.ok(r.ok,r.path);assert.deepEqual(r.value,s);return r.value;
}
function spendTime(sim,n){
    for(let j=0;j<n;j++)assert.equal(sim.advance(100),1);
}
function submit(sim,q){
    const prepared=sim.prepareParkEdit(q);
    assert.ok(prepared.ok,JSON.stringify([q,prepared.reason]));
    assert.ok(sim.acceptCommittedParkEdit(reload(prepared.state),q));
    assert.equal(sim.acceptCommittedParkEdit(prepared.state,q),false);
}
function free(sim,draft){
    const p='rail'in draft?sim.railQuote(draft):sim.previewEdit(draft);
    assert.equal(p.reason,null,JSON.stringify([draft,p.reason]));
    assert.equal(p.price,0);assert.equal(p.quote.price,0);
    assert.ok(!sim.prepareParkEdit({...p.quote,price:-20}).ok);
    submit(sim,p.quote);
}
const site=(k,x=-16)=>brush(k,{x,z:9-catalog[k].depth});

test('a single recognised URL mode chooses the writer, invalid or duplicate values default to career',()=>{
    const url='https://example.test/play/?lang=id&mode=challenge#map';
    for(const s of PARK_SLOTS){
        const p=new URL(modeLink(url,s));
        assert.equal(p.pathname,'/play/');assert.equal(p.hash,'#map');assert.equal(p.searchParams.get('lang'),'id');
        assert.equal(p.searchParams.has('mode'),s!=='career');assert.equal(selectedMode(p.search),s);
    }
    assert.equal(channelFor('career'),'myzootwin-progress-v1');
    assert.equal(new Set(PARK_SLOTS.map(channelFor)).size,4);
    for(const search of ['','?mode=backup','?mode=../save','?mode=explorer&mode=challenge','?mode=toString'])
        assert.equal(selectedMode(search),'career');
});

test('sandbox grants land and tools, never a sale credit or a career award',()=>{
    const sim=play('sandbox');
    try{
        const view=sim.parkCareer();
        assert.equal(view.level,30);assert.equal(view.xp,0);assert.equal(view.mode.slot,'sandbox');
        assert.equal(sim.landView().owned.length,16);
        const initial=sim.snapshot();
        const d=site('lantern');
        free(sim,d);
        const source=sim.parkLots().at(-1).id;
        free(sim,{...d,source,tool:'remove'});
        free(sim,{...d,tool:'undo'});
        free(sim,{...site('lantern',-20),source,tool:'move'});
        free(sim,site('wheel'));
        assert.ok(sim.parkLots().some(l=>l.kind==='wheel'));
        const s=sim.snapshot();
        assert.equal(s.currency,startingCapital);
        assert.deepEqual(s.ledger,initial.ledger);
        assert.deepEqual(s.missions,initial.missions);
        assert.equal(s.park.accounts,undefined);
        for(const change of [p=>p.parcels.pop(),p=>p.deeds=[],p=>p.slot='explorer',p=>p.slot='career']){
            const copy=structuredClone(s);
            change(copy.park);
            assert.throws(()=>parkCodec(copy.park.slot).serialize(copy));
        }
    }finally{sim.dispose()}
});
test('sandbox free shop moves and track construction and removal keep operational debits separate',()=>{
    const sim=play('sandbox');
    try{
        free(sim,site('fruit'));
        const source=sim.parkLots().at(-1).id;
        for(const x of [-11,-19,-10])free(sim,{...site('fruit',x),tool:'move',source});
        assert.equal(sim.landView().balance,startingCapital);
        const {command,operation}=sim.landView();
        submit(sim,{command,operation,action:'pack',shop:'fruit'});
        const after=sim.snapshot();
        assert.ok(after.currency<startingCapital);
        assert.equal(after.park.accounts.amounts.inventory,startingCapital-after.currency);
        assert.equal(after.park.accounts.amounts.moving,0);
    }finally{sim.dispose()}
    const train=play('sandbox');
    try{
        const route=circuit(false);
        free(train,{rail:'roads',route});
        free(train,{rail:'build',route});
        assert.ok(train.parkTrain().route);
        free(train,{rail:'remove'});
        assert.equal(train.landView().balance,startingCapital);
    }finally{train.dispose()}
});
test('sandbox wildlife has real care costs and a legal path on the supplied plot',()=>{
    const sim=play('sandbox');
    try{
        free(sim,site('turtle'));
        spendTime(sim,250);
        const slot=sim.parkHabitats().find(a=>a.kind==='turtle');
        assert.ok(slot.lot);
        const serving=slot.choices.find(c=>c.q.action==='food');
        assert.equal(serving.issue,null);
        submit(sim,serving.q);
        assert.equal(sim.landView().balance,startingCapital-serving.price);
        assert.ok(serving.price>0);
    }finally{sim.dispose()}
});
test('explorer keeps all nine regions stocked and permits photos while protecting the trail',()=>{
    const sim=play('explorer');
    try{
        const kinds=sim.parkHabitats().filter(a=>a.lot).map(a=>a.kind);
        assert.deepEqual(kinds.sort(),[...wildlife].sort());
        assert.equal(sim.parkExhibits().length,wildlife.length+wildlife.filter(hasPair).length);
        assert.equal(sim.landView().open,false);
        assert.equal(sim.previewEdit(site('lantern')).reason,'locked');
        assert.equal(sim.prepareParkEdit(sim.parkHabitats()[0].choices[2].q).reason,'locked');
        assert.equal(sim.starterQuote(),null);
        assert.equal(sim.visitors(true),false);
        assert.equal(sim.buildPath({x:1,z:7},sim.commandRevision()).ok,false);
        spendTime(sim,990);
        const s=reload(sim.snapshot());
        for(const row of s.park.wildlife)for(const k of ['food','water']){
            assert.ok(row[k].used>0);assert.equal(row[k].remaining,8);
            assert.equal(row[k].aid,row[k].used);
        }
        const {command,operation}=sim.landView(),a=sim.parkResidents().find(r=>r.home);
        const picture='e'.repeat(32);
        submit(sim,{command,operation,subject:a.id,picture,tick:s.tick,action:a.action});
        const shot=reload(sim.snapshot());
        assert.equal(shot.park.journal.at(-1).picture,picture);
        assert.equal(shot.currency,startingCapital);
        for(const change of [
            p=>p.layout.lots.pop(),p=>p.layout.lots.at(-1).turn=1,p=>p.wildlife[0].ticks--,
            p=>p.wildlife[1].food.aid--,p=>p.wildlife[2].contact=1,p=>p.wildlife.pop()
        ]){
            const bad=structuredClone(shot);
            change(bad.park);
            assert.throws(()=>parkCodec('explorer').serialize(bad));
        }
    }finally{sim.dispose()}
});

function qualified(){
    const sim=play('challenge');
    try{
        assert.equal(sim.landView().balance,startingCapital);
        assert.equal(sim.landView().open,false);
        const q=sim.starterQuote(),first=sim.prepareStarter(q);
        assert.ok(first.ok&&sim.acceptCommittedStarter(first.state,q));
        const claim=id=>sim.claimMission({id,command:sim.commandRevision()});
        assert.ok(claim('Q01').ok&&sim.birds('welcome'));
        for(const key of ['food','water','perch'])assert.ok(sim[key]('place',0,sim.commandRevision()).ok);
        for(const key of ['food','water'])assert.ok(sim[key]('refill',sim[key+'View']().revision,sim.commandRevision()).ok);
        assert.ok(sim.visitors(true));
        spendTime(sim,200);assert.ok(claim('Q02').ok);
        spendTime(sim,300);assert.ok(sim.visitors(false));
        const {round}=sim.parkCareer().mode;
        assert.equal(round.admissions,3);assert.ok(round.watched);
        assert.equal(round.result,'playing');
        return reload(sim.snapshot());
    }finally{sim.dispose()}
}
test('challenge requires an actual Q03 claim, freezes on pause and keeps its result across reload',()=>{
    const ready=qualified();
    for(const [extra,result] of [[0,'won'],[1,'expired']]){
        const sim=createSimulation(ready);
        try{
            sim.setPaused(true);sim.advance(10000);assert.equal(sim.snapshot().tick,ready.tick);
            sim.setPaused(false);
            spendTime(sim,challengeTicks-ready.tick+extra);
            const before=sim.parkCareer().mode.round;
            assert.equal(before.result,extra?'expired':'playing');
            assert.ok(sim.claimMission({id:'Q03',command:sim.commandRevision()}).ok);
            assert.equal(sim.parkCareer().mode.round.result,result);
            spendTime(sim,5);
            const resumed=createSimulation(reload(sim.snapshot()));
            try{
                const score=resumed.parkCareer().mode.round;
                assert.equal(score.result,result);
                assert.equal(score.left,0);
                assert.ok(!resumed.claimMission({id:'Q03',command:resumed.commandRevision()}).ok);
                for(const lang of ['id','en'])assert.match(roundText(score,lang).body,/3\/3.+1\/1/);
            }finally{resumed.dispose()}
        }finally{sim.dispose()}
    }
});
test('return, challenge restart and undo leave other persisted slots byte-identical',async()=>{
    const factory=new IDBFactory(),dbFor=slot=>createParkBackend(factory,slot,'isolated-modes');
    const payloads=new Map();
    for(const slot of PARK_SLOTS){
        const db=dbFor(slot),sim=play(slot);
        try{
            assert.equal(await db.read(),null);
            if(slot==='sandbox')free(sim,site('orangutan'));
            if(slot==='explorer')spendTime(sim,170);
            if(slot==='career')spendTime(sim,23);
            const source=slot==='challenge'?qualified():sim.snapshot();
            const payload=db.codec.serialize(source);
            payloads.set(slot,payload);
            await db.commit(0,payload,'player-'+slot,12);
        }finally{db.close();sim.dispose()}
    }
    const db=dbFor('challenge');
    try{
        const q=await db.inspectRestart('reset'),newGame=await db.restart(q.quote,'round-two',40);
        const fresh=db.codec.parse(newGame.payload).value;
        assert.equal(fresh.currency,startingCapital);assert.equal(fresh.tick,0);
        assert.equal(fresh.park.slot,'challenge');
        const copy=createSimulation(fresh);
        try{
            assert.equal(copy.parkCareer().mode.round.left,challengeTicks/10);
            assert.equal(copy.parkCareer().mode.round.admissions,0);
        }finally{copy.dispose()}
        const undo=await db.inspectRestart('undo-reset');
        await db.restart(undo.quote,'return',41);
    }finally{db.close()}
    for(const slot of PARK_SLOTS){
        const backend=dbFor(slot);
        try{
            assert.equal((await backend.read()).payload,payloads.get(slot));
            for(const [k,data] of payloads)assert.equal(backend.codec.parse(data).ok,k===slot);
        }finally{backend.close()}
    }
});

// Removing the supplied south entrance must not leave the suggested
// station approach unbuildable. In a new career this spur is also absent.
test('station roads reconnect to the gate after the south path is removed',()=>{
    const codec=parkCodec('sandbox'),sim=createSimulation(codec.prepare(createInitialState()));
    try{
        for(const l of sim.snapshot().park.layout.lots.slice().reverse())
            construct(sim,{...brush(l.kind,{x:l.x,z:l.z}),tool:'remove',source:l.id});
        const route=circuit(false);
        assert.equal(sim.railQuote({rail:'build',route}).reason,'road');
        const roads=sim.railQuote({rail:'roads',route});
        assert.equal(roads.reason,null);
        assert.equal(roads.price,0);
        operate(sim,'roads',{route});
        const state=sim.snapshot();
        const spur=state.park.layout.lots.filter(l=>l.x===1&&l.z===9);
        assert.equal(spur.length,1);
        assert.ok(network(state).parent.has('1,9'));
        assert.equal(sim.railQuote({rail:'roads',route}).reason,'unchanged');
        assert.equal(operate(sim,'build',{route}).price,0);
        const back=codec.parse(codec.serialize(sim.snapshot()));
        assert.ok(back.ok,back.path);
        assert.deepEqual(back.value,sim.snapshot());
    }finally{sim.dispose()}
});
