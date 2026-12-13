import type {RuntimeState} from '../core/state.ts';
import type {ParkState} from '../core/park-state.ts';
import type {SpeciesId} from '../core/species.ts';
import {isWild,residentOf,type ResidentKind} from './regions.ts';
import {wildParents,type RangeActor} from './wildlife.ts';
import type {ParkRuntime} from '../persistence/save-v6.ts';
import type {Reason} from './planner.ts';
import {shape,safe} from './catalog.ts';
import {nurseryCare} from './nursery-path.ts';
import {profile} from './field-notes.ts';
import {cycles as life,age,partnerId,relatives,subjectId,type Sex,type Birth,type Stage} from './life.ts';

export const FAMILY_CAP=64,READY=65;
export interface Pair {
    command:number;operation:number;mother:string;father:string;nursery:number;
}
export interface Parent {
    id:string;name:string;species:ResidentKind;sex:Sex;home:string|null;born:number|null;welfare:number;
}
function founders(s:RuntimeState):Parent[]{
    return [...wildParents(s),...s.animals.map((a):Parent=>({id:a.id,species:a.speciesId,name:profile(a).name,
        sex:'sex'in a?a.sex:a.id==='macaw-1'?'female':'male',
        home:a.habitatId,born:null,welfare:a.welfare}))];
}
export function stage(a:Parent,tick:number):Stage{return a.born===null?'adult':age(a.species,tick-a.born)}
const place=(lot:number)=>'nursery-'+lot;
function partner(species:ResidentKind):Parent {
    return {id:partnerId(species),name:life[species].partner,species,sex:'male',home:'partner',born:null,welfare:100};
}
/** Heritage is replayed in immutable registration order. Never reassign a
 * child's sex, home or source species on camera moves or label changes. */
function child(r:Birth,kind:ResidentKind,ordinal:number,tick:number,lane:number):Parent {
    const spec=life[kind],girl=ordinal%2===0;
    return {id:subjectId(r),species:kind,name:(girl?spec.first:spec.second)+(ordinal>1?' '+(1+Math.floor(ordinal/2)):''),
        sex:girl?'female':'male',home:place(r.lot),born:r.born,welfare:nurseryCare(kind,tick-r.born!,lane).welfare};
}
function laneOf(rows:Birth[],r:Birth){
    return rows.find(b=>b.lot===r.lot)===r?0:1;
}
export function lineage(s:RuntimeState){
    const people=founders(s),totals=new Map<ResidentKind,number>();
    for(const r of s.park?.family??[]){
        const kind=people.find(a=>a.id===r.mother)!.species;
        const n=totals.get(kind)??0;
        if(r.born!==null)people.push(child(r,kind,n,s.tick,laneOf(s.park!.family!,r)));
        totals.set(kind,n+1);
    }
    return people;
}
const eligible=(p:Parent)=>!!p.home&&p.welfare>=READY;
type Problem='missing'|'incompatible'|'related'|'age'|'care'|'pending'|'space'|'quiet'|'limit';
function match(people:Parent[],prior:Birth[],p:ParkState,q:Pick<Pair,'mother'|'father'|'nursery'>,tick:number,historical=false):Problem|null{
    const plot=p.layout?.lots.find(l=>l.kind==='nursery'&&l.id===q.nursery);
    const mother=people.find(a=>a.id===q.mother);
    if(!plot||!mother)return 'missing';
    if(isWild(mother.species)&&p.wildlife?.some(r=>residentOf(r.kind,mother.id)&&tick<r.arrived))return 'missing';
    const species=mother.species;
    const father=q.father===partnerId(species)?partner(species):people.find(a=>a.id===q.father);
    if(!father)return 'missing';
    if(isWild(species)&&p.wildlife?.some(r=>residentOf(r.kind,father.id)&&tick<r.arrived))return 'missing';
    if(father.species!==species||father.sex!=='male'||mother.sex!=='female')return 'incompatible';
    if(relatives(mother.id,father.id,prior))return 'related';
    if(stage(mother,tick)!=='adult'||stage(father,tick)!=='adult')return 'age';
    if(!historical&&(!eligible(mother)||!eligible(father)))return 'care';
    if(prior.some(r=>r.mother===q.mother&&(r.born===null||tick-r.born<life[species].young)))return 'pending';
    if(prior.length>=FAMILY_CAP)return 'limit';
    const neighbours=prior.filter(r=>r.lot===q.nursery);
    if(neighbours.some(r=>people.find(a=>a.id===r.mother)?.species!==species))return 'quiet';
    if(neighbours.length>=life[species].room)return 'space';
    return null;
}
export function familyCheck(s:RuntimeState,q:Pick<Pair,'mother'|'father'|'nursery'>){
    return !s.park?'missing':match(lineage(s),s.park.family??[],s.park,q,s.tick);
}
export function prepareFamily(s:RuntimeState,q:Pair){
    const fail=(reason:Reason)=>({ok:false,reason} as const);
    if(!s.park||s.schemaVersion!==5||!shape(q,'command,father,mother,nursery,operation')||
        typeof q.mother!=='string'||typeof q.father!=='string'||!safe(q.nursery,1))return fail('invalid');
    if(q.command!==s.economy.nextCommand||q.operation!==s.park.nextOperation||
        !safe(q.command+1)||!safe(q.operation+1))return fail('stale');
    const issue=familyCheck(s,q);
    if(issue)return fail(issue==='missing'?'missing':issue==='limit'||issue==='space'?'limit':'locked');
    const state=structuredClone(s) as ParkRuntime;
    (state.park.family??=[]).push({command:q.command,operation:q.operation,lot:q.nursery,
        mother:q.mother,father:q.father,conceived:s.tick,born:null});
    state.park.nextOperation++;state.economy.nextCommand++;
    return {ok:true,state} as const;
}
export function stepFamily(s:RuntimeState){
    const rows=s.park?.family;
    if(!rows?.some(r=>r.born===null))return;
    const parents=lineage(s);
    for(const r of rows){
        if(r.born!==null)continue;
        const mother=parents.find(a=>a.id===r.mother)!;
        if(s.tick-r.conceived<life[mother.species].arrival||!eligible(mother))continue;
        if(r.father!==partnerId(mother.species)&&!eligible(parents.find(a=>a.id===r.father)!))continue;
        r.born=s.tick;
    }
}

