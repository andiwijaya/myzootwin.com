import {prepareProvision,type Provision} from './zone-care.ts';
import {prepareChoice,type Choice} from './contracts.ts';
import {prepareStamp,type Stamp} from './journal.ts';
import {prepareFamily,type Pair} from './family.ts';
import {prepareResident,type ResidentCommand} from './residents.ts';
import {prepareRide,type RideCommand} from './ride-operations.ts';
import {prepareRail,type RailOrder} from './rail-editor.ts';
import {prepareStaff,type StaffCommand} from './staffing.ts';
import type {RuntimeState} from '../core/state.ts';
import type {ParkRuntime} from '../persistence/save-v6.ts';
import {safe,shape} from './catalog.ts';
import {counter,purchase} from './market.ts';
import {choices,isShop,MAX_STOCK,PACK,type ShopKind} from './menu.ts';
import {prepareEdit,type Quote,type Reason} from './planner.ts';

export const actions=['item','price','mode','pack','claim'] as const;
export type Action=typeof actions[number];
export interface Operation {command:number;operation:number;action:Action;shop:ShopKind}
export type ParkCommand=Quote|Operation|StaffCommand|RailOrder|RideCommand|ResidentCommand|Pair|Stamp|Choice|Provision;

export function prepareCommand(s:RuntimeState,q:ParkCommand){
    const fail=(reason:Reason)=>({ok:false,reason} as const);
    if(!q||typeof q!=='object')return fail('invalid');
    if(s.park?.slot==='explorer'&&!('subject'in q)&&!('resident'in q))return fail('locked');
    if('range'in q)return prepareProvision(s,q);
    if('contract'in q)return prepareChoice(s,q);
    if('subject'in q)return prepareStamp(s,q);
    if('nursery'in q)return prepareFamily(s,q);
    if('resident'in q)return prepareResident(s,q);
    if('ride'in q)return prepareRide(s,q);
    if('railEdit'in q)return prepareRail(s,q);
    if('role'in q)return prepareStaff(s,q);
    if('draft'in q)return prepareEdit(s,q);
    if(!s.park||s.schemaVersion!==5||!shape(q,'action,command,operation,shop')||
        !actions.includes(q.action)||!isShop(q.shop))return fail('invalid');
    if(q.command!==s.economy.nextCommand||q.operation!==s.park.nextOperation||
        !safe(q.command+1)||!safe(q.operation+1))return fail('stale');
    const state=structuredClone(s) as ParkRuntime;
    const m=state.park.market,row=counter(state.park,q.shop);
    if(!m||!row||!state.park.layout?.lots.some(l=>l.kind===q.shop))return fail('missing');
    switch(q.action){
        case 'item':
            if(choices(row.shop)<2)return fail('unchanged');
            row.item=(row.item+1)%choices(row.shop);break;
        case 'price':
            row.value=!row.value;break;
        case 'mode':
            row.auto=!row.auto;break;
        case 'pack':
            if(row.stock+PACK>MAX_STOCK)return fail('limit');
            if(!purchase(state,row,PACK,true))return fail('funds');
            break;
        case 'claim':
            if(row.shop!=='fruit'||m.first.length!==3||new Set(m.first.map(r=>r.guest)).size!==3)return fail('locked');
            if(m.claimed)return fail('unchanged');
            m.claimed=true;
            if(state.park.passport?.pin==='fruit'){
                state.park.passport.pin=null;
                if(!state.park.passport.awards.length)delete state.park.passport;
            }
            break;
    }
    state.economy.nextCommand++;state.park.nextOperation++;
    return {ok:true,state} as const;
}
