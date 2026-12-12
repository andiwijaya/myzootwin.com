import type { ArrivalView } from '../visitors/arrivals.ts';
import type {Point,RuntimeState,Visitor} from '../core/state.ts';
import type {ZooSaveV5} from '../core/zebra-state.ts';
import type {ParkState} from '../core/park-state.ts';
import {admissionProofs,totals} from '../economy/journal.ts';
import {TICKET_RULES} from '../economy/tickets.ts';
import {bridge,dimensions,front,safe,sameCell,shape,step,tag,type Lot} from './catalog.ts';
import {findWay,network,pathMask,type Network} from './paths.ts';
import {amenities,amenityList,benefit,condition,isAmenity,receive,validCondition,type Amenity,type Vitals} from './amenities.ts';

export const EDGE_TICKS=12;
type Phase='walk'|'serve'|'home';
export interface ParkGuest {
    serial:number;paid:number;started:number;habitat:string;animal:number;
    at:Point;next:Point|null;progress:number;direction:number;
    phase:Phase;lot:number;elapsed:number;needs:Vitals;score:number;
}
export interface Use {kind:Amenity;count:number;gain:number}
export interface Flow {entered:number;departed:number;guests:ParkGuest[];usage:Use[]}
const initial=():Flow=>({entered:0,departed:0,guests:[],usage:[]});
export const guestId=(v:ParkGuest)=>'arrival-'+v.serial;
type Stand=Lot & {kind:Amenity};
export function isStand(l:Lot):l is Stand{return isAmenity(l.kind)}
export const standFor=(p:ParkState,v:ParkGuest)=>p.layout?.lots.find((l):l is Stand=>l.id===v.lot&&isStand(l));
export function pickStop(p:ParkState,v:Vitals){
    const available=p.layout?.lots.filter(isStand).filter(l=>benefit(v,l.kind)>0&&!p.flow?.guests.some(g=>g.lot===l.id));
    if(!available?.length)return;
    const popularity=(l:Stand)=>p.flow?.usage.find(u=>u.kind===l.kind)?.count??0;
    return available.sort((a,b)=>popularity(a)-popularity(b)||a.id-b.id)[0];
}
function welcome(s:RuntimeState,park:ParkState,v:Visitor){
    if(!v.arrival||!v.journey?.viewed||!v.journey.habitatId||v.entry?.status!=='paid'||v.entry.tick===null)return;
    const needs=condition(46);
    const site=pickStop(park,needs);
    if(!site)return;
    const next:ParkGuest={
        serial:v.arrival.serial,paid:v.entry.tick,started:s.tick,habitat:v.journey.habitatId,
        animal:v.satisfaction??0,at:{...s.world.gate},next:null,progress:0,direction:0,
        phase:'walk',lot:site.id,elapsed:0,needs,score:0
    };
    const flow=park.flow??=initial();
    flow.entered++;flow.guests.push(next);
    s.visitors=s.visitors.filter(other=>other!==v);
}
function returnHome(v:ParkGuest){v.phase='home';v.lot=0;v.elapsed=0}
function serve(flow:Flow,v:ParkGuest,stand:Stand){
    if(++v.elapsed<amenities[stand.kind].duration)return;
    const gain=receive(v.needs,stand.kind);
    if(gain){
        let stats=flow.usage.find(row=>row.kind===stand.kind);
        if(!stats){stats={kind:stand.kind,count:0,gain:0};flow.usage.push(stats)}
        stats.count++;stats.gain+=gain;v.score=Math.min(100,v.score+gain);
    }
    returnHome(v);
}
function walk(v:ParkGuest,goal:Point,nav:Network){
    if(!v.next){
        const next=findWay(nav,v.at,goal)[1];
        if(!next)return;
        v.next=next;
        v.direction=step.findIndex(d=>v.at.x+d.x===next.x&&v.at.z+d.z===next.z);
    }
    if(++v.progress===EDGE_TICKS){v.at=v.next;v.progress=0;v.next=null}
}
/** Use the same paid identity after its actual observation. The core has
 * already finalized the animal feedback before the visitor joins the park. */
