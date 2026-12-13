import {isWild} from './regions.ts';
import {welfare} from './wildlife.ts';
import {ridePassenger} from './ride-motion.ts';
import {isRide} from './rides.ts';
import {RAIL_INTERVAL,requestRide,attendRide,stepRides} from './ride-service.ts';
import {passenger} from './transit-view.ts';
import {stepTrain,requestTrain,handleTrip} from './train.ts';
import {commuting,PLATFORM,validTravel,type Trip} from './fares.ts';
import {type Order,saleStop,serveOrder,cancelOrder,offerOrder,footfall,validOrder} from './market.ts';
import {termsFor,isBranch,type ShopKind,recipe} from './menu.ts';
import type { ArrivalView } from '../visitors/arrivals.ts';
import type {Point,RuntimeState,Visitor} from '../core/state.ts';
import type {ZooSaveV5} from '../core/zebra-state.ts';
import type {ParkState} from '../core/park-state.ts';
import {admissionProofs,totals} from '../economy/journal.ts';
import {TICKET_RULES} from '../economy/tickets.ts';
import {bridge,dimensions,front,safe,sameCell,shape,step,tag,type Lot} from './catalog.ts';
import {lanes,network,pathMask,type Network} from './paths.ts';
import {amenities,benefit,isAmenity,receive,validCondition,type Amenity,type Vitals} from './amenities.ts';

import {visitTargetsForState,visitorCell} from '../visitors/graph.ts';
import {look,faceHabitat,interrupt} from './observation.ts';
import {
    EDGE_TICKS,MAX_PARK_GUESTS,WAIT_LIMIT,TOUR_LIMIT,SEAT,WATCH,LINE,SIDE,MEET,SECOND_LINE,
    reservations,slotKey,changeBay,goTo,advanceEdge,streetPosition,type Book
} from './traffic.ts';

import {appeal,homeReasons,joinParty,needsTick,profileFor,roleOf,thought,validParty,type Reason,type Role} from './parties.ts';
export { EDGE_TICKS } from './traffic.ts';
type Phase='approach'|'watch'|'walk'|'line'|'serve'|'home'|'meet'|'transfer'|'platform'|'aboard'|'alight';
export interface ParkGuest {
    serial:number;paid:number;started:number;habitat:string;animal:number;
    occupied:number;welfare:number;wait:number;lane:number;toLane:number;
    trip?:Trip;help?:number;party:number;wallet:number;reason:Reason|null;order?:Order;passed?:ShopKind[];
    at:Point;next:Point|null;progress:number;direction:number;
    phase:Phase;lot:number;elapsed:number;needs:Vitals;score:number;
}
export interface Use {kind:Amenity;count:number;gain:number}
export interface Flow {entered:number;departed:number;guests:ParkGuest[];usage:Use[];trail?:Point[]}
const initial=():Flow=>({entered:0,departed:0,guests:[],usage:[]});
export const guestId=(v:ParkGuest)=>'arrival-'+v.serial;
type Stand=Lot & {kind:Amenity};
export function isStand(l:Lot):l is Stand{return isAmenity(l.kind)}
export const standFor=(p:ParkState,v:ParkGuest)=>p.layout?.lots.find((l):l is Stand=>l.id===v.lot&&isStand(l));
function viewing(p:ParkState,stand:Stand){
    const row=p.wildlife?.find(r=>r.lot===stand.id);
    return row&&row.food.remaining&&row.water.remaining?welfare(row).welfare:0;
}
export function pickStop(p:ParkState,v:Vitals,role?:Role,wildOnly=false){
    const reserved=(l:Stand)=>p.flow?.guests.filter(g=>g.lot===l.id).length??0;
    const available=p.layout?.lots.filter(isStand).filter(l=>!l.closed&&benefit(v,l.kind)>0&&reserved(l)<2&&
        (isWild(l.kind)?viewing(p,l)>=60:!wildOnly));
    if(!available?.length)return;
    const popularity=(l:Stand)=>p.flow?.usage.find(u=>u.kind===l.kind)?.count??0;
    return available.sort((a,b)=>reserved(a)-reserved(b)||appeal(v,role,b.kind)-appeal(v,role,a.kind)||popularity(a)-popularity(b)||a.id-b.id)[0];
}
function welcome(s:RuntimeState,p:ParkState,v:Visitor){
    if(!v.arrival||!v.journey?.habitatId||v.entry?.status!=='paid'||v.entry.tick!==s.tick)return;
    const flow=p.flow??=initial(),next=visitorCell(v);
    const plans=joinParty(s,v.arrival.serial);
    // Trains bring a steadier stream of arrivals while in service.
    // The existing attraction, door checks and ticket limits still apply.
    if(p.train?.run==='open'||p.fair?.units.some(u=>!u.fault&&!p.layout?.lots.find(l=>l.id===u.lot)?.closed))s.visitorFlow.cooldownTicks=Math.min(86,s.visitorFlow.cooldownTicks);
    if(profileFor(v.arrival.serial)==='family')s.visitorFlow.cooldownTicks=Math.min(8,s.visitorFlow.cooldownTicks);
    flow.entered++;
    flow.guests.push({
        serial:v.arrival.serial,paid:v.entry.tick,started:s.tick,habitat:v.journey.habitatId,
        animal:0,occupied:0,welfare:0,wait:0,lane:0,toLane:0,
        at:{...s.world.gate},next,progress:EDGE_TICKS/2,direction:next.z<s.world.gate.z?0:2,
        phase:'approach',lot:0,elapsed:0,...plans,reason:null,score:0
    });
    s.visitors=s.visitors.filter(other=>other!==v);
}
function setPhase(v:ParkGuest,phase:Phase){
    v.phase=phase;v.wait=v.occupied=v.welfare=v.elapsed=0;
}
function returnHome(p:ParkState,v:ParkGuest,reason:Reason){
    cancelOrder(p,v,reason==='closed'?'closed':'cancel');
    setPhase(v,'home');v.lot=0;v.reason=reason}
