import {rides,isRide,type RideKind} from './rides.ts';
import type {Point,RuntimeState} from '../core/state.ts';
import type {ParkState} from '../core/park-state.ts';
import type {ZooSaveV5} from '../core/zebra-state.ts';
import type {ParkGuest} from './guests.ts';
import {admissionProofs} from '../economy/journal.ts';
import {safe,shape} from './catalog.ts';
import {funds,transfer} from './accounts.ts';
import {slotKey,type Book,MAX_PARK_GUESTS} from './traffic.ts';

export const PLATFORM=60,COACH=70,EXIT_BAY=80;
export const DISEMBARK=7;
type Mode='train'|RideKind;
export interface Ticket {
    mode:Mode;place:number;number:number;seat:number;price:number;
}
export interface Trip extends Ticket {
    since:number;slot:number;
}
export interface Fare extends Ticket {
    guest:number;tick:number;post:number;end:number;to:number;
}
export interface FareBook {count:number;receipts:Fare[]}
const windowSize=160;
export function commuting(v:ParkGuest){
    return v.phase==='transfer'||v.phase==='platform'||v.phase==='aboard'||v.phase==='alight';
}
export function reserveTrip(v:ParkGuest,tick:number,mode:Mode,place:number,slot:number){
    v.phase='transfer';v.reason=null;v.wait=v.elapsed=v.occupied=v.welfare=v.lot=0;
    v.trip={mode,place,number:0,seat:-1,price:0,since:tick,slot};
}
export function walkHome(v:ParkGuest){
    v.phase='home';v.reason=v.trip?.number?'refreshed':'closed';
    v.wait=v.elapsed=0;
    if(!v.trip?.number)delete v.trip;
}
function relocate(v:ParkGuest,book:Book,at:Point,lane:number){
    book.delete(slotKey(v.at,v.lane));
    v.at={...at};v.lane=lane;v.wait=0;
    book.set(slotKey(at,lane),v.serial);
}
export function board(s:RuntimeState,v:ParkGuest,book:Book,seat:number,price:number){
    const p=s.park!,t=v.trip,m=p.fares??{count:0,receipts:[] as Fare[]};
    if(!t||t.number||v.phase!=='platform'||v.next||v.wallet<price||
        m.receipts.some(r=>r.guest===v.serial)||book.has(slotKey(v.at,COACH+seat)))return false;
    const number=m.count+1;
    if(!transfer(s,'fares',price,number,false,v.serial))return false;
    p.fares=m;m.count=number;
    t.number=number;t.price=price;t.seat=seat;v.wallet-=price;
    m.receipts.push({mode:t.mode,place:t.place,guest:v.serial,number,seat,price,
        post:p.accounts!.serial,tick:s.tick,end:0,to:-1});
    if(m.receipts.length>windowSize){
        const active=new Set(book.guests.map(g=>g.trip?.number));
        const index=m.receipts.findIndex(r=>!active.has(r.number));
        if(index>=0)m.receipts.splice(index,1);
    }
    relocate(v,book,v.at,COACH+seat);
    v.phase='aboard';
    return true;
}
export function unload(s:RuntimeState,v:ParkGuest,book:Book,to:number,at:Point){
    const r=s.park?.fares?.receipts.find(o=>o.number===v.trip?.number);
    if(!r||r.end||v.phase!=='aboard')return;
    let lane=EXIT_BAY;
    while(book.has(slotKey(at,lane)))lane++;
    relocate(v,book,at,lane);
    r.end=s.tick;r.to=to;
    v.phase='alight';
    v.needs.fun=Math.min(100,v.needs.fun+18);v.score=Math.min(100,v.score+12);
}
export function validTravel(v:ParkGuest,tick:number){
    const t=v.trip;
    if(!safe(v.lane,0,EXIT_BAY+MAX_PARK_GUESTS-1)||v.lane>=PLATFORM&&v.next)return false;
    if(!t)return !Object.hasOwn(v,'trip')&&!commuting(v)&&
        (v.lane<PLATFORM||v.phase==='home'&&v.lane<COACH);
    if(!shape(t,'mode,number,place,price,seat,since,slot')||!safe(t.since,v.paid+1,tick)||
        !safe(t.place)||!safe(t.slot,0,COACH-PLATFORM-1)||!safe(t.number)||t.mode!=='train'&&!isRide(t.mode))return false;
    if(v.phase==='transfer'||v.phase==='platform'){
        return t.number===0&&t.price===0&&t.seat===-1&&
            (v.phase==='transfer'?v.lane<PLATFORM:v.lane===PLATFORM+t.slot&&!v.wait);
    }
    if(!t.number||!safe(t.price,1)||!safe(t.seat,0,EXIT_BAY-COACH-1))return false;
    if(v.phase==='aboard')return !v.wait&&v.lane===COACH+t.seat;
    if(v.phase==='alight')return !v.wait&&v.lane>=EXIT_BAY;
    return (v.phase==='home'||v.phase==='meet')&&(v.lane<PLATFORM||v.lane>=EXIT_BAY);
}
/** Check both directions, including paid riders still walking back to the
 * gate after a ledger checkpoint. Old receipts can be trimmed only after
 * their visitors have left. */
