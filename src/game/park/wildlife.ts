import {animals,companionId,companions,hasPair,habitatId,isWild,regions,wildlife,wildlifeId,type Wild} from './regions.ts';
import type {ParkState} from '../core/park-state.ts';
import type {RuntimeState} from '../core/state.ts';
import type {ZooSaveV5} from '../core/zebra-state.ts';
import {path,type Resources} from './zone-route.ts';
import {safe,shape,type Lot} from './catalog.ts';
import {careerLevel} from './progress.ts';

export const CAPACITY=8;
export const resources=['food','water'] as const;
export type Resource=typeof resources[number];
export const costs={food:5,water:3};
export interface Stock {
    last:number;used:number;remaining:number;manual:number;staff:number;aid:number;
}
export interface Exhibit {
    kind:Wild;lot:number;arrived:number;ticks:number;
    food:Stock;water:Stock;toy:number;contact:number;
}
export interface RangeActor {
    id:string;kind:Wild;lot:number;x:number;z:number;turn:number;ticks:number;lane:number;
    supply:Resources;male?:boolean;
}
export const stocked=():Stock=>({last:0,used:0,remaining:CAPACITY,manual:0,staff:0,aid:0});
export function syncWildlife(p:ParkState,tick:number){
    const lots=p.layout?.lots??[];
    for(const row of p.wildlife??[])row.lot=lots.find(l=>l.kind===row.kind)?.id??0;
    for(const {kind,id} of lots){
        if(!isWild(kind)||p.wildlife?.some(u=>u.kind===kind))continue;
        (p.wildlife??=[]).push({kind,lot:id,arrived:tick,ticks:0,food:stocked(),water:stocked(),toy:-1,contact:-1});
    }
}
export function wildLocked(s:RuntimeState,l:Lot){
    return isWild(l.kind)&&careerLevel(s)<regions[animals[l.kind].zone].level;
}
export function wildLimits(lots:Lot[]){
    const entries=lots.filter(l=>isWild(l.kind));
    return entries.length!==new Set(entries.map(l=>l.kind)).size;
}
function enriched(row:Exhibit){
    return row.toy>=0&&row.ticks-row.toy<animals[row.kind].ticks*4;
}
export function supply(row:Exhibit,closed=false):Resources{
    const section=animals[row.kind].ticks,span=section*4;
    // A greeting is an invitation for just one complete encounter at
    // the next activity stop. Rest and feeding always take precedence.
    const first=Math.ceil(section*1.09);
    const lap=Math.max(0,Math.ceil((row.contact-first)/span));
    const start=lap*span+section;
    const greet=row.contact>=0&&!closed&&row.ticks>=start&&row.ticks<start+section&&
        row.water.remaining>0&&row.food.remaining>0&&welfare(row).welfare>=80;
    return {food:row.food.remaining,water:row.water.remaining,play:enriched(row),greet};
}
function servingPeriod(k:Wild){return animals[k].ticks*(hasPair(k)?2:4)}
function moment(kind:Wild,k:Resource){
    const period=animals[kind].ticks;
    return (k==='food'||hasPair(kind)?0:period*2)+Math.ceil(period*.41);
}
/** One debit just after feeding or drinking. Empty bowls cannot sustain
 * welfare. No clocks or resources advance for animals in reserve. */