function departure(p:ParkState,v:Vitals):Reason{
    const sites=p.layout?.lots.filter(isStand);
    if(!sites?.length)return 'noService';
    const open=sites.filter(l=>!l.closed);
    if(!open.length)return 'closed';
    return open.some(l=>benefit(v,l.kind))?'full':'satisfied';
}
function afterVisit(s:RuntimeState,v:ParkGuest,reason:Reason){
    if(v.serial%RAIL_INTERVAL===0&&s.park?.train?.run==='open'&&requestTrain(s,v))return;
    if(!requestRide(s,v)&&!requestTrain(s,v))returnHome(s.park!,v,reason);
}
function serve(s:RuntimeState,flow:Flow,v:ParkGuest,stand:Stand){
    if(++v.elapsed<amenities[stand.kind].duration)return;
    let gain=0;
    if(isWild(stand.kind)){
        const health=viewing(s.park!,stand);
        if(health>=60){
            gain=Math.round(benefit(v.needs,stand.kind)*health/100);
            v.needs.joy+=gain;
        }
    }else gain=receive(v.needs,stand.kind);
    if(gain){
        let stats=flow.usage.find(row=>row.kind===stand.kind);
        if(!stats){stats={kind:stand.kind,count:0,gain:0};flow.usage.push(stats)}
        stats.count++;stats.gain+=gain;v.score=Math.min(100,v.score+gain);
    }
    afterVisit(s,v,'refreshed');
}

function queue(flow:Flow,v:ParkGuest,book:Book){
    const busy=flow.guests.some(o=>o!==v&&o.lot===v.lot&&
        (o.phase==='serve'||o.phase==='line'&&o.serial<v.serial));
    if(!busy&&changeBay(v,SEAT,book)){setPhase(v,'serve');return true}
    const double=v.order&&termsFor[v.order.shop].places>2;
    if(v.phase!=='line'&&(changeBay(v,LINE,book)||double&&changeBay(v,SECOND_LINE,book))){
        setPhase(v,'line');return true;
    }
    return false;
}
type Viewed={visitorId:string;habitatId:string};
/** The gate issues the only ticket. An admitted visitor then reserves
 * only one section of road at a time, with no baked route to invalidate. */
