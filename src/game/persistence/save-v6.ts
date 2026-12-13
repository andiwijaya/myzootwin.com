import {startPark,fixedTrail} from '../park/explorer.ts';
import {validWildlife} from '../park/wildlife.ts';
import {validPassport} from '../park/contracts.ts';
import {validJournal} from '../park/journal.ts';
import {validFamily,lineage} from '../park/family.ts';
import {validBonds} from '../park/residents.ts';
import {validRides} from '../park/ride-validation.ts';
import {validTrain} from '../park/train.ts';
import {validRoster} from '../park/roles.ts';
import {validMarket} from '../park/market.ts';
import { validFlow } from '../park/guests.ts';
import { validLayout } from '../park/planner.ts';
import { validAccounts } from '../park/accounts.ts';
import { validDeedPayments } from '../park/land.ts';
import type { ZooSaveV1 } from '../core/state.ts';
import type { ZooSaveV5 } from '../core/zebra-state.ts';
import { initialPark, isParkSlot, validPark, type ParkSlot, type ParkState } from '../core/park-state.ts';
import { MAX_SAVE_CHARS, type SaveResult } from './save-v1.ts';
import { migrateToV5, validateSaveV5, serializeSaveV5, type SaveV5Result } from './save-v5.ts';
import type { CheckpointCodec } from './checkpoint.ts';

/**
 * The storage version is separate from the habitat simulation version. Simulations keep
 * the V5 discriminant for existing species commands. Only an exact V6 document may
 * introduce park state. An old V5 client cannot treat it as a writable V5 record.
 */
export interface ZooSaveV6 {
    schemaVersion: 6;
    zoo: ZooSaveV5;
    park: ParkState;
}
export type ParkRuntime = ZooSaveV5 & {park: ParkState};
export const MAX_PARK_CHARS = 500_000;
export const MAX_V6_CHARS = MAX_SAVE_CHARS + MAX_PARK_CHARS + 64;
type Failure = Extract<SaveResult, {ok:false}>;
type Result = {ok:true; value:ParkRuntime} | Failure;
const invalid = (path: string): Failure => ({ok:false, code:'invalid-state', path});
const unsupported = (): Failure => ({ok:false, code:'unsupported-schema', path:'$.schemaVersion'});
const large = (): Failure => ({ok:false, code:'too-large', path:'$'});
const malformed = (): Failure => ({ok:false, code:'invalid-json', path:'$'});
const plain = (v:unknown): v is Record<string,unknown> =>
    !!v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype;

export function validateSaveV6(value: unknown, slot: ParkSlot): Result {
    if (!plain(value) || value.schemaVersion !== 6) return unsupported();
    if (Object.keys(value).sort().join(',') !== 'park,schemaVersion,zoo') return invalid('$');
    if (!validPark(value.park)) return invalid('$.park');
    if (value.park.slot !== slot) return invalid('$.park.slot');
    const core = validateSaveV5(value.zoo);
    if (!core.ok) return core;
    if (!validDeedPayments(core.value,value.park)) return invalid('$.park.deeds');
    if (!validAccounts(core.value,value.park)) return invalid('$.park.accounts');
    // Only after checking the unextended V5 payload can slot-aware validators use its mode.
    const runtime={...core.value,park:value.park};
    if (!validLayout(runtime,value.park)||!fixedTrail(value.park)) return invalid('$.park.layout');
    if (!validWildlife(runtime,value.park)) return invalid('$.park.wildlife');
    if (!validMarket(runtime,value.park)) return invalid('$.park.market');
    if (!validRoster(runtime,value.park)) return invalid('$.park.staff');
    if (!validFlow(core.value,value.park)) return invalid('$.park.flow');
    if (!validRides(core.value,value.park)) return invalid('$.park.fair');
    if (!validTrain(runtime,value.park)) return invalid('$.park.train');
    if (!validFamily(core.value,value.park)) return invalid('$.park.family');
    if (!validBonds(core.value,value.park)) return invalid('$.park.bonds');
    if (!validJournal(core.value,value.park)) return invalid('$.park.journal');
    if (!validPassport(core.value,value.park)) return invalid('$.park.passport');
    const members=value.park.names?.length?lineage({...core.value,park:value.park}):[];
    if (value.park.names?.some(name => !members.some(animal => animal.id === name.id))) {
        return invalid('$.park.names');
    }
    if (JSON.stringify(core.value).length > MAX_SAVE_CHARS
        || JSON.stringify(value.park).length > MAX_PARK_CHARS) return large();
    return {ok:true,value:{...core.value,park:structuredClone(value.park)}};
}

/** Keep legacy readers strict. Only runtime commands can pass an already decoded park. */
export function validateParkRuntime(value: unknown): SaveV5Result {
    if (!plain(value) || !Object.hasOwn(value,'park')) return validateSaveV5(value);
    const {park, ...zoo} = value;
    if (!validPark(park)) return invalid('$.park');
    return validateSaveV6({schemaVersion:6, zoo, park}, park.slot);
}

export function migrateToV6(value: unknown, slot: ParkSlot = 'career'): Result {
    if (!isParkSlot(slot)) return invalid('$.park.slot');
    if (plain(value) && value.schemaVersion === 6) return validateSaveV6(value, slot);
    // Existing installations carry exactly one career. Do not import it into a separate mode.
    if (slot !== 'career') return unsupported();
    const legacy = migrateToV5(value);
    if (!legacy.ok) return legacy;
    return {ok:true,value:{...legacy.value,park:initialPark('career')}};
}

export function parkRuntime(value: ZooSaveV5): value is ParkRuntime {
    return Object.hasOwn(value, 'park');
}

export function serializeSaveV6(state: ZooSaveV5, slot: ParkSlot): string {
    if (!parkRuntime(state)) throw new RangeError('Missing park state');
    const {park, ...zoo} = state;
    const wire: ZooSaveV6 = {schemaVersion:6,zoo,park};
    const checked = validateSaveV6(wire, slot);
    if (!checked.ok) throw new RangeError('Invalid V6 save: ' + checked.path);
    const text = JSON.stringify(wire);
    if (text.length > MAX_V6_CHARS) throw new RangeError('V6 save too large');
    return text;
}

export function serializeParkRuntime(state: ZooSaveV5): string {
    return parkRuntime(state) ? serializeSaveV6(state,state.park.slot) : serializeSaveV5(state);
}

export function parkCodec(slot: ParkSlot): CheckpointCodec<ZooSaveV5> {
    if (!isParkSlot(slot)) throw new RangeError('Invalid park slot');
    return {
        parse(text: string): Result {
            if (typeof text !== 'string') return malformed();
            if (text.length > MAX_V6_CHARS) return large();
            try {
                const value: unknown = JSON.parse(text);
                if (plain(value) && value.schemaVersion !== 6 && text.length > MAX_SAVE_CHARS) return large();
                return migrateToV6(value,slot);
            } catch { return malformed(); }
        },
        serialize: state => serializeSaveV6(state,slot),
        prepare(state: ZooSaveV1): ParkRuntime {
            const old = migrateToV5(state);
            if (!old.ok) throw new RangeError(old.path);
            return {...old.value,park:startPark(slot)};
        }
    };
}
