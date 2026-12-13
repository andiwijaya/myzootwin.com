import { acquire } from './helpers/park-land.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { IDBFactory, IDBObjectStore } from 'fake-indexeddb';
import { createInitialState } from '../src/game/core/initial-state.ts';
import { PARK_SLOTS, connectedParcels } from '../src/game/core/park-state.ts';
import { readBaselineStates } from '../scripts/qa/zebra/baseline-fixtures.mjs';
import { createZebraIndexedDbBackend } from '../src/game/persistence/zebra-backend.ts';
import { createSimulation } from '../src/game/core/simulation.ts';
import { createAutosave } from '../src/game/persistence/autosave.ts';
import { preparedZebraCare } from './helpers/zebra-care-play.mjs';
import { zebraAccessView } from '../src/game/world/zebra-access.ts';
import { SAVE_STORE, SaveFault, ELEPHANT_V1_BACKUP, LION_V2_BACKUP, PARK_V5_BACKUP, ZEBRA_V4_BACKUP, GIRAFFE_V3_BACKUP } from '../src/game/persistence/durable-backend.ts';
import { migrateToV5, serializeSaveV5, validateSaveV5 } from '../src/game/persistence/save-v5.ts';
import { parkCodec, serializeSaveV6, validateSaveV6, migrateToV6, MAX_V6_CHARS } from '../src/game/persistence/save-v6.ts';
import { createParkBackend, slotDatabase } from '../src/game/persistence/park-backend.ts';

const seed = createInitialState();
const v5 = migrateToV5(seed).value;
const codec = parkCodec('career');
const name = 'isolated-local-park';
const dbFor = (factory,slot='career') => createParkBackend(factory,slot,name);
const make = () => codec.prepare(structuredClone(seed));
const write = (db, state, rev=0) => db.commit(rev,db.codec.serialize(state),'park-test',10+rev);
const request = req => new Promise((ok,no) => {req.onsuccess=()=>ok(req.result);req.onerror=()=>no(req.error)});
async function records(f,update) {
    const db = await request(f.open(name));
    const tx = db.transaction(SAVE_STORE,update?'readwrite':'readonly');
    const finished = new Promise((ok,no)=>{tx.oncomplete=ok;tx.onabort=()=>no(tx.error)});
    const store=tx.objectStore(SAVE_STORE);
    if (update) update(store);
    const [keys,values] = await Promise.all([request(store.getAllKeys()),request(store.getAll())]);
    await finished;
    db.close();
    return Object.fromEntries(keys.map((k,i)=>[k,values[i]]));
}

test('V1–V5 baseline fixtures retain every core field through two V6 round trips',()=>{
    const samples = [...readBaselineStates().map(f=>f.state),v5];
    assert.deepEqual([...new Set(samples.map(s=>s.schemaVersion))].sort(),[1,2,3,4,5]);
    for (const state of samples) {
        const expected=migrateToV5(state);
        assert.equal(expected.ok,true);
        const s=codec.parse(JSON.stringify(state));
        assert.equal(s.ok,true);
        const wire=JSON.parse(codec.serialize(s.value));
        assert.deepEqual(wire.zoo,expected.value);
        assert.equal(wire.schemaVersion,6);
        assert.equal(validateSaveV5(wire).ok,false);
        assert.deepEqual(codec.parse(codec.serialize(s.value)),s);
        assert.deepEqual(codec.parse(codec.serialize(codec.parse(codec.serialize(s.value)).value)),s);
    }
});

