import {CAPACITY,costs,resources} from './wildlife.ts';
import {railLine,REPAIRS} from './train.ts';
import {rides} from './rides.ts';
import {serviceRide} from './ride-operations.ts';
import type {Point,RuntimeState} from '../core/state.ts';
import type {ParkRuntime} from '../persistence/save-v6.ts';
import {PRICES} from '../economy/prices.ts';
import {ELEPHANT_SUPPLIES as elephant} from '../animals/elephants/care-rules.ts';
import {LION_PRICES as lion} from '../animals/lions/rules.ts';
import {GIRAFFE_PRICES as giraffe} from '../animals/giraffes/rules.ts';
import {ZEBRA_PRICES as zebra} from '../animals/zebras/rules.ts';
import {reconcileWelfare} from '../animals/welfare.ts';
import {macawRuntimeView} from '../core/runtime-state.ts';
import {reconcileElephantWelfare} from '../animals/elephants/welfare.ts';
import {reconcileLionWelfare} from '../animals/lions/welfare.ts';
import {reconcileGiraffeWelfare} from '../animals/giraffes/welfare.ts';
import {reconcileZebraWelfare} from '../animals/zebras/welfare.ts';
import {visitTargetsForState} from '../visitors/graph.ts';
import {tag,safe,front} from './catalog.ts';
import {isBranch,MAX_STOCK,PACK,termsFor} from './menu.ts';
import {counter,purchase} from './market.ts';
import {funds,transfer} from './accounts.ts';
import {parcelAt} from './land.ts';
import {network,type Network} from './paths.ts';
import {careerLevel} from './progress.ts';
import {professions,paymentCode,jobs,roster,worker,spent,budget,budgetFloor,belowQuarter,nextTurn,
    recordCost,type Worker,type Profession} from './roles.ts';

