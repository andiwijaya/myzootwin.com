import {Color,Group,InstancedMesh,MeshLambertMaterial,Object3D,type BufferGeometry} from 'three';
import {sceneOrigin,type MapSize} from '../world/scene-coordinates.ts';
import {dimensions} from '../park/catalog.ts';
import {venue,type Venue} from '../park/ride-layout.ts';
import {circle,rideProgress,seatAt,wheelCabin,wheelCentre,ovalTrack,swingArc,swingLength,type Anchor} from '../park/ride-motion.ts';
import {rides,type RideKind} from '../park/rides.ts';
import type {RideFrame} from '../park/ride-operations.ts';
import type {ParkGhost} from './park-objects.ts';
import {movingModel,type MovingPart} from './park-ride-cars.ts';

const mounts:Partial<Record<RideKind,MovingPart>>={
    swings:'swing',carousel:'mare',miniTrain:'coach',coaster:'cart',
    dodgems:'dodgem',zipline:'zip',boats:'skiff',waterPark:'tube'
};
type Batch=InstancedMesh<BufferGeometry,MeshLambertMaterial>;
export function createRideMotion(map:MapSize){
    const origin=sceneOrigin(map),group=new Group();
    group.position.set(-origin.x,0,-origin.z);group.name='Moving fairground';
    const mat=new MeshLambertMaterial({vertexColors:true});
    const assets=new Map<MovingPart,Batch>(),anchor=new Object3D(),base=new Object3D(),tint=new Color();
    let count=0;
    function meshFor(p:MovingPart){
        let mesh=assets.get(p);
        if(mesh&&mesh.count<mesh.instanceMatrix.count)return mesh;
        const g=mesh?.geometry??movingModel(p),n=Math.max(8,count,mesh?mesh.count*2:0);
        const next=new InstancedMesh(g,mat,n);
        next.count=0;next.name='Fair '+p;
        if(mesh){
            next.count=mesh.count;
            next.instanceMatrix.array.set(mesh.instanceMatrix.array);
            if(mesh.instanceColor){
                next.setColorAt(0,tint);next.instanceColor!.array.set(mesh.instanceColor.array);
            }
            group.remove(mesh);mesh.dispose();
        }
        assets.set(p,next);group.add(next);return next;
    }
    function place(p:MovingPart,x:number,y:number,z:number,angle=0,grade=0,roll=0,sy=1,colour?:string){
        const model=meshFor(p);
        anchor.position.set(x,y,z);anchor.rotation.set(-grade,angle,roll,'YXZ');
        anchor.scale.set(1,sy,1);anchor.updateMatrix();
        anchor.matrix.premultiply(base.matrix);
        model.setMatrixAt(model.count,anchor.matrix);
        if(colour)model.setColorAt(model.count,tint.set(colour));
        model.count++;
    }
    function local(part:MovingPart,s:Anchor){
        place(part,s.x,s.y,s.z,s.angle,s.grade);
    }
    function draw(l:Venue,t:number,failed:boolean,run:boolean,reduced:boolean){
        const k=l.kind,s=rides[k],{width,depth}=dimensions(l);
        base.position.set(l.x+width/2,0,l.z+depth/2);
        base.rotation.set(0,-l.turn*Math.PI/2,0);base.updateMatrix();
        place('signal',s.width/2-.376,.926,s.depth/2-.193,0,0,0,1,
            failed?'#ef3312':l.closed?'#777469':run?'#ffde54':'#90ea65');
        if(k==='wheel'){
            const a=t*circle;
            place('ring',0,wheelCentre.y,wheelCentre.z,0,0,a);
            for(let n=0;n<8;n++){
                const m=wheelCabin(a+circle*n/8);
                place('cabin',m.x,m.y,m.z);
            }
        }
        if(k==='cableCar')local('sky',seatAt(k,1,t));
        if(k==='miniTrain')local('engine',ovalTrack('miniTrain',t*circle+1.04));
        if(k==='splash'){
            for(let n=0;n<8;n++){
                const a=circle*n/8;
                const size=run&&!reduced ? .33+.87*Math.sin(a+4*t*circle)**2:.17;
                place('jet',1.672*Math.sin(a),.213,1.672*Math.cos(a)-.19,0,0,0,size);
            }
        }
        const part=mounts[k];
        if(!part)return;
        for(let j=0;j<s.seats;j++){
            const a=seatAt(k,j,t);
            local(k==='carousel'&&j%2?'zebra':part,a);
            if(k==='swings')place('rope',a.x,a.y,a.z,0,swingArc(t,j),0,swingLength);
        }
    }
    function update(list:RideFrame,part:number,reduced=false,ghost?:ParkGhost|null){
        if(!list.length&&!assets.size&&!ghost?.showModel)return;
        count=list.length;
        for(const m of assets.values())m.count=0;
        for(const u of list)draw(u,rideProgress(u,part),u.fault,!!u.left,reduced);
        if(ghost?.showModel&&!ghost.danger)for(const l of ghost.lots)if(venue(l))draw(l,0,false,false,true);
        for(const m of assets.values()){
            m.visible=!!m.count;
            if(!m.visible)continue;
            m.instanceMatrix.needsUpdate=true;
            if(m.instanceColor)m.instanceColor.needsUpdate=true;
            m.computeBoundingSphere();
        }
    }
    return {group,update,dispose(){
        for(const m of assets.values()){m.geometry.dispose();m.dispose()}
        assets.clear();group.clear();mat.dispose();
    }};
}
