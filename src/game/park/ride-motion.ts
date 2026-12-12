import type {RuntimeState} from '../core/state.ts';
import type {ParkGuest} from './guests.ts';
import {dimensions} from './catalog.ts';
import {rides,isRide,RETURN_TICKS,type RideKind,type Unit} from './rides.ts';
import {venue,type Venue} from './ride-layout.ts';
import {DISEMBARK,PLATFORM} from './fares.ts';
import {between,type RiderPose} from './transit-view.ts';

export type Anchor={x:number;y:number;z:number;angle:number;grade:number;sit:number};
const clamp=(u:number)=>Math.min(1,Math.max(0,u));
export const ease=(u:number)=>clamp(u)**2*(3-2*clamp(u));
export const circle=2*Math.PI;
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const pose=(x:number,y:number,z:number,angle=0,sit=1,grade=0):Anchor=>({x,y,z,angle,sit,grade});
export function rideProgress(u:Unit,part=0){
    const duration=rides[u.kind].duration;
    if(u.left)return ease((duration-u.left+part-DISEMBARK)/(duration-DISEMBARK));
    if(u.returning&&(rides[u.kind].through||u.kind==='waterPark'))return ease((u.returning-part)/(RETURN_TICKS-DISEMBARK));
    return 0;
}
const wide=(seat:number,count:number,spacing:number)=>(seat-(count-1)/2)*spacing;
export function ovalTrack(kind:'miniTrain'|'boats'|'coaster',a:number){
    const fast=kind==='coaster',rail=kind==='miniTrain';
    const w=fast?3.52:rail?2.43:2.21,d=fast?2.05:1.59;
    const x=w*Math.sin(a),z=d*Math.cos(a)-.24;
    // Two unequal hills: the coaster unloads at the lowest point.
    const y=fast ? .755+.65*(1-Math.cos(2*a))+.461*(1-Math.cos(a)):rail ? .611:.535;
    const slope=fast?1.3*Math.sin(2*a)+.461*Math.sin(a):0;
    return pose(x,y,z,Math.atan2(w*Math.cos(a),-d*Math.sin(a)),1,
        Math.atan2(slope,Math.hypot(w*Math.cos(a),d*Math.sin(a))));
}
export const wheelCentre={x:0,y:3.155,z:-.286,r:2.5};
export function wheelCabin(a:number){
    return pose(2.5*Math.sin(a),wheelCentre.y-2.5*Math.cos(a),wheelCentre.z,Math.PI/2);
}
export const swingTop=2.553;
export const swingLength=1.986;
export function swingArc(u:number,i:number){
    return Math.sin(3*circle*u)*Math.sin(Math.PI*u)*.698*(i?1:-1);
}
export function raft(i:number,t:number){
    const angle=circle*t;
    return pose(wide(i,3,1.404)+.733*Math.sin(angle),.614+2.122*(1-t*t*(3-2*t)),-2.84+t*5.14,
        Math.atan2(.733*circle*Math.cos(angle),5.14),1,Math.atan2(-12.732*t*(1-t),Math.hypot(.733*circle*Math.cos(angle),5.14)));
}
const arcs=(clock:number,seat:number)=>clock*circle+seat*circle/3;
function stepRoute(u:number,points:number[][]){
    const t=clamp(u)*(points.length-1),i=Math.min(points.length-2,Math.floor(t));
    const a=points[i],b=points[i+1],x=t-i;
    return pose(mix(a[0],b[0],x),mix(a[1],b[1],x),mix(a[2],b[2],x),
        Math.atan2(b[0]-a[0],b[2]-a[2]),mix(a[3]??0,b[3]??0,x));
}
export function playRoute(k:'slide'|'treehouse'|'trail',i:number){
    const x=(i?1:-1)*(k==='slide' ? .832:1.032);
    if(k==='slide')return [
        [x*1.85,.711,1.47],[x*1.85,1.118,.704],[x*1.85,1.522,-.016],[x*1.85,1.911,-.709],
        [x*1.85,2.196,-1.343],[x,1.996,-1.343,1],[x,1.924,-.81,1],[x,1.354,.042,1],
        [x,.692,.998,1],[x,.501,1.667,1]
    ];
    if(k==='trail')return [
        [x,.699,3.16],[x,1.26,2.451],[x,1.882,1.602],[x,1.672,.83],[x,1.603,0],
        [x,1.672,-.83],[x,1.882,-1.602],[x,1.26,-2.451],[x,.699,-3.16]
    ];
    return [
        [x,.688,2.109],[x,1.269,1.195],[x,1.851,.28],[x,2.434,-.623],[x,2.446,-1.431],
        [x,2.446,-1.685],[x,2.446,-1.431],[x,2.434,-.623],[x,1.851,.28],[x,1.269,1.195],[x,.688,2.109]
    ];
}
/** The art and people use the same hip pivot in tile coordinates.
 * The loading side faces local +Z. A through ride lands at local −Z. */
