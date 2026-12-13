import { inspectCheckpoint, type CheckpointCodec, type PersistedZooSave } from './checkpoint.ts';
import { GIRAFFE_V3_BACKUP, ZEBRA_V4_BACKUP, PARK_V5_BACKUP, SAVE_STORE, SAVE_DATABASE } from './durable-backend.ts';
import { LION_CHECKPOINT_CODEC } from './save-v3.ts';
import { GIRAFFE_CHECKPOINT_CODEC } from './save-v4.ts';
import { ZEBRA_CHECKPOINT_CODEC } from './save-v5.ts';
import { parkCodec } from './save-v6.ts';

export type ParkStatus = {kind:'empty'|'blocked'|'unavailable'} | {
    kind:'ready'; storedSchema:number; readableAs:6; databaseVersion:number;
    tick:number; currency:number; habitats:number; animals:number;
};

function exact<T extends PersistedZooSave>(raw:unknown,codec:CheckpointCodec<T>,n:number): boolean {
    const backup=inspectCheckpoint(raw,codec).record;
    return !!backup && JSON.parse(backup.payload).schemaVersion === n;
}

/** Opening without a version never upgrades the store. Abort creation on a new origin. */
export function readParkMaintenance(factory: IDBFactory|undefined, database=SAVE_DATABASE): Promise<ParkStatus> {
    if (!factory) return Promise.resolve({kind:'unavailable'});
    return new Promise(resolve=>{
        let pending = true, absent = false;
        const finish=(status:ParkStatus)=>{ if(pending){pending=false;resolve(status)} };
        let op: IDBOpenDBRequest;
        try { op=factory.open(database) } catch { finish({kind:'unavailable'});return }
        op.onupgradeneeded=()=>{absent=true;op.transaction?.abort()};
        op.onblocked=()=>finish({kind:'blocked'});
        op.onerror=e=>{e.preventDefault();finish({kind:absent?'empty':'unavailable'})};
        op.onsuccess=()=>{
            const db=op.result;
            db.onversionchange=()=>db.close();
            if(!pending){db.close();return}
            if(db.version>6 || !db.objectStoreNames.contains(SAVE_STORE)){
                db.close();finish({kind:'blocked'});return;
            }
            try{
                const tx=db.transaction(SAVE_STORE,'readonly'),store=tx.objectStore(SAVE_STORE);
                const primary=store.get('primary'),count=store.count();
                const v3=store.get(GIRAFFE_V3_BACKUP),v4=store.get(ZEBRA_V4_BACKUP),v5=store.get(PARK_V5_BACKUP);
                tx.onabort=tx.onerror=()=>{db.close();finish({kind:'unavailable'})};
                tx.oncomplete=()=>{
                    const version=db.version;db.close();
                    if(!count.result){finish({kind:'empty'});return}
                    try {
                        const codec=parkCodec('career');
                        const r=inspectCheckpoint(primary.result,codec).record;
                        if(!r){finish({kind:'blocked'});return}
                        const schema=JSON.parse(r.payload).schemaVersion;
                        if(schema>version ||
                           (schema>=4&&!exact(v3.result,LION_CHECKPOINT_CODEC,3)) ||
                           (schema>=5&&!exact(v4.result,GIRAFFE_CHECKPOINT_CODEC,4)) ||
                           (schema>=6&&!exact(v5.result,ZEBRA_CHECKPOINT_CODEC,5))) {
                            finish({kind:'blocked'});return;
                        }
                        const data=codec.parse(r.payload);
                        if(!data.ok){finish({kind:'blocked'});return}
                        const s=data.value;
                        finish({kind:'ready',storedSchema:schema,readableAs:6,databaseVersion:version,
                            tick:s.tick,currency:s.currency,habitats:s.world.habitats.length,animals:s.animals.length});
                    }catch{finish({kind:'blocked'})}
                };
            } catch {db.close();finish({kind:'unavailable'})}
        };
    });
}
