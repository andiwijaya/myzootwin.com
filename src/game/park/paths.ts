import {rideCheck,returnDoor,venue} from './ride-layout.ts';
import {alignment,clearance} from './railway.ts';
import type {Point,RuntimeState} from '../core/state.ts';
import { visitorPaths,visitorCell } from '../visitors/graph.ts';
import { landCell,parcelAt } from './land.ts';
import { bridge,broad,catalog,front,footprint,tag,step,sameCell,type Lot } from './catalog.ts';

export type Network={paths:Map<string,Point>;gate:Point;parent:Map<string,string|null>;sites:Map<string,Lot>};
export function joined(gate:Point,from:Point,to:Point){
    // Only the north and south entrances can pass between the gate pillars.
    return from.x===to.x||!sameCell(from,gate)&&!sameCell(to,gate);
}
function through(net:Pick<Network,'gate'|'sites'>,a:Point,b:Point){
    if(!joined(net.gate,a,b))return false;
    const crossX=a.z===b.z;
    for(const p of [a,b]){
        const lot=net.sites.get(tag(p));
        if(lot&&bridge(lot.kind)&&crossX!==(lot.turn%2===0))return false;
    }
    return true;
}
export type Topology='isolated'|'end'|'straight'|'bend'|'tee'|'cross';
export function topology(mask:number):Topology{
    if(mask===0)return 'isolated';
    if(mask===15)return 'cross';
    if(mask===5||mask===10)return 'straight';
    if((mask&(mask-1))===0)return 'end';
    return [7,11,13,14].includes(mask)?'tee':'bend';
}
export function pathMask(p:Point,net:Pick<Network,'gate'|'sites'|'paths'>){
    let mask=0;
    step.forEach(({x,z},i)=>{
        const q={x:p.x+x,z:p.z+z};
        if(net.paths.has(tag(q))&&through(net,p,q))mask|=1<<i;
    });
    return mask;
}
export function lanes(net:Pick<Network,'sites'>,p:Point){
    const site=net.sites.get(tag(p));
    return site&&broad(site.kind)?2:1;
}
function tree(net:Pick<Network,'paths'|'gate'|'sites'>,start:Point){
    const paths=net.paths;
    const parent=new Map<string,string|null>();
    if(!paths.has(tag(start)))return parent;
    parent.set(tag(start),null);
    const queue=[start];
    for(let i=0;i<queue.length;i++){
        const p=queue[i],prev=tag(p);
        for(const d of step){
            const f={x:p.x+d.x,z:p.z+d.z},key=tag(f);
            if(!paths.has(key)||parent.has(key)||!through(net,p,f))continue;
            parent.set(key,prev);queue.push(f);
        }
    }
    return parent;
}
export function findWay(net:Network,from:Point,to:Point){
    const parent=sameCell(from,net.gate)?net.parent:tree(net,from);
    if(!parent.has(tag(to)))return [];
    const route:Point[]=[];
    for(let k:string|null=tag(to);k!==null;k=parent.get(k)??null)route.push({...net.paths.get(k)!});
    return route.reverse();
}
export function network(s:RuntimeState,lots:Lot[]=s.park?.layout?.lots??[]):Network{
    const paths=visitorPaths(s.world),gate=s.world.gate,sites=new Map<string,Lot>();
    for(const item of lots)for(const p of footprint(item)){
        if(item.kind!=='river'||!sites.has(tag(p)))sites.set(tag(p),item);
        if(catalog[item.kind].family==='path')paths.set(tag(p),p);
    }
    return {paths,gate,sites,parent:tree({gate,paths,sites},gate)};
}
export type Block='bounds'|'unowned'|'entry'|'occupied'|'reserved'|'creek'|'path'|'access'|'service'|'busy'|'bank'|'water'|'noise'|'shared'|'returnPath'|'locked';
export function invalidTerrain(s:RuntimeState,lots:Lot[]):Block|null{
    const streams=new Set(lots.filter(item=>item.kind==='river').map(tag));
    const seen=new Set<string>();
    for(const item of lots){
        const family=catalog[item.kind].family;
        for(const p of footprint(item)){
            const reason=landCell(s,p),key=tag(p),span=bridge(item.kind);
            if(span){
                if(reason!=='creek'&&!streams.has(key))return 'water';
                for(const d of [-1,1]){
                    const bank={x:p.x+(item.turn%2?0:d),z:p.z+(item.turn%2?d:0)};
                    if(!['free','path'].includes(landCell(s,bank))||streams.has(tag(bank)))return 'bank';
                }
            }else if(reason!=='free')return reason;
            const layer=(span?'deck:':'ground:')+key;
            if(seen.has(layer))return 'occupied';
            seen.add(layer);
            if(streams.has(key)&&item.kind!=='river'&&!span)return 'occupied';
            // Protect sites required by the five fixed animal missions.
            if(parcelAt(p)===0&&family!=='path')return 'reserved';
        }
    }
    const nav=network(s,lots);
    if(s.park?.train?.route){
        const check=alignment(s.park.train.route);
        if(!check.ok)return 'reserved';
        const conflict=clearance(s,lots,check.line,nav.parent);
        if(conflict)return conflict==='road'?'access':'occupied';
    }
    for(const item of lots){
        const family=catalog[item.kind].family;
        if(bridge(item.kind)){
            for(const d of [-1,1]){
                const bank={x:item.x+(item.turn%2?0:d),z:item.z+(item.turn%2?d:0)};
                const bankSite=nav.sites.get(tag(bank));
                if(bankSite&&catalog[bankSite.kind].family!=='path')return 'bank';
            }
        }
        if(family==='path'&&footprint(item).some(p=>!nav.parent.has(tag(p))))return 'access';
        const access=front(item),side=nav.sites.get(tag(access));
        if(family==='facility'&&(!nav.parent.has(tag(access))||side&&bridge(side.kind)))return 'service';
    }
    return rideCheck(s,lots,nav);
}
/** Protect the footprint and the service cell when access changes. */
export function reserved(s:RuntimeState,changes:Lot[]){
    const cells=new Set<string>();
    for(const lot of changes){
        for(const p of footprint(lot))cells.add(tag(p));
        if(catalog[lot.kind].family==='facility')cells.add(tag(front(lot)));
        if(venue(lot))cells.add(tag(returnDoor(lot)));
    }
    if(s.park?.flow?.guests.some(v=>cells.has(tag(v.at))||v.next&&cells.has(tag(v.next))||
        changes.some(l=>l.id===v.lot)))return true;
    return s.visitors.some(v=>cells.has(tag(visitorCell(v)))||v.route.slice(v.routeIndex).some(p=>cells.has(tag(p))));
}
