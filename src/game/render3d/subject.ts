import {Vector3,type Group,type Box3,type Camera} from 'three';

const top=new Vector3();
/** Screen anchor from the moving model after interpolation. One selected
 * resident, no geometry, no second animation clock or document listeners. */
export function subjectPoint(id:string,camera:Camera,bounds:ReadonlyMap<string,Box3>,aviary?:Group){
    const box=bounds.get(id);
    if(box&&!box.isEmpty()){
        box.getCenter(top);
        top.y=box.max.y+.06;
    }else{
        const bird=aviary?.children.find(child=>child.name===id);
        if(!bird||!bird.visible||!aviary?.visible)return null;
        top.setFromMatrixPosition(bird.matrixWorld);
        top.y+=.37;
    }
    top.project(camera);
    if(!Number.isFinite(top.x+top.y+top.z)||Math.abs(top.z)>1||Math.abs(top.x)>.98||Math.abs(top.y)>.98)return null;
    return {x:Math.max(.18,Math.min(.82,(top.x+1)/2)),y:Math.max(.14,(1-top.y)/2)};
}