test('V6 rejects individual malformed fields and accepts corrected values',()=>{
    const original=JSON.parse(codec.serialize(make()));
    for (const corrupt of [
        doc=>{doc.schemaVersion=7},doc=>{doc.park.slot='guest'},doc=>{doc.park.slot='sandbox'},
        doc=>{doc.park.parcels=[0,0]},doc=>{doc.park.parcels=[0,2]},doc=>{doc.park.parcels=[0,-1]},
        doc=>{doc.park.parcels=[0,1,2,3,4+4]},doc=>{doc.park.parcels=[0,16]},
        doc=>{doc.park.nextOperation=0},doc=>{doc.park.nextOperation=1.25},
        doc=>{doc.foreign=true},doc=>{doc.park.extra=1},doc=>{delete doc.park},doc=>{doc.zoo.currency=-1}
    ]){
        const doc=structuredClone(original);
        corrupt(doc);
        assert.equal(validateSaveV6(doc,'career').ok,false,String(corrupt));
        assert.equal(validateSaveV6(original,'career').ok,true);
    }
    assert.equal(codec.parse('{').code,'invalid-json');
    assert.equal(codec.parse('x'.repeat(MAX_V6_CHARS+1)).code,'too-large');
    assert.equal(codec.parse('{"schemaVersion":7}').code,'unsupported-schema');
    assert.throws(()=>serializeSaveV6(v5,'career'));
    assert.equal(migrateToV6(v5,'sandbox').ok,false);
    const max=Array.from({length:16},(_,i)=>i);
    assert.equal(connectedParcels(max),true);
    assert.equal(connectedParcels([0,5,1]),true);
    assert.equal(connectedParcels([...max,16]),false);
    assert.equal(connectedParcels([0,1,2,3,5,6,7,8]),false);
});

test('opening and migrating an existing V5 store preserves exact revision and history on first winning write',async()=>{
    const f=new IDBFactory();
    const old=createZebraIndexedDbBackend(f,name);
    const original=await old.commit(0,serializeSaveV5(v5),'pre-park',5);
    const before=await records(f);
    const a=dbFor(f),b=dbFor(f);
    assert.deepEqual(await a.read(),original);
    assert.deepEqual(await b.read(),original);
    assert.deepEqual(await records(f),before);
    const s=codec.parse(original.payload).value;
    Object.assign(s,acquire(s,[1]));
    const winner=await write(a,s,1);
    await assert.rejects(write(b,s,1),{code:'conflict'});
    await assert.rejects(old.commit(1,serializeSaveV5(v5),'stale',12),{code:'unreadable'});
    const after=await records(f);
    assert.deepEqual(after[PARK_V5_BACKUP],original);
    assert.deepEqual(after.previous,original);
    assert.deepEqual(after[ZEBRA_V4_BACKUP],before[ZEBRA_V4_BACKUP]);
    assert.deepEqual(after[GIRAFFE_V3_BACKUP],before[GIRAFFE_V3_BACKUP]);
    assert.deepEqual(after.primary,winner);
    assert.deepEqual(codec.parse(winner.payload).value,s);
    assert.equal((await write(a,s,2)).revision,3);
    assert.deepEqual((await records(f))[PARK_V5_BACKUP],original);
    a.close();b.close();old.close();
});

test('each slot has its own name and state, with no import from career',async()=>{
    assert.equal(new Set(PARK_SLOTS.map(slot=>slotDatabase(slot,name))).size,4);
    assert.throws(()=>slotDatabase('other',name));
    const f=new IDBFactory();
    for(const [i,slot] of PARK_SLOTS.entries()){
        const db=dbFor(f,slot);
        assert.equal(await db.read(),null);
        const s=db.codec.prepare(seed);s.park.nextOperation=i+1;
        if(i)await assert.rejects(db.commit(0,codec.serialize(make()),'wrong',1),{code:'unreadable'});
        await write(db,s);db.close();
    }
    for(const [i,slot] of PARK_SLOTS.entries()){
        const db=dbFor(f,slot);
        const s=db.codec.parse((await db.read()).payload).value;
        assert.equal(s.park.nextOperation,i+1);
        assert.equal(s.park.slot,slot);db.close();
    }
});

