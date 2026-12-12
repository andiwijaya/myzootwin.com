import { createInitialState } from '../core/initial-state.ts';
import type {ZooSaveV1} from '../core/state.ts';
import { SaveFault, checkedCheckpoint as checkRecord, inspectCheckpoint as inspectRecord, stateFromCheckpoint as decodeRecord, encodeCheckpointState as encodeRecord, generationOf, summarize as summarizeRecord, rawSignature, LEGACY_CHECKPOINT_CODEC, type CheckpointCodec, type PersistedZooSave, type StorageFault, type StoredCheckpoint, type CheckpointProblem, type CheckpointSummary } from './checkpoint.ts';
export { SaveFault, checkedCheckpoint, stateFromCheckpoint, encodeCheckpointState } from './checkpoint.ts';
export type { StoredCheckpoint, StorageFault };
export const SAVE_DATABASE = 'myzootwin-progress-v1', SAVE_STORE = 'checkpoints';
export interface RecoveryInspection {
    kind: 'none' | 'migrate' | 'restore' | 'blocked';
    problem: CheckpointProblem | null;
    quote: string | null;
    source: CheckpointSummary | null;
    hasPreserved: boolean;
}
export interface RestartInspection {
    kind: 'reset' | 'undo-reset' | 'blocked';
    quote: string | null;
    source: CheckpointSummary | null;
    hasBackup: boolean;
}
export interface DurableBackend<State extends PersistedZooSave=ZooSaveV1> {
    readonly codec?:CheckpointCodec<State>;
    read(): Promise<StoredCheckpoint | null>;
    commit(expected: number, payload: string, writer: string, writtenAt: number): Promise<StoredCheckpoint>;
    inspectRecovery?(): Promise<RecoveryInspection>;
    transition?(quote: string, writer: string, writtenAt: number): Promise<StoredCheckpoint>;
    exportPreserved?(): Promise<string>;
    inspectRestart?(kind: 'reset' | 'undo-reset'): Promise<RestartInspection>;
    restart?(quote: string, writer: string, writtenAt: number): Promise<StoredCheckpoint>;
    close(): void;
}
const fault = (e: unknown): SaveFault => e instanceof SaveFault ? e : new SaveFault(e instanceof DOMException && e.name === 'QuotaExceededError' ? 'quota' : e instanceof DOMException && e.name === 'VersionError' ? 'unreadable' : 'unavailable');
interface MigrationBackup {prepare(old:StoredCheckpoint|null,next:StoredCheckpoint):StoredCheckpoint;validate(raw:unknown):boolean;}
export interface BackendOptions<State extends PersistedZooSave=ZooSaveV1> {codec?:CheckpointCodec<State>;databaseVersion?:1|2|3|4|5|6;minimumSchema?:2|3|4|5|6;preserveV1BeforeMigration?:boolean;preserveV2BeforeMigration?:boolean;v3Migration?:MigrationBackup;v4Migration?:MigrationBackup;v5Migration?:MigrationBackup;}
export const ELEPHANT_V1_BACKUP='elephant-v1-backup';
export const LION_V2_BACKUP='lion-v2-backup';
export const GIRAFFE_V3_BACKUP='giraffe-v3-backup';
export const ZEBRA_V4_BACKUP='zebra-v4-backup';
export const PARK_V5_BACKUP='park-v5-backup';
export function createIndexedDbBackend<State extends PersistedZooSave=ZooSaveV1>(factory: IDBFactory | undefined, database = SAVE_DATABASE,options:BackendOptions<State>={}): DurableBackend<State> {
    const codec=options.codec??LEGACY_CHECKPOINT_CODEC as unknown as CheckpointCodec<State>;
    const checkedCheckpoint=(raw:unknown)=>checkRecord(raw,codec),inspectCheckpoint=(raw:unknown)=>inspectRecord(raw,codec),stateFromCheckpoint=(raw:StoredCheckpoint)=>decodeRecord(raw,codec),encodeCheckpointState=(state:State)=>encodeRecord(state,codec),summarize=(raw:StoredCheckpoint)=>summarizeRecord(raw,codec);
    const backupMissing=(record:StoredCheckpoint|null,v3:unknown,v4:unknown,v5:unknown)=>{const schema=record?JSON.parse(record.payload).schemaVersion:0;return Boolean(options.v3Migration&&schema>=4&&!options.v3Migration.validate(v3)||options.v4Migration&&schema>=5&&!options.v4Migration.validate(v4)||options.v5Migration&&schema>=6&&!options.v5Migration.validate(v5));};
    function preserveV3(old:StoredCheckpoint|null,next:StoredCheckpoint,store:IDBObjectStore,backup:unknown){
        if(!options.v3Migration)return;
        if(backup!==undefined){if(!options.v3Migration.validate(backup))throw new SaveFault('unreadable');return;}
        const predecessor=options.v3Migration.prepare(old,next);
        if(!options.v3Migration.validate(predecessor))throw new SaveFault('unreadable');
        store.put(predecessor,GIRAFFE_V3_BACKUP);
    }
    function preserveV4(old:StoredCheckpoint|null,next:StoredCheckpoint,store:IDBObjectStore,backup:unknown){
        if(!options.v4Migration)return;
        if(backup!==undefined){
            if(!options.v4Migration.validate(backup))throw new SaveFault('unreadable');
            // A pre-existing backup cannot substitute for a different V4 predecessor.
            if(old&&JSON.parse(old.payload).schemaVersion<5&&rawSignature(old)!==rawSignature(backup))throw new SaveFault('unreadable');
            return;
        }
        const predecessor=options.v4Migration.prepare(old,next);
        if(!options.v4Migration.validate(predecessor))throw new SaveFault('unreadable');
        store.put(predecessor,ZEBRA_V4_BACKUP);
    }
    function preserveV5(old:StoredCheckpoint|null,next:StoredCheckpoint,store:IDBObjectStore,backup:unknown) {
        const migration=options.v5Migration;
        if (!migration) return;
        const schema=old ? JSON.parse(old.payload).schemaVersion : 0;
        if (backup!==undefined) {
            if (!migration.validate(backup) || !old || (schema===5 && rawSignature(old)!==rawSignature(backup)))
                throw new SaveFault('unreadable');
            return;
        }
        if (schema>=6) throw new SaveFault('unreadable');
        const prior=migration.prepare(old,next);
        if (!migration.validate(prior)) throw new SaveFault('unreadable');
        store.put(prior,PARK_V5_BACKUP);
        const verify=store.get(PARK_V5_BACKUP);
        verify.onsuccess=()=>guarded(store.transaction,()=>{
            if (!migration.validate(verify.result) || rawSignature(verify.result)!==rawSignature(prior))
                throw new SaveFault('write');
        });
    }
    let connection: IDBDatabase | undefined, opening: Promise<IDBDatabase> | undefined, closed = false, observedGeneration = 'empty';
    let quoted: {
        id: string;
        kind: 'migrate' | 'restore';
        primary: string;
        previous: string;
        source: StoredCheckpoint;
    } | undefined;
    let restartQuote: {
        id: string;
        kind: 'reset' | 'undo-reset';
        primary: string;
        previous: string;
        backup: string;
        payload: string;
    } | undefined;
    function open(): Promise<IDBDatabase> {
        if (closed || !factory)
            return Promise.reject(new SaveFault('unavailable'));
        if (connection)
            return Promise.resolve(connection);
        if (opening)
            return opening;
        opening = new Promise<IDBDatabase>((resolve, reject) => {
            let settled = false;
            const req = factory.open(database, options.databaseVersion??1), fail = (e: unknown) => {
                if (settled)
                    return;
                settled = true;
                reject(fault(e));
            };
            req.onupgradeneeded = () => {
                if (!req.result.objectStoreNames.contains(SAVE_STORE))
                    req.result.createObjectStore(SAVE_STORE);
            };
            req.onblocked = () => fail(new SaveFault('unavailable'));
            req.onerror = () => fail(req.error);
            req.onsuccess = () => {
                if (settled || closed) {
                    req.result.close();
                    if (!settled) {
                        settled = true;
                        reject(new SaveFault('unavailable'));
                    }
                    return;
                }
                settled = true;
                connection = req.result;
                connection.onversionchange = () => { connection?.close(); connection = undefined; };
                resolve(connection);
            };
        }).finally(() => { opening = undefined; });
        return opening!;
    }
    async function transaction<T>(mode: IDBTransactionMode, body: (store: IDBObjectStore, tx: IDBTransaction, set: (value: T) => void) => void): Promise<T> {
        try {
            const db = await open();
            return await new Promise<T>((resolve, reject) => {
                const tx = db.transaction(SAVE_STORE, mode);
                let value: T, error: unknown;
                tx.oncomplete = () => resolve(value);
                tx.onabort = tx.onerror = () => reject(fault(error ?? tx.error));
                try {
                    body(tx.objectStore(SAVE_STORE), tx, v => { value = v; });
                }
                catch (e) {
                    error = e;
                    // The failing body may already have aborted the native transaction.
                    try { tx.abort(); } catch { /* Existing abort event settles the original error. */ }
                }
                tx.addEventListener('error', () => { }, { once: true });
            });
        }
        catch (e) {
            throw fault(e);
        }
    }
    // Async request callbacks must abort on validation errors; don't let errors escape into the browser event loop.
    function guarded(tx: IDBTransaction, run: () => void) {
        try {
            run();
        }
        catch (e) {
            throwLater.set(tx, e);
            // Native IndexedDB throws InvalidStateError on a second abort. Preserve
            // the first failure before aborting and let onabort reject the promise.
            try { tx.abort(); } catch { /* Already aborted by the operation/browser. */ }
        }
    }
    const throwLater = new WeakMap<IDBTransaction, unknown>();
    // Verify the newly recorded generation inside the same transaction. On a mismatch,
    // guarded aborts the whole transaction, including all predecessor and archive writes.
    function putPrimary(store:IDBObjectStore, next:StoredCheckpoint, set:(r:StoredCheckpoint)=>void) {
        store.put(next,'primary');
        if (!options.v5Migration) {set(next);return}
        const read=store.get('primary');
        read.onsuccess=()=>guarded(store.transaction,()=>{
            const actual=checkedCheckpoint(read.result);
            if (actual.format!==next.format || actual.revision!==next.revision
                || actual.generation!==next.generation || actual.writer!==next.writer
                || actual.writtenAt!==next.writtenAt || actual.payload!==next.payload)
                throw new SaveFault('write');
            set(actual);
        });
    }
    async function records() {
        return transaction<{
            primary: unknown;
            previous: unknown;
            preserved: unknown;
            restart: unknown;
            migrationBackup:unknown;v2Backup:unknown;v3Backup:unknown;v4Backup:unknown;v5Backup:unknown;
        }>('readonly', (store, _tx, set) => { const a = store.get('primary'), b = store.get('previous'), c = store.get('preserved'), d = store.get('restart'),e=store.get(ELEPHANT_V1_BACKUP),f=store.get(LION_V2_BACKUP),g=store.get(GIRAFFE_V3_BACKUP),h=store.get(ZEBRA_V4_BACKUP),i=store.get(PARK_V5_BACKUP); i.onsuccess = () => set({ primary: a.result, previous: b.result, preserved: c.result, restart: d.result,migrationBackup:e.result,v2Backup:f.result,v3Backup:g.result,v4Backup:h.result,v5Backup:i.result }); });
    }
    async function mutate(run: (raw: unknown, previous: unknown, store: IDBObjectStore, tx: IDBTransaction, set: (x: StoredCheckpoint) => void, backup: unknown,migrationBackup:unknown,v2Backup:unknown,v3Backup:unknown,v4Backup:unknown,v5Backup:unknown) => void) {
        try {
            const db = await open();
            return await new Promise<StoredCheckpoint>((resolve, reject) => { const tx = db.transaction(SAVE_STORE, 'readwrite'), store = tx.objectStore(SAVE_STORE), a = store.get('primary'), b = store.get('previous'), c = store.get('restart'),d=store.get(ELEPHANT_V1_BACKUP),e=store.get(LION_V2_BACKUP),f=store.get(GIRAFFE_V3_BACKUP),g=store.get(ZEBRA_V4_BACKUP),h=store.get(PARK_V5_BACKUP); let result: StoredCheckpoint; tx.oncomplete = () => resolve(result); tx.onabort = tx.onerror = () => reject(fault(throwLater.get(tx) ?? tx.error)); h.onsuccess = () => guarded(tx, () => run(a.result, b.result, store, tx, v => { result = v; }, c.result,d.result,e.result,f.result,g.result,h.result)); });
        }
        catch (e) {
            throw fault(e);
        }
    }
    return {
        codec,
        async read() {
            const { primary, previous, preserved, restart,migrationBackup,v2Backup,v3Backup,v4Backup,v5Backup } = await records();
            if (primary === undefined && (previous !== undefined || preserved !== undefined || restart !== undefined||migrationBackup!==undefined||v2Backup!==undefined||v3Backup!==undefined||v4Backup!==undefined||v5Backup!==undefined))
                throw new SaveFault('unreadable');
            const value = primary === undefined ? null : checkedCheckpoint(primary);
            if(backupMissing(value,v3Backup,v4Backup,v5Backup))throw new SaveFault('unreadable');
            observedGeneration = generationOf(value);
            return value;
        },
        async commit(expected, payload, writer, writtenAt) {
            if (!codec.parse(payload).ok||(options.minimumSchema!==undefined&&JSON.parse(payload).schemaVersion!==options.minimumSchema))
                throw new SaveFault('unreadable');
            const next = await mutate((raw, _previous, store, _tx, set,_backup,migrationBackup,v2Backup,v3Backup,v4Backup,v5Backup) => {
                const old = raw === undefined ? null : checkedCheckpoint(raw), revision = old?.revision ?? 0;
                if (revision !== expected || generationOf(old) !== observedGeneration || revision === Number.MAX_SAFE_INTEGER)
                    throw new SaveFault('conflict');
                if (old?.format === 1)
                    throw new SaveFault('unreadable');
                const value = checkedCheckpoint({ format: 2, generation: old?.generation ?? crypto.randomUUID(), revision: revision + 1, writtenAt, writer, payload });
                if (old)
                    store.put(old, 'previous');
                if(options.preserveV1BeforeMigration&&old&&JSON.parse(old.payload).schemaVersion===1&&migrationBackup===undefined)store.put(old,ELEPHANT_V1_BACKUP);
                if(options.preserveV2BeforeMigration&&old&&JSON.parse(old.payload).schemaVersion===2&&v2Backup===undefined)store.put(old,LION_V2_BACKUP);
                preserveV3(old,value,store,v3Backup);
                preserveV4(old,value,store,v4Backup);
                preserveV5(old,value,store,v5Backup);
                putPrimary(store,value,set);
            });
            observedGeneration = generationOf(next);
            return next;
        },
        async inspectRecovery() {
            const raw = await records(), main = inspectCheckpoint(raw.primary), previous = inspectCheckpoint(raw.previous);
            quoted = undefined;
            let kind: RecoveryInspection['kind'] = 'none', source: StoredCheckpoint | null = null;
            if(main.record&&backupMissing(main.record,raw.v3Backup,raw.v4Backup,raw.v5Backup)){kind='blocked';}
            else if (main.record?.format === 1) {
                kind = 'migrate';
                source = main.record;
            }
            else if (main.record) {
                kind = 'none';
            }
            else if (main.problem === 'missing' && previous.problem === 'missing' && raw.preserved === undefined && raw.restart === undefined&&raw.migrationBackup===undefined&&raw.v2Backup===undefined&&raw.v3Backup===undefined&&raw.v4Backup===undefined&&raw.v5Backup===undefined) {
                kind = 'none';
            }
            else if (main.problem === 'unsupported-format' || main.problem === 'unsupported-schema') {
                kind = 'blocked';
            }
            else if (previous.record&&backupMissing(previous.record,raw.v3Backup,raw.v4Backup,raw.v5Backup)){kind='blocked';}
            else if (previous.record) {
                kind = 'restore';
                source = previous.record;
            }
            else
                kind = 'blocked';
            if (source) {
                try {
                    quoted = { id: crypto.randomUUID(), kind: kind as 'migrate' | 'restore', primary: rawSignature(raw.primary), previous: rawSignature(raw.previous), source };
                }
                catch {
                    kind = 'blocked';
                    source = null;
                }
            }
            return { kind, problem: main.problem, quote: quoted?.id ?? null, source: source ? summarize(source) : null, hasPreserved: raw.preserved !== undefined };
        },
        async transition(id, writer, writtenAt) {
            const quote = quoted;
            if (!quote || quote.id !== id)
                throw new SaveFault('conflict');
            quoted = undefined;
            const value = await mutate((raw, previous, store, _tx, set,_backup,migrationBackup,v2Backup,v3Backup,v4Backup,v5Backup) => {
                if (rawSignature(raw) !== quote.primary || rawSignature(previous) !== quote.previous)
                    throw new SaveFault('conflict');
                const current = inspectCheckpoint(raw);
                if (quote.kind === 'migrate' && current.record?.format !== 1 || quote.kind === 'restore' && (current.record || current.problem === 'unsupported-format' || current.problem === 'unsupported-schema'))
                    throw new SaveFault('conflict');
                const source = quote.kind === 'migrate' ? checkedCheckpoint(raw) : checkedCheckpoint(previous);
                const payload=options.minimumSchema!==undefined?codec.serialize(stateFromCheckpoint(source)):source.payload;
                const next = checkedCheckpoint({ format: 2, generation: crypto.randomUUID(), revision: source.revision === Number.MAX_SAFE_INTEGER ? 1 : source.revision + 1, writtenAt, writer, payload });
                if(options.preserveV1BeforeMigration&&JSON.parse(source.payload).schemaVersion===1&&migrationBackup===undefined)store.put(source,ELEPHANT_V1_BACKUP);
                if(options.preserveV2BeforeMigration&&JSON.parse(source.payload).schemaVersion===2&&v2Backup===undefined)store.put(source,LION_V2_BACKUP);
                preserveV3(source,next,store,v3Backup);
                preserveV4(source,next,store,v4Backup);
                preserveV5(source,next,store,v5Backup);
                store.put({ format: 1, reason: quote.kind, capturedAt: writtenAt, primary: raw, previous }, 'preserved');
                putPrimary(store,next,set);
            });
            observedGeneration = generationOf(value);
            return value;
        },
        async inspectRestart(kind) {
            restartQuote = undefined;
            const raw = await records(), current = inspectCheckpoint(raw.primary);
            if(current.record&&backupMissing(current.record,raw.v3Backup,raw.v4Backup,raw.v5Backup))return {kind:'blocked',quote:null,source:null,hasBackup:false};
            const backup = raw.restart as {
                format?: number;
                used?: boolean;
                primary?: unknown;
                previous?: unknown;
            } | undefined;
            const safeBackup = Boolean(backup && Object.getPrototypeOf(backup) === Object.prototype && Object.keys(backup).sort().join(',') === 'format,previous,primary,used' && backup.format === 1 && typeof backup.used === 'boolean' && inspectCheckpoint(backup.primary).record);
            if (!current.record || current.record.format !== 2 || (kind === 'undo-reset' && (!safeBackup || backup!.used)))
                return { kind: 'blocked', quote: null, source: null, hasBackup: safeBackup && !backup!.used };
            const source = kind === 'reset' ? current.record : checkedCheckpoint(backup!.primary);
            let payload = options.minimumSchema!==undefined?codec.serialize(stateFromCheckpoint(source)):source.payload;
            if (kind === 'reset') {
                const fresh = createInitialState(), old = stateFromCheckpoint(source);
                fresh.preferences = { ...old.preferences, speed: 1 };
                payload = encodeCheckpointState(codec.prepare?.(fresh)??fresh as State);
            }
            try {
                restartQuote = { id: crypto.randomUUID(), kind, primary: rawSignature(raw.primary), previous: rawSignature(raw.previous), backup: rawSignature(raw.restart), payload };
            }
            catch {
                return { kind: 'blocked', quote: null, source: null, hasBackup: safeBackup && !backup!.used };
            }
            return { kind, quote: restartQuote.id, source: summarize(source), hasBackup: safeBackup && !backup!.used };
        },
        async restart(id, writer, writtenAt) {
            const quote = restartQuote;
            if (!quote || quote.id !== id)
                throw new SaveFault('conflict');
            restartQuote = undefined;
            const value = await mutate((raw, previous, store, _tx, set, backup,migrationBackup,v2Backup,v3Backup,v4Backup,v5Backup) => {
                if (rawSignature(raw) !== quote.primary || rawSignature(previous) !== quote.previous || rawSignature(backup) !== quote.backup)
                    throw new SaveFault('conflict');
                const current = checkedCheckpoint(raw);
                if (current.format !== 2)
                    throw new SaveFault('conflict');
                const next = checkedCheckpoint({ format: 2, generation: crypto.randomUUID(), revision: 1, writtenAt, writer, payload: quote.payload });
                if(options.preserveV1BeforeMigration&&JSON.parse(current.payload).schemaVersion===1&&migrationBackup===undefined)store.put(current,ELEPHANT_V1_BACKUP);
                if(options.preserveV2BeforeMigration&&JSON.parse(current.payload).schemaVersion===2&&v2Backup===undefined)store.put(current,LION_V2_BACKUP);
                preserveV3(current,next,store,v3Backup);
                preserveV4(current,next,store,v4Backup);
                preserveV5(current,next,store,v5Backup);
                if (quote.kind === 'reset')
                    store.put({ format: 1, used: false, primary: raw, previous }, 'restart');
                else
                    store.put({ ...(backup as object), used: true }, 'restart');
                store.put(current, 'previous');
                putPrimary(store,next,set);
            });
            observedGeneration = generationOf(value);
            return value;
        },
        async exportPreserved() {
            const { preserved } = await records();
            if (preserved === undefined)
                throw new SaveFault('unreadable');
            const out = rawSignature(preserved);
            return JSON.stringify({ type: 'myzootwin-recovery-copy', encoding: 'bounded-tagged-data', data: JSON.parse(out) });
        },
        close() { closed = true; quoted = undefined; restartQuote = undefined; connection?.close(); connection = undefined; }
    };
}
