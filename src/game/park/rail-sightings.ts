import type {ParkState} from '../core/park-state.ts';
import type {ZooSaveV5} from '../core/zebra-state.ts';
import type {Train} from './train.ts';
import {alignment,type Alignment,type Route} from './railway.ts';
import {safe,shape} from './catalog.ts';

export const DWELL=40;
export interface Encounter {
    lap:number;step:number;left:number;
    operation:number;command:number;tick:number;
    animal:string;habitat:string;x:number;z:number;
}
export type Trek={route:Route;visits:Encounter[]};

export function restart(t:Train){
    if(t.trek?.visits.length===1)delete t.trek;
}
/** A complete circuit runs from the paid gate departure up to the next
 * gate. A forced stop or a fresh departure cancels only unfinished pairs. */
export function newView(t:Train,habitat:string){
    const entries=t.trek?.visits??[];
    return t.run==='open'&&t.starts>0&&entries.length<2&&entries[0]?.habitat!==habitat&&
        t.step!==entries[0]?.step&&!!t.route&&t.left<DWELL;
}
export function recordView(t:Train,event:Omit<Encounter,'lap'|'step'|'left'>){
    if(!t.route||!newView(t,event.habitat))return;
    const trek=t.trek??={route:structuredClone(t.route),visits:[]};
    trek.visits.push({...event,lap:t.starts,step:t.step,left:t.left});
}
function elapsed(line:Alignment,at:number,left:number){
    const offset=(step:number)=>(step-line.stops[0].stop+line.length)%line.length;
    const dist=offset(at);
    const here=line.stops.some(station=>station.stop===at);
    if(here!==!!left)return -1;
    const stops=line.stops.filter(s=>offset(s.stop)<dist).length;
    return dist+stops*(DWELL-1)+(here?DWELL-left:0);
}
export function validTrek(s:ZooSaveV5,p:ParkState,t:Train){
    if(!Object.hasOwn(t,'trek'))return true;
    const r=t.trek;
    if(!r||!shape(r,'route,visits')||!Array.isArray(r.visits)||![1,2].includes(r.visits.length))return false;
    const a=alignment(r.route);
    if(!a.ok)return false;
    const {line}=a;
    let zero:number|undefined,previous:Encounter|undefined;
    for(const e of r.visits){
        if(!shape(e,'animal,command,habitat,lap,left,operation,step,tick,x,z')||
            !safe(e.tick,(previous?.tick??-1)+1,s.tick)||
            !safe(e.command,(previous?.command??0)+1,s.economy.nextCommand-1)||
            !safe(e.operation,(previous?.operation??0)+1,p.nextOperation-1)||
            !safe(e.step,0,line.length-1)||!safe(e.left,0,DWELL-1)||!safe(e.lap,1,t.starts)||
            !Number.isFinite(e.x)||!Number.isFinite(e.z)||
            !s.animals.some(v=>v.id===e.animal&&v.habitatId===e.habitat)||
            !s.world.habitats.some(h=>h.id===e.habitat)||
            (t.seen.length<3&&!t.seen.includes(e.habitat)))return false;
        const eye=line.steps[e.step];
        const duration=elapsed(line,e.step,e.left);
        if(Math.hypot(e.x-eye.x,e.z-eye.z)>13.5||duration<1||
            previous&&(e.habitat===previous.habitat||e.step===previous.step||e.lap!==previous.lap||
                e.tick-duration!==zero))return false;
        zero=e.tick-duration;previous=e;
    }
    if(r.visits.length===2)return true;
    return t.run==='open'&&t.starts===previous?.lap&&JSON.stringify(t.route)===JSON.stringify(r.route)&&
        safe(t.step,0,line.length-1)&&safe(t.left,0,DWELL)&&s.tick-elapsed(line,t.step,t.left)===zero;
}