test('quota abort after backup scheduling preserves the whole old save and permits exactly one retry',async()=>{
    const f=new IDBFactory(),old=createZebraIndexedDbBackend(f,name);
    await old.commit(0,serializeSaveV5(v5),'pre-park',1);old.close();
    const db=dbFor(f);await db.read();
    const before=await records(f);
    const put=IDBObjectStore.prototype.put;
    let injected=0;
    try{
        IDBObjectStore.prototype.put=function(value,key){
            if(key==='primary'){injected++;throw new DOMException('quota','QuotaExceededError')}
            return put.call(this,value,key);
        };
        await assert.rejects(write(db,make(),1),{code:'quota'});
    }finally{IDBObjectStore.prototype.put=put}
    assert.equal(injected,1);assert.deepEqual(await records(f),before);
    await write(db,make(),1);
    assert.deepEqual((await records(f))[PARK_V5_BACKUP],before.primary);
    await assert.rejects(write(db,make(),1),{code:'conflict'});
    db.close();
});

test('missing backup and future primary cannot be silently recovered or overwritten',async()=>{
    const f=new IDBFactory(),db=dbFor(f);
    await write(db,make());
    const intact=await records(f);
    await records(f,store=>store.delete(PARK_V5_BACKUP));
    await assert.rejects(db.read(),{code:'unreadable'});
    assert.equal((await db.inspectRecovery()).kind,'blocked');
    await assert.rejects(write(db,make(),1),{code:'unreadable'});
    await records(f,store=>store.put(intact[PARK_V5_BACKUP],PARK_V5_BACKUP));
    assert.deepEqual(await db.read(),intact.primary);
    await write(db,make(),1);
    const newer=await records(f,store=>store.put({...intact.primary,payload:'{"schemaVersion":9}'},'primary'));
    await assert.rejects(db.read(),{code:'unreadable'});
    assert.equal((await db.inspectRecovery()).kind,'blocked');
    assert.deepEqual(await records(f),newer);
    db.close();
});

test('legacy format 1 is only migrated on a matching recovery quote, preserving exact V1 payload',async()=>{
    const f=new IDBFactory();
    const open=f.open(name,1);
    open.onupgradeneeded=()=>open.result.createObjectStore(SAVE_STORE);
    const first=await request(open);first.close();
    const legacy={format:1,revision:7,writer:'v1-first',writtenAt:1,payload:JSON.stringify(seed)};
    await records(f,store=>store.put(legacy,'primary'));
    const db=dbFor(f);
    const quote=await db.inspectRecovery();
    assert.equal(quote.kind,'migrate');
    await assert.rejects(db.transition('wrong','test',2),{code:'conflict'});
    assert.deepEqual(await records(f),{primary:legacy});
    const next=await db.transition(quote.quote,'test',3);
    assert.equal(next.revision,8);
    assert.equal(JSON.parse(next.payload).schemaVersion,6);
    const history=await records(f);
    assert.deepEqual(history['elephant-v1-backup'],legacy);
    for(const [key,v]of [[GIRAFFE_V3_BACKUP,3],[ZEBRA_V4_BACKUP,4],[PARK_V5_BACKUP,5]]){
        assert.equal(JSON.parse(history[key].payload).schemaVersion,v);
        assert.match(history[key].writer,/intermediate/);
    }
    assert.deepEqual(await db.read(),next);
    await assert.rejects(db.transition(quote.quote,'test',4),{code:'conflict'});
    db.close();
});

test('V6 transaction abort, retry, restart generation, stale writer and undo keep the exact park',async()=>{
    const f=new IDBFactory(),a=dbFor(f),b=dbFor(f);
    const current=acquire(make(),[4,5]);
    const prior=await write(a,current);
    await b.read();
    const before=await records(f);
    const put=IDBObjectStore.prototype.put;
    let injected=0;
    try{
        IDBObjectStore.prototype.put=function(value,key){
            if(key==='primary'){injected++;this.transaction.abort();throw new DOMException('inject','AbortError')}
            return put.call(this,value,key);
        };
        await assert.rejects(write(a,current,1));
    }finally{IDBObjectStore.prototype.put=put}
    assert.equal(injected,1);assert.deepEqual(await records(f),before);
    const reset=await a.inspectRestart('reset');
    const fresh=await a.restart(reset.quote,'new-zoo',18);
    assert.notEqual(fresh.generation,prior.generation);
    assert.equal(fresh.revision,1);
    assert.deepEqual(codec.parse(fresh.payload).value.park.parcels,[0]);
    await assert.rejects(write(b,current,1),{code:'conflict'});
    const undo=await a.inspectRestart('undo-reset');
    const restored=await a.restart(undo.quote,'undo',20);
    assert.deepEqual(codec.parse(restored.payload).value,current);
    assert.equal((await a.inspectRestart('undo-reset')).kind,'blocked');
    await write(a,current,1);
    a.close();b.close();
});

