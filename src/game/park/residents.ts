import type {RuntimeState} from '../core/state.ts';
import type {ParkRuntime} from '../persistence/save-v6.ts';
import {validAnimalNames,type ParkState} from '../core/park-state.ts';
import type {Reason} from './planner.ts';
import {safe,shape} from './catalog.ts';
import {profile,fieldGuide,type Activity} from './field-notes.ts';

/** The subject, never the name or its current home, owns a bond.
 * Record only successful observations. Score is derived, never saved. */
export const INTERVAL=300;
export interface Encounter {tick:number;operation:number;command:number;action:Activity;welfare:number}
export interface Bond {id:string;visits:Encounter[]}
export interface ResidentCommand {
    resident:string;
    command:number;
    operation:number;
    action:'rename'|'observe';
    label:string;
}
const points=(v:Pick<Encounter,'action'|'welfare'>,like:Activity)=>
    5+(v.action===like?5:0)+(v.welfare>=70?2:0);
function relation(visits:Encounter[],favourite:Activity,tick:number){
    const value=Math.min(100,visits.reduce((n,v)=>n+points(v,favourite),0));
    const last=visits.at(-1);
    const remaining=last?Math.max(0,INTERVAL-(tick-last.tick)):0;
    return {value,remaining};
}

export function validBonds(s:RuntimeState,p:ParkState){
    if(!Object.hasOwn(p,'bonds'))return true;
    const bonds=p.bonds;
    if(!Array.isArray(bonds)||!bonds.length||bonds.length>s.animals.length)return false;
    const ids=new Set<string>(),seen:Encounter[]=[];
    for(const bond of bonds){
        if(!shape(bond,'id,visits')||ids.has(bond.id)||!Array.isArray(bond.visits)||
            !bond.visits.length||bond.visits.length>20)return false;
        const a=s.animals.find(a=>a.id===bond.id);
        if(!a)return false;
        const {favourite}=profile(a);
        ids.add(bond.id);
        let tick=-INTERVAL,operation=0,score=0;
        for(const v of bond.visits){
            if(score>=100||!shape(v,'action,command,operation,tick,welfare')||
                !safe(v.tick,tick+INTERVAL,s.tick)||!safe(v.welfare,0,100)||
                !fieldGuide[a.speciesId].actions.includes(v.action)||
                !safe(v.operation,operation+1,p.nextOperation-1)||
                !safe(v.command,1,s.economy.nextCommand-1))return false;
            tick=v.tick;operation=v.operation;score+=points(v,favourite);
            seen.push(v);
        }
    }
    seen.sort((a,b)=>a.operation-b.operation);
    return seen.every((v,i)=>!i||v.command>seen[i-1].command&&v.tick>=seen[i-1].tick&&v.operation>seen[i-1].operation);
}

/** Only add a display alias to projections. Rig, welfare and ancestry
 * code rely on the original discriminants in the core snapshots. */
export function careLabels<T extends {residents:{id:string}[]}>(s:RuntimeState,view:T){
    const labels=s.park?.names;
    if(!labels?.length)return view;
    return {...view,residents:view.residents.map(a=>{
        const label=labels.find(n=>n.id===a.id)?.label;
        return label?{...a,nickname:label}:a;
    })} as T;
}

export function residentView(s:RuntimeState){
    const p=s.park;
    return s.animals.map(a=>{
        const {name,favourite,trait,kind}=profile(a);
        const label=p?.names?.find(n=>n.id===a.id)?.label??'';
        const history=p?.bonds?.find(b=>b.id===a.id)?.visits??[];
        const action=a.currentBehavior,welfare=Math.round(a.welfare);
        const {value,remaining}=relation(history,favourite,s.tick);
        const gain=a.habitatId&&!remaining?Math.min(100-value,points({action,welfare},favourite)):0;
        return {id:a.id,species:a.speciesId,home:a.habitatId,kind:[...kind],name,label,trait:[...trait],favourite,
            action,welfare,value,gain,remaining,visits:history.length};
    });
}
export type ResidentView=ReturnType<typeof residentView>[number];

export function prepareResident(s:RuntimeState,q:ResidentCommand){
    const fail=(reason:Reason)=>({ok:false,reason} as const);
    if(!s.park||s.schemaVersion!==5||!shape(q,'action,command,label,operation,resident')||
        typeof q.resident!=='string'||typeof q.label!=='string'||
        !['rename','observe'].includes(q.action))return fail('invalid');
    if(q.command!==s.economy.nextCommand||q.operation!==s.park.nextOperation||
        !safe(q.command+1)||!safe(q.operation+1))return fail('stale');
    const a=residentView(s).find(row=>row.id===q.resident);
    if(!a)return fail('missing');
    const state=structuredClone(s) as ParkRuntime;
    const p=state.park;
    if(q.action==='rename'){
        if(a.label===q.label)return fail('unchanged');
        const names=(p.names??[]).filter(n=>n.id!==a.id);
        if(q.label)names.push({id:a.id,label:q.label});
        if(!validAnimalNames(names))return fail('invalid');
        if(names.length)p.names=names;
        else delete p.names;
    }else{
        if(q.label!=='')return fail('invalid');
        if(!a.home)return fail('missing');
        if(a.value>=100)return fail('limit');
        if(a.remaining)return fail('locked');
        const bonds=p.bonds??=[];
        let bond=bonds.find(b=>b.id===a.id);
        if(!bond){bond={id:a.id,visits:[]};bonds.push(bond)}
        bond.visits.push({tick:s.tick,command:q.command,operation:q.operation,action:a.action,welfare:a.welfare});
    }
    state.economy.nextCommand++;p.nextOperation++;
    return {ok:true,state} as const;
}
