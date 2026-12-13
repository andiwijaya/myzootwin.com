import {DWELL,restart,validTrek,type Trek} from './rail-sightings.ts';
export {DWELL} from './rail-sightings.ts';
import type {RuntimeState} from '../core/state.ts';
import type {ParkState} from '../core/park-state.ts';
import type {ZooSaveV5} from '../core/zebra-state.ts';
import type {ParkGuest} from './guests.ts';
import type {Network} from './paths.ts';
import {careerLevel} from './progress.ts';
import {sameCell,shape,safe} from './catalog.ts';
import {alignment,type Alignment,type Route} from './railway.ts';
import {changeBay,goTo,WAIT_LIMIT,TOUR_LIMIT,type Book} from './traffic.ts';
import {reserveTrip,PLATFORM,walkHome,board,unload,DISEMBARK,commuting} from './fares.ts';
import {landReserve} from './land.ts';
import {funds,transfer} from './accounts.ts';

export const SEATS=4,TARIFF=3,UPKEEP=2,REPAIRS=6,INSPECTION=8;
export const names=['Kancil','Kenari','Meranti'] as const;
export const liveries=['#ca4936','#138475','#2366a1','#d08a15','#793f95'] as const;
export const themes=[['Hutan','Rainforest'],['Senja','Sunset'],['Pesisir','Coast']] as const;
export interface Train {
    route:Route|null;open:boolean[];run:'open'|'finish'|'closed';fault:boolean;
    step:number;left:number;starts:number;wear:number;repairs:number;paid:number;
    name:string;paint:number;theme:number;seen:string[];trek?:Trek;
}
export function vehicle():Train{
    return {route:null,open:[],run:'closed',fault:false,step:0,left:0,starts:0,wear:0,repairs:0,
        paid:0,name:names[0],paint:0,theme:0,seen:[]};
}
export function validTitle(name:unknown):name is string{
    return typeof name==='string'&&name===name.trim().normalize('NFC')&&
        /^[\p{L}\p{N}][\p{L}\p{N}\p{M} .’'\-]{0,20}$/u.test(name);
}
export function unlocked(s:RuntimeState){
    return s.park?.slot==='sandbox'||careerLevel(s)>=9&&s.world.habitats.some(h=>h.kind==='lion-savanna'&&
        s.animals.some(a=>a.habitatId===h.id));
}
export function fieldNotes(s:RuntimeState){
    const t=s.park?.train,line=railLine(t);
    if(!line||!t||t.run==='closed')return [];
    const eye=line.steps[t.step];
    return s.world.habitats.flatMap(h=>{
        const near=s.animals.flatMap(a=>a.habitatId===h.id&&a.position?[{
            animal:a.id,habitat:h.id,kind:h.kind,x:a.position.x,z:a.position.z,
            distance:Math.hypot(a.position.x-eye.x,a.position.z-eye.z)
        }]:[]).sort((a,b)=>a.distance-b.distance)[0];
        return near&&near.distance<=13.5?[near]:[];
    });
}
export function railLine(t?:Train){
    if(!t?.route)return;
    const g=alignment(t.route);
    return g.ok?g.line:undefined;
}
export const railGuest=(v:ParkGuest)=>v.trip?.mode==='train';
export const occupied=(v:ParkGuest)=>railGuest(v)&&(commuting(v)||v.lane>=PLATFORM);
export const stopAt=(line:Alignment,step:number)=>line.stops.findIndex(k=>k.stop===step);
export function journey(line:Alignment,step:number,stop:number){
    return (line.stops[stop].stop-step+line.length)%line.length;
}
export function nextStation(line:Alignment,step:number){
    const distances=line.stops.map((_,i)=>journey(line,step,i)||line.length);
    return distances.indexOf(Math.min(...distances));
}
export function halt(t:Train,fault=false){
    restart(t);
    if(fault)t.fault=true;
    if(t.run!=='closed')t.run='finish';
}
function parkAtStation(t:Train){
    restart(t);
    t.run='closed';t.left=0;
}
function service(s:RuntimeState,t:Train){
    if(t.wear>=INSPECTION){t.fault=true;return false}
    if(s.currency-UPKEEP<landReserve(s)+(s.park!.staff?.reserve??0)||
        !transfer(s,'railcost',UPKEEP,t.starts+1,false))return false;
    t.starts++;t.wear++;return true;
}
/** The engine advances even with an empty park. Station closures stop
 * boarding. The platform stays available for emergency unloading. */
export function stepTrain(s:RuntimeState,book:Book){
    const t=s.park?.train;
    if(!t?.route||t.run==='closed')return;
    const line=railLine(t)!;
    const onboard=book.guests.filter(v=>railGuest(v)&&v.phase==='aboard');
    if(t.left){
        if(t.run==='finish'&&!onboard.length){parkAtStation(t);return}
        const stop=stopAt(line,t.step);
        // Let arriving passengers walk clear before opening the doors.
        if(t.left===DWELL&&stop===0&&!service(s,t)){parkAtStation(t);return}
        if(t.run==='open'&&s.visitorFlow.open&&t.open[stop]&&t.left<=26&&t.left>=10&&t.left%3===1){
            const next=book.guests.filter(v=>v.phase==='platform'&&railGuest(v)&&v.trip!.place===stop)
                .sort((a,b)=>a.trip!.since-b.trip!.since||a.serial-b.serial)[0];
            const seat=Array.from({length:SEATS},(_,i)=>i).find(i=>!onboard.some(v=>v.trip!.seat===i));
            if(next&&seat!==undefined&&board(s,next,book,seat,TARIFF))t.paid++;
        }
        if(--t.left)return;
    }
    t.step=(t.step+1)%line.length;
    const arrival=stopAt(line,t.step);
    if(arrival<0)return;
    if(arrival===0)restart(t);
    for(const v of onboard)unload(s,v,book,arrival,line.stops[arrival].door);
    if(t.run==='finish'){parkAtStation(t);return}
    t.left=DWELL;
}
export function requestTrain(s:RuntimeState,v:ParkGuest){
    const p=s.park!,t=p.train;
    if(!t?.route||t.run!=='open'||!s.visitorFlow.open||v.wallet<TARIFF||v.trip||v.next||
        s.tick-v.started>=TOUR_LIMIT)return false;
    const here=railLine(t)!;
    const stops=here.stops.map((_,i)=>i).filter(i=>t.open[i]);
    // Start at the gate for the outward safari. Some guests opt for
    // the return instead, so both stations handle boarding and arrivals.
    if(v.serial%5===0)stops.reverse();
    for(const place of stops){
        const claimed=new Set(p.flow!.guests.filter(g=>railGuest(g)&&g.trip?.place===place&&
            (g.phase==='platform'||g.phase==='transfer')).map(g=>g.trip!.slot));
        for(let slot=0;slot<SEATS;slot++)if(!claimed.has(slot)){
            reserveTrip(v,s.tick,'train',place,slot);return true;
        }
    }
    return false;
}
export function handleTrip(s:RuntimeState,v:ParkGuest,nav:Network,book:Book){
    if(v.phase==='aboard')return;
    if(v.phase==='alight'){
        const r=s.park!.fares!.receipts.find(x=>x.number===v.trip!.number)!;
        if(s.tick-r.end>=DISEMBARK)walkHome(v);
        return;
    }
    const t=s.park!.train!,trip=v.trip!,line=railLine(t)!;
    if(!s.visitorFlow.open||t.run!=='open'||!t.open[trip.place]||
        v.wait>=WAIT_LIMIT||s.tick-v.started>=TOUR_LIMIT){walkHome(v);return}
    if(v.phase==='platform')return;
    const at=line.stops[trip.place].door;
    if(sameCell(v.at,at)){
        if(changeBay(v,PLATFORM+trip.slot,book))v.phase='platform';
        else v.wait++;
    }else if(!goTo(v,at,nav,book))v.wait++;
}
export function validTrain(s:ZooSaveV5,p:ParkState){
    const t=p.train,fares=funds(p),guests=p.flow?.guests??[];
    if(!t)return !Object.hasOwn(p,'train')&&!fares.railcost&&!guests.some(railGuest);
    const keys='fault,left,name,open,paid,paint,repairs,route,run,seen,starts,step,theme,'+(Object.hasOwn(t,'trek')?'trek,':'')+'wear';
    if(!shape(t,keys)||
        !validTitle(t.name)||!safe(t.paint,0,liveries.length-1)||!safe(t.theme,0,themes.length-1)||
        !safe(t.paid,0,p.flow?.entered??0)||!safe(t.starts)||!safe(t.repairs)||!safe(t.wear,0,Math.min(t.starts,INSPECTION))||
        t.starts*UPKEEP+t.repairs*REPAIRS!==fares.railcost||!Array.isArray(t.open)||
        !['open','closed','finish'].includes(t.run)||typeof t.fault!=='boolean'||
        !Array.isArray(t.seen)||t.seen.length>3||new Set(t.seen).size!==t.seen.length||
        !t.seen.every(id=>s.world.habitats.some(h=>h.id===id)&&s.animals.some(a=>a.habitatId===id)))return false;
    if(!validTrek(s,p,t))return false;
    if(t.route===null)return !t.open.length&&t.step===0&&t.left===0&&t.run==='closed'&&!guests.some(occupied);
    const line=railLine(t);
    if(!line||!unlocked(s)||!p.layout||careerLevel(s)<(t.route.nodes.some(v=>v.span)?23:t.route.third?19:9)||!safe(t.step,0,line.length-1)||!safe(t.left,0,DWELL)||
        t.open.length!==line.stops.length||!t.open.every(v=>typeof v==='boolean')||
        t.run==='open'&&(t.fault||!t.open.some(Boolean))||
        (t.run==='closed'?t.left!==0||stopAt(line,t.step)<0:!!t.left!==(stopAt(line,t.step)>=0)))return false;
    const seats=new Set<number>(),claims=new Set<string>();
    for(const v of guests){
        if(!occupied(v))continue;
        const a=v.trip!;
        if(!safe(a.place,0,line.stops.length-1)||a.slot>=SEATS)return false;
        const r=p.fares?.receipts.find(o=>o.number===a.number);
        if(!a.number){
            const key=a.place+'/'+a.slot;
            if(claims.has(key))return false;
            claims.add(key);
        }
        if(v.phase!=='transfer'&&!sameCell(v.at,line.stops[r?.end?r.to:a.place]?.door??{x:NaN,z:NaN}))return false;
        if(v.phase==='aboard'){
            if(!r||seats.has(a.seat)||t.run==='closed'||s.tick-r.tick>line.length+DWELL||
                nextStation(line,line.stops[a.place].stop)!==nextStation(line,t.step))return false;
            seats.add(a.seat);
        }
    }
    return true;
}
