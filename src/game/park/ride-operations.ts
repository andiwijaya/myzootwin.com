import type {RuntimeState} from '../core/state.ts';
import type {ParkRuntime} from '../persistence/save-v6.ts';
import {front,shape,safe} from './catalog.ts';
import {expense,income,rides,type Unit} from './rides.ts';
import {matches,rideGate} from './ride-service.ts';
import {returnDoor,venue} from './ride-layout.ts';
import {budgetFloor,worker} from './roles.ts';
import {transfer} from './accounts.ts';
import {landReserve,parcelAt} from './land.ts';
import type {Reason} from './planner.ts';

export interface RideCommand {
    ride:number;command:number;operation:number;action:'fault'|'repair';cycle:number;
}
export function serviceRide(s:RuntimeState,u:Unit,manual:boolean){
    if(u.left||u.returning||!u.wear)return false;
    const cost=rides[u.kind].service;
    const roster=s.park!.staff;
    if(s.currency-cost<(roster?budgetFloor(s,roster):landReserve(s)))return false;
    if(!transfer(s,'ridecost',cost,u.lot,manual))return false;
    u.fault=false;u.wear=u.waiting=0;u.repairs++;return true;
}
export function prepareRide(s:RuntimeState,q:RideCommand){
    const fail=(reason:Reason)=>({ok:false as const,reason});
    if(s.schemaVersion!==5||!s.park||!shape(q,'action,command,cycle,operation,ride')||
        !safe(q.ride,1)||!safe(q.cycle)||!['repair','fault'].includes(q.action))return fail('invalid');
    if(s.park.nextOperation!==q.operation||s.economy.nextCommand!==q.command||
        !safe(q.operation+1)||!safe(q.command+1))return fail('stale');
    const state=structuredClone(s) as ParkRuntime;
    const u=state.park.fair?.units.find(r=>r.lot===q.ride);
    if(!u)return fail('missing');
    if(q.cycle!==u.starts)return fail('stale');
    if(q.action==='fault'){
        if(!u.left||u.fault)return fail('unchanged');
        u.fault=true;
    }else{
        if(u.left||u.returning)return fail('busy');
        if(!u.wear)return fail('unchanged');
        if(!serviceRide(state,u,true))return fail('funds');
    }
    state.economy.nextCommand++;state.park.nextOperation++;
    return {ok:true as const,state};
}

export function driveView(s:RuntimeState,id:number){
    const p=s.park,u=p?.fair?.units.find(r=>r.lot===id);
    const l=p?.layout?.lots.find(a=>a.id===id);
    if(!u||!p||!l||!venue(l))return null;
    const group=p.flow?.guests.filter(v=>matches(v,u))??[];
    const tech=p.staff&&worker(p.staff,'mechanic'),door=front(l);
    return {
        ...u,command:s.economy.nextCommand,operation:p.nextOperation,closed:!!l.closed,
        door,exit:returnDoor(l),running:rideGate(s,u),earnings:income(u),spent:expense(u),
        active:!!(tech?.active&&(tech.zone===-1||tech.zone===parcelAt(door))),
        line:group.filter(v=>v.phase==='platform').length,
        walk:group.filter(v=>v.phase==='transfer').length,
        onboard:group.filter(v=>v.phase==='aboard').map(v=>({id:v.serial,seat:v.trip!.seat}))
    };
}
export type RideView=ReturnType<typeof driveView>;
export function animationFrame(s:RuntimeState){
    if(!s.park?.fair?.units.length)return [];
    const lots=new Map(s.park.layout!.lots.filter(venue).map(l=>[l.id,l]));
    return s.park.fair.units.flatMap(u=>{
        const l=lots.get(u.lot);
        return l?[{...u,...l}]:[];
    });
}
export type RideFrame=ReturnType<typeof animationFrame>;
