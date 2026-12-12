import type { CareOffer, CareChoice } from '../economy/macaw-starter.ts';
import type { StarterQuote } from '../economy/starter.ts';
import type { FirstMissionGuide } from './onboarding.ts';

export type StarterCommand='review'|'another'|'cancel'|'confirm'|CareChoice;
export interface StarterView {
    stage:FirstMissionGuide['stage']|'welcome'|'care';
    command:number;
    quote:StarterQuote|null;
    reward:number;
    care:null|{
        offers:Record<CareChoice,CareOffer>;
        fed:number;watered:number;food:number;water:number;
        streak:number;seconds:number;threshold:number;ready:boolean;
        names:string[];
    };
    preview:boolean;
    saving:boolean;
    error:'storage'|'stale'|'funds'|'capacity'|'access'|'busy'|'full'|null;
}