export function stepParkVisits(s:RuntimeState){
    const p=s.park;
    if(!p?.layout)return;
    const flow=p.flow;
    if(flow?.guests.length){
        const nav=network(s);
        for(const v of flow.guests){
            if(!s.visitorFlow.open&&v.phase==='walk')returnHome(v);
            const site=standFor(p,v);
            if(v.phase==='serve'&&site){serve(flow,v,site);continue}
            const goal=site?front(site):s.world.gate;
            if(v.next||!sameCell(v.at,goal)){walk(v,goal,nav);continue}
            if(site){v.phase='serve';v.elapsed=0;continue}
            flow.guests=flow.guests.filter(other=>other!==v);
            flow.departed++;
        }
    }
    if(!s.visitorFlow.open||p.flow?.guests.length)return;
    const ready=s.visitors.find(v=>v.phase==='exiting'&&v.journey?.viewed&&
        v.position.x===s.world.gate.x+.5&&v.position.z===s.world.gate.z+.5);
    if(ready)welcome(s,p,ready);
}
function validPoint(p:Point,nav:Network){
    return shape(p,'x,z')&&Number.isInteger(p.x)&&Number.isInteger(p.z)&&nav.parent.has(tag(p));
}
export function validFlow(core:ZooSaveV5,park:ParkState){
    const f=park.flow;
    if(!f)return !Object.hasOwn(park,'flow');
    if(!park.layout||!shape(f,'departed,entered,guests,usage')||!Array.isArray(f.guests)||f.guests.length>1||
        !safe(f.entered,1,totals(core).counts.ticket)||!safe(f.departed)||f.entered!==f.departed+f.guests.length||
        !Array.isArray(f.usage)||f.usage.length>amenityList.length)return false;
    const used=new Set<Amenity>();
    let count=0;
    for(const u of f.usage){
        if(!shape(u,'count,gain,kind')||!isAmenity(u.kind)||used.has(u.kind)||!safe(u.count,1,f.entered)||
            !safe(u.gain,u.count,u.count*amenities[u.kind].points))return false;
        used.add(u.kind);count+=u.count;
    }
    if(count>f.entered)return false;
    if(!f.guests.length)return true;
    const nav=network({...core,park}),ids=new Set(core.visitors.map(v=>v.id));
    for(const v of f.guests){
        if(!shape(v,'animal,at,direction,elapsed,habitat,lot,needs,next,paid,phase,progress,score,serial,started')||
            !safe(v.serial,1,core.visitorFlow.nextSerial-1)||!safe(v.paid,0,core.tick)||!safe(v.started,v.paid,core.tick)||
            !safe(v.animal,0,100)||!safe(v.score,0,100)||!validCondition(v.needs)||!safe(v.direction,0,3)||
            typeof v.habitat!=='string'||!/^[-a-z0-9]{1,48}$/.test(v.habitat)||
            !validPoint(v.at,nav)||!safe(v.progress,0,EDGE_TICKS-1)||!safe(v.elapsed)||!safe(v.lot)||
            !['walk','serve','home'].includes(v.phase))return false;
        if(ids.has(guestId(v)))return false;
        ids.add(guestId(v));
        const paid=admissionProofs(core).find(a=>a.visitorId===guestId(v));
        if(paid){
            if(paid.tick!==v.paid||paid.entry?.price!==TICKET_RULES.price||paid.entry.habitatId!==v.habitat)return false;
        }else if(v.serial>core.economy.checkpoint.visitorThrough||v.paid>core.economy.checkpoint.lastTick)return false;
        if(v.next){
            const d=step[v.direction];
            if(v.progress===0||!validPoint(v.next,nav)||v.at.x+d.x!==v.next.x||v.at.z+d.z!==v.next.z||
                !(pathMask(v.at,nav)&(1<<v.direction)))return false;
        }else if(v.next!==null||v.progress!==0)return false;
        const site=standFor(park,v);
        if(v.phase==='home'?v.lot!==0:!site)return false;
        if(v.phase==='serve'){
            if(!site||v.next||!sameCell(v.at,front(site))||v.elapsed>=amenities[site.kind].duration)return false;
        }else if(v.elapsed!==0)return false;
    }
    return true;
}

export function visitView(s:RuntimeState){
    const f=s.park?.flow;
    const actors=(f?.guests??[]).map(v=>{
        const site=standFor(s.park!,v),next=v.next??v.at;
        const t=v.progress/EDGE_TICKS,served=v.phase==='serve'&&site;
        const {width,depth}=site?dimensions(site):{width:0,depth:0};
        const span=s.park?.layout?.lots.some(l=>bridge(l.kind)&&sameCell(v.at,l));
        return {
            serial:v.serial,id:guestId(v),phase:v.phase,score:v.score,animal:v.animal,
            at:{x:v.at.x+.5+(next.x-v.at.x)*t,z:v.at.z+.5+(next.z-v.at.z)*t},
            heading:Math.PI-v.direction*Math.PI/2,height:span ? .173 : .086,
            site:site?{id:site.id,kind:site.kind,x:site.x+width/2,z:site.z+depth/2,turn:site.turn}:null,
            use:served?v.elapsed/amenities[served.kind].duration:0,
            needs:{...v.needs}
        };
    });
    return {entered:f?.entered??0,departed:f?.departed??0,usage:f?structuredClone(f.usage):[],actors};
}
export type VisitView=ReturnType<typeof visitView>;

export function countVisitors(s:RuntimeState,view:ArrivalView){
    const guests=s.park?.flow?.guests;
    if(!guests?.length)return view;
    for(const v of guests){
        const site=standFor(s.park!,v),done=v.phase==='home',id=guestId(v);
        const activity=site?amenities[site.kind]:null;
        view.active++;view.capacity++;
        view.ids.push(id);
        if(done)view.returning++;
        else if(v.phase!=='serve')view.walking++;
        view.people.push({id,phase:done?'leaving':'entering',feedback:null,entry:'paid',ticketAmount:TICKET_RULES.price,
            ...(activity&&v.phase==='serve'?{activity:{id:activity.id,en:activity.en}}:{})});
    }
    if(!view.open)view.reason='departing';
    return view;
}
