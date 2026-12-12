import {DoubleSide,Mesh,MeshStandardMaterial,Vector3,type Object3D,type SkinnedMesh} from 'three';
import type {GiraffeAnimal,GiraffeResource} from '../../core/giraffe-state.ts';
import type {ZebraAnimal,ZebraResource} from '../../core/zebra-state.ts';
import {Garden} from '../garden.ts';

type Food=GiraffeResource|ZebraResource;
export type Forager={current:GiraffeAnimal|ZebraAnimal;rig:{mesh:SkinnedMesh}};
type Sprig={mesh:Mesh;port:Object3D;actor?:Forager;available:boolean;high:boolean;last?:number;amount:number};
const smooth=(t:number)=>Math.min(1,Math.max(0,t))**2*(3-2*Math.min(1,Math.max(0,t)));

function twigs(high:boolean){
    const g=new Garden();
    if(high){
        g.stem([0,0,0],[.014,.083,.068],.013,.01,'#6c492a');
        g.stem([.014,.083,.068],[0,.096,.21],.01,.004,'#8f733a');
        for(let i=0;i<7;i++)g.leaf(.008,.072+i*.004,.045+i*.023,(i%2?2.61:.44),.026,
            .105-i*.005,.028+i*.003,.047,i%2?'#416a2d':'#57852d',i%2?'#aada53':'#c7da65');
    }else{
        for(let i=0;i<5;i++)g.grass(Math.sin(i*2.4)*.082,0,Math.cos(i*2.4)*.075,.085+(i%3)*.02,i);
    }
    return g.buffer();
}

export function portPriority(resource:Food,actors:readonly Forager[]){
    const high=resource.kind!=='zebra-graze',behavior=!high?'graze':resource.kind==='giraffe-enrichment'?'enrich':'browse';
    return resource.approaches.map((p,slot)=>{
        const actor=actors.find(({current:a})=>a.currentBehavior===behavior&&a.targetResourceId===resource.id&&
            a.habitatId===resource.habitatId&&Math.hypot(p.x-a.position.x,p.z-a.position.z)<.06);
        return {slot,actor};
    }).sort((a,b)=>Number(!!b.actor)-Number(!!a.actor)||a.slot-b.slot);
}

/** The original portions stay authoritative. A single remaining serving is
 * shown on the occupied side. Its attached leaves flex only on a real bite. */
export function createForage(){
    const active=new Map<Object3D,Sprig>(),geometry=new Map<boolean,ReturnType<typeof twigs>>();
    const world=new Vector3(),target=new Vector3();
    let paint:MeshStandardMaterial|undefined;
    let activeBrowsers=0,branchBend=0,grassBend=0,activeGrazers=0;
    function attach(port:Object3D,high:boolean,available:boolean,actor:Forager|undefined){
        let site=active.get(port);
        if(!site&&available){
            if(!geometry.has(high))geometry.set(high,twigs(high));
            paint??=new MeshStandardMaterial({roughness:.94,side:DoubleSide,vertexColors:true});
            const mesh=new Mesh(geometry.get(high)!,paint);
            mesh.name=high?'Acacia cutting':'Fresh meadow blades';
            port.add(mesh);
            // Pivot on the far edge of the feeder, aiming back at the visitor.
            const yaw=Math.atan2(port.position.x,port.position.z);
            mesh.position.set(high?-.145*Math.sin(yaw):0,high?2.505:.168,high?-.145*Math.cos(yaw):0);
            mesh.rotation.set(0,yaw,0,'YXZ');
            site={port,high,mesh,amount:0,available:true};
            active.set(port,site);
        }
        if(!site)return;
        site.available=available;
        site.mesh.visible=available;
        site.actor=available?actor:undefined;
        if(!available){site.last=undefined;site.amount=0;site.mesh.rotation.x=0;}
    }
    function update(time:number,reduced:boolean){
        activeBrowsers=branchBend=activeGrazers=grassBend=0;
        for(const s of active.values()){
            if(!s.available)continue;
            const animal=s.actor?.current;
            const head=s.actor?.rig.mesh.skeleton.getBoneByName('head');
            let pull=0;
            if(head&&animal){
                if(s.high)world.set(0,-.07,.397);
                else world.set(0,-.145,.395);
                head.localToWorld(world);
                s.port.localToWorld(target.set(0,s.high?2.55:.2,0));
                const gap=world.distanceTo(target);
                if(gap<.098){
                    const close=smooth((.098-gap)/.06);
                    const pulse=.80+.20*Math.cos(time/(s.high?117:103));
                    const bite=smooth((animal.motion.ticksLeft-1)/3);
                    pull=close*pulse*bite*(s.high?.29:.43);
                    if(s.high)activeBrowsers++;else activeGrazers++;
                }
            }
            if(pull>0&&!reduced){
                s.last=time;s.amount=pull;
            }else if(reduced){s.last=undefined;s.amount=0;}
            const bend=s.last===undefined?0:s.amount*(1-smooth((time-s.last)/380));
            s.mesh.rotation.x=bend;
            if(s.high)branchBend=Math.max(branchBend,bend);else grassBend=Math.max(grassBend,bend);
        }
    }
    function release(ports:readonly Object3D[]){
        for(const port of ports){const s=active.get(port);s?.mesh.removeFromParent();active.delete(port);}
    }
    function dispose(){
        release([...active.keys()]);
        for(const g of geometry.values())g.dispose();
        geometry.clear();paint?.dispose();paint=undefined;
        branchBend=grassBend=activeBrowsers=activeGrazers=0;
    }
    return {attach,update,release,dispose,inspect:()=>({activeBrowsers,activeGrazers,branchBend,grassBend,liveSprigs:active.size})};
}
