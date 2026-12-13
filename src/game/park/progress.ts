import {modeView} from './modes.ts';
import {providedGrounds} from '../core/park-state.ts';
import type {RuntimeState} from '../core/state.ts';

/** Proofs survive compaction, building moves and closed attractions. Old
 * mission rewards already paid into the ledger must never be paid again.
 * Five points per level, including credit for work between milestones. */
export const STEP=5,TOP=30;
function basePoints(s:RuntimeState){
    const earned=s.missions.rewards;
    if(!earned.some(m=>m.missionId==='Q03'))return earned.some(m=>m.missionId==='Q02')?8:
        earned.some(m=>m.missionId==='Q01')?5:0;
    if(!earned.some(m=>m.missionId==='Q04'))return 10;
    let score=15;
    for(const stage of [s.elephantGrove,s.lionSavanna,s.giraffePlains]){
        const count=stage?.missions.rewards.length??0;
        if(count<4)return score+[0,5,7,9][count];
        score+=10;
    }
    // The first 60 visit points cover the original five habitats. Zebra
    // missions give additional credit, even if completed before migration.
    const f=s.visitorFlow.feedback;
    return score+Math.max(0,f.scored+f.positive-60)+(s.zebraGrasslands?.missions.rewards.length??0)*STEP;
}
const levelFor=(xp:number)=>Math.min(TOP,1+Math.floor(xp/STEP));
/** A mode's tool access does not confer career XP. */
export const careerLevel=(s:RuntimeState)=>s.park&&providedGrounds(s.park.slot)?TOP:levelFor(basePoints(s));
export function careerView(s:RuntimeState){
    const xp=basePoints(s),level=careerLevel(s);
    const f=s.visitorFlow.feedback;
    const rows=[s.missions,s.elephantGrove?.missions,s.lionSavanna?.missions,s.giraffePlains?.missions,s.zebraGrasslands?.missions];
    const achievements=rows.map(row=>row?.rewards.map(r=>r.missionId)??[]);
    const current=rows.find(m=>!m||m.rewards.length<4)?.currentId;
    return {level,xp,mode:modeView(s),visits:f.scored,positive:f.positive,achievements,current:current??null,
        remaining:level<TOP?level*STEP-xp:0,credit:Math.min(60,f.scored+f.positive)};
}
export type CareerView=ReturnType<typeof careerView>;