const consumables:Partial<Record<RuntimeState['world']['resources'][number]['kind'],number>>={
    food:PRICES.foodRefill,water:PRICES.waterRefill,
    'elephant-browse':elephant.browseRefill,'elephant-water':elephant.waterRefill,'elephant-pond':elephant.pondRefill,
    'lion-meat':lion.foodRefill,'lion-water':lion.waterRefill,'lion-scent':lion.enrichmentRefill,'lion-scratch':lion.enrichmentRefill,
    'giraffe-browse':giraffe.foodRefill,'giraffe-water':giraffe.waterRefill,'giraffe-enrichment':giraffe.enrichmentRefill,
    'zebra-graze':zebra.foodRefill,'zebra-water':zebra.waterRefill,'zebra-enrichment':zebra.enrichmentRefill
};
const machinery=new Set(['elephant-pond','lion-scent','lion-scratch','giraffe-enrichment','zebra-enrichment']);
const green=new Set(['border','tree','bush','palm','pergola']);
type Task={
    at:Point;subject:string;priority:number;gain:number;price:number;
    type:'refill'|'service'|'stock'|'rest'|'guest';apply:()=>boolean;
};
function reachable(nav:Network,zone:number){
    if(zone===-1)return nav.parent.size>1;
    for(const key of nav.parent.keys()){
        const p=nav.paths.get(key)!;
        if(key!==tag(nav.gate)&&parcelAt(p)===zone)return true;
    }
    return false;
}
export function hasRoute(s:RuntimeState,zone:number){return reachable(network(s),zone)}
const workHere=(nav:Network,zone:number,at:Point)=>nav.parent.has(tag(at))&&(zone===-1||parcelAt(at)===zone);
function queue(s:RuntimeState,nav:Network,w:Worker){
    const tasks:Task[]=[],p=s.park!,k=w.role;
    const include=(at:Point)=>workHere(nav,w.zone,at);
    if(k==='keeper'||k==='manager'||k==='mechanic'||k==='vet'){
        const doors=new Map(visitTargetsForState(s).map(t=>[t.habitatId,t.cell]));
        if(k==='vet'){
            for(const a of s.animals){
                const at=a.habitatId&&doors.get(a.habitatId);
                if(!at||!a.position||!include(at)||a.energy>=50)continue;
                const gain=w.trained?20:12;
                tasks.push({at,subject:a.id,priority:Math.floor(a.energy),type:'rest',price:0,gain,
                    apply(){if(a.energy>=50)return false;a.energy+=gain;return true}});
            }
        }else for(const r of s.world.resources){
            const at=doors.get(r.habitatId),price=consumables[r.kind];
            if(!price||!at||!include(at)||!belowQuarter(r.stock,r.capacity))continue;
            const service=machinery.has(r.kind);
            if(k!=='manager'&&(k==='mechanic')!==service)continue;
            const revision=r.revision,ref=paymentCode(k),gain=r.capacity-r.stock;
            const priority=(service?100:0)+10*r.stock+(r.kind.endsWith('water')?0:1);
            tasks.push({at,subject:r.id,priority,type:'refill',price,gain,apply(){
                if(r.revision!==revision||!belowQuarter(r.stock,r.capacity)||!safe(revision+1))return false;
                if(!transfer(s,'refills',price,ref,false))return false;
                r.stock=r.capacity;r.revision++;
                if(r.kind==='food'||r.kind==='water')r.portions=[Math.ceil(r.capacity/2),Math.floor(r.capacity/2)];
                return true;
            }});
        }
    }
    if(k==='manager'||k==='keeper'){
        const ref=paymentCode(k);
        for(const r of p.wildlife??[]){
            const lot=p.layout?.lots.find(l=>l.id===r.lot);
            if(!lot)continue;
            const at=front(lot);
            if(!include(at))continue;
            for(const key of resources){
                const bin=r[key],stock=bin.remaining,price=costs[key];
                if(!belowQuarter(stock,CAPACITY))continue;
                const priority=stock*10+(key==='water'?0:1),gain=CAPACITY-stock;
                tasks.push({at,subject:'zone-'+key+'-'+r.kind,priority,type:'refill',price,gain,apply(){
                    if(bin.remaining!==stock||!transfer(s,'refills',price,ref,false))return false;
                    bin.staff+=gain;bin.remaining=CAPACITY;
                    return true;
                }});
            }
        }
    }
    if(k==='mechanic'){
        const t=p.train,door=railLine(t)?.stops[0]?.door;
        if(t?.fault&&t.run==='closed'&&door&&include(door)){
            tasks.push({at:door,subject:'rail-repair',priority:-2,type:'service',price:REPAIRS,gain:1,
                apply(){
                    if(!t.fault||t.run!=='closed'||!transfer(s,'railcost',REPAIRS,t.repairs+1,false))return false;
                    t.fault=false;t.wear=0;t.repairs++;return true;
                }});
        }
        for(const u of p.fair?.units??[]){
            if(!u.fault||u.left||u.returning)continue;
            const lot=p.layout!.lots.find(l=>l.id===u.lot)!;
            const at=front(lot);
            if(!include(at))continue;
            tasks.push({at,subject:'ride-'+u.kind,priority:-1,type:'service',price:rides[u.kind].service,
                gain:1,apply:()=>u.fault&&serviceRide(s,u,false)});
        }
    }
    if(k==='vendor'||k==='manager'){
        for(const shop of p.layout?.lots??[]){
            if(!isBranch(shop)||shop.closed)continue;
            const at=front(shop),row=counter(p,shop.kind);
            if(!row||row.auto||!include(at)||!belowQuarter(row.stock,MAX_STOCK))continue;
            // A manager covers an unavailable seller, never preempts an
            // assigned seller in the same zone for a higher wage.
            const vendor=k==='manager'&&p.staff?worker(p.staff,'vendor'):undefined;
            if(vendor?.active&&workHere(nav,vendor.zone,at))continue;
            if(tasks.some(t=>t.subject===shop.kind))continue;
            const stock=row.stock,price=PACK*termsFor[shop.kind].cost;
            tasks.push({at,subject:shop.kind,priority:200+stock,type:'stock',gain:PACK,price,
                apply:()=>!row.auto&&row.stock===stock&&purchase(s,row,PACK,false)});
        }
    }
    if(k==='cleaner'||k==='gardener'||k==='guide'){
        const flag=k==='cleaner'?1:k==='gardener'?2:4;
        const need=k==='cleaner'?'hygiene':k==='gardener'?'joy':'fun';
        const plant=k==='gardener'?p.layout?.lots.filter(l=>green.has(l.kind)):[];
        for(const v of p.flow?.guests??[]){
            if(!include(v.at)||((v.help??0)&flag)||v.needs[need]>=80||v.phase==='meet')continue;
            if(k==='guide'?v.phase!=='watch':v.phase==='approach'||v.phase==='watch')continue;
            if(k==='gardener'&&!plant?.some(l=>Math.abs(l.x-v.at.x)+Math.abs(l.z-v.at.z)<=3&&
                (w.zone===-1||parcelAt(l)===w.zone)))continue;
            const gain=w.trained?18:12;
            tasks.push({at:v.at,subject:'arrival-'+v.serial,type:'guest',priority:v.needs[need],price:0,gain,apply(){
                if((v.help??0)&flag)return false;
                v.help=(v.help??0)|flag;
                v.needs[need]+=gain;
                if(v.phase!=='watch')v.score=Math.min(100,v.score+gain);
                return true;
            }});
        }
    }
    return tasks.sort((a,b)=>a.priority-b.priority||a.subject.localeCompare(b.subject,'en'));
}

