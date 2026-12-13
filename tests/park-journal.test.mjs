import test from 'node:test';
import assert from 'node:assert/strict';
import {IDBFactory,IDBObjectStore} from 'fake-indexeddb';
import {readBaselineStates} from '../scripts/qa/zebra/baseline-fixtures.mjs';
import {career} from './helpers/park-visits.mjs';
import {preparedZebraCare} from './helpers/zebra-care-play.mjs';
import {createSimulation} from '../src/game/core/simulation.ts';
import {parkTime,skyAt} from '../src/game/core/park-time.ts';
import {actionText,fieldGuide} from '../src/game/park/field-notes.ts';
import {facts} from '../src/game/park/species-facts.ts';
import {moment,proof,RECENT} from '../src/game/park/journal.ts';
import {albumAccess,ALBUM_LIMIT,MAX_BYTES,ALBUM_DATABASE} from '../src/game/persistence/album.ts';
import {takePhoto} from '../src/game-entry/park-camera.ts';

const prepared=id=>career.prepare(readBaselineStates().find(f=>f.id===id).state);
const token=n=>n.toString(16).padStart(32,'0');
function proposal(sim,id,picture=null){
    const {command,operation}=sim.landView();
    const {tick}=sim.parkJournal();
    const a=sim.parkResidents().find(a=>a.id===id);
    return {command,operation,tick,subject:id,action:a.action,picture};
}
function save(sim,q){
    const candidate=sim.prepareParkEdit(q);
    assert.ok(candidate.ok,JSON.stringify({q,error:candidate.reason}));
    const parsed=career.parse(career.serialize(candidate.state));
    assert.ok(parsed.ok);
    assert.ok(sim.acceptCommittedParkEdit(parsed.value,q));
    assert.equal(sim.acceptCommittedParkEdit(parsed.value,q),false);
    assert.equal(sim.prepareParkEdit(q).reason,'stale');
}
function live(id='v2-earned'){
    const sim=createSimulation(prepared(id));
    sim.setSpeed(1);
    return sim;
}

test('the prompt follows a live activity, retains it during the same gesture and ignores the reserve',()=>{
    const row=(id,action,favourite,home='home')=>({id,action,favourite,home});
    const idle=row(0,'idle','wander'),seeking=row(1,'seek-food','eat'),away=row(2,'perch','perch',null);
    assert.equal(moment([idle,seeking,away]),null);
    const roaming=row(3,'wander','perch'),eating=row(4,'eat','wander'),favourite=row(5,'bathe','bathe');
    assert.equal(moment([idle,roaming,eating]),eating);
    assert.equal(moment([away,eating,favourite]),favourite);
    assert.equal(moment([away,eating,favourite],eating),eating);
    assert.equal(moment([away,{...eating,action:'idle'},favourite],eating),favourite);
    assert.equal(moment([roaming]),roaming);
});

