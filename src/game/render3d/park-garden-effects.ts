import {baubles} from './park-botany.ts';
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
        const lamps=lots.flatMap(item=>{
            if(item.kind!=='lantern'&&item.kind!=='fireflies'&&item.kind!=='moonGarden')return [];
            const center=toScene(item,map,dimensions(item).width/2);
            const angle=item.turn*Math.PI/2,u=Math.cos(angle),v=Math.sin(angle);
            if(item.kind==='fireflies')return baubles.map(b=>({
                x:center.x+u*b.x-v*b.z,y:b.y,z:center.z+v*b.x+u*b.z,r:.252
            }));
            return [{...center,y:item.kind==='moonGarden'?1.101:1.185,r:item.kind==='moonGarden'?.52:.255}];
        });
        if(lamps.length){
            const mesh=light=new InstancedMesh(shape,glow,lamps.length);
            lamps.forEach(({x,y,z,r},i)=>{
                holder.position.set(x,y,z);holder.scale.set(r,r*.94,r);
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