export function seatAt(k:RideKind,i:number,t:number):Anchor{
    switch(k){
        case 'playground':{
            const a=arcs(t,i);
            return pose(1.25*Math.sin(a),.746+.143*Math.sin(6*a)**2,1.25*Math.cos(a)-.22,a+Math.PI/2,0);
        }
        case 'slide':case 'treehouse':case 'trail':return stepRoute(t,playRoute(k,i));
        case 'swings':{
            const a=swingArc(t,i);
            return pose(wide(i,2,1.518),swingTop-swingLength*Math.cos(a),-.197+swingLength*Math.sin(a),0,1,-a*.48);
        }
        case 'carousel':{
            const a=t*circle*2+circle*i/4;
            return pose(1.648*Math.sin(a),1.046+.167*Math.cos(a*3)*Math.sin(Math.PI*t),1.648*Math.cos(a)-.21,a+Math.PI/2);
        }
        case 'miniTrain':return ovalTrack(k,t*circle+.47-i*.53);
        case 'coaster':return ovalTrack(k,t*circle*2+.473-i*.336);
        case 'wheel':return {...wheelCabin(t*circle),z:wheelCentre.z+wide(i,4,.631)};
        case 'boats':return ovalTrack(k,arcs(t,i));
        case 'dodgems':{
            const a=arcs(t*2,i);
            return pose(2.043*Math.sin(a),.481,1.371*Math.cos(a)-.23+.339*Math.sin(3*a),a+Math.PI/2+.42*Math.sin(5*a));
        }
        case 'splash':{
            const a=arcs(t,i),radius=1.163+.254*Math.sin(a*5);
            return pose(radius*Math.sin(a),.674+.16*Math.sin(6*a)**2,radius*Math.cos(a)-.19,a+Math.PI/2,0);
        }
        case 'zipline':return pose(wide(i,2,1.506),2.48-1.637*t-.387*Math.sin(t*Math.PI),3.599-7.17*t,Math.PI,1,-.15);
        case 'cableCar':return pose(wide(i,3,.694),1.943+.635*Math.sin(Math.PI*t),4.32-8.64*t,Math.PI);
        case 'waterPark':return raft(i,t);
    }
}
export function worldSeat(l:Venue,seat:Anchor):RiderPose{
    const turn=-l.turn*Math.PI/2,s=Math.sin(turn),c=Math.cos(turn),{width,depth}=dimensions(l);
    const x=l.x+width/2+seat.x*c+seat.z*s,z=l.z+depth/2+seat.z*c-seat.x*s;
    return {x,z,hips:seat.y,y:seat.y-.527,angle:seat.angle+turn,grade:seat.grade,sit:seat.sit,block:-1};
}
export function platform(l:Venue,i:number,landing:boolean){
    const spec=rides[l.kind],through=landing&&spec.through;
    return worldSeat(l,pose(wide(i,spec.seats,.626),.697,
        (spec.depth/2-(landing&&!through ? .733:.329))*(through?-1:1),landing?through?Math.PI:0:Math.PI,0));
}
export function ridePassenger(s:RuntimeState,v:ParkGuest){
    const a=v.trip;
    if(!a||!isRide(a.mode)||v.lane<PLATFORM)return;
    const p=s.park!,lot=p.layout!.lots.find(l=>l.id===a.place);
    if(!lot||!venue(lot))return;
    const u=p.fair!.units.find(r=>r.lot===lot.id)!;
    const receipt=a.number?p.fares!.receipts.find(f=>f.number===a.number):null;
    const standing=platform(lot,receipt?.end?a.seat:a.slot,!!receipt?.end);
    const position=(part:number)=>{
        if(!receipt)return standing;
        const seat=worldSeat(lot,seatAt(lot.kind,receipt.seat,receipt.end?1:rideProgress(u,part)));
        const age=s.tick+part-(receipt.end||receipt.tick);
        if(age>=DISEMBARK)return receipt.end?standing:seat;
        const smooth=ease(age/DISEMBARK);
        const step=receipt.end?between(seat,standing,smooth):between(standing,seat,smooth);
        step.hips+=.119*Math.sin(smooth*Math.PI);
        return step;
    };
    return {start:position(0),end:position(1),seat:a.seat,station:a.place,mode:a.mode};
}