test('an unrelated old tab blocking upgrade gives a recoverable error without replacing its primary', async()=>{
    const f=new IDBFactory();
    const legacy=createZebraIndexedDbBackend(f,name);
    const original=await legacy.commit(0,serializeSaveV5(v5),'old-test',1);
    legacy.close();
    const pin=await request(f.open(name,5));
    const blocked=dbFor(f);
    try{
        await assert.rejects(blocked.read(),{code:'unavailable'});
        assert.deepEqual(await request(pin.transaction(SAVE_STORE).objectStore(SAVE_STORE).get('primary')),original);
    }finally{pin.close();blocked.close()}
    const retry=dbFor(f);
    assert.deepEqual(await retry.read(),original);
    await write(retry,make(),1);
    assert.deepEqual((await records(f))[PARK_V5_BACKUP],original);
    retry.close();
});

test('corrupt primary requires explicit recovery and preserves unreadable bytes',async()=>{
    const f=new IDBFactory(),db=dbFor(f);
    const prior=await write(db,make());
    const next=await write(db,make(),1);
    const broken={...next,payload:'{'};
    await records(f,store=>store.put(broken,'primary'));
    await assert.rejects(db.read(),{code:'unreadable'});
    const quote=await db.inspectRecovery();
    assert.equal(quote.kind,'restore');
    assert.deepEqual((await records(f)).primary,broken);
    const restored=await db.transition(quote.quote,'restore-test',22);
    assert.deepEqual(codec.parse(restored.payload),codec.parse(prior.payload));
    assert.deepEqual((await records(f)).preserved.primary,broken);
    assert.deepEqual(await db.read(),restored);
    db.close();
});

test('V6 rejects a valid-looking but different value returned by the write transaction and keeps the last good record',async()=>{
    for (const field of [PARK_V5_BACKUP,'primary']) {
        const f=new IDBFactory(),old=createZebraIndexedDbBackend(f,name);
        await old.commit(0,serializeSaveV5(v5),'legacy',2);old.close();
        const a=dbFor(f);
        await a.read();
        const before=await records(f),put=IDBObjectStore.prototype.put;
        try{
            IDBObjectStore.prototype.put=function(value,key){
                return put.call(this, key===field ? {...value,revision:value.revision+1} : value,key);
            };
            await assert.rejects(write(a,make(),1),{code:'write'});
        }finally{IDBObjectStore.prototype.put=put}
        assert.deepEqual(await records(f),before);
        await write(a,make(),1);
        assert.equal((await a.read()).revision,2);
        a.close();
    }
});

const historyKeys = [null,ELEPHANT_V1_BACKUP,LION_V2_BACKUP,GIRAFFE_V3_BACKUP,ZEBRA_V4_BACKUP,PARK_V5_BACKUP];

async function historicalStore(factory, state) {
    const open=factory.open(name,state.schemaVersion);
    open.onupgradeneeded=()=>open.result.createObjectStore(SAVE_STORE);
    const db=await request(open);
    db.close();
    const prior=readBaselineStates();
    const envelope=(s)=>({
        format:2,generation:'before-park',revision:17,writer:'before-v'+s.schemaVersion,
        writtenAt:11,payload:JSON.stringify(s,null,1)
    });
    return records(factory,store=>{
        for(let v=1;v<state.schemaVersion;v++) {
            store.put(envelope(prior.find(f=>f.state.schemaVersion===v).state),historyKeys[v]);
        }
        store.put(envelope(state),'primary');
    });
}

