import {animals,isWild,type ResidentKind} from './regions.ts';
import type {SpeciesId} from '../core/species.ts';
import type {Activity} from './field-notes.ts';
import {cycles as life,age,sizeAt} from './life.ts';

const interval=(kind:ResidentKind)=>isWild(kind)?animals[kind].ticks:life[kind].space===3?196:life[kind].space===2?160:120;
/** The nursery includes its own care. Needs decay until the corresponding
 * stop and recover during it. A new arrival starts fed and watered. */
export function nurseryCare(kind:ResidentKind,ticks:number,lane:number){
    const phase=ticks/interval(kind);
    const reserve=(stop:number,rate:number)=>{
        const elapsed=(phase+lane*2-stop+4-.09)%4;
        const since=elapsed<.24?Math.min(phase-elapsed,3.76)*Math.max(0,1-elapsed/.24):
            Math.min(phase,elapsed-.24);
        return Math.round(100-rate*Math.max(0,since));
    };
    const wild=isWild(kind);
    const food=reserve(wild?0:2,8),water=reserve(wild?2:0,10),rest=reserve(3,7);
    return {food,water,rest,welfare:Math.round((food+water+rest)/3)};
}
const reach:Record<SpeciesId,number>={
    'ara-ararauna':.34,'elephas-maximus':1.36,'panthera-leo':.76,
    'giraffa-sp':1.21,'equus-quagga':.77
};
/** Two separate lanes unless a full pen is needed. Each stop includes
 * a gradual turn in place before the active feeding or resting pose. */
export function route(kind:SpeciesId,ticks:number,lane:number){
    const spec=life[kind],scale=sizeAt(kind,ticks),stage=age(kind,ticks);
    const x0=spec.room===1?0:lane===0?-1.85:1.85;
    const reachZ=2.64-reach[kind]*scale;
    const r=spec.room===1?1.24:.62;
    const length=interval(kind);
    const phase=ticks/length+lane*2,time=phase%4;
    const index=Math.floor(time),u=time-index;
    const a=index*Math.PI/2;
    const activity:Activity=index===0?'drink':index!==2?index===3?'rest':'idle':
        kind==='giraffa-sp'?'browse':kind==='equus-quagga'?'graze':'eat';
    // At each station face outwards, then return to the path tangent.
    const sweep=.58,start=.42;
    const progress=Math.max(0,(u-start)/sweep);
    const t=progress*progress*(3-2*progress);
    const theta=a+t*Math.PI/2;
    const x=x0+Math.sin(theta)*r,z=-Math.cos(theta)*reachZ;
    const stop=u>=.09&&u<.33;
    const turn=u<.09?1-u/.09:u>.33?Math.min(1,(u-.33)/.09):0;
    const yaw=Math.atan2(Math.cos(theta)*r,Math.sin(theta)*reachZ)+(1-turn)*Math.PI/2;
    const action:Activity=stop?activity:t>0?'wander':'idle';
    const travel=Math.floor(phase)+t;
    return {stage,scale,x,z,yaw,action,moving:t>0,travel};
}
