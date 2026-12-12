import {Bone,Skeleton,Vector3,type SkinnedMesh} from 'three';
import type {AnimalSpecies} from './articulation.ts';

// Centers and radii from the original v01 detail surfaces in art/animals/v01/mammals.mjs.
// Match the analytic surface, not the surrounding skull or mane. All coordinates
// are in rest space and both detail levels use the same pivots.
type Oval=[number,number,number,number,number,number];
const eyes={
    zebra:[[.095,1.479,.504,.018,.021,.020],[.109,1.481,.511,.010,.013,.013],[.117,1.486,.517,.0025,.0035,.004]],
    giraffe:[[.103,2.846,.433,.026,.032,.031],[.12,2.85,.438,.014,.021,.018],[.13,2.858,.446,.003,.005,.005]],
    elephant:[[.297,1.49,.95,.039,.031,.024],[.31,1.49,.975,.020,.018,.012],[.319,1.499,.987,.005,.005,.003]],
    lion:[[.09,.63,.42,.017,.015,.012],[.099,.631,.426,.009,.009,.008],[.105,.631,.432,.003,.008,.003],[.107,.635,.434,.002,.002,.002]]
} satisfies Record<Exclude<AnimalSpecies,'macaw'>,Oval[]>;
const ears:Oval[]=[[.110,.705,.287,.052,.052,.025],[.113,.707,.31,.031,.031,.008]];
function onSurface(x:number,y:number,z:number,ovals:Oval[]){
    for(const v of ovals){
        if(Math.abs(y-v[1])>v[4]+.00001||Math.abs(z-v[2])>v[5]+.00001)continue;
        const d=((Math.abs(x)-v[0])/v[3])**2+((y-v[1])/v[4])**2+((z-v[2])/v[5])**2;
        if(Math.abs(d-1)<.00012)return true;
    }
    return false;
}

/** Before any skeleton is cloned, split the rigid head detail onto local
 * child bones. No duplicate geometry, additional draw, timer or shared poses. */
export function bindFace(mesh:SkinnedMesh,species:AnimalSpecies){
    if(species==='macaw'||!Object.hasOwn(eyes,species))return;
    const skeleton=mesh.skeleton,head=skeleton.getBoneByName('head');
    if(!head||skeleton.getBoneByName('eyeline'))return;
    const g=mesh.geometry,p=g.getAttribute('position'),index=g.getAttribute('skinIndex'),weights=g.getAttribute('skinWeight');
    if(!p||!index||!weights)return;
    const headIndex=skeleton.bones.indexOf(head);
    const features=eyes[species];
    const groups=[{name:'eyeline',at:new Vector3(0,features[0]![1],0),ids:[] as number[]}];
    if(species==='lion')for(const side of [1,-1]){
        groups.push({name:side>0?'earLeft':'earRight',at:new Vector3(.094*side,.674,.275),ids:[]});
    }
    for(let i=0;i<p.count;i++){
        if(index.getX(i)!==headIndex||weights.getX(i)<.99999)continue;
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
        if(onSurface(x,y,z,features))groups[0]!.ids.push(i);
        else if(species==='lion'&&onSurface(x,y,z,ears))groups[x>0?1:2]!.ids.push(i);
    }
    // A mane vertex can graze an ear ellipsoid. Keep only triangles whose
    // three vertices belong to the same detail surface.
    const topology=g.getIndex();
    const zones=new Uint8Array(p.count);
    for(const [i,group] of groups.entries()){
        for(const id of group.ids)zones[id]=i+1;
        group.ids.length=0;
    }
    const count=topology?.count??p.count;
    for(let i=0;i<count;i+=3){
        const a=topology?topology.getX(i):i,zone=zones[a]!&7;
        if(!zone)continue;
        const b=topology?topology.getX(i+1):i+1,c=topology?topology.getX(i+2):i+2;
        if((zones[b]!&7)!==zone||(zones[c]!&7)!==zone)continue;
        for(const v of [a,b,c])if(zones[v]===zone){groups[zone-1]!.ids.push(v);zones[v]=zone+8;}
    }
    if(groups.some(group=>group.ids.length<50))return;
    const bones=skeleton.bones.slice();
    const inverse=skeleton.boneInverses[headIndex]!;
    for(const group of groups){
        const b=new Bone();b.name=group.name;
        b.position.copy(group.at).applyMatrix4(mesh.bindMatrix).applyMatrix4(inverse);
        head.add(b);
        for(const v of group.ids)index.setX(v,bones.length);
        bones.push(b);
    }
    index.needsUpdate=true;
    mesh.updateMatrixWorld(true);
    mesh.bind(new Skeleton(bones));
    skeleton.dispose();
}

export function individualBeat(id:string){
    let seed=23;
    for(let i=0;i<id.length;i++)seed=(Math.imul(seed,31)+id.charCodeAt(i))>>>0;
    return seed%6967;
}
export function blinkAt(id:string,time:number,reduced:boolean){
    if(reduced||!Number.isFinite(time)||time<0)return 0;
    const phase=individualBeat(id),u=(time+phase)%(3300+phase%1981);
    return u<178?Math.sin(u*Math.PI/178)**2:0;
}