export function stepParkVisits(s:RuntimeState):Viewed[]{
    const p=s.park,viewed:Viewed[]=[];
    if(!p)return viewed;
    const fresh=s.visitors.find(v=>v.entry?.status==='paid'&&v.entry.tick===s.tick&&v.phase==='entering');
    if(fresh)welcome(s,p,fresh);
    const f=p.flow;
    if(!f?.guests.length){
        if(p.fair?.units.length)stepRides(s,reservations([]));
        if(p.train?.route)stepTrain(s,reservations([]));
        return viewed;
    }
    const nav=network(s),book=reservations(f.guests);
    stepTrain(s,book);stepRides(s,book);
    const needTargets=f.guests.some(v=>v.phase==='watch'||v.phase==='approach');
    const targets=new Map(needTargets?visitTargetsForState(s).map(t=>[t.habitatId,t.cell]):[]);
    const done=new Set<number>();
    for(const v of f.guests){
        if(v.paid===s.tick||v.phase==='meet'||done.has(v.serial))continue;
        needsTick(v,s.tick);
        const target=targets.get(v.habitat);
        const observing=v.phase==='watch'||v.phase==='approach';
        if(commuting(v)){
            if(v.next){advanceEdge(v,book);if(!v.next)footfall(p,v)}
            else if(isRide(v.trip?.mode))attendRide(s,v,nav,book);
            else handleTrip(s,v,nav,book);
            continue;
        }
        if(v.phase!=='home'&&v.phase!=='serve'&&(!s.visitorFlow.open||v.wait>=WAIT_LIMIT||
            s.tick-v.started>=TOUR_LIMIT||observing&&!target)){
            interrupt(s,v,!s.visitorFlow.open?'closed':!target&&observing?'access-lost':'time-limit');
            returnHome(p,v,!s.visitorFlow.open?'closed':!target&&observing?'lost':'expired');
        }
        if(v.next){
            advanceEdge(v,book);
            if(!v.next)footfall(p,v);
            continue;
        }
        if(v.phase==='watch'){
            if(!target||!sameCell(v.at,target)){
                interrupt(s,v,'access-lost');returnHome(p,v,'lost');continue;
            }
            const result=look(s,v);
            if(!result)continue;
            viewed.push(result);
            const role=roleOf(v);
            const tour=p.wildlife&&(role==='photographer'||role==='naturalist')?
                pickStop(p,v.needs,role,true):undefined;
            const stop=tour??offerOrder(s,v,nav)??pickStop(p,v.needs,role);
            if(stop){v.lot=stop.id;setPhase(v,'walk')}
            else afterVisit(s,v,departure(p,v.needs));
            continue;
        }
        const site=saleStop(p,v)??standFor(p,v);
        if(v.phase==='serve'&&site){
            if(isBranch(site)){
                const outcome=serveOrder(s,v,site);
                if(outcome==='done')afterVisit(s,v,'refreshed');
                else if(outcome!=='busy')returnHome(p,v,site.closed?'closed':'full');
            }else serve(s,f,v,site);
            continue;
        }
        if(site?.closed){returnHome(p,v,'closed');continue}
        const goal=v.phase==='approach'&&target?target:site?front(site):nav.gate;
        if(!sameCell(v.at,goal)){
            if(!goTo(v,goal,nav,book))v.wait++;
        }else if(v.phase==='approach'){
            if(changeBay(v,WATCH,book)){setPhase(v,'watch');faceHabitat(s,v)}
            else v.wait++;
        }else if(site){
            if(!queue(f,v,book))v.wait++;
        }else{
            const companion=v.party?f.guests.find(g=>g.serial!==v.serial&&g.party===v.party):null;
            if(companion&&companion.phase!=='meet'){
                for(let lane=MEET;lane<MEET+MAX_PARK_GUESTS/2;lane++){
                    if(changeBay(v,lane,book)){setPhase(v,'meet');break}
                }
                continue;
            }
            if(companion){
                book.delete(slotKey(companion.at,companion.lane));
                done.add(companion.serial);
            }
            book.delete(slotKey(v.at,v.lane));
            done.add(v.serial);
        }
    }
    if(done.size){
        f.guests=f.guests.filter(v=>!done.has(v.serial));
        f.departed+=done.size;
    }
    return viewed;
}
function validPoint(p:Point,nav:Network){
    return shape(p,'x,z')&&Number.isInteger(p.x)&&Number.isInteger(p.z)&&nav.parent.has(tag(p));
}
export function validFlow(core:ZooSaveV5,park:ParkState){
    const f=park.flow;
    if(!f)return !Object.hasOwn(park,'flow');
    if(!shape(f,f.trail===undefined?'departed,entered,guests,usage':'departed,entered,guests,trail,usage')||
        f.trail!==undefined&&(!Array.isArray(f.trail)||f.trail.length>128||
            f.trail.some(c=>!shape(c,'x,z')||!safe(c.x,-72,23)||!safe(c.z,-78,25)))||!Array.isArray(f.guests)||f.guests.length>MAX_PARK_GUESTS||
        !safe(f.entered,1,totals(core).counts.ticket)||!safe(f.departed)||f.entered!==f.departed+f.guests.length||
        !Array.isArray(f.usage)||f.usage.length>Object.keys(amenities).length)return false;
    const used=new Set<Amenity>();
    let count=0;
    for(const u of f.usage){
        if(!shape(u,'count,gain,kind')||!isAmenity(u.kind)||used.has(u.kind)||!safe(u.count,1,f.entered)||
            !safe(u.gain,u.count,u.count*amenities[u.kind].points))return false;
        if(isWild(u.kind)&&!park.wildlife?.some(r=>r.kind===u.kind))return false;
        used.add(u.kind);count+=u.count;
    }
    if(count+(park.market?.serial??0)>f.entered)return false;
    if(!f.guests.length)return true;
    const nav=network({...core,park}),ids=new Set(core.visitors.map(v=>v.id));
    const held=new Set<string>(),claim=(p:Point,lane:number)=>{
        const key=slotKey(p,lane);
        if(held.has(key))return false;
        held.add(key);return true;
    };
    const inUse=new Map<number,number>();
    for(const v of f.guests){
        if(!v||!shape(v,'animal,at,direction,elapsed,habitat,'+(v.help!==undefined?'help,':'')+'lane,lot,needs,next,occupied,'+
            (v.order!==undefined?'order,':'')+'paid,party,'+(v.passed!==undefined?'passed,':'')+
            'phase,progress,reason,score,serial,started,toLane,'+(v.trip!==undefined?'trip,':'')+'wait,wallet,welfare')||
            !safe(v.serial,1,core.visitorFlow.nextSerial-1)||!safe(v.paid,0,core.tick)||!safe(v.started,v.paid,core.tick)||
            !safe(v.animal,0,100)||!safe(v.score,0,100)||!validCondition(v.needs)||!safe(v.direction,0,3)||
            typeof v.habitat!=='string'||!/^[-a-z0-9]{1,48}$/.test(v.habitat)||
            !validPoint(v.at,nav)||!safe(v.progress,0,EDGE_TICKS-1)||!safe(v.elapsed)||!safe(v.lot)||
            !['approach','watch','walk','line','serve','home','meet','transfer','platform','aboard','alight'].includes(v.phase))return false;
        if(v.help!==undefined&&(!safe(v.help,1,7)||v.phase==='approach'||v.phase==='watch'&&v.help!==4||
            (['cleaner','gardener','guide'] as const).some((k,i)=>(v.help!&(1<<i))&&!park.staff?.team.find(w=>w.role===k)?.count)))return false;
        if(!validTravel(v,core.tick)||!validOrder(core,park,v)||!validParty(v,f.guests))return false;
        if(v.phase==='meet'){
            if(v.next||!sameCell(v.at,nav.gate)||!safe(v.lane,MEET,MEET+MAX_PARK_GUESTS/2-1))return false;
        }else if(v.lane===SECOND_LINE){
            if(v.phase!=='home'&&(v.phase!=='line'||!v.order||termsFor[v.order.shop].places<3))return false;
        }else if(v.lane===SIDE){
            if(!sameCell(v.at,nav.gate))return false;
        }else if(v.lane<PLATFORM&&!safe(v.lane,0,LINE))return false;
        if(v.phase==='home'||v.phase==='meet'?v.reason===null||!homeReasons.includes(v.reason):v.reason!==null)return false;
        if(v.started!==v.paid||!(safe(v.toLane,0,3)||v.toLane===SIDE)||!safe(v.wait,0,core.tick)||
            !safe(v.occupied,0,v.elapsed)||!safe(v.welfare,0,v.occupied*10000)||!claim(v.at,v.lane)||
            v.lane<WATCH&&v.lane>=lanes(nav,v.at)*2)return false;
        if(ids.has(guestId(v)))return false;
        ids.add(guestId(v));
        const paid=admissionProofs(core).find(a=>a.visitorId===guestId(v));
        if(paid){
            if(paid.tick!==v.paid||paid.entry?.price!==TICKET_RULES.price||paid.entry.habitatId!==v.habitat)return false;
        }else if(v.serial>core.economy.checkpoint.visitorThrough||v.paid>core.economy.checkpoint.lastTick)return false;
        if(v.next){
            const d=step[v.direction];
            if(v.progress===0||!validPoint(v.next,nav)||v.wait||!claim(v.next,v.toLane)||
                (v.toLane===SIDE?!sameCell(v.next,nav.gate):v.toLane>=lanes(nav,v.next)*2)||v.at.x+d.x!==v.next.x||v.at.z+d.z!==v.next.z||
                !(pathMask(v.at,nav)&(1<<v.direction)))return false;
        }else if(v.next!==null||v.progress!==0||v.toLane!==0)return false;
        const site=saleStop(park,v)??standFor(park,v);
        if(['walk','line','serve'].includes(v.phase)){
            if(!site)return false;
            const n=1+(inUse.get(site.id)??0);
            if(n>(isBranch(site)?termsFor[site.kind].places:2))return false;
            inUse.set(site.id,n);
        }else if(v.lot!==0)return false;
        if(v.phase==='approach'&&(v.lane>=WATCH||v.animal||v.score))return false;
        if(v.phase!=='watch'&&(v.occupied||v.welfare))return false;
        if(v.phase==='watch'){
            const h=core.world.habitats.find(h=>h.id===v.habitat);
            if(v.animal||v.score||v.lane!==WATCH||v.next||v.elapsed>=30||v.wait||
                !h?.cells.some(c=>Math.abs(v.at.x-c.x)+Math.abs(v.at.z-c.z)===1))return false;
        }else if(v.phase==='serve'){
            if(!site||v.next||v.lane!==SEAT||!sameCell(v.at,front(site))||v.wait||
                v.elapsed>=(isBranch(site)?termsFor[site.kind]:amenities[site.kind]).duration)return false;
        }else if(v.elapsed!==0)return false;
        if(v.phase==='line'&&(!site||v.next||(v.lane!==LINE&&v.lane!==SECOND_LINE)||!sameCell(v.at,front(site))))return false;
    }
    return true;
}

