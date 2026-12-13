import {IcosahedronGeometry,InstancedMesh,Matrix4,MeshBasicMaterial,MeshStandardMaterial,RingGeometry,Vector3,
    type Group,type SkinnedMesh} from 'three';
import type {ElephantAnimal,ElephantResource} from '../../core/species.ts';

export function waterContact(a:ElephantAnimal,r:ElephantResource|undefined,tip:Vector3,ox:number,oz:number){
    const bath=a.currentBehavior==='bathe'||a.currentBehavior==='spray';
    if(!bath&&a.currentBehavior!=='drink')return null;
    if(!r||r.kind!==(bath?'elephant-pond':'elephant-water')||r.stock<=0||r.id!==a.targetResourceId||
        r.habitatId!==a.habitatId||!r.approaches.some(p=>Math.hypot(p.x-a.position.x,p.z-a.position.z)<.06))return null;
    const surface=.079+(bath?.085+.01*r.stock/r.capacity:.15+.12*r.stock/r.capacity);
    if(!Number.isFinite(surface)||r.capacity<=0||!a.target)return null;
    const x=tip.x-(r.cell.x+.5-ox),z=tip.z-(r.cell.z+.5-oz);
    if(!Number.isFinite(x+z+tip.y)||Math.abs(tip.y-surface)>.039)return null;
    if(bath?Math.hypot(x,z)>.37:Math.abs(x)>.38||Math.abs(z)>.195)return null;
    return {x:tip.x,y:surface+.004,z:tip.z,bath};
}

type Ring=NonNullable<ReturnType<typeof waterContact>>&{time:number};
type Skin={mesh:SkinnedMesh;base:MeshStandardMaterial;wet:MeshStandardMaterial};
type Site={ring?:Ring;lift?:number;drop:{at:number;from:Vector3}[];touching:boolean;wetAt?:number;skin?:Skin};
const duration=7200;
export const wetAmount=(now:number,since:number)=>Math.min(1,Math.max(0,1-(now-since)/duration));

/** No event timer. A held contact produces one wave, then the lifting trunk
 * releases drops. Only an actual pond shower changes an individual's skin. */
export function createWaterEffects(group:Group){
    const sites=new Map<string,Site>();
    const transform=new Matrix4();
    let rings:InstancedMesh<RingGeometry,MeshBasicMaterial>|undefined;
    let drops:InstancedMesh<IcosahedronGeometry,MeshBasicMaterial>|undefined;
    let disposed=false;
    function release(s:Site){
        if(!s.skin)return;
        s.skin.mesh.material=s.skin.base;
        s.skin.wet.dispose();
        s.skin=undefined;
    }
    function remove(id:string,swap=false){
        const old=sites.get(id);
        if(old)release(old);
        if(!swap)sites.delete(id);
    }
    function begin(){
        if(rings)rings.count=0;
        if(drops)drops.count=0;
    }
    function sample(a:ElephantAnimal,resource:ElephantResource|undefined,mesh:SkinnedMesh,tip:Vector3,
        ox:number,oz:number,time:number,verified:boolean,spraying:boolean,reduced:boolean,low:boolean){
        if(disposed)return;
        let s=sites.get(a.id);
        if(!s){
            if(sites.size>=2)return;
            s={drop:[],touching:false};
            sites.set(a.id,s);
        }
        const contact=verified?waterContact(a,resource,tip,ox,oz):null;
        if(spraying&&verified&&a.currentBehavior==='spray'&&resource?.kind==='elephant-pond'&&
            resource.id===a.targetResourceId&&resource.habitatId===a.habitatId&&resource.stock>0)s.wetAt=time;
        const wet=s.wetAt===undefined?0:wetAmount(time,s.wetAt);
        if(wet&&mesh.material instanceof MeshStandardMaterial){
            if(!s.skin){
                const base=mesh.material;
                s.skin={mesh,base,wet:base.clone()};
                mesh.material=s.skin.wet;
            }
            s.skin.wet.roughness=Math.max(.18,s.skin.base.roughness*(1-wet*.72));
            s.skin.wet.color.copy(s.skin.base.color).multiplyScalar(1-wet*.34);
        }else if(s.skin){release(s);s.wetAt=undefined;}
        if(reduced){s.drop.length=0;s.ring=undefined;s.lift=undefined;s.touching=!!contact;return;}
        if(contact&&!s.touching){
            s.ring={...contact,time};
            s.lift=undefined;
        }
        if(s.touching&&!contact&&s.ring&&verified&&resource?.stock&&tip.y>s.ring.y+.022){
            s.lift=time;
            s.drop.length=0;
        }
        s.touching=!!contact;
        if(!verified&&s.lift===undefined)s.ring=undefined;
        if(s.ring&&time-s.ring.time<1080){
            if(!rings){
                rings=new InstancedMesh(new RingGeometry(.89,1,18).rotateX(-Math.PI/2),
                    new MeshBasicMaterial({color:'#bdffed',transparent:true,opacity:.86,depthWrite:false}),4);
                rings.name='Trunk contact ripples';rings.frustumCulled=false;rings.count=0;group.add(rings);
            }
            for(let i=0;i<(low?1:2);i++){
                const phase=(time-s.ring.time-i*240)/820;
                if(phase<0||phase>=1)continue;
                const r=.014+phase*(s.ring.bath?.105:.064);
                transform.makeScale(r,1,r).setPosition(s.ring.x,s.ring.y,s.ring.z);
                rings.setMatrixAt(rings.count++,transform);
            }
        }
        if(s.lift!==undefined&&s.ring&&time-s.lift<830){
            if(!drops){
                drops=new InstancedMesh(new IcosahedronGeometry(.014,0),new MeshBasicMaterial({color:'#91e6fa'}),8);
                drops.name='Water leaving trunk';drops.frustumCulled=false;drops.count=0;group.add(drops);
            }
            for(let i=0;i<(low?2:4);i++){
                if(time-s.lift<i*78)continue;
                const drop=s.drop[i]??(s.drop[i]={from:tip.clone(),at:time});
                const u=(time-drop.at)/1000;
                const y=drop.from.y+.12*u-3.4*u*u;
                if(y<s.ring.y)continue;
                transform.makeScale(.84,1.4,.84).setPosition(drop.from.x+.08*(i-1)*u,y,drop.from.z+u*.10);
                drops.setMatrixAt(drops.count++,transform);
            }
        }
    }
    function end(){
        for(const batch of [rings,drops])if(batch){batch.visible=batch.count>0;if(batch.visible)batch.instanceMatrix.needsUpdate=true;}
    }
    function dispose(){
        if(disposed)return;
        disposed=true;
        for(const id of sites.keys())remove(id);
        for(const batch of [rings,drops])if(batch){batch.removeFromParent();batch.geometry.dispose();batch.material.dispose();batch.dispose();}
        rings=undefined;drops=undefined;
    }
    return {sample,begin,end,remove,dispose,inspect:()=>({waterRings:rings?.count??0,liftingDrops:drops?.count??0,
        wetSkins:[...sites.values()].filter(s=>s.skin).length})};
}
