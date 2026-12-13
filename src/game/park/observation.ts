import type {RuntimeState,Visitor,VisitorInterruption} from '../core/state.ts';
import {macawRuntimeView} from '../core/runtime-state.ts';
import {captureVisitorObjective} from '../missions/visitor-objective.ts';
import {completeFeedback,interruptedFeedback,observeHabitat,SATISFACTION_RULES} from '../visitors/satisfaction.ts';
import {streetPosition} from './traffic.ts';
import type {ParkGuest} from './guests.ts';

/** A short-lived view of the same paid visit lets the species and mission
 * rules consume their original evidence. It never enters the gate array. */
function observer(v:ParkGuest):Visitor{
    const id='arrival-'+v.serial;
    return {id,phase:'viewing',position:streetPosition(v),route:[v.at],routeIndex:0,
        satisfaction:null,experience:{samples:v.elapsed,occupiedSamples:v.occupied,welfareHundredths:v.welfare,feedback:null},
        entry:{status:'paid',tick:v.paid,reason:'none'},admissionId:'admission-'+id,arrival:null,
        journey:{habitatId:v.habitat,heading:Math.PI-v.direction*Math.PI/2,dwellTicks:v.elapsed,
            queuedTicks:0,viewed:false,startedTick:v.started}};
}
export function interrupt(s:RuntimeState,v:ParkGuest,reason:Exclude<VisitorInterruption,'none'>){
    if(v.phase==='watch'||v.phase==='approach')interruptedFeedback(s,observer(v),reason);
}
export function faceHabitat(s:RuntimeState,v:ParkGuest){
    const habitat=s.world.habitats.find(h=>h.id===v.habitat);
    if(!habitat)return;
    const mid=habitat.cells.reduce((p,c)=>({x:p.x+c.x-v.at.x,z:p.z+c.z-v.at.z}),{x:0,z:0});
    v.direction=Math.abs(mid.x)>Math.abs(mid.z)?mid.x>0?1:3:mid.z>0?2:0;
}
export function look(s:RuntimeState,v:ParkGuest){
    const person=observer(v),e=person.experience!;
    observeHabitat(s,person);
    v.elapsed=e.samples;v.occupied=e.occupiedSamples;v.welfare=e.welfareHundredths;
    if(e.samples!==SATISFACTION_RULES.observationTicks||!completeFeedback(s,person))return;
    s.visitorFlow.viewedTotal++;
    v.animal=person.satisfaction??0;
    person.journey!.viewed=true;
    captureVisitorObjective({...macawRuntimeView(s),visitors:[person]});
    return {visitorId:person.id,habitatId:v.habitat};
}
