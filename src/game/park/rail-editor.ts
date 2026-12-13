import {newView,recordView} from './rail-sightings.ts';
import type {Point,RuntimeState} from '../core/state.ts';
import type {ParkRuntime} from '../persistence/save-v6.ts';
import {blankLayout,bridge,catalog,step,LOT_LIMIT,safe,shape,SWEEP_LIMIT,tag,type Lot} from './catalog.ts';
import {invalidTerrain,network,reserved} from './paths.ts';
import {landCell,landReserve} from './land.ts';
import {transfer} from './accounts.ts';
import {careerLevel} from './progress.ts';
import {alignment,clearance,type Route,type Alignment,type RailProblem} from './railway.ts';
import {fieldNotes,halt,railLine,occupied,unlocked,vehicle,validTitle,liveries,themes,REPAIRS,DWELL} from './train.ts';
import type {Reason} from './planner.ts';

export const railActions=['roads','build','remove','open','close','platform','fault','repair','paint','name','theme','spot','revisit'] as const;
export type RailAction=typeof railActions[number];
export interface RailDraft {rail:RailAction;route?:Route;index?:number;label?:string}
export interface RailOrder {command:number;operation:number;railEdit:RailDraft;price:number}
type Problem=Reason|RailProblem|'station'|'mechanic'|'level'|'safari';
type Proposal={price:number;reason:Problem|null;paths?:Lot[]};
const failure=(reason:Problem,price=0):Proposal=>({reason,price});
export function railLevel(route:Route){
    return route.nodes.some(node=>node.span!==0)?23:route.third?19:9;
}
/** The two original platforms share a spine at z=9. A third stop can sit
 * beyond a freeform bend. Trace a path out from the door to the closest
 * reachable sidewalk. Never lay a road across an at-grade track. */
