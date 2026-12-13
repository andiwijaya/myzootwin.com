import {isWild} from './regions.ts';
import type {RuntimeState,Point} from '../core/state.ts';
import type {ParkState} from '../core/park-state.ts';
import {dimensions,footprint,front,tag,bridge,sameCell,type Lot} from './catalog.ts';
import {isRide,rides,type RideKind,type RideTotals} from './rides.ts';
import {careerLevel} from './progress.ts';
import type {Network} from './paths.ts';
import {commuting,PLATFORM} from './fares.ts';

export type Venue=Lot & {kind:RideKind};
export const venue=(l:Lot):l is Venue=>isRide(l.kind);
export function returnDoor(lot:Venue){
    if(!rides[lot.kind].through)return front(lot);
    return front({...lot,turn:(lot.turn+2)%4});
}
export function noise(lot:Venue,p:Point){
    const {width,depth}=dimensions(lot);
    const dx=Math.max(lot.x-p.x,p.x-(lot.x+width-1),0);
    const dz=Math.max(lot.z-p.z,p.z-(lot.z+depth-1),0);
    return dx*dx+dz*dz<=rides[lot.kind].noise**2;
}
export function rideCheck(s:RuntimeState,lots:Lot[],nav:Network){
    const sites=lots.filter(venue);
    if(!sites.length)return null;
    // Reserve the five original habitat plots even before their missions
    // start. Opening an animal area later cannot invalidate an older save.
    const quiet=[...s.world.habitats.flatMap(h=>h.cells),...lots.filter(l=>l.kind==='nursery'||isWild(l.kind)).flatMap(footprint)];
    const doors=new Set<string>();
    for(const lot of sites){
        if(careerLevel(s)<rides[lot.kind].level)return 'locked';
        const nearest={x:Math.max(0,lot.x),z:Math.max(0,lot.z)};
        if(noise(lot,nearest)||quiet.some(p=>noise(lot,p)))return 'noise';
        const exit=returnDoor(lot);
        if(!nav.parent.has(tag(exit))||bridge(nav.sites.get(tag(exit))?.kind??'dirt'))return 'returnPath';
        for(const door of new Set([tag(front(lot)),tag(exit)])){
            if(doors.has(door))return 'shared';
            doors.add(door);
        }
    }
    return null;
}
export function rideEdit(p:ParkState,taken:Lot[],after:Lot[]){
    for(const old of taken.filter(venue)){
        const lot=after.find(a=>a.id===old.id);
        if(lot&&sameCell(lot,old)&&lot.turn===old.turn)continue; // closing is safe, even in motion
        const row=p.fair?.units.find(u=>u.lot===old.id);
        if(row?.left||row?.returning||p.flow?.guests.some(v=>v.trip?.mode===old.kind&&v.trip.place===old.id&&
            (commuting(v)||v.lane>=PLATFORM)))return 'busy';
        if(!lot&&(row?.wear||row?.fault))return 'serviceDue';
    }
    return null;
}
/** Each venue has its own seat list, drive and maintenance record. When a
 * serviced unit leaves the park keep its revenue and costs in one row per type. */
export function syncFair(p:ParkState,lots:Lot[]){
    const sites=lots.filter(venue);
    if(!sites.length&&!p.fair)return;
    const fair:NonNullable<ParkState['fair']>=p.fair??={units:[],history:[]};
    const units=new Map(fair.units.map(u=>[u.lot,u]));
    const next=sites.map(l=>{
        const old=units.get(l.id);
        units.delete(l.id);
        return old??{lot:l.id,kind:l.kind,left:0,returning:0,waiting:0,fault:false,wear:0,starts:0,paid:0,repairs:0};
    });
    for(const u of units.values()){
        if(!u.paid&&!u.repairs)continue;
        let entry:RideTotals|undefined=fair.history.find(v=>v.kind===u.kind);
        if(!entry){entry={kind:u.kind,starts:0,paid:0,repairs:0};fair.history.push(entry)}
        entry.starts+=u.starts;entry.paid+=u.paid;entry.repairs+=u.repairs;
    }
    fair.units=next;
    if(!next.length&&!fair.history.length)delete p.fair;
}
