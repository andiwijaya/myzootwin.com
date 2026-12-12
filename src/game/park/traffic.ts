import type {Point,RuntimeState} from '../core/state.ts';
import type {ParkGuest} from './guests.ts';
import {sameCell,step,tag} from './catalog.ts';
import {findWay,lanes,type Network} from './paths.ts';

export const EDGE_TICKS=12,MAX_PARK_GUESTS=100;
export const WATCH=4,SEAT=5,LINE=6,SIDE=7,MEET=8;
export const SECOND_LINE=MEET+MAX_PARK_GUESTS/2;
export const WAIT_LIMIT=120,TOUR_LIMIT=2400;
export const slotKey=(p:Point,lane:number)=>tag(p)+'/'+lane;
export type Book=Map<string,number>&{guests:ParkGuest[]};
export function reservations(guests:ParkGuest[]){
    const book:Book=Object.assign(new Map<string,number>(),{guests});
    for(const v of guests){
        book.set(slotKey(v.at,v.lane),v.serial);
        if(v.next)book.set(slotKey(v.next,v.toLane),v.serial);
    }
    return book;
}
export function doorAvailable(s:RuntimeState,next:Point){
    const guests=s.park?.flow?.guests;
    if(!guests?.length)return true;
    if(guests.length>=MAX_PARK_GUESTS)return false;
    const claims=reservations(guests);
    return !claims.has(slotKey(s.world.gate,0))&&!claims.has(slotKey(next,0))&&
        clears(claims,{at:s.world.gate,lane:0,next,toLane:0,progress:EDGE_TICKS/2},0,true);
}
export function changeBay(v:ParkGuest,lane:number,book:Book){
    if(v.next)return false;
    if(v.lane===lane)return true;
    const key=slotKey(v.at,lane);
    if(book.has(key)||!clears(book,{...v,lane},v.serial))return false;
    book.delete(slotKey(v.at,v.lane));
    book.set(key,v.serial);
    v.lane=lane;
    v.wait=0;
    return true;
}
export function advanceEdge(v:ParkGuest,book:Book){
    if(!v.next)return;
    if(++v.progress<EDGE_TICKS)return;
    book.delete(slotKey(v.at,v.lane));
    v.at=v.next;v.next=null;v.progress=0;v.lane=v.toLane;v.toLane=0;
}
/** A moving guest owns the two ends of one edge for at most EDGE_TICKS.
 * Side bays, including the overlook and the service queue, leave both
 * directions of the road free. Return traffic follows a tree rooted at
 * the exit, always using the dedicated odd-numbered lane. */
export function goTo(v:ParkGuest,goal:Point,nav:Network,book:Book){
    const root=nav.parent.get(tag(v.at));
    const towardGate=root?nav.paths.get(root):undefined;
    const next=sameCell(goal,nav.gate)?towardGate:findWay(nav,v.at,goal)[1];
    if(!next)return false;
    const inward=towardGate&&sameCell(towardGate,next);
    const first=inward?1:0;
    // Rejoin the walking lane before leaving a bay. A diagonal shortcut
    // from the seat to the next tile would cut across the waiting line.
    if(v.lane>=WATCH&&v.lane!==SIDE){
        for(let i=first;i<lanes(nav,v.at)*2;i+=2)if(changeBay(v,i,book))return true;
        return false;
    }
    const lane=sameCell(next,nav.gate)?SIDE:first;
    for(let i=lane;i<(lane===SIDE?SIDE+1:lanes(nav,next)*2);i+=2){
        const key=slotKey(next,i);
        if(book.has(key)||!clears(book,{...v,next,toLane:i},v.serial))continue;
        book.set(key,v.serial);
        v.wait=0;v.toLane=i;v.next={...next};
        v.direction=step.findIndex(d=>v.at.x+d.x===next.x&&v.at.z+d.z===next.z);
        advanceEdge(v,book);
        return true;
    }
    return false;
}
// Lane offsets keep opposite walking directions and off-route spots visible.
const offset=[
    [-.135,-.135],[.135,.135],[-.335,-.335],[.335,.335],
    [.368,-.368],[-.368,.368],[.0,.345]
] as const;
type Motion=Pick<ParkGuest,'at'|'lane'|'next'|'toLane'|'progress'>;
export function streetPosition(v:Motion,future=0){
    if(v.lane===SECOND_LINE)return {x:v.at.x+.15,z:v.at.z+.5};
    if(v.lane>=MEET){
        // Waiting bays beside the entrance, clear of both gate lanes.
        const slot=v.lane-MEET;
        return {x:v.at.x-.3-slot%19*.308,z:v.at.z+.24+Math.floor(slot/19)*.263};
    }
    if(v.lane===SIDE&&!v.next)return {x:v.at.x+1.15,z:v.at.z+.5};
    const [ax,az]=v.lane===SIDE?[.65,0]:offset[v.lane],next=v.next??v.at;
    const [bx,bz]=v.toLane===SIDE?[.65,0]:offset[v.next?v.toLane:v.lane];
    const t=Math.min(1,(v.progress+future)/EDGE_TICKS);
    // The three legacy ticket bays occupy the centre. Use the shoulder
    // outside the pillars to pass or leave. Turn before the queue starts.
    if(v.toLane===SIDE||v.lane===SIDE){
        const fromDoor=v.lane===SIDE,u=fromDoor?1-t:t;
        const end=fromDoor?next:v.at,x=fromDoor?bx:ax,z=fromDoor?bz:az;
        const door=fromDoor?v.at:next;
        const across=Math.min(1,u*2),along=Math.max(0,u*2-1);
        return {x:door.x+.5+x+(.65-x)*across,z:end.z+.5+z+(door.z-end.z-z)*along};
    }
    return {x:v.at.x+.5+ax+(next.x+bx-v.at.x-ax)*t,
        z:v.at.z+.5+az+(next.z+bz-v.at.z-az)*t};
}

/** At junctions even separate lanes can cross between cells. Project each
 * nearby pair for this single edge, including either update order this tick. */
function clears(book:Book,move:Motion,serial:number,admitting=false){
    // A new ticket holder starts halfway along the entry edge and does
    // not advance on the admission tick. A guest already on an edge
    // advances once before the next movement of the new arrival.
    for(const other of book.guests){
        if(move.lane>=60||other.lane>=60||other.serial===serial||Math.abs(move.at.x-other.at.x)>3||Math.abs(move.at.z-other.at.z)>3)continue;
        const end=move.next||other.next?EDGE_TICKS:0;
        for(let i=0;i<=end;i++){
            const a=streetPosition(move,i);
            const through=admitting&&other.next?i+1:i;
            for(let j=Math.max(i-1,0);j<=through;j++){
                const b=streetPosition(other,j);
                if((a.x-b.x)**2+(a.z-b.z)**2<.18**2)return false;
            }
        }
    }
    return true;
}