export function visitView(s:RuntimeState){
    const f=s.park?.flow;
    const actors=(f?.guests??[]).map(v=>{
        const site=standFor(s.park!,v);
        const shop=saleStop(s.park!,v),dest=site??shop;
        const served=v.phase==='serve'&&site;
        const {width,depth}=dest?dimensions(dest):{width:0,depth:0};
        const span=s.park?.layout?.lots.some(l=>bridge(l.kind)&&sameCell(v.at,l));
        const travel=ridePassenger(s,v)??passenger(s,v);
        return {
            serial:v.serial,id:guestId(v),phase:v.phase,score:v.score,animal:v.animal,
            ...(travel?{travel}:{}),...(v.trip?{trip:{...v.trip}}:{}),
            at:travel?{x:travel.start.x,z:travel.start.z}:streetPosition(v),wait:v.wait,habitat:v.habitat,
            heading:Math.PI-v.direction*Math.PI/2,height:span ? .173 : .086,
            site:site?{id:site.id,kind:site.kind,x:site.x+width/2,z:site.z+depth/2,turn:site.turn}:null,
            keepsake:v.order?.number&&v.phase!=='serve'?recipe(v.order.shop,v.order.item):null,
            merchant:shop&&v.order?{...v.order,x:shop.x+width/2,z:shop.z+depth/2,turn:shop.turn,elapsed:v.elapsed}:null,
            use:served?v.elapsed/amenities[served.kind].duration:0,
            needs:{...v.needs},role:roleOf(v),party:v.party,wallet:v.wallet,thought:thought(v,site?.kind)
        };
    });
    const staff=s.park?.staff?.team.flatMap(w=>w.active&&w.last&&s.tick-w.last.tick<25?
        [{role:w.role,x:w.last.x,z:w.last.z,age:s.tick-w.last.tick}]:[])??[];
    return {staff,entrance:s.visitors.length,entered:f?.entered??0,departed:f?.departed??0,usage:f?structuredClone(f.usage):[],actors};
}
export type VisitView=ReturnType<typeof visitView>;

export function countVisitors(s:RuntimeState,view:ArrivalView){
    const guests=s.park?.flow?.guests;
    if(s.park)view.capacity+=MAX_PARK_GUESTS;
    if(!guests?.length)return view;
    for(const v of guests){
        const site=standFor(s.park!,v),done=v.phase==='home'||v.phase==='meet',id=guestId(v);
        const activity=site?amenities[site.kind]:v.order?recipe(v.order.shop,v.order.item):null;
        view.active++;
        view.ids.push(id);
        if(done)view.returning++;
        else if(v.phase==='watch')view.viewing++;
        else if(v.phase==='line'||v.phase==='platform')view.queued++;
        else if(v.phase!=='serve'&&v.phase!=='aboard')view.walking++;
        view.people.push({id,phase:done?'leaving':v.phase==='watch'?'viewing':v.phase==='line'||v.phase==='platform'?'queued':'entering',feedback:null,entry:'paid',ticketAmount:TICKET_RULES.price,
            ...(activity&&v.phase==='serve'?{activity:{id:activity.id,en:activity.en}}:{})});
    }
    if(!view.open)view.reason='departing';
    return view;
}