export function stepWildlife(s:RuntimeState){
    for(const row of s.park?.wildlife??[]){
        if(!row.lot)continue;
        const t=++row.ticks,span=servingPeriod(row.kind);
        for(const k of resources){
            const v=row[k];
            if(t%span!==moment(row.kind,k)||!v.remaining)continue;
            v.remaining--;v.used++;v.last=t;
            if(s.park?.slot==='explorer'){
                // The park team takes care of this trail. One replenishment per serving.
                v.remaining++;v.aid++;
            }
        }
    }
}
export function welfare(row:Exhibit){
    const span=animals[row.kind].ticks*4;
    const score=(k:Resource)=>Math.max(0,100-Math.floor(21*(row.ticks-row[k].last)/span)-(row[k].remaining?0:10));
    const food=score('food'),water=score('water'),play=enriched(row);
    const rest=100-Math.floor(21*((row.ticks+span*.12)%span)/span);
    return {food,water,rest,welfare:Math.min(100,Math.round(.4*food+.4*water+.2*rest+(play?6:0)))};
}
export function wildParents(s:RuntimeState){
    return (s.park?.wildlife??[]).flatMap(row=>{
        const {kind}=row,name=companions[kind];
        const shared={species:kind,home:row.lot?habitatId(kind):null,born:null,welfare:welfare(row).welfare};
        const founder={...shared,id:wildlifeId(kind),name:animals[kind].name,sex:'female' as const};
        return name?[founder,{...shared,id:companionId(kind),name,sex:'male' as const}]:[founder];
    });
}
export function wildPortraits(s:RuntimeState){
    return wildParents(s).map(a=>{
        const k=a.species,spec=animals[k],row=s.park!.wildlife!.find(r=>r.kind===k)!;
        const male=a.sex==='male';
        const closed=s.park?.layout?.lots.find(l=>l.id===row.lot)?.closed;
        const action=path(k,row.ticks,supply(row,closed),1,male?-2:-1).action;
        const display=male&&k==='paradise';
        return {...a,action,kind:spec.kind,
            trait:display?['Penari kanopi','Canopy dancer'] as const:spec.trait,
            favourite:display?'display' as const:spec.gesture,stage:'adult' as const,mother:null,father:null};
    });
}
export function exhibits(s:RuntimeState):RangeActor[]{
    const p=s.park;
    if(!p?.wildlife)return [];
    return p.wildlife.flatMap(row=>{
        if(!row.lot)return [];
        const {x,z,turn,closed}=p.layout!.lots.find(l=>l.id===row.lot)!;
        const actor={id:wildlifeId(row.kind),kind:row.kind,lot:row.lot,x,z,turn,ticks:row.ticks,
            lane:-1,supply:supply(row,closed)};
        return hasPair(row.kind)?[actor,{...actor,id:companionId(row.kind),lane:-2,male:true}]:[actor];
    });
}

function validSupply(row:Exhibit,k:Resource){
    const e=row[k],start=moment(row.kind,k),span=servingPeriod(row.kind);
    if(!shape(e,'aid,last,manual,remaining,staff,used')||
        !safe(e.remaining,0,CAPACITY)||!safe(e.last,0,row.ticks)||
        !safe(e.used,0,Math.floor((e.last-start)/span)+1)||
        !safe(e.manual,0,e.used)||!safe(e.staff,0,e.used)||!safe(e.aid,0,e.used))return false;
    return (e.used?e.last%span===start:e.last===0)&&
        e.remaining===CAPACITY+e.manual+e.staff+e.aid-e.used;
}
export function validWildlife(s:ZooSaveV5,p:ParkState){
    const lots=p.layout?.lots??[],built=lots.filter(l=>isWild(l.kind));
    if(!Object.hasOwn(p,'wildlife'))return !built.length;
    const list=p.wildlife;
    if(!Array.isArray(list)||!list.length||list.length>wildlife.length||wildLimits(lots))return false;
    const seen=new Set<Wild>();
    let joined=0;
    for(const row of list){
        if(!shape(row,'arrived,contact,food,kind,lot,ticks,toy,water')||!isWild(row.kind)||seen.has(row.kind)||
            !safe(row.arrived,joined,s.tick)||!safe(row.ticks,0,s.tick-row.arrived)||
            !safe(row.toy,-1,row.ticks)||!safe(row.contact,-1,row.ticks)||
            !p.layout||careerLevel(s)<regions[animals[row.kind].zone].level||
            row.lot!==(built.find(l=>l.kind===row.kind)?.id??0)||
            (row.contact>=0&&animals[row.kind].zone!=='petting')||
            !resources.every(k=>validSupply(row,k)))return false;
        if(p.slot==='explorer'&&(row.arrived!==0||row.ticks!==s.tick||row.toy!==-1||row.contact!==-1||
            !resources.every(k=>row[k].aid===row[k].used&&row[k].remaining===CAPACITY)))return false;
        seen.add(row.kind);joined=row.arrived;
    }
    return built.every(l=>isWild(l.kind)&&seen.has(l.kind));
}
