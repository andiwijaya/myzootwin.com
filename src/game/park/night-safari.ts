import {skyAt} from '../core/park-time.ts';
import {TICK_MS} from '../core/state.ts';
import type {Activity} from './field-notes.ts';
import type {Stamp} from './journal.ts';
import type {Portrait} from './profiles.ts';
import {residentOf,type Wild,type ResidentKind} from './regions.ts';

export const stops=3;
export const gap=80;
export const trail:readonly ResidentKind[]=[
    'tapir','sumatranTiger','hippo','panthera-leo','rusa','kangaroo','ray',
    'elephas-maximus','equus-quagga','giraffa-sp','seal','sunBear'
];
type Guest=Pick<Portrait,'id'|'species'|'action'|'home'|'stage'|'mother'|'welfare'>;

export function nightOf(tick:number){
    const sky=skyAt(tick*TICK_MS);
    return sky.phase==='night'?sky.day-Number(sky.minute<300):null;
}
export function awake(action:Activity){
    return !['rest','idle','seek-rest','seek-shade','perch'].includes(action);
}
export function quietWindow(entries:readonly Stamp[]|undefined,tick:number,kind:Wild){
    if(!entries?.length||!trail.includes(kind))return 0;
    const note=entries.findLast(e=>e.safari&&residentOf(kind,e.subject));
    if(!note||tick-note.tick>=gap||nightOf(tick)!==nightOf(note.tick))return 0;
    return gap-(tick-note.tick);
}
export function latestWalk(entries:readonly Stamp[]){
    const last=entries.findLast(e=>e.safari);
    if(!last)return [];
    const id=nightOf(last.tick);
    return entries.filter(e=>e.safari&&nightOf(e.tick)===id);
}
export function validWalk(entries:readonly Stamp[],members:Map<string,Portrait>,unlocked:boolean){
    const done=new Set<ResidentKind>();
    let prev=-gap,night:number|null=null;
    for(const entry of entries){
        if(!Object.hasOwn(entry,'safari'))continue;
        const period=nightOf(entry.tick),a=members.get(entry.subject);
        if(!unlocked||period===null||entry.safari!==true||entry.picture!==null||!a||a.born!==null||
            !awake(entry.action)||!trail.includes(a.species))return false;
        if(period!==night){done.clear();night=period}
        if(done.size>=stops||done.has(a.species)||entry.tick-prev<gap)return false;
        done.add(a.species);prev=entry.tick;
    }
    return true;
}
/** Follow the park clock through midnight. A different active animal can
 * take over a suggested stop, but each species counts at most once a night. */
export function itinerary<T extends Guest>(tick:number,entries:readonly Stamp[],residents:readonly T[],closed:Set<string>){
    const night=nightOf(tick);
    const notes=night===null?[]:entries.filter(e=>e.safari&&nightOf(e.tick)===night);
    const visited=notes.map(e=>residents.find(a=>a.id===e.subject)!);
    const done=new Set(visited.map(a=>a.species));
    const wait=notes.length?Math.max(0,notes.at(-1)!.tick+gap-tick):0;
    const ready=night!==null&&done.size<stops;
    const available=ready?residents.filter(a=>a.home&&a.stage==='adult'&&a.mother===null&&
        trail.includes(a.species)&&!done.has(a.species)&&!closed.has(a.species)&&
        awake(a.action)&&a.welfare>=60):[];
    available.sort((a,b)=>trail.indexOf(a.species)-trail.indexOf(b.species));
    return {night,visited,wait,available};
}
