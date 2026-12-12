import type { Point, RuntimeWorld, Tile } from '../core/state.ts';
import { habitatBlockerKeys } from './build-habitat.ts';
import { validateSpeciesHabitatPlacement } from './species-habitat.ts';
import { cellKey } from './placement-preview.ts';
import { pathTileReason } from './paths.ts';

export interface StarterRoute {
    route: Point[];
    missing: Point[];
}
export interface StarterSite extends StarterRoute {
    anchor: Point;
    cells: Point[];
}

const preferred={x:4,z:4};
const scenery=habitatBlockerKeys();
const distance=(p:Point)=>Math.abs(p.x-preferred.x)+Math.abs(p.z-preferred.z);

/** Minimise new path purchases, then walking distance. Only four-way edges count.
 * The first edge of a candidate footprint is always reached before crossing it,
 * so the same search tree also works for every unbuilt aviary. */
export function gateRoutes(world:RuntimeWorld) {
    const {width,height}=world;
    const n=width*height;
    const index=(p:Point)=>p.z*width+p.x;
    const adjacent=(i:number)=>{
        const cells:number[]=[];
        if(i>=width)cells.push(i-width);
        if(i%width>0)cells.push(i-1);
        if(i%width+1<width)cells.push(i+1);
        if(i+width<n)cells.push(i+width);
        return cells;
    };
    const tiles:Tile[]=[];
    const steps=new Uint32Array(n);
    for(const tile of world.tiles){
        const id=index(tile.cell);
        tiles[id]=tile;
        const kind=pathTileReason(tile);
        if(kind==='path')steps[id]=1;
        if(kind==='ready')steps[id]=n+2;
    }
    const gate=index(world.gate);
    const best=new Float64Array(n).fill(Infinity);
    const prev=new Int32Array(n).fill(-1);
    const queue:number[]=[];
    if(steps[gate]===1){
        best[gate]=0;
        queue.push(gate);
    }
    while(queue.length){
        queue.sort((a,b)=>best[b]-best[a]||b-a);
        const id=queue.pop()!;
        for(const next of adjacent(id)){
            if(!steps[next])continue;
            const score=best[id]+steps[next];
            if(score>=best[next])continue;
            if(best[next]===Infinity)queue.push(next);
            prev[next]=id;
            best[next]=score;
        }
    }
    return (cells:Point[]):StarterRoute|null=>{
        const inside=new Set(cells.map(index));
        let target=-1;
        for(const id of inside)for(const next of adjacent(id)){
            if(inside.has(next)||!Number.isFinite(best[next]))continue;
            if(target<0||best[next]<best[target]||best[next]===best[target]&&next<target)target=next;
        }
        if(target<0)return null;
        const route:Point[]=[],missing:Point[]=[];
        for(let i=target;i>=0;i=prev[i]){
            if(inside.has(i))return null;
            const tile=tiles[i];
            route.push({...tile.cell});
            if(!tile.path)missing.push({...tile.cell});
        }
        return {route:route.reverse(),missing:missing.reverse()};
    };
}

export function starterSites(world:RuntimeWorld) {
    const reach=gateRoutes(world);
    const sites:StarterSite[]=[];
    let buildable=false;
    for(const tile of world.tiles){
        if(tile.path||tile.occupantId||tile.terrain!=='land'||scenery.has(cellKey(tile.cell)))continue;
        const {x,z}=tile.cell;
        if(x+2>Math.min(12,world.width)||z+2>Math.min(18,world.height))continue;
        const q=validateSpeciesHabitatPlacement(world,{x,z},'macaw-aviary');
        if(q.reason!=='ready'||!q.proposal)continue;
        buildable=true;
        const access=reach(q.proposal.cells);
        if(!access)continue;
        sites.push({anchor:{x,z},cells:q.proposal.cells,...access});
    }
    // Leave the southern grove for elephants. Give a compact starter clearing priority
    // when its full connection fits the introductory budget. Reuse free paths first.
    const rank=(site:StarterSite)=>{
        if(site.anchor.z+2>10||site.route.some(c=>c.z>=10))return 3;
        if(!site.missing.length)return 0;
        if(!distance(site.anchor)&&site.missing.length<=5)return 1;
        return 2;
    };
    sites.sort((a,b)=>rank(a)-rank(b)||a.missing.length-b.missing.length
        ||distance(a.anchor)-distance(b.anchor)||a.anchor.z-b.anchor.z||a.anchor.x-b.anchor.x);
    return {sites,buildable};
}
