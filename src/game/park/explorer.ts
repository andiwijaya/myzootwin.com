import {initialPark,type ParkSlot,type ParkState} from '../core/park-state.ts';
import {blankLayout,type Kind,type Layout} from './catalog.ts';
import type {Wild} from './regions.ts';
import {syncWildlife} from './wildlife.ts';

// Versioned by the V6 park format. Keep the order independent of translations
// and shop sorting so older albums and camera targets retain their identities.
export const trail:readonly Wild[]=[
    'orangutan','proboscis','tapir','sunBear','sumatranTiger','sumatranElephant','komodo',
    'rusa','paradise','cassowary','cockatoo','kangaroo','koala','emu',
    'meerkat','cheetah','hippo','rhino','seal','penguin','polarBear',
    'clownfish','turtle','ray','rabbit','goat','sheep','pony'
];
function grounds(tour:boolean){
    const map=blankLayout();
    function placeLot(kind:Kind,x:number,z:number){
        map.lots.push({id:map.next++,kind,x,z,turn:0});
    }
    // Leave the north gate approach clear for the guided macaw route.
    const edge=tour?-70:-22;
    for(let x=1;x>=edge;x--)placeLot('stone',x,9);
    if(!tour)return map;
    for(let z=8;z>=-24;z--)placeLot('stone',-7,z);
    for(let i=0;i<4;i++){
        const z=9-11*i;
        if(i)for(let x=-8;x>=edge;x--)placeLot(i===3?'timber':'paver',x,z);
        for(let j=0;j<7;j++){
            const index=i*7+j,x=-16-j*9;
            placeLot(trail[index],x,z-8);
            placeLot(index%2?'lantern':'sign',x-1,z-1);
            placeLot(i===2?'rocks':i===3?'bush':j%2?'palm':'bush',x-1,z-6);
            placeLot(j%3===0?'gazebo':j%3===1?'border':'tree',x+2,z+1);
        }
    }
    return map;
}
export function startPark(slot:ParkSlot){
    const park=initialPark(slot);
    if(slot==='sandbox'||slot==='explorer'){
        park.layout=grounds(slot==='explorer');
        if(slot==='explorer')syncWildlife(park,0);
    }
    return park;
}
let original:Layout|undefined;
export function fixedTrail(park:ParkState){
    if(park.slot!=='explorer')return true;
    if(park.accounts||park.train||park.fair||park.staff||park.market||park.passport||park.family||park.flow||park.fares)return false;
    const l=park.layout;
    original??=grounds(true);
    const plan=original;
    return !!l&&l.undo===null&&l.next===plan.next&&l.lots.length===plan.lots.length&&l.lots.every((v,i)=>{
        const a=plan.lots[i];
        return v.id===a.id&&v.x===a.x&&v.z===a.z&&v.kind===a.kind&&v.turn===a.turn&&!v.closed;
    });
}
