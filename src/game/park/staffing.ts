import type {RuntimeState} from '../core/state.ts';
import type {ParkRuntime} from '../persistence/save-v6.ts';
import type {Reason} from './planner.ts';
import {shape,safe} from './catalog.ts';
import {transfer} from './accounts.ts';
import {careerLevel} from './progress.ts';
import {roster,zoneOK,isProfession,jobs,budget,recordCost,paymentCode,worker,type Profession} from './roles.ts';
import {hasRoute} from './work.ts';

export interface StaffCommand {
    command:number;operation:number;
    role:Profession;action:'hire'|'stop'|'start'|'assign'|'train'|'budget';
    zone:number;cap:number;reserve:number;
}
export function prepareStaff(s:RuntimeState,q:StaffCommand){
    const fail=(reason:Reason)=>({ok:false,reason} as const);
    if(!s.park||s.schemaVersion!==5||!shape(q,'action,cap,command,operation,reserve,role,zone')||
        !isProfession(q.role)||!safe(q.cap,0,9999)||!safe(q.reserve,0,9999)||!zoneOK(s.park,q.zone))return fail('invalid');
    if(q.command!==s.economy.nextCommand||q.operation!==s.park.nextOperation||
        !safe(q.command+1)||!safe(q.operation+1))return fail('stale');
    const role=q.role,level=careerLevel(s),spec=jobs[role];
    if(level<5||q.action!=='budget'&&level<spec.level)return fail('locked');
    const state=structuredClone(s) as ParkRuntime;
    const r=state.park.staff??=roster(),row=worker(r,role);
    if(q.action==='budget'){
        if(q.cap===r.cap&&q.reserve===r.reserve)return fail('unchanged');
        r.cap=q.cap;r.reserve=q.reserve;
    }else if(q.action==='hire'){
        if(row)return fail('unchanged');
        if(!hasRoute(s,q.zone))return fail('access');
        r.team.push({role,zone:q.zone,since:s.tick,active:true,trained:false,count:0,gain:0,goods:0,refills:0,last:null});
    }else{
        if(!row)return fail('missing');
        switch(q.action){
            case 'assign':
                if(row.zone===q.zone)return fail('unchanged');
                if(!hasRoute(s,q.zone))return fail('access');
                row.zone=q.zone;row.since=s.tick;break;
            case 'start':
            case 'stop':
                if(row.active===(q.action==='start'))return fail('unchanged');
                if(q.action==='start'&&!hasRoute(s,row.zone))return fail('access');
                row.active=!row.active;row.since=s.tick;break;
            case 'train':{
                if(row.trained)return fail('unchanged');
                if(level<spec.training)return fail('locked');
                const reason=budget(s,r,spec.tuition);
                if(reason)return fail(reason);
                if(!transfer(state,'training',spec.tuition,paymentCode(role)))return fail('funds');
                recordCost(r,state.tick,spec.tuition);
                row.trained=true;break;
            }
            default:return fail('invalid');
        }
    }
    state.economy.nextCommand++;state.park.nextOperation++;
    return {ok:true,state} as const;
}