async function proveUpgrade(state) {
    const f=new IDBFactory();
    const initial=await historicalStore(f,state);
    const expected=migrateToV5(state);
    assert.equal(expected.ok,true);
    const first=dbFor(f);
    assert.deepEqual(await first.read(),initial.primary);
    assert.deepEqual(await records(f),initial);
    const upgrade=codec.parse(initial.primary.payload);
    assert.equal(upgrade.ok,true);
    const written=await write(first,upgrade.value,17);
    first.close();
    assert.equal(written.revision,18);
    const after=await records(f);
    assert.deepEqual(after.previous,initial.primary);
    assert.deepEqual(after[historyKeys[state.schemaVersion]],initial.primary);
    for(const [key,value] of Object.entries(initial)) if(key!=='primary')assert.deepEqual(after[key],value);
    assert.deepEqual(JSON.parse(after[PARK_V5_BACKUP].payload),expected.value);
    if (state.schemaVersion<5) assert.equal(after[PARK_V5_BACKUP].writer,'park-v5-intermediate');
    for (let round=0;round<2;round++) {
        const reopened=dbFor(f);
        const row=await reopened.read();
        assert.equal(row.revision,18+round);
        const wire=JSON.parse(row.payload);
        assert.equal(wire.schemaVersion,6);
        assert.deepEqual(wire.zoo,expected.value);
        assert.deepEqual(codec.parse(row.payload),upgrade);
        await write(reopened,upgrade.value,row.revision);
        reopened.close();
        const current=await records(f);
        assert.deepEqual(Object.keys(current),Object.keys(after));
        for(const key of historyKeys.slice(1))assert.deepEqual(current[key],after[key]);
    }
}

for (const version of [1,2,3,4]) {
    test('V'+version+' historical envelopes and progress survive V6 upgrade and two cold reopenings',async()=>{
        const fixtures=readBaselineStates().filter(f=>f.state.schemaVersion===version);
        assert.ok(fixtures.length);
        for(const {state} of fixtures)await proveUpgrade(state);
    });
}

test('full V5 zoo and a pending, then claimed ZQ01 and paid ZQ02 survive two cold reopenings without duplicate credits',async()=>{
    await proveUpgrade(v5);
    const sim=preparedZebraCare();
    try {
        for(let n=0;n<5&&!zebraAccessView(sim.snapshot()).connected;n++){
            const q=zebraAccessView(sim.snapshot()).path;
            assert.equal(sim.buildPath(q.cell,sim.commandRevision()).ok,true);
        }
        const before=sim.snapshot();
        assert.equal(before.animals.length,14);
        assert.equal(before.world.habitats.length,5);
        assert.equal(sim.zebraMissionView().rows[0].status,'ready');
        const claim={id:'ZQ01',command:sim.commandRevision()};
        const staged=sim.prepareZebraMission(claim);
        assert.equal(staged.ok,true);
        assert.deepEqual(sim.snapshot(),before);
        await proveUpgrade(before);
        assert.equal(sim.acceptCommittedZebraMission(staged.state,claim),true);
        const after=sim.snapshot();
        assert.equal(after.currency,before.currency);
        assert.equal(after.zebraGrasslands.missions.rewards.at(-1).award,'grassland-founder');
        assert.equal(after.zebraGrasslands.missions.rewards.at(-1).ledgerEntryId,null);
        await proveUpgrade(after);
        const cold=createSimulation(codec.parse(JSON.stringify(after)).value);
        try {
            assert.equal(cold.prepareZebraMission({...claim,command:cold.commandRevision()}).ok,false);
            assert.equal(cold.snapshot().currency,after.currency);
        }finally{cold.dispose()}

        for(let i=0;i<3000&&sim.zebraMissionView().rows[1].status!=='ready';i++)sim.advance(100);
        const eligible=sim.snapshot();
        const second={id:'ZQ02',command:sim.commandRevision()};
        const paid=sim.prepareZebraMission(second);
        assert.equal(paid.ok,true);
        assert.deepEqual(sim.snapshot(),eligible);
        await proveUpgrade(eligible);
        assert.equal(sim.acceptCommittedZebraMission(paid.state,second),true);
        const credited=sim.snapshot();
        assert.equal(credited.currency,eligible.currency+150);
        assert.equal(credited.zebraGrasslands.missions.rewards.at(-1).ledgerEntryId,'mission-zq02');
        await proveUpgrade(credited);
        const resumed=createSimulation(codec.parse(JSON.stringify(credited)).value);
        try{
            assert.equal(resumed.prepareZebraMission({id:'ZQ02',command:resumed.commandRevision()}).ok,false);
            assert.equal(resumed.snapshot().currency,credited.currency);
            assert.equal(resumed.snapshot().zebraGrasslands.missions.rewards.length,2);
        }finally{resumed.dispose()}
    }finally{sim.dispose()}
});

