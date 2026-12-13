import type {ParkSlot} from '../core/park-state.ts';
import type {RuntimeState} from '../core/state.ts';

export const modeNames={
    career:['Karier','Career'],sandbox:['Sandbox','Sandbox'],
    challenge:['Tantangan','Challenge'],explorer:['Jelajah','Explorer']
} as const;
export const startingCapital=1500,challengeTicks=3000;
export type ModeResult='playing'|'won'|'expired';
export function challenge(s:RuntimeState){
    const end=s.missions.rewards.find(r=>r.missionId==='Q03');
    // The first-visitor badge retains the actual claim tick across journal
    // compaction. Completing the requirements alone is not a claim.
    const tick=end&&'tick'in end?end.tick:null;
    const result:ModeResult=tick!==null&&tick<=challengeTicks?'won':s.tick>challengeTicks?'expired':'playing';
    const last=result==='won'?tick!:Math.min(s.tick,challengeTicks);
    return {result,left:Math.ceil((challengeTicks-last)/10),elapsed:last,
        admissions:s.missions.objectives.admittedVisitorIds.length,
        watched:!!s.missions.objectives.viewingEvidence};
}
export function modeView(s:RuntimeState){
    const slot:ParkSlot=s.park?.slot??'career';
    return {slot,round:slot==='challenge'?challenge(s):null};
}
export type ModeView=ReturnType<typeof modeView>;