export function validFares(s:ZooSaveV5,p:ParkState,total:number,amount:number){
    const f=p.fares,guests=p.flow?.guests??[];
    if(amount!==funds(p).fares)return false;
    if(!f)return !Object.hasOwn(p,'fares')&&!total&&!guests.some(v=>v.trip?.number);
    if(!shape(f,'count,receipts')||!safe(f.count,1,p.flow?.entered??0)||f.count!==total||
        !Array.isArray(f.receipts)||f.receipts.length!==Math.min(f.count,windowSize))return false;
    const admissions=new Map(admissionProofs(s).map(a=>[a.visitorId,a.tick]));
    const retained=s.ledger.filter(e=>e.id.startsWith('park-flow-'));
    const folded=(p.accounts?.serial??0)-retained.length;
    const seen=new Set<number>();
    let n=0,tick=0,post=0;
    for(const r of f.receipts){
        if(!shape(r,'end,guest,mode,number,place,post,price,seat,tick,to')||
            !safe(r.number,n+1,f.count)||!safe(r.tick,tick,s.tick)||!safe(r.post,post+1,p.accounts?.serial??0)||
            !safe(r.guest,1,s.visitorFlow.nextSerial-1)||seen.has(r.guest)||!safe(r.end,0,s.tick)||
            !r.end&&r.to!==-1)return false;
        if(r.mode==='train'){
            if(!safe(r.place,0,2)||!safe(r.seat,0,3)||r.price!==3||
                r.end&&(r.end<=r.tick||!safe(r.to,0,2)||r.to===r.place))return false;
        }else{
            if(!isRide(r.mode)||!safe(r.place,1))return false;
            const drive=rides[r.mode];
            if(r.price!==drive.fare||!safe(r.seat,0,drive.seats-1)||
                r.end&&(r.to!==r.place||r.end!==r.tick+drive.duration))return false;
        }
        const arrival=admissions.get('arrival-'+r.guest);
        if(arrival===undefined?r.guest>s.economy.checkpoint.visitorThrough:arrival>=r.tick)return false;
        const e=retained.find(e=>e.id==='park-flow-'+r.post);
        if(e?e.tick!==r.tick||e.amount!==r.price||e.relatedId!=='park-fares-'+r.number+'-'+r.guest:
            r.post>folded||r.tick>s.economy.checkpoint.lastTick)return false;
        const v=guests.find(g=>g.serial===r.guest);
        if(!v&&!r.end)return false;
        if(v){
            const t=v.trip;
            if(!t||t.since>r.tick||t.number!==r.number||t.mode!==r.mode||t.place!==r.place||t.seat!==r.seat||
                t.price!==r.price||(!r.end)!==(v.phase==='aboard')||
                r.end&&((s.tick-r.end<DISEMBARK)!==(v.phase==='alight')))return false;
        }
        n=r.number;tick=r.tick;post=r.post;seen.add(r.guest);
    }
    return n===f.count&&guests.every(v=>!v.trip?.number||seen.has(v.serial));
}
