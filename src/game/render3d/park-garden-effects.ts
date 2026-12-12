import { Group,IcosahedronGeometry,InstancedMesh,MeshBasicMaterial,Object3D } from 'three';
import { toScene,type MapSize } from '../world/scene-coordinates.ts';
import { dimensions,type Lot } from '../park/catalog.ts';

export function gardenLights(map:MapSize){
    const group=new Group(),shape=new IcosahedronGeometry(1,0),holder=new Object3D();
    const glow=new MeshBasicMaterial({color:'#ffd779',transparent:true,opacity:.48,depthWrite:false});
    const spray=new MeshBasicMaterial({color:'#b8f6f5',transparent:true,opacity:.84,depthWrite:false});
    let light:InstancedMesh|undefined,drops:InstancedMesh|undefined;
    let pools:Lot[]=[];
    function clear(){
        light?.dispose();drops?.dispose();light=drops=undefined;group.clear();
    }
    function reset(lots:Lot[]){
        clear();
        pools=lots.filter(item=>item.kind==='waterfall'||item.kind==='fountain');
        const lamps=lots.filter(item=>item.kind==='lantern');
        if(lamps.length){
            const mesh=light=new InstancedMesh(shape,glow,lamps.length);
            lamps.forEach((l,i)=>{
                const p=toScene(l,map);
                holder.position.set(p.x,1.185,p.z);holder.scale.set(.255,.209,.255);
                holder.updateMatrix();mesh.setMatrixAt(i,holder.matrix);
            });
            mesh.visible=false;group.add(mesh);
        }
        if(pools.length){
            drops=new InstancedMesh(shape,spray,Math.min(480,pools.length*10));
            drops.frustumCulled=false;group.add(drops);
        }
    }
    function animate(time:number,night:number,reduced:boolean,low:boolean){
        if(light){light.visible=night>.12;glow.opacity=.58*night}
        if(!drops)return;
        const amount=low?4:10;
        let count=0;
        for(const pool of pools){
            if(count+amount>drops.instanceMatrix.count)break;
            const p=toScene(pool,map,dimensions(pool).width/2);
            for(let i=0;i<amount;i++){
                const t=((reduced?0:time/790)+i/amount+pool.id*.041)%1;
                const a=i*2*Math.PI/amount;
                if(pool.kind==='waterfall'){
                    const side=.21*Math.sin(i*2.41),forward=.13+t*.17,r=pool.turn*Math.PI/2;
                    holder.position.set(p.x+side*Math.cos(r)-forward*Math.sin(r),1.29-t*t*1.12,
                        p.z+side*Math.sin(r)+forward*Math.cos(r));
                    holder.scale.set(.023,.073,.023);
                }else{
                    holder.position.set(p.x+.36*t*Math.cos(a),1.025+t*(1.97-2.126*t),p.z+.36*t*Math.sin(a));
                    holder.scale.setScalar(.028+.021*t);
                }
                holder.updateMatrix();drops.setMatrixAt(count++,holder.matrix);
            }
        }
        drops.count=count;drops.instanceMatrix.needsUpdate=true;
    }
    return {group,reset,animate,dispose(){clear();pools=[];shape.dispose();glow.dispose();spray.dispose()}};
}