function refreshAnimals(s:ParkRuntime){
    reconcileWelfare(macawRuntimeView(s));reconcileElephantWelfare(s);reconcileLionWelfare(s);
    reconcileGiraffeWelfare(s);reconcileZebraWelfare(s);
}
/** Pending work is a live query, never a saved quote. Recreate it at
 * dispatch, after prior workers and player edits, including on reload. */
export function dispatch(s:RuntimeState){
    const p=s.park,r=p?.staff;
    if(!p||!r||s.tick%5||!r.team.some(w=>w.active&&s.tick>=nextTurn(w)))return false;
    const nav=network(s);
    let done=false,care=false;
    const claimed=new Set<string>();
    for(const k of professions){
        const w=worker(r,k);
        if(!w?.active||s.tick<nextTurn(w)||!reachable(nav,w.zone))continue;
        const task=queue(s,nav,w).find(t=>!claimed.has(t.subject));
        if(!task)continue;
        const wage=jobs[k].wage,amount=task.price+wage;
        if(budget(s,r,amount))continue;
        const book=p.accounts;
        if(!safe((book?.serial??0)+(task.price?2:1))||!safe(funds(p).wages+wage))continue;
        if(!task.apply())continue;
        if(!transfer(s,'wages',wage,paymentCode(k),false))throw new Error('Invalid staff journal sequence');
        recordCost(r,s.tick,amount);
        claimed.add(task.subject);
        if(task.type==='service')w.servicing=(w.servicing??0)+task.price;
        if(task.type==='refill')w.refills+=task.price;
        if(task.type==='stock')w.goods+=task.price;
        w.count++;w.gain+=task.gain;
        w.last={x:task.at.x,z:task.at.z,subject:task.subject,amount,benefit:task.gain,
            post:p.accounts!.serial,tick:s.tick};
        if(task.type==='refill'||task.type==='rest')care=true;
        done=true;
    }
    if(care)refreshAnimals(s as ParkRuntime);
    return done;
}

export function staffView(s:RuntimeState,role:Profession){
    const p=s.park,r=p?.staff??roster(),w=worker(r,role);
    const nav=network(s),list=w?.active?queue(s,nav,w):[],task=list[0];
    const reason:'off'|'access'|'idle'|'funds'|'limit'|'waiting'|'ready'=!w?.active?'off':!reachable(nav,w.zone)?'access':!task?'idle':
        budget(s,r,task.price+jobs[role].wage)??(nextTurn(w)>s.tick?'waiting':'ready');
    const a=funds(p);
    return {command:s.economy.nextCommand,operation:p?.nextOperation??0,level:careerLevel(s),
        owned:p?[...p.parcels]:[],role,row:w?structuredClone(w):null,
        active:r.team.filter(v=>v.active).length,queue:list.length,reason,
        until:w?Math.max(0,Math.ceil((nextTurn(w)-s.tick)/10)):0,
        next:task?{...task.at,subject:task.subject,price:task.price}:null,
        reserve:r.reserve,cap:r.cap,spent:spent(r,s.tick),floor:budgetFloor(s,r),
        wages:a.wages,training:a.training,refills:a.refills};
}
export type StaffView=ReturnType<typeof staffView>;