export function validFamily(s:RuntimeState,p:ParkState){
    if(!Object.hasOwn(p,'family'))return true;
    const data=p.family;
    if(!Array.isArray(data)||!data.length||data.length>FAMILY_CAP)return false;
    let command=0,operation=0,tick=0;
    const people=founders({...s,park:p}),total=new Map<ResidentKind,number>(),prior:Birth[]=[];
    for(const r of data){
        if(!shape(r,'born,command,conceived,father,lot,mother,operation')||
            !safe(r.operation,operation+1,p.nextOperation-1)||!safe(r.command,command+1,s.economy.nextCommand-1)||
            !safe(r.conceived,tick,s.tick)||!safe(r.lot,1)||typeof r.mother!=='string'||typeof r.father!=='string'||
            match(people,prior,p,{...r,nursery:r.lot},r.conceived,true))return false;
        const kind=people.find(a=>a.id===r.mother)!.species;
        const n=total.get(kind)??0;
        if(r.born!==null){
            if(!safe(r.born,r.conceived+life[kind].arrival,s.tick))return false;
            people.push(child(r,kind,n,s.tick,laneOf(data,r)));
        }
        total.set(kind,n+1);
        prior.push(r);command=r.command;operation=r.operation;tick=r.conceived;
    }
    return true;
}


function allNests(s:RuntimeState){
    const p=s.park,records=p?.family;
    if(!records?.length)return [];
    const people=lineage(s);
    return records.flatMap(r=>{
        if(r.born===null)return [];
        const id=subjectId(r),a=people.find(a=>a.id===id)!;
        const {x,z,turn}=p!.layout!.lots.find(l=>l.id===r.lot)!;
        return [{id,lot:r.lot,sex:a.sex,kind:a.species,lane:laneOf(records,r),x,z,turn,ticks:s.tick-r.born}];
    });
}
export type Nest=ReturnType<typeof allNests>[number] & {kind:SpeciesId};
export function nests(s:RuntimeState){
    return allNests(s).filter((a):a is Nest=>!isWild(a.kind));
}
export const nurserySupply={food:1,water:1,play:false,greet:false};
export function wildNests(s:RuntimeState):RangeActor[]{
    return allNests(s).flatMap(a=>isWild(a.kind)?[{...a,kind:a.kind,male:a.sex==='male',supply:{...nurserySupply}}]:[]);
}
export function familyView(s:RuntimeState,mother:string,father:string,nursery:number){
    const members=lineage(s),p=s.park,records=p?.family??[];
    const names=new Map(p?.names?.map(r=>[r.id,r.label]));
    const person=(a:Parent)=>({...a,name:names.get(a.id)??a.name,stage:stage(a,s.tick)});
    const mothers=members.filter(a=>a.sex==='female'&&a.home).map(person);
    const m=mothers.find(a=>a.id===mother)??mothers[0];
    const fathers=m?[...members.filter(a=>a.sex==='male'&&a.species===m.species&&a.home),partner(m.species)].map(person):[];
    const f=fathers.find(a=>a.id===father)??fathers[0];
    const rooms=(p?.layout?.lots??[]).filter(l=>l.kind==='nursery').map(({x,z,id})=>{
        const used=records.filter(r=>r.lot===id);
        const host=members.find(a=>a.id===used[0]?.mother)??m;
        return {x,z,id,used:used.length,kind:host?.species,capacity:host?life[host.species].room:0};
    });
    const room=rooms.find(l=>l.id===nursery)??rooms.find(l=>l.used<l.capacity&&l.kind===m?.species)??rooms[0];
    const q={mother:m?.id??'',father:f?.id??'',nursery:room?.id??0};
    const issue=p?match(members,records,p,q,s.tick):'missing';
    const births=records.map(r=>{
        const a=members.find(a=>a.id===r.mother)!,b=members.find(a=>a.id===r.father)??partner(a.species);
        const child=members.find(a=>a.id===subjectId(r));
        const waiting=Math.max(0,Math.ceil((r.conceived+life[a.species].arrival-s.tick)/10));
        return {mother:person(a).name,father:person(b).name,ready:eligible(a)&&eligible(b),lot:r.lot,
            kind:a.species,waiting,child:child?person(child):null};
    });
    return {mothers,fathers,rooms,q,issue,births};
}
export type FamilyView=ReturnType<typeof familyView>;