function approach(s:RuntimeState,line:Alignment):Proposal{
    const layout=s.park?.layout??blankLayout(),nav=network(s);
    const access=new Map<string,Point>(),previous=railLine(s.park?.train);
    function add(p:Point){if(!nav.parent.has(tag(p)))access.set(tag(p),p)}
    for(const stop of line.stops.slice(0,2)){
        if(nav.parent.has(tag(stop.door)))continue;
        // Older saves can already have the legacy road immediately south
        // of the gate. Include that first step only when it is missing.
        for(let x=s.world.gate.x;x>=stop.door.x;x--)add({x,z:9});
        for(let z=10;z<=stop.door.z;z++)add({x:stop.door.x,z});
    }
    const door=line.stops[2]?.door;
    if(door&&!nav.parent.has(tag(door))){
        const trackSpace=new Set([...line.cells,...(previous?.cells??[])].filter(([,v])=>!v.cross).map(([k])=>k));
        const queue=[door],links=new Map<string,Point|null>([[tag(door),null]]);
        let found=false;
        for(let i=0;i<queue.length&&!found;i++){
            const p=queue[i];
            if(trackSpace.has(tag(p))||nav.sites.has(tag(p))||landCell(s,p)!=='free')continue;
            for(const d of step){
                const v={x:p.x+d.x,z:p.z+d.z},k=tag(v);
                if(links.has(k))continue;
                if(access.has(k)||nav.parent.has(k)&&!bridge(nav.sites.get(k)?.kind??'dirt')){
                    for(let at:Point|null=p;at;at=links.get(tag(at))??null)add(at);
                    found=true;break;
                }
                if(v.x>=0)continue;
                links.set(k,p);queue.push(v);
            }
        }
        if(!found)return failure('road');
    }
    const paths=[...access.values()].slice(0,SWEEP_LIMIT).map((p,i):Lot=>({
        ...p,kind:'dirt',id:layout.next+i,turn:0
    }));
    if(!paths.length)return failure('unchanged');
    if(paths.length+layout.lots.length>LOT_LIMIT||!safe(layout.next+paths.length))return failure('limit');
    const price=paths.length*catalog.dirt.price,lots=[...layout.lots,...paths];
    const blocked=clearance(s,lots,line,network(s,lots).parent);
    const reason=invalidTerrain(s,lots)??(blocked==='road'&&paths.length<access.size?null:blocked)??
        (reserved(s,paths)?'busy':null);
    return {price,reason,paths};
}
function proposal(s:RuntimeState,d:RailDraft):Proposal{
    if(!d||!s.park||s.schemaVersion!==5||!railActions.includes(d.rail))return failure('invalid');
    const p=s.park,t=p.train,old=railLine(t);
    if(!unlocked(s))return failure('level');
    const build=d.rail==='build'||d.rail==='roads',selector=d.rail==='platform';
    if(!shape(d,build?'rail,route':selector?'index,rail':d.rail==='name'||d.rail==='spot'||d.rail==='revisit'?'label,rail':'rail'))return failure('invalid');
    if(build||d.rail==='remove'){
        if(t&&(t.run!=='closed'||p.flow?.guests.some(g=>occupied(g)||g.lane>=60)))return failure('busy');
        if(d.rail==='remove')return old?{price:-old.cost,reason:null}:failure('missing');
        if(!d.route)return failure('invalid');
        const a=alignment(d.route);
        if(!a.ok)return failure(a.reason);
        if(careerLevel(s)<railLevel(d.route))return failure('level');
        if(d.rail==='roads')return approach(s,a.line);
        const price=a.line.cost-(old?.cost??0);
        if(JSON.stringify(t?.route)===JSON.stringify(d.route))return failure('unchanged');
        const nav=network(s);
        return {price,reason:clearance(s,p.layout?.lots??[],a.line,nav.parent)};
    }
    if(!t||!old)return failure('missing');
    switch(d.rail){
        case 'open':
            if(t.run!=='closed')return failure('busy');
            if(t.fault)return failure('mechanic');
            if(!t.open.some(Boolean))return failure('station');
            break;
        case 'close':case 'fault':
            if(t.run!=='open')return failure('unchanged');
            break;
        case 'repair':
            if(t.run!=='closed')return failure('busy');
            if(!t.fault&&!t.wear)return failure('unchanged');
            return {price:REPAIRS,reason:null};
        case 'platform':if(!safe(d.index,0,old.stops.length-1))return failure('invalid');break;
        case 'name':if(!validTitle(d.label))return failure('invalid');
            if(d.label===t.name)return failure('unchanged');break;
        case 'revisit':
            if(!d.label||!newView(t,d.label)||t.seen.length<3&&!t.seen.includes(d.label)||
                !fieldNotes(s).some(n=>n.habitat===d.label))return failure('safari');
            break;
        case 'spot':
            if(!d.label||t.seen.length>=3||t.seen.includes(d.label)||!fieldNotes(s).some(n=>n.habitat===d.label))return failure('safari');
            break;
    }
    return {price:0,reason:null};
}
function estimate(s:RuntimeState,d:RailDraft){
    const result=proposal(s,d);
    if(!result.reason&&s.park?.slot==='sandbox'&&['roads','build','remove'].includes(d.rail))return {...result,price:0};
    if(!result.reason&&result.price>0&&s.currency-result.price<landReserve(s))return failure('funds',result.price);
    return result;
}
export function railQuote(s:RuntimeState,d:RailDraft){
    const {price,reason,paths}=estimate(s,d);
    const quote:RailOrder|null=reason?null:{command:s.economy.nextCommand,operation:s.park!.nextOperation,price,railEdit:structuredClone(d)};
    return {price,reason,quote,roads:paths?.length??0};
}
export type RailQuote=ReturnType<typeof railQuote>;
export function prepareRail(s:RuntimeState,q:RailOrder){
    const fail=(reason:Reason)=>({ok:false,reason} as const);
    if(!s.park||s.schemaVersion!==5||!shape(q,'command,operation,price,railEdit'))return fail('invalid');
    if(q.command!==s.economy.nextCommand||q.operation!==s.park.nextOperation||
        !safe(q.command+1)||!safe(q.operation+1))return fail('stale');
    const {price,reason,paths}=estimate(s,q.railEdit);
    if(reason)return fail(reason==='funds'||reason==='busy'?reason:'invalid');
    if(price!==q.price)return fail('stale');
    const state=structuredClone(s) as ParkRuntime,p=state.park,d=q.railEdit;
    if(paths){
        const l=p.layout??=blankLayout();
        l.lots.push(...paths);l.next+=paths.length;
        l.undo={remove:paths.map(v=>v.id),restore:[]};
    }else{
        const t=p.train??=vehicle();
        switch(d.rail){
            case 'build':
                t.route=structuredClone(d.route!);
                t.open=railLine(t)!.stops.map(()=>true);
                t.step=railLine(t)!.stops[0].stop;
                break;
            case 'remove':t.route=null;t.open=[];t.step=0;break;
            case 'open':t.run='open';t.left=DWELL;break;
            case 'close':case 'fault':halt(t,d.rail==='fault');break;
            case 'platform':
                t.open[d.index!]=!t.open[d.index!];
                if(!t.open.some(Boolean))halt(t);
                break;
            case 'repair':t.fault=false;t.wear=0;t.repairs++;break;
            case 'paint':{
                const unlocked=p.passport?.awards.some(a=>a.key==='tour');
                t.paint=(t.paint+1)%(unlocked?liveries.length:liveries.length-1);break;
            }
            case 'theme':t.theme=(t.theme+1)%themes.length;break;
            case 'name':t.name=d.label!;break;
            case 'spot':case 'revisit':{
                const {animal,habitat,x,z}=fieldNotes(s).find(n=>n.habitat===d.label)!;
                if(d.rail==='spot')t.seen.push(habitat);
                recordView(t,{animal,habitat,x,z,command:q.command,operation:q.operation,tick:s.tick});
                break;
            }
        }
    }
    if(price&&!transfer(state,d.rail==='repair'?'railcost':price>0?'construction':'resale',Math.abs(price),q.operation))return fail('funds');
    state.economy.nextCommand++;p.nextOperation++;
    return {ok:true,state} as const;
}
