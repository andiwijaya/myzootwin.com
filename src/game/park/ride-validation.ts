import type {ParkState} from '../core/park-state.ts';
import type {ZooSaveV5} from '../core/zebra-state.ts';
import {funds} from './accounts.ts';
import {front,LOT_LIMIT,safe,sameCell,shape} from './catalog.ts';
import {commuting,PLATFORM,validFares} from './fares.ts';
import {venue,returnDoor} from './ride-layout.ts';
import {BOARDING_WINDOW,SERVICE_INTERVAL,RETURN_TICKS,expense,income,isRide,rideKinds,rides,type RideKind,type RideTotals} from './rides.ts';
import {TARIFF} from './train.ts';

/** Ledgers are shared by all transport. Validate the combined receipts
 * before any service checks try to dereference them. */
export function validRides(s:ZooSaveV5,p:ParkState){
    const f=p.fair,guests=p.flow?.guests??[],entered=p.flow?.entered??0;
    let count=p.train?.paid??0,revenue=count*TARIFF,cost=0;
    if(!safe(count,0,entered))return false;
    const installed=p.layout?.lots.filter(venue)??[];
    if(!f)return !Object.hasOwn(p,'fair')&&!installed.length&&!funds(p).ridecost&&
        !guests.some(v=>isRide(v.trip?.mode))&&validFares(s,p,count,revenue)&&!p.fares?.receipts.some(r=>isRide(r.mode));
    if(!shape(f,'history,units')||!Array.isArray(f.units)||f.units.length!==installed.length||f.units.length>LOT_LIMIT||
        !Array.isArray(f.history)||f.history.length>rideKinds.length||!f.history.length&&!f.units.length)return false;
    const archived=new Set<RideKind>(),proof=new Map<RideKind,number>();
    function include(row:RideTotals){
        if(!isRide(row.kind)||!safe(row.starts,0,entered)||!safe(row.paid,row.starts,row.starts*rides[row.kind].seats)||
            !safe(row.repairs,0,row.starts))return false;
        count+=row.paid;revenue+=income(row);cost+=expense(row);
        proof.set(row.kind,(proof.get(row.kind)??0)+row.paid);
        return true;
    }
    for(const a of f.history){
        if(!shape(a,'kind,paid,repairs,starts')||!a.paid||archived.has(a.kind)||!include(a)||
            a.starts>a.repairs*SERVICE_INTERVAL)return false;
        archived.add(a.kind);
    }
    for(const [i,u] of f.units.entries()){
        const l=installed[i];
        if(!shape(u,'fault,kind,left,lot,paid,repairs,returning,starts,waiting,wear')||u.lot!==l.id||u.kind!==l.kind||
            !include(u)||!safe(u.left,0,rides[u.kind].duration)||!safe(u.waiting,0,BOARDING_WINDOW-1)||
            !safe(u.wear,0,Math.min(SERVICE_INTERVAL,u.starts))||typeof u.fault!=='boolean'||
            u.starts-u.wear>u.repairs*SERVICE_INTERVAL||u.repairs>u.starts-u.wear||
            !safe(u.returning,0,RETURN_TICKS)||u.returning&&(!u.wear||u.left||u.waiting)||
            u.fault&&!u.wear||!u.left&&u.wear===SERVICE_INTERVAL&&!u.fault||u.left&&(!u.wear||u.waiting))return false;
    }
    if(cost!==funds(p).ridecost||!validFares(s,p,count,revenue))return false;
    if((p.fares?.receipts.filter(r=>r.mode==='train').length??0)>(p.train?.paid??0))return false;
    const held=new Set<string>(),moving=new Set<number>(),unitCounts=new Map<number,number>();
    const records=new Map(f.units.map((u,i)=>[u.lot,{u,l:installed[i]}]));
    for(const r of p.fares?.receipts??[]){
        if(!isRide(r.mode))continue;
        const n=proof.get(r.mode)??0;
        if(n<1||!safe(r.place,1,(p.layout?.next??0)-1))return false;
        proof.set(r.mode,n-1);
        const unit=records.get(r.place)?.u;
        if(unit){
            const seen=(unitCounts.get(r.place)??0)+1;
            if(unit.kind!==r.mode||seen>unit.paid&&!archived.has(r.mode))return false;
            unitCounts.set(r.place,seen);
        }else if(!archived.has(r.mode))return false;
    }
    for(const v of guests){
        const a=v.trip;
        if(!a||!isRide(a.mode)||!commuting(v)&&v.lane<PLATFORM)continue;
        const live=records.get(a.place);
        if(!live||a.mode!==live.u.kind||a.slot>=rides[a.mode].seats)return false;
        const {u,l}=live;
        if(v.phase!=='transfer'&&!sameCell(v.at,v.phase==='alight'||v.phase==='home'?returnDoor(l):front(l)))return false;
        if(!a.number||v.phase==='aboard'){
            const slot=u.lot+(a.number?'/seat/'+a.seat:'/line/'+a.slot);
            if(held.has(slot))return false;
            held.add(slot);
        }
        if(v.phase==='aboard'){
            const order=p.fares?.receipts.find(r=>r.number===a.number);
            if(!order||!u.left||order.tick+rides[a.mode].duration!==s.tick+u.left)return false;
            moving.add(u.lot);
        }
    }
    return f.units.every(u=>moving.has(u.lot)===!!u.left);
}
