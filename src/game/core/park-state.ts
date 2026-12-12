/** Persist new park data beside the unchanged core. Never use a display name as a slot key. */
export const PARK_SLOTS = ['career', 'sandbox', 'challenge', 'explorer'] as const;
export type ParkSlot = typeof PARK_SLOTS[number];
export const PARCEL = { columns: 4, rows: 4, width: 24, height: 26 } as const;

export interface AnimalName { id:string; label:string }

export function validAnimalNames(values:unknown):values is AnimalName[] {
    if(!Array.isArray(values)||values.length>14)return false;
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
    names?:AnimalName[];
    slot: ParkSlot;
    parcels: number[];
    nextOperation: number;
}

export function initialPark(slot: ParkSlot): ParkState {
    return { slot, parcels: [0], nextOperation: 1 };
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

export function validPark(value: unknown): value is ParkState {
    if (!value || typeof value !== 'object' || Object.getPrototypeOf(value) !== Object.prototype) return false;
    const p = value as Partial<ParkState>;
    const keys=Object.keys(p).sort().join(',');
    return (keys==='nextOperation,parcels,slot'||keys==='names,nextOperation,parcels,slot'&&validAnimalNames(p.names))
        && isParkSlot(p.slot) && connectedParcels(p.parcels)
        && typeof p.nextOperation === 'number' && Number.isSafeInteger(p.nextOperation)
        && p.nextOperation >= 1 && p.nextOperation < Number.MAX_SAFE_INTEGER;
}
