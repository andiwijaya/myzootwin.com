import {
    AdditiveBlending,BufferGeometry,DynamicDrawUsage,Float32BufferAttribute,Group,
    InstancedMesh,LineBasicMaterial,LineSegments,Matrix4,MeshBasicMaterial,
    type OrthographicCamera,type Scene
} from 'three';
import type {Sky} from '../core/park-time.ts';
import type {RuntimeWorld} from '../core/state.ts';
import {sceneOrigin} from '../world/scene-coordinates.ts';

const drops=96,lights=64;
const fract=(t:number)=>t-Math.floor(t);

/** A retained rain curtain placed in the camera plane and a single pool
 * batch anchored to actual paths. Neither layer participates in picking. */
export function createCreekWeather(scene:Scene){
    const effects=new Group();
    effects.name='Creek atmosphere';
    const rain=new BufferGeometry(),vertices=new Float32BufferAttribute(new Float32Array(6*drops),3);
    vertices.setUsage(DynamicDrawUsage);
    rain.setAttribute('position',vertices);
    const mist=new LineBasicMaterial({
        color:'#d2f6ff',opacity:.26,transparent:true,depthWrite:false,depthTest:false,toneMapped:false
    });
    const shower=new LineSegments(rain,mist);
    shower.name='Drizzle';shower.frustumCulled=false;shower.renderOrder=12;
    const points:number[]=[],colours:number[]=[];
    for(let i=0;i<16;i++){
        const a=i*Math.PI/8,b=(i+1)*Math.PI/8;
        points.push(0,0,0,Math.cos(b),0,Math.sin(b),Math.cos(a),0,Math.sin(a));
        colours.push(1,.62,.15,.62,1,.3,.08,0,1,.3,.08,0);
    }
    const rings=new BufferGeometry();
    rings.setAttribute('position',new Float32BufferAttribute(points,3));
    rings.setAttribute('color',new Float32BufferAttribute(colours,4));
    const amber=new MeshBasicMaterial({
        vertexColors:true,toneMapped:false,transparent:true,blending:AdditiveBlending,depthWrite:false
    });
    const lanterns=new InstancedMesh(rings,amber,lights),pose=new Matrix4();
    lanterns.name='Trail light';lanterns.count=0;
    lanterns.renderOrder=3;
    shower.visible=lanterns.visible=false;
    effects.add(shower,lanterns);scene.add(effects);
    let disposed=false,active=0;
    function sync(world:RuntimeWorld){
        if(disposed)return;
        const origin=sceneOrigin(world);
        lanterns.count=0;
        for(const {cell,path} of world.tiles){
            if(!path)continue;
            const gate=cell.x===world.gate.x&&cell.z===world.gate.z;
            if(!gate&&(cell.x+cell.z)%3)continue;
            const radius=gate?1.26:.76,side=(cell.x+cell.z)%2?.2:-.2;
            pose.makeScale(radius,1,radius).setPosition(
                cell.x+.5-origin.x+side,.098,cell.z+.5-origin.z
            );
            lanterns.setMatrixAt(lanterns.count++,pose);
            if(lanterns.count===lights)break;
        }
        lanterns.instanceMatrix.needsUpdate=true;
        lanterns.computeBoundingSphere();
    }
    function update(camera:OrthographicCamera,s:Sky,time:number,low:boolean,reduced:boolean,world:boolean,home:boolean){
        if(disposed)return;
        effects.visible=world;
        amber.opacity=s.night*.86+s.warmth*.18;
        lanterns.visible=world&&!home&&lanterns.count>0&&amber.opacity>.01;
        active=!world||s.rain<.01||reduced?0:low?18:drops;
        shower.visible=active>0;
        if(!active)return;
        // The same timestamp produces the same droplets on pause, restore or seek.
        mist.opacity=s.rain*(low?.20:.31);
        const width=(camera.right-camera.left)/camera.zoom,height=(camera.top-camera.bottom)/camera.zoom;
        shower.position.copy(camera.position);shower.quaternion.copy(camera.quaternion);
        shower.translateZ(-Math.max(1,camera.near+.1));
        for(let i=0;i<active;i++){
            const t=fract(i*.87431+time*(.00047+.00011*(i%3)));
            const x=width*(fract(i*.618034+t*.07)-.5),y=height*(.52-t*1.06);
            vertices.setXYZ(i*2,x,y,0);
            vertices.setXYZ(i*2+1,x+height*.002,y-height*(.010+.003*(i%4)),0);
        }
        rain.setDrawRange(0,active*2);vertices.needsUpdate=true;
    }
    function dispose(){
        if(disposed)return;
        disposed=true;effects.removeFromParent();effects.clear();
        active=lanterns.count=0;
        rain.dispose();mist.dispose();lanterns.dispose();rings.dispose();amber.dispose();
    }
    return {sync,update,dispose,inspect:()=>({rainStreaks:active,pathLights:lanterns.visible?lanterns.count:0})};
}
