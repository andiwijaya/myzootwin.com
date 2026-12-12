import { createIndexedDbBackend, SAVE_DATABASE, SaveFault } from './durable-backend.ts';
import { inspectCheckpoint, type StoredCheckpoint } from './checkpoint.ts';
import { GIRAFFE_V3_MIGRATION } from './giraffe-backend.ts';
import { ZEBRA_V4_MIGRATION } from './zebra-backend.ts';
import { ZEBRA_CHECKPOINT_CODEC, serializeSaveV5 } from './save-v5.ts';
import { parkCodec, validateSaveV6 } from './save-v6.ts';
import { isParkSlot, type ParkSlot } from '../core/park-state.ts';
import type { ZooSaveV5 } from '../core/zebra-state.ts';

export function slotDatabase(slot: ParkSlot, base = SAVE_DATABASE): string {
    if (!isParkSlot(slot)) throw new RangeError('Invalid park slot');
    return slot === 'career' ? base : base + '-slot-' + slot;
}

export function validV5Backup(raw: unknown): boolean {
    const prior = inspectCheckpoint(raw,ZEBRA_CHECKPOINT_CODEC).record;
    return !!prior && JSON.parse(prior.payload).schemaVersion === 5;
}

function predecessor(old: StoredCheckpoint|null, next: StoredCheckpoint, slot: ParkSlot): StoredCheckpoint {
    if (old) {
        const schema = JSON.parse(old.payload).schemaVersion;
        if (schema === 5) return structuredClone(old);
        if (schema > 5) throw new SaveFault('unreadable');
        const prior = ZEBRA_CHECKPOINT_CODEC.parse(old.payload);
        if (!prior.ok) throw new SaveFault('unreadable');
        return {...old,writer:'park-v5-intermediate',payload:serializeSaveV5(prior.value)};
    }
    const value = JSON.parse(next.payload);
    if (!validateSaveV6(value,slot).ok) throw new SaveFault('unreadable');
    return {...next,writer:'park-v5-intermediate',payload:serializeSaveV5(value.zoo)};
}

export function createParkBackend(factory: IDBFactory|undefined, slot: ParkSlot = 'career', base = SAVE_DATABASE) {
    const prepare = (old: StoredCheckpoint|null, next: StoredCheckpoint) => predecessor(old,next,slot);
    const priorV4 = (old: StoredCheckpoint|null, next: StoredCheckpoint) =>
        ZEBRA_V4_MIGRATION.prepare(old,old ? next : prepare(null,next));
    return createIndexedDbBackend<ZooSaveV5>(factory,slotDatabase(slot,base),{
        codec:parkCodec(slot),databaseVersion:6,minimumSchema:6,
        preserveV1BeforeMigration:true,preserveV2BeforeMigration:true,
        v3Migration:{
            validate:GIRAFFE_V3_MIGRATION.validate,
            prepare:(old,next) => GIRAFFE_V3_MIGRATION.prepare(old,old ? next : priorV4(null,next)),
        },
        v4Migration:{validate:ZEBRA_V4_MIGRATION.validate,prepare:priorV4},
        v5Migration:{validate:validV5Backup,prepare}
    });
}
