import type {RuntimeState} from '../core/state.ts';
import type {ParkGuest} from './guests.ts';
import {front,sameCell,type Lot} from './catalog.ts';
import {type Network} from './paths.ts';
import {type Book,changeBay,goTo,TOUR_LIMIT,WAIT_LIMIT,slotKey} from './traffic.ts';
import {transfer} from './accounts.ts';
import {landReserve} from './land.ts';
import {reserveTrip,board,unload,walkHome,PLATFORM,COACH,DISEMBARK} from './fares.ts';
import {rides,BOARDING_WINDOW,RETURN_TICKS,SERVICE_INTERVAL,type Unit} from './rides.ts';
import {venue,returnDoor} from './ride-layout.ts';

export const matches=(v:ParkGuest,u:Unit)=>v.trip?.mode===u.kind&&v.trip.place===u.lot;
const waiting=(v:ParkGuest)=>v.phase==='platform'||v.phase==='transfer';
export const canRun=(u:Unit,lot:Lot)=>!lot.closed&&!u.fault&&u.wear<SERVICE_INTERVAL;
export function rideGate(s:RuntimeState,u:Unit){
    return s.currency-rides[u.kind].operating>=landReserve(s)+(s.park?.staff?.reserve??0);
}
export const RAIL_INTERVAL=3;
export function requestRide(s:RuntimeState,v:ParkGuest){
    const p=s.park!,units=p.fair?.units;
    if(!units?.length||!s.visitorFlow.open||v.next||v.trip||s.tick-v.started>=TOUR_LIMIT)return false;
    const guests=p.flow!.guests;
    // Every third guest tries the train first. If that interval divides
    // the number of rides, indexing by raw arrival ID starves entire lots.
    // Compress those reserved turns, without consuming a random draw or
    // changing the single-ride, train-closed or coprime schedules.
    const offset=p.train?.run==='open'&&units.length%RAIL_INTERVAL===0?
        v.serial-Math.floor(v.serial/RAIL_INTERVAL):v.serial;
    const first=offset%units.length;
    for(let i=0;i<units.length;i++){
        const u=units[(first+i)%units.length],r=rides[u.kind];
        const lot=p.layout!.lots.find(l=>l.id===u.lot)!;
        if(v.wallet<r.fare||!canRun(u,lot)||!rideGate(s,u))continue;
        const slots=new Set(guests.filter(g=>matches(g,u)&&waiting(g)).map(g=>g.trip!.slot));
        for(let j=0;j<r.seats;j++){
            if(slots.has(j))continue;
            reserveTrip(v,s.tick,u.kind,u.lot,j);
            return true;
        }
    }
    return false;
}
export function attendRide(s:RuntimeState,v:ParkGuest,nav:Network,book:Book){
    if(v.phase==='aboard')return;
    const p=s.park!,ticket=v.trip!;
    if(v.phase==='alight'){
        const fare=p.fares!.receipts.find(a=>a.number===ticket.number)!;
        if(s.tick-fare.end>=DISEMBARK)walkHome(v);
        return;
    }
    const lot=p.layout!.lots.find(l=>l.id===ticket.place)!,u=p.fair!.units.find(o=>o.lot===lot.id)!;
    if(!s.visitorFlow.open||!canRun(u,lot)||!rideGate(s,u)||v.wait>=WAIT_LIMIT||
        s.tick-v.started>=TOUR_LIMIT){walkHome(v);return}
    if(v.phase==='platform')return;
    const at=front(lot);
    if(sameCell(v.at,at)){
        if(changeBay(v,PLATFORM+ticket.slot,book))v.phase='platform';
        else v.wait++;
    }else if(!goTo(v,at,nav,book))v.wait++;
}

/** Only a paid group sets a drive in motion. A closed or faulted drive
 * finishes its current cycle at the landing without boarding again. */
export function stepRides(s:RuntimeState,book:Book){
    const p=s.park;
    if(!p?.fair?.units.length)return;
    const lots=new Map(p.layout!.lots.filter(venue).map(l=>[l.id,l]));
    for(const u of p.fair.units){
        const lot=lots.get(u.lot)!,r=rides[u.kind];
        if(u.returning){u.returning--;continue}
        if(u.left>0){
            if(--u.left===0){
                for(const v of book.guests)if(matches(v,u)&&v.phase==='aboard')
                    unload(s,v,book,u.lot,returnDoor(lot));
                u.returning=RETURN_TICKS;
                if(u.wear>=SERVICE_INTERVAL)u.fault=true;
            }
            continue;
        }
        if(!canRun(u,lot)||!s.visitorFlow.open||!rideGate(s,u)){u.waiting=0;continue}
        const line=book.guests.filter(v=>matches(v,u)&&v.phase==='platform')
            .sort((a,b)=>a.trip!.since-b.trip!.since||a.serial-b.serial);
        if(!line.length){u.waiting=0;continue}
        if(line.length<r.seats&&++u.waiting<BOARDING_WINDOW)continue;
        const group=line.slice(0,r.seats);
        if(group.some((v,i)=>v.wallet<r.fare||book.has(slotKey(v.at,COACH+i)))){
            u.waiting=0;continue;
        }
        if(!transfer(s,'ridecost',r.operating,u.lot,false)){u.waiting=0;continue}
        for(const [i,v] of group.entries()){
            if(!board(s,v,book,i,r.fare))throw Error('Inconsistent ride manifest');
            u.paid++;
        }
        u.waiting=0;u.wear++;u.starts++;u.left=r.duration;
    }
}
