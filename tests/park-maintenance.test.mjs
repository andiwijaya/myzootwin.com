import {test} from 'node:test';
import assert from 'node:assert/strict';
import { IDBFactory } from 'fake-indexeddb';
import { createParkBackend } from '../src/game/persistence/park-backend.ts';
import { createInitialState } from '../src/game/core/initial-state.ts';
import { readParkMaintenance } from '../src/game/persistence/park-maintenance.ts';
import { PARK_V5_BACKUP, SAVE_STORE } from '../src/game/persistence/durable-backend.ts';
import { createZebraIndexedDbBackend } from '../src/game/persistence/zebra-backend.ts';
import { migrateToV5, serializeSaveV5 } from '../src/game/persistence/save-v5.ts';

const name='park-maintenance-test';
const request=q=>new Promise((ok,no)=>{q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)});
async function rows(factory, update){
    const db=await request(factory.open(name));
    const tx=db.transaction(SAVE_STORE,update?'readwrite':'readonly');
    const done=new Promise((ok,no)=>{tx.oncomplete=ok;tx.onabort=()=>no(tx.error)});
    const s=tx.objectStore(SAVE_STORE);
    update?.(s);
    const vals=await Promise.all([request(s.getAllKeys()),request(s.getAll())]);
    await done;db.close();return vals;
}

test('maintenance reads V5 and V6 without version changes or writes, then normal use resumes',async()=>{
    const f=new IDBFactory();
    const old=createZebraIndexedDbBackend(f,name);
    const legacy=migrateToV5(createInitialState()).value;
    await old.commit(0,serializeSaveV5(legacy),'old',1);old.close();
    const calls=[];
    const traced={open(...args){
        calls.push(args);
        const open=f.open(...args);
        open.addEventListener('success',()=>{
            const db=open.result, tx=db.transaction.bind(db);
            db.transaction=(...args)=>{calls.push(args);return tx(...args)};
        });
        return open;
    }};
    for(const schema of [5,6]){
        const before=await rows(f);
        for(let i=0;i<2;i++){
            const status=await readParkMaintenance(traced,name);
            assert.equal(status.kind,'ready');
            assert.equal(status.storedSchema,schema);
            assert.equal(status.databaseVersion,schema);
            assert.equal(status.currency,legacy.currency);
        }
        assert.deepEqual(await rows(f),before);
        const normal=createParkBackend(f,'career',name);
        const save=await normal.read();
        const loaded=normal.codec.parse(save.payload);
        assert.equal(loaded.ok,true);
        const next=await normal.commit(save.revision,normal.codec.serialize(loaded.value),'healthy',3);
        assert.equal(next.revision,save.revision+1);
        normal.close();
    }
    assert.deepEqual(calls,Array.from({length:4},()=>[[name],[SAVE_STORE,'readonly']]).flat());
});

test('maintenance never creates a new slot, recovers corrupt data or downgrades a future version',async()=>{
    const f=new IDBFactory();
    assert.equal((await readParkMaintenance(f,name)).kind,'empty');
    assert.deepEqual(await f.databases(),[]);
    assert.equal((await readParkMaintenance(undefined,name)).kind,'unavailable');
    const normal=createParkBackend(f,'career',name);
    const state=normal.codec.prepare(createInitialState());
    const good=await normal.commit(0,normal.codec.serialize(state),'normal',1);normal.close();
    const [keys,values]=await rows(f);
    const prior=values[keys.indexOf(PARK_V5_BACKUP)];
    for(const corrupt of [
        s=>s.delete(PARK_V5_BACKUP),
        s=>s.put({...good,payload:'{'},'primary'),
        s=>s.put({...good,payload:'{"schemaVersion":9}'},'primary')
    ]){
        const before=await rows(f,corrupt);
        assert.equal((await readParkMaintenance(f,name)).kind,'blocked');
        assert.deepEqual(await rows(f),before);
        await rows(f,s=>{s.put(good,'primary');s.put(prior,PARK_V5_BACKUP)});
        assert.equal((await readParkMaintenance(f,name)).kind,'ready');
    }
    const future=await request(f.open(name,7));future.close();
    assert.equal((await readParkMaintenance(f,name)).kind,'blocked');
    assert.equal((await f.databases())[0].version,7);
});
