import type { Exhibit } from '../park/wildlife.ts';
import type { Passport } from '../park/contracts.ts';
import type { Stamp } from '../park/journal.ts';
import type { Family as Lineage } from '../park/life.ts';
import type { Bond } from '../park/residents.ts';
import type { Fair } from '../park/rides.ts';
import type { Train } from '../park/train.ts';
import type { FareBook } from '../park/fares.ts';
import type { Roster } from '../park/roles.ts';
import type { Market } from '../park/market.ts';
import type { Flow } from '../park/guests.ts';
import type { Layout } from '../park/catalog.ts';
import type { ParkAccounts } from '../park/accounts.ts';

/** Persist new park data beside the unchanged core. Never use a display name as a slot key. */
export const PARK_SLOTS = ['career', 'sandbox', 'challenge', 'explorer'] as const;
export type ParkSlot = typeof PARK_SLOTS[number];
export const PARCEL = { columns: 4, rows: 4, width: 24, height: 26 } as const;

export interface AnimalName { id:string; label:string }

export function validAnimalNames(values:unknown):values is AnimalName[] {
    if(!Array.isArray(values)||values.length>14+64+28+10)return false;
    const ids=new Set<string>();
    for(const item of values){
        if(!item||typeof item!=='object'||Object.getPrototypeOf(item)!==Object.prototype
            ||Object.keys(item).sort().join(',')!=='id,label'||typeof item.id!=='string'
            ||ids.has(item.id)||typeof item.label!=='string'||item.label.length>48
            ||Array.from(item.label).length>24||item.label!==item.label.trim().normalize('NFC')
            ||!/^[\p{L}\p{N}][\p{L}\p{N}\p{M} .'’\-]*$/u.test(item.label))return false;
        ids.add(item.id);
    }
    return true;
}

export interface ParkState {
    fair?:Fair;
    train?:Train;
    fares?:FareBook;
    staff?:Roster;
    flow?:Flow;
    market?:Market;
    accounts?:ParkAccounts;
    layout?:Layout;
    deeds?:Deed[];
    names?:AnimalName[];
    bonds?:Bond[];
    family?:Lineage;
    journal?:Stamp[];
    passport?:Passport;
    wildlife?:Exhibit[];
    slot: ParkSlot;
    parcels: number[];
    nextOperation: number;
}

export const providedGrounds=(slot:ParkSlot)=>slot==='sandbox'||slot==='explorer';
export function initialPark(slot: ParkSlot): ParkState {
    const parcels=providedGrounds(slot)?Array.from({length:PARCEL.rows*PARCEL.columns},(_,i)=>i):[0];
    return { slot, parcels, nextOperation: 1 };
}

export function isParkSlot(value: unknown): value is ParkSlot {
    return typeof value === 'string' && PARK_SLOTS.some(slot => slot === value);
}

export function adjacentParcels(a: number, b: number): boolean {
    return Math.abs(a % PARCEL.columns - b % PARCEL.columns)
        + Math.abs(Math.floor(a / PARCEL.columns) - Math.floor(b / PARCEL.columns)) === 1;
}

/** Parcel indices are permanent. Connectivity is independent of purchase or serialization order. */
export function connectedParcels(ids: unknown): ids is number[] {
    const capacity = PARCEL.columns * PARCEL.rows;
    if (!Array.isArray(ids) || ids.length === 0 || ids.length > capacity || ids[0] !== 0) return false;
    const left = new Set<number>();
    for (const id of ids) {
        if (!Number.isSafeInteger(id) || id < 0 || id >= capacity || left.has(id)) return false;
        left.add(id);
    }
    left.delete(0);
    const queue = [0];
    for (const current of queue) {
        for (const candidate of left) {
            if (adjacentParcels(current, candidate)) {
                left.delete(candidate);
                queue.push(candidate);
            }
        }
    }
    return left.size === 0;
}

export interface Deed {parcel:number;command:number;operation:number;tick:number;cost:number}
export function deedPrice(i:number){
    return 40+10*(Math.floor(i/PARCEL.columns)+i%PARCEL.columns);
}

function validDeeds(plots:number[],value:unknown,next:number):value is Deed[]{
    if(!Array.isArray(value)||!value.length||value.length!==plots.length-1)return false;
    let command=0,tick=0,operation=0;
    const active=[0];
    for(const [index,deed]of value.entries()){
        if(!deed||typeof deed!=='object'||Object.getPrototypeOf(deed)!==Object.prototype||
           Object.keys(deed).sort().join(',')!=='command,cost,operation,parcel,tick'||
           deed.parcel!==plots[index+1]||deed.cost!==deedPrice(deed.parcel)||
           !Number.isSafeInteger(deed.command)||deed.command<=command||
           !Number.isSafeInteger(deed.operation)||deed.operation<=operation||deed.operation>=next||
           !Number.isSafeInteger(deed.tick)||deed.tick<tick||!active.some(id=>adjacentParcels(id,deed.parcel)))return false;
        command=deed.command;operation=deed.operation;tick=deed.tick;
        active.push(deed.parcel);
    }
    return true;
}

export function validPark(value: unknown): value is ParkState {
    if (!value || typeof value !== 'object' || Object.getPrototypeOf(value) !== Object.prototype) return false;
    const p = value as Partial<ParkState>;
    const keys=Object.keys(p);
    return keys.every(k=>['train','fair','fares','staff','accounts','flow','market','layout','deeds','names','bonds','family','journal','passport','wildlife','nextOperation','parcels','slot'].includes(k))
        && (!Object.hasOwn(p,'names')||validAnimalNames(p.names))
        && isParkSlot(p.slot) && connectedParcels(p.parcels)
        && typeof p.nextOperation === 'number' && Number.isSafeInteger(p.nextOperation)
        && p.nextOperation >= 1 && p.nextOperation < Number.MAX_SAFE_INTEGER
        && (providedGrounds(p.slot)?
            !Object.hasOwn(p,'deeds')&&p.parcels.length===PARCEL.rows*PARCEL.columns&&p.parcels.every((n,i)=>n===i):
            p.parcels.length===1?!Object.hasOwn(p,'deeds'):validDeeds(p.parcels,p.deeds,p.nextOperation));
}