test('all shipped residents get real dated notes, a bilingual fact, a reviewed link and an immutable record',()=>{
    const old=preparedZebraCare();
    const sim=createSimulation(career.prepare(old.snapshot()));old.dispose();
    try{
        const entries=[],species=new Set();
        assert.equal(sim.parkJournal().album,null);
        for(const a of sim.parkResidents()){
            const shot=proposal(sim,a.id,entries.length%2?token(entries.length):null);
            const initial=sim.snapshot();
            save(sim,shot);entries.push(shot);species.add(a.species);
            const after=sim.snapshot();
            assert.deepEqual(initial.animals,after.animals);
            assert.deepEqual(initial.ledger,after.ledger);
            assert.equal(initial.currency,after.currency);
            assert.deepEqual(sim.parkJournal().entries,entries);
            assert.ok(fieldGuide[a.species].actions.includes(shot.action));
            const f=facts[a.species];
            assert.ok(f.source.length>=5);
            assert.match(f.url,/^https:\/\//);
            assert.notEqual(f.text[0],f.text[1]);
            for(const [i,lang] of ['id','en'].entries()){
                assert.ok(actionText[shot.action][i].length>2);
                assert.ok(f.text[i].length>25);
                assert.match(parkTime(skyAt(shot.tick*100),lang).label,i?/^Day \d+ · \d\d:\d\d/:/^Hari \d+ · \d\d:\d\d/);
            }
            const leak=sim.parkJournal();
            leak.entries[0].action='fake';leak.entries.pop();
            assert.deepEqual(sim.parkJournal().entries,entries);
            sim.advance(100);
        }
        assert.equal(species.size,5);
        assert.equal(sim.parkJournal().album,token(1));
    }finally{sim.dispose()}
});

test('stale commands, paused clock, duplicate photo, impossible action and uncommitted change each leave no trace',()=>{
    const sim=live('v1-midQ02'),id='macaw-1';
    try{
        const q=proposal(sim,id,token(7)),initial=sim.snapshot();
        for(const [field,value,reason] of [
            ['tick',q.tick+1,'stale'],['picture','blob:secret','invalid'],['picture',false,'invalid'],
            ['command',q.command-1,'stale'],['operation',q.operation+1,'stale'],
            ['subject','ghost','missing'],['action','spray','stale'],['path','img','invalid']
        ]){
            assert.equal(sim.prepareParkEdit({...q,[field]:value}).reason,reason);
            assert.ok(sim.prepareParkEdit(q).ok);
            assert.deepEqual(sim.snapshot(),initial);
        }
        sim.setPaused(true);assert.equal(sim.prepareParkEdit(q).reason,'paused');
        sim.setPaused(false);
        const candidate=sim.prepareParkEdit(q);
        candidate.state.park.journal[0].picture=token(8);
        assert.ok(!sim.acceptCommittedParkEdit(candidate.state,q));
        assert.deepEqual(sim.snapshot(),initial);
        save(sim,q);
        assert.equal(sim.prepareParkEdit(proposal(sim,id)).reason,'unchanged');
        sim.advance(100);
        assert.equal(sim.prepareParkEdit(proposal(sim,id,q.picture)).reason,'unchanged');
        const late=proposal(sim,id);sim.advance(100);
        assert.equal(sim.prepareParkEdit(late).reason,'stale');
        assert.ok(sim.birds('reserve'));
        assert.equal(sim.prepareParkEdit(proposal(sim,id)).reason,'missing');
        assert.ok(sim.birds('welcome'));
        save(sim,proposal(sim,id));
        assert.deepEqual(sim.parkJournal().entries[0],q);
    }finally{sim.dispose()}
});

test('V6 journal corruption is rejected one field at a time including collisions with a bond',()=>{
    const sim=live(),id='elephant-ayu';
    try{
        const {command,operation}=sim.landView();
        save(sim,{command,operation,resident:id,label:'',action:'observe'});
        save(sim,proposal(sim,id,token(10)));sim.advance(100);
        save(sim,proposal(sim,id,token(11)));
        const raw=career.serialize(sim.snapshot());
        for(const fn of [
            p=>p.journal=null,p=>p.journal=[],p=>p.journal.push(null),
            (_,a)=>a.picture='A'.repeat(32),(_,a)=>a.subject='unknown',(_,a)=>a.action='roar',
            (_,a)=>a.tick=-1,(_,a)=>a.download='fake',(_,a)=>a.command=command,
            (_,a)=>a.operation=operation,(_,a,b)=>b.tick=a.tick,(_,a,b)=>b.picture=a.picture,
            (_,a,b)=>b.command=a.command,(_,a,b)=>b.operation=a.operation,(_,_a,b)=>b.tick++
        ]){
            const disk=JSON.parse(raw),p=disk.park;
            fn(p,...p.journal);
            const r=career.parse(JSON.stringify(disk));
            assert.equal(r.ok,false,String(fn));
            assert.equal(r.path,'$.park.journal',String(fn));
            assert.ok(career.parse(raw).ok);
        }
    }finally{sim.dispose()}
});

test('recent history is bounded while first sightings, three different shots and the album id survive restarts',()=>{
    let sim=live();
    try{
        const initial=[],photos=[];
        for(let i=0;i<RECENT+16;i++){
            const id=i===0?'elephant-ayu':'macaw-1';
            const e=proposal(sim,id,i===0?null:token(i));
            save(sim,e);initial.push(e);
            if(e.picture&&!photos.some(v=>v.action===e.action)&&photos.length<3)photos.push(e);
            sim.advance(1000);
            if(i%13===0) {
                const state=career.parse(career.serialize(sim.snapshot())).value;
                sim.dispose();sim=createSimulation(state);
            }
        }
        const {album,entries}=sim.parkJournal();
        assert.equal(album,token(1));assert.equal(photos.length,3);
        assert.deepEqual(proof(entries),photos);
        const keep=new Set([...initial.slice(-RECENT),...photos,...initial.slice(0,2)]);
        assert.deepEqual(entries,initial.filter(e=>keep.has(e)));
        assert.ok(JSON.stringify(entries).length<8000);
        const disk=JSON.parse(career.serialize(sim.snapshot()));
        disk.park.journal=initial;
        assert.equal(career.parse(JSON.stringify(disk)).path,'$.park.journal');
    }finally{sim.dispose()}
});

function shot(n,size=1,mime='image/webp'){
    return {stamp:{tick:n,command:n,operation:n,picture:token(n),subject:'macaw-1',action:'perch'},
        image:new Blob([new Uint8Array(size)],{type:mime})};
}
const first={slot:'career',album:token(1)};
test('album reserves one last position across concurrent tabs, ignores duplicates and releases one image on deletion',async()=>{
    const f=new IDBFactory();
    const access=write=>albumAccess(first,write,f);
    assert.equal((await access()).status,'ready');
    for(let n=1;n<ALBUM_LIMIT;n++){
        const r=await access({insert:shot(n,MAX_BYTES)});
        assert.equal(r.status,'ready');
        assert.equal(r.items.length,n);
    }
    const last=await Promise.all([12,13].map(n=>access({insert:shot(n)})));
    assert.deepEqual(last.map(r=>r.status).sort(),['full','ready']);
    const full=await access();
    assert.equal(full.items.length,ALBUM_LIMIT);
    const other=await access({insert:shot(1)});
    assert.equal(other.status,'ready');
    assert.equal(other.items.at(-1).image.size,MAX_BYTES);
    assert.equal((await access({remove:token(2)})).items.length,ALBUM_LIMIT-1);
    const result=await access({insert:shot(14,256,'image/jpeg')});
    assert.equal(result.status,'ready');
    assert.equal(result.items.length,ALBUM_LIMIT);
    assert.equal(result.items[0].stamp.picture,token(14));
    assert.ok(!result.items.some(item=>item.stamp.picture===token(2)));
    for(const key of [{...first,slot:'explorer'},{...first,album:token(2)}]){
        assert.deepEqual((await albumAccess(key,undefined,f)).items,[]);
    }
    assert.equal((await access()).items.length,ALBUM_LIMIT);
});
test('quota failure is isolated from the committed stamp and the next healthy photo',async()=>{
    const sim=live(),f=new IDBFactory();
    const access=write=>albumAccess(first,write,f);
    const put=IDBObjectStore.prototype.put;
    let failures=0;
    try{
        const stamp=proposal(sim,'macaw-1',first.album);
        save(sim,stamp);
        const raw=career.serialize(sim.snapshot());
        IDBObjectStore.prototype.put=function(...params){
            if(this.transaction.db.name===ALBUM_DATABASE){
                failures++;throw new DOMException('No room','QuotaExceededError');
            }
            return put.apply(this,params);
        };
        const failed=await access({insert:{...shot(1),stamp}});
        assert.equal(failed.status,'unavailable');assert.equal(failures,1);
        assert.equal((await access()).items.length,0);
        assert.deepEqual(career.parse(raw).value.park.journal,[stamp]);
        IDBObjectStore.prototype.put=put;
        sim.advance(100);
        const retry=proposal(sim,'macaw-1',token(2));
        save(sim,retry);
        const next=await access({insert:{...shot(2),stamp:retry}});
        assert.equal(next.status,'ready');
        assert.deepEqual(next.items.map(e=>e.stamp),[retry]);
        assert.deepEqual(sim.parkJournal().entries,[stamp,retry]);
        assert.equal((await access({remove:token(2)})).items.length,0);
        assert.equal((await access()).items.length,0);
    }finally{IDBObjectStore.prototype.put=put;sim.dispose()}
});
test('oversized or invalid photos, invalid rolls and storage denial are independent failures',async()=>{
    const f=new IDBFactory();
    for(const item of [shot(1,MAX_BYTES+1),shot(2,0),shot(3,5,'text/html'),null,
        {...shot(4),stamp:{...shot(4).stamp,action:'x'}},{...shot(5),src:'https://invalid.example/'}]){
        assert.equal((await albumAccess(first,{insert:item},f)).status,'unavailable');
        assert.equal((await albumAccess(first,undefined,f)).items.length,0);
    }
    for(const key of [{...first,album:'abc'},{...first,slot:'invalid'}]){
        assert.equal((await albumAccess(key,{insert:shot(1)},f)).status,'unavailable');
    }
    assert.equal((await albumAccess(first,undefined,{open(){throw Error('disabled')}})).status,'unavailable');
    assert.equal((await albumAccess(first,{insert:shot(1)},f)).items.length,1);
});
test('empty WebGL surfaces cannot be counted as a photograph',()=>{
    for(const [width,height,x] of [[0,60,.5],[30,0,.5],[600,300,NaN]]){
        assert.equal(takePhoto({width,height},{x,y:.5}),null);
    }
});
