import type {RuntimeState} from '../core/state.ts';

/** Use permanent proofs only. Moving a store or closing a habitat cannot
 * lower a career, and rebuilding an item never grants a second award. */
export function careerLevel(s:RuntimeState){
    const claimed=new Set(s.missions.rewards.map(r=>r.missionId));
    if(!claimed.has('Q03'))return claimed.has('Q01')?2:1;
    if(!claimed.has('Q04'))return 3;
    const progress=[s.elephantGrove,s.lionSavanna,s.giraffePlains];
    let level=4;
    for(const stage of progress){
        const earned=stage?.missions.rewards.length??0;
        if(earned<4)return level+(earned?1:0);
        level+=2;
    }
    // A completed observation contributes one point. A comfortable
    // encounter contributes a second. The initial 60 cover the base zoo.
    const f=s.visitorFlow.feedback;
    return Math.min(30,level+Math.floor(Math.max(0,f.scored+f.positive-60)/5));
}
