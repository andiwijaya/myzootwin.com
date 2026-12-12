import type {RuntimeState} from '../core/state.ts';

/** Earned gates already present on imported careers count without
 * replaying a claim. Level three requires a claimed visitor mission. */
export function careerLevel(s:RuntimeState){
    const claimed=new Set(s.missions.rewards.map(r=>r.missionId));
    return claimed.has('Q03')?3:claimed.has('Q01')?2:1;
}
