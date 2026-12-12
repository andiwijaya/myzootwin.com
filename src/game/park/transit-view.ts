import type {RuntimeState} from '../core/state.ts';
import type {ParkGuest} from './guests.ts';
import {PLATFORM,COACH,EXIT_BAY,DISEMBARK} from './fares.ts';
import {sameCell} from './catalog.ts';
import {along,railPoint,trackStep,type Alignment,type Sample,type Station} from './railway.ts';
import {railLine,stopAt,journey,DWELL,type Train} from './train.ts';

export const CENTRES=[2.21,.74,-.74];
export const SEAT_HEIGHT=.77;
export const wheelRadius=.152;
export function departure(line:Alignment,t:Train,id:number){
    const distance=journey(line,t.step,id);
    return Math.max(0,t.left-1)+distance+(DWELL-1)*line.stops.filter(stop=>{
        const delta=(stop.stop-t.step+line.length)%line.length;
        return delta>0&&delta<=distance;
    }).length;
}
/** A short ease at each end of the stroke reduces speed continuously to
 * zero without changing the authoritative time between stations. */
export function rolling(line:Alignment,t:Train,fraction=0){
    const cursor=t.step+(t.run==='closed'||t.left>1?0:fraction);
    for(const s of line.stops){
        const error=cursor-s.stop;
        const delta=error-Math.round(error/line.length)*line.length;
        const u=Math.abs(delta)/8;
        if(u<1)return cursor-delta*(1-u)**2;
    }
    return cursor;
}
export function carriage(line:Alignment,distance:number,index:number){
    return railPoint(line,distance+CENTRES[index]*trackStep);
}
export interface RiderPose extends Sample {hips:number;sit:number}
function chair(line:Alignment,distance:number,seat:number):RiderPose{
    const c=carriage(line,distance,1+Math.floor(seat/2)),d=along(c.angle),offset=seat%2?-.347:.265;
    const shift=offset*Math.cos(c.grade)-SEAT_HEIGHT*Math.sin(c.grade);
    return {...c,x:c.x+d.x*shift,z:c.z+d.z*shift,hips:c.y+SEAT_HEIGHT*Math.cos(c.grade)+offset*Math.sin(c.grade),sit:1};
}
function doorstep(stop:Station,slot:number,exit:boolean):RiderPose{
    const d=along(stop.angle),m=exit?1.29:.75;
    const alongTrack=exit?(slot%4-1.5)*.544:(slot-1.5)*.612;
    return {x:stop.at.x+.5+stop.out.x*m+d.x*alongTrack,z:stop.at.z+.5+stop.out.z*m+d.z*alongTrack,
        y:.246,grade:0,angle:stop.angle+(exit?1:-1)*Math.PI/2,hips:.773,sit:0,block:-1};
}
export function between(a:RiderPose,b:RiderPose,x:number){
    const diff=b.angle-a.angle;
    return {...a,x:a.x+(b.x-a.x)*x,z:a.z+(b.z-a.z)*x,hips:a.hips+(b.hips-a.hips)*x,
        angle:a.angle+Math.atan2(Math.sin(diff),Math.cos(diff))*x,grade:a.grade+(b.grade-a.grade)*x,
        sit:a.sit+(b.sit-a.sit)*x};
}
export function passenger(s:RuntimeState,v:ParkGuest){
    if(v.lane<PLATFORM)return null;
    const t=s.park?.train,line=railLine(t);
    if(!line||!t)return null;
    const index=line.stops.findIndex(stop=>sameCell(v.at,stop.door));
    if(index<0)return null;
    const stop=line.stops[index],waiting=v.lane<COACH;
    const ticket=s.park?.fares?.receipts.find(r=>r.number===v.trip?.number);
    const curb=doorstep(stop,waiting?v.lane-PLATFORM:v.lane-EXIT_BAY,!waiting&&v.phase!=='aboard');
    function pose(part:number){
        if(!line||!t||!ticket)return curb;
        const seated=chair(line,rolling(line,t,part),ticket.seat);
        const age=s.tick+part-(ticket.end||ticket.tick);
        if(!ticket.end&&age>=7)return seated;
        const wait=doorstep(stop,v.trip!.slot,false);
        const ratio=Math.min(1,age/(ticket.end?DISEMBARK:7));
        const a=ratio*ratio*(3-2*ratio);
        const move=ticket.end?between(seated,curb,a):between(wait,seated,a);
        move.hips+=.116*Math.sin(ratio*Math.PI);
        return move;
    }
    return {start:pose(0),end:pose(1),seat:ticket?.seat??-1,station:index,mode:'train' as const};
}
export function departureBell(before:Train|null,current:Train|null,elapsed:number){
    if(!before||!current||elapsed<=0||!before.left||current.left||
        current.run==='closed'||before.run==='closed'||elapsed<before.left)return false;
    const line=railLine(current);
    return !!line&&stopAt(line,before.step)>=0&&
        (before.step+elapsed-before.left+1)%line.length===current.step;
}