test('each corrupted primary is rejected without mutation, then readable after a targeted repair',async()=>{
    const sim=preparedZebraCare();
    const s=codec.parse(JSON.stringify(sim.snapshot())).value;
    sim.dispose();
    Object.assign(s,acquire(s,Array.from({length:15},(_,i)=>i+1)));
    const f=new IDBFactory(),db=dbFor(f);
    // A mature zoo has a real V5 source. It cannot be manufactured from a brand new empty store.
    await assert.rejects(write(db,s),{code:'unreadable'});
    assert.deepEqual(await records(f),{});
    await write(db,make());
    const valid=await write(db,s,1);
    for(const change of [
        d=>{d.zoo.animals[1].id=d.zoo.animals[0].id},
        d=>{d.zoo.world.habitats.pop()},
        d=>{d.zoo.currency++},
        d=>{d.zoo.preferences.speed=-1},
        d=>{d.park.parcels.push(16)},
        d=>{d.park.slot='foreign'},
        d=>{d.schemaVersion=7},
    ]){
        const wire=JSON.parse(valid.payload);
        change(wire);
        const bad={...valid,payload:JSON.stringify(wire)};
        const corrupted=await records(f,store=>store.put(bad,'primary'));
        await assert.rejects(db.read(),{code:'unreadable'});
        await assert.rejects(write(db,s,valid.revision),{code:'unreadable'});
        assert.deepEqual(await records(f),corrupted);
        await records(f,store=>store.put(valid,'primary'));
        assert.deepEqual(await db.read(),valid);
    }
    db.close();
});

test('V6 autosave shows quota, preserves the backup and persists a paused change on one successful retry',async()=>{
    const f=new IDBFactory(),db=dbFor(f);
    const prior=await write(db,make());
    db.close();
    const backend=dbFor(f);
    const save=createAutosave(backend,{writer:'park-retry',schedule:()=>1,cancel:()=>{}});
    try{
        await save.load();
        assert.equal(await save.continueSaved(),true);
        const sim=createSimulation(save.session.read());
        sim.setPaused(true);
        const state=sim.snapshot();
        sim.dispose();
        state.park.nextOperation++;
        const commit=backend.commit.bind(backend);
        let count=0;
        backend.commit=async(...args)=>{
            if(++count===1)throw new SaveFault('quota');
            return commit(...args);
        };
        const before=await records(f);
        save.session.checkpoint(()=>structuredClone(state),true);
        await save.flush();
        assert.equal(save.view().phase,'error');
        assert.equal(save.view().fault,'quota');
        assert.deepEqual(await records(f),before);
        await save.retry();
        assert.equal(save.view().phase,'saved');
        assert.equal(count,2);
        const saved=await records(f);
        assert.equal(saved.primary.revision,prior.revision+1);
        assert.deepEqual(saved.previous,prior);
        assert.deepEqual(saved[PARK_V5_BACKUP],before[PARK_V5_BACKUP]);
        assert.deepEqual(codec.parse(saved.primary.payload).value,state);
        await save.retry();
        assert.equal(count,2);
    }finally{save.dispose()}
});
