import {itinerary,latestWalk,validWalk,stops} from './night-safari.ts';
import {careerLevel,TOP} from './progress.ts';
import {animals,isWild,residentOf} from './regions.ts';
import type {RuntimeState} from '../core/state.ts';
import type {ParkState} from '../core/park-state.ts';
import type {ParkRuntime} from '../persistence/save-v6.ts';
import type {Reason} from './planner.ts';
import {safe,shape} from './catalog.ts';
import {profiles,type Portrait} from './profiles.ts';
import {fieldGuide,type Activity} from './field-notes.ts';

/** Binary images live in a separate local album. Keeping the first shot of
 * each of three activities makes a completed camera goal independent of
 * storage limits and of the player removing an image afterwards. */
export interface Stamp {
    command:number;operation:number;tick:number;
    subject:string;action:Activity;picture:string|null;safari?:true;
}
const stampKeys=(e:unknown)=>shape(e,'action,command,operation,picture,subject,tick')||
    shape(e,'action,command,operation,picture,safari,subject,tick')&&(e as Stamp).safari===true;
export const RECENT=36;
export const validToken=(id:unknown):id is string=>typeof id==='string'&&/^[a-f0-9]{32}$/.test(id);
export function proof(entries:readonly Stamp[]){
    const seen=new Map<Activity,Stamp>();
    for(const e of entries){
        if(e.picture&&!seen.has(e.action))seen.set(e.action,e);
        if(seen.size>=3)break;
    }
    return [...seen.values()];
}
export function regions(entries:readonly Stamp[],members:Map<string,Portrait>){
    const places=new Map<string,Stamp>();
    for(const entry of entries){
        if(!entry.picture)continue;
        const a=members.get(entry.subject);
        if(!a)continue;
        // Offspring retain the same animal group as their original habitat.
        const group=isWild(a.species)?animals[a.species].zone:a.species;
        if(!places.has(group))places.set(group,entry);
        if(places.size===3)break;
    }
    return [...places.values()];
}
function keep(entries:Stamp[],members:Map<string,Portrait>){
    const permanent=new Set([...proof(entries),...regions(entries,members),...latestWalk(entries)]);
    const found=new Set<string>();
    return entries.filter((e,i)=>{
        const kind=members.get(e.subject)!.species;
        if(!found.has(kind)){found.add(kind);return true}
        return permanent.has(e)||i>=entries.length-RECENT;
    });
}
export function validJournal(s:RuntimeState,p:ParkState){
    if(!Object.hasOwn(p,'journal'))return true;
    const list=p.journal;
    if(!Array.isArray(list)||!list.length||list.length>RECENT+6+stops+Object.keys(fieldGuide).length)return false;
    const members=new Map(profiles({...s,park:p}).map(a=>[a.id,a]));
    const shots=new Set<string>();
    let tick=-1,command=0,operation=0;
    for(const e of list){
        if(!stampKeys(e)||
            !safe(e.command,command+1,s.economy.nextCommand-1)||!safe(e.operation,operation+1,p.nextOperation-1)||
            !safe(e.tick,tick+1,s.tick)||typeof e.subject!=='string')return false;
        const a=members.get(e.subject);
        if(!a||e.tick<(a.born??p.wildlife?.find(w=>residentOf(w.kind,a.id))?.arrived??0)||!fieldGuide[a.species].actions.includes(e.action))return false;
        if(e.picture!==null){
            if(!validToken(e.picture)||shots.has(e.picture))return false;
            shots.add(e.picture);
        }
        tick=e.tick;command=e.command;operation=e.operation;
    }
    if(!validWalk(list,members,careerLevel({...s,park:p})>=TOP))return false;
    if(keep(list,members).length!==list.length)return false;
    const all=[...list,...(p.bonds??[]).flatMap(b=>b.visits),
        ...(p.family??[]).map(r=>({command:r.command,operation:r.operation,tick:r.conceived}))];
    all.sort((a,b)=>a.operation-b.operation);
    return all.every((v,i)=>i===0||v.operation>all[i-1].operation&&v.command>all[i-1].command&&v.tick>=all[i-1].tick);
}
export function prepareStamp(s:RuntimeState,q:Stamp){
    const fail=(reason:Reason)=>({ok:false,reason} as const);
    if(!s.park||s.schemaVersion!==5||!stampKeys(q)||
        (q.picture!==null&&!validToken(q.picture)))return fail('invalid');
    if(q.command!==s.economy.nextCommand||q.operation!==s.park.nextOperation||q.tick!==s.tick||
        !safe(q.command+1)||!safe(q.operation+1))return fail('stale');
    const members=new Map(profiles(s).map(a=>[a.id,a]));
    const a=members.get(q.subject),list=s.park.journal??[];
    if(!a?.home)return fail('missing');
    if(q.action!==a.action)return fail('stale');
    if(q.tick===list.at(-1)?.tick||q.picture&&list.some(e=>e.picture===q.picture))return fail('unchanged');
    if(q.safari){
        if(q.picture||careerLevel(s)<TOP)return fail('locked');
        const closed=new Set<string>(s.park.layout?.lots.filter(l=>l.closed).map(l=>l.kind));
        const route=itinerary(s.tick,list,[...members.values()],closed);
        if(route.wait||!route.available.some(v=>v.id===q.subject))return fail('locked');
    }
    const state=structuredClone(s) as ParkRuntime;
    state.park.journal=keep([...(state.park.journal??[]),{...q}],members);
    state.economy.nextCommand++;state.park.nextOperation++;
    return {ok:true,state} as const;
}

export function journalView(s:RuntimeState){
    const p=s.park,entries=p?.journal??[];
    return {gilt:p?.passport?.awards.some(a=>a.key==='photo')??false,
        sunset:p?.passport?.awards.some(a=>a.key==='atlas')??false,
        tick:s.tick,slot:p?.slot??'career',version:p?.nextOperation??0,
        album:entries.find(e=>e.picture)?.picture??null,entries:entries.map(e=>({...e}))};
}
export type JournalView=ReturnType<typeof journalView>;

/** Hold on to a suggested subject only while the activity is still live. */
export function moment<T extends {home:string|null;action:Activity;id:string;favourite:Activity}>(all:T[],last?:{id:string;action:Activity}){
    const active=all.filter(a=>a.home&&!a.action.startsWith('seek-')&&a.action!=='idle');
    const retained=active.find(a=>a.id===last?.id&&a.action===last.action);
    return retained??active.find(a=>a.action===a.favourite)??
        active.find(a=>a.action!=='wander')??active[0]??null;
}
