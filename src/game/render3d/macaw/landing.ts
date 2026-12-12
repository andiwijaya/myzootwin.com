import {IcosahedronGeometry,InstancedMesh,Matrix4,MeshStandardMaterial,type Group} from 'three';
import type {MacawPose} from './macaw-animation.ts';
import {sampleMacawPose,blendMacawPose} from './macaw-animation.ts';

const unit=(x:number)=>Math.min(1,Math.max(0,x));
const smooth=(x:number)=>unit(x)**2*(3-2*unit(x));

/** Flight is a short render offset, owned only by a successful welcome action.
 * Both birds stay in their actual lanes. Resuming a save never replays it. */
export function welcomeLanding(slot:number,elapsedMs:number,base:MacawPose,reduced:boolean){
    const duration=slot?1290:880;
    if(reduced||elapsedMs<0||elapsedMs>=duration)return {pose:base,dx:0,dy:0,dz:0,landed:true};
    const t=elapsedMs/duration,air=1-smooth(t/.81);
    const flight=sampleMacawPose('fly',elapsedMs+(slot?175:0));
    const brake=smooth((t-.32)/.43);
    flight.lift=0;
    flight.bodyPitch=.52-.62*brake;
    flight.headPitch=-.35+.27*brake;
    flight.tailPitch=1.10;
    flight.wingLeft-=.42*brake;
    flight.wingRight+=.42*brake;
    flight.leftLift=flight.rightLift=.07*air;
    flight.footPitch=.55*air;
    flight.grip=0;
    const pose=blendMacawPose(flight,base,smooth((t-.64)/.36));
    pose.bob-=.026*Math.sin(Math.PI*unit((t-.77)/.22));
    return {pose,dx:(slot?1:-1)*.044*air,dy:(slot?.41:.33)*air,dz:-.24*air,landed:t>=.81};
}

/** At most four fragments per fruit slot, falling under gravity from its
 * actual feeding row. No particle is armed just by approaching the feeder. */
export function createFruitCrumbs(group:Group){
    type Burst={time:number;x:number;y:number;z:number};
    const live=new Map<string,Burst>();
    const seen=new Map<string,number>();
    const matrix=new Matrix4();
    let mesh:InstancedMesh<IcosahedronGeometry,MeshStandardMaterial>|undefined;
    let disposed=false;
    function consumed(id:string,tick:number,time:number,x:number,y:number,z:number){
        if(disposed||!['macaw-1','macaw-2'].includes(id)||tick<=(seen.get(id)??-1))return false;
        seen.set(id,tick);live.set(id,{time,x,y,z});
        return true;
    }
    function update(time:number,reduced:boolean){
        if(disposed)return;
        if(reduced)live.clear();
        if(mesh)mesh.count=0;
        for(const [id,e] of live){
            const t=(time-e.time)/1000;
            if(t>.64||t<0){live.delete(id);continue;}
            if(!mesh){
                mesh=new InstancedMesh(new IcosahedronGeometry(1,0),new MeshStandardMaterial({color:'#ff9721',roughness:1}),8);
                mesh.name='Falling fruit';mesh.frustumCulled=false;mesh.count=0;
                group.add(mesh);
            }
            for(let i=0;i<4;i++){
                const u=t-i*.031;
                const y=e.y+(.44+i*.066)*u-2.9*u*u;
                if(u<0||y<.09)continue;
                const s=.009+i*.0013;
                const side=(i%2?1:-1)*(id==='macaw-1'?1:-1);
                const x=e.x+side*(.026+u*(.26+i*.056));
                matrix.makeScale(s,s*.77,s).setPosition(x,y,e.z-.014-u*(.19+i*.094));
                mesh.setMatrixAt(mesh.count++,matrix);
            }
        }
        if(mesh){mesh.visible=mesh.count>0;mesh.instanceMatrix.needsUpdate=true;}
    }
    function dispose(){
        if(disposed)return;
        disposed=true;
        live.clear();seen.clear();
        if(mesh){mesh.removeFromParent();mesh.geometry.dispose();mesh.material.dispose();mesh.dispose();mesh=undefined;}
    }
    return {consumed,update,dispose,inspect:()=>({visible:mesh?.count??0,bursts:live.size,allocated:Boolean(mesh)})};
}
