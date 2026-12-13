import {animals,type Wild} from './regions.ts';
import type {Activity} from './field-notes.ts';

export const STATION=2.68;
export type Resources={food:number;water:number;play:boolean;greet:boolean};
const smooth=(p:number)=>p*p*(3-2*p);
const sat=(p:number)=>Math.max(0,Math.min(1,p));
export const aquatic=(kind:Wild)=>animals[kind].zone==='ocean';
export const wet=(kind:Wild)=>aquatic(kind)||['penguin','seal','hippo','elephant','rhino'].includes(animals[kind].body)||kind==='tapir'||kind==='polarBear';
export const mealPose=(kind:Wild):Activity=>['ungulate','rhino','hippo','pony','roo'].includes(animals[kind].body)?'graze':'eat';
/** One circuit uses four activity stops. The head turns away from the
 * tangent while stationary. Feet use the interpolated journey distance.
 * Nursery twins are confined to parallel lanes. */
export function path(kind:Wild,ticks:number,supply:Resources,size=1,lane=-1){
    const spec=animals[kind],section=spec.ticks;
    const single=lane<0||spec.growth.space===3,baseX=single?0:lane===0?-1.9:1.9;
    const time=ticks/section+(lane===1||lane===-2?2:0),index=Math.floor(time)%4,u=time%1;
    const speed=sat((u-.49)/.51),progress=smooth(speed);
    // Reserve part of the long turn for the sprint so the runner goes
    // forward through the enclosure, keeping the arc and stride continuous.
    const running=spec.gesture==='sprint'||spec.gesture==='hop';
    const stretch=running?.455:0;
    const sprint=sat((u-.09)/.31);
    const distance=index===0?progress*(1-stretch):
        index===1?-stretch+stretch*2*smooth(sprint)+progress*(1-stretch):progress;
    const angle=(index+distance)*Math.PI/2;
    const rx=single?1.86:.54,rz=STATION-spec.reach*size;
    const x=baseX+rx*Math.sin(angle),z=rz*Math.cos(angle);
    const look=smooth(sat(u/.09))*smooth(sat((.49-u)/.09));
    const yaw=Math.atan2(rx*Math.cos(angle),-rz*Math.sin(angle))-(running&&index===1?0:look*Math.PI/2);
    const stop=u>=.09&&u<.4;
    const meal=mealPose(kind),water:Activity=aquatic(kind)?'checkWater':'drink';
    const activity:Activity=index===0?(supply.food?meal:'idle'):
        index===2?(supply.water?water:'idle'):index===3?'rest':
        supply.greet&&lane===-1?'greet':kind==='paradise'&&lane===-2?'display':spec.gesture;
    const moving=u>.49;
    const action:Activity=stop?activity:moving?aquatic(kind)?'swim':'wander':'idle';
    const pose=stop?smooth(sat((u-.09)/.067))*smooth(sat((.4-u)/.067)):0;
    const fraction=sat((u-.09)/.31);
    const arc=(rx+rz)*Math.PI/4;
    return {kind,index,baseX,action,activity,x,z,yaw,pose,moving,size,look,fraction,
        travel:(Math.floor(time)+distance)*arc,walk:Math.min(1,speed*(1-speed)*8),boost:supply.play};
}
export type Path=ReturnType<typeof path>;
