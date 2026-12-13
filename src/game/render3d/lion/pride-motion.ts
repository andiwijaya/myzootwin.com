import type {LionAnimal} from '../../core/species.ts';
import {individualBeat} from '../glb/expressions.ts';

const clamp=(v:number)=>Math.min(1,Math.max(0,v));
const ease=(v:number)=>clamp(v)**2*(3-2*clamp(v));

/** The same roar drives the caller's exhale and a shorter ear swivel in each
 * listener. Hold the head still during mouth contact, independent of ears. */
export function prideMotion(previous:LionAnimal,a:LionAnimal,peers:Iterable<LionAnimal>,alpha:number,ms:number,reduced:boolean){
    if(reduced)return {earLeft:0,earRight:0,turn:0,breath:0,shift:0,roll:0};
    let left=0,right=0,turn=0;
    const beat=individualBeat(a.id);
    if(a.currentBehavior!=='roar')for(const other of peers){
        if(other.id===a.id||other.habitatId!==a.habitatId||other.currentBehavior!=='roar')continue;
        const dx=other.position.x-a.position.x,dz=other.position.z-a.position.z;
        const distance=Math.hypot(dx,dz);
        const delay=1.4+distance*.53+(beat%1000)*.003;
        const age=30-other.motion.ticksLeft+alpha-delay;
        const angle=Math.atan2(dx,dz)-a.motion.heading;
        const toward=Math.sin(angle),back=1-Math.cos(angle);
        const twitch=ease(age/2.6)*(1-ease((age-6.5)/7));
        const answer=twitch*(.52+back*.22);
        left=answer*(1+toward*.30);
        right=-answer*(1-toward*.30);
        if(!['eat','drink','sniff','scratch','nuzzle'].includes(a.currentBehavior)){
            turn=toward*.20*ease((age-1.8)/4)*(1-ease((age-8)/8));
        }
        break;
    }
    const t=ms+beat,phase=t/(510+beat%88);
    const breath=['drink','eat','sniff','nuzzle'].includes(a.currentBehavior)?0:Math.sin(phase)*.014;
    const elevation=a.motion.elevation-previous.motion.elevation;
    const uphill=clamp(Math.abs(elevation)*50);
    const stride=(previous.motion.distanceWalked+(a.motion.distanceWalked-previous.motion.distanceWalked)*alpha)*Math.PI*4;
    const shift=uphill*Math.sign(elevation)*(.009+.004*Math.cos(2*stride));
    const roll=uphill*Math.sin(stride)*.049;
    const flick=Math.max(0,Math.sin(t/460)-.95)*2.3;
    return {earLeft:left+flick,earRight:right-flick*.52,turn,breath,shift,roll};
}
