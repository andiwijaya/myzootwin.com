import {BufferGeometry, Float32BufferAttribute, InstancedMesh, Matrix4, MeshBasicMaterial, SkinnedMesh, Vector3, type Group} from 'three';
import type {AnimalSpecies} from './glb/articulation.ts';
import type {HabitatKind} from '../core/species.ts';

export const speciesKinds:Record<AnimalSpecies,HabitatKind>={
    macaw:'macaw-aviary',elephant:'elephant-grove',lion:'lion-savanna',giraffe:'giraffe-plains',zebra:'zebra-grasslands'
};
export type ResidentLayers=Partial<Record<AnimalSpecies,Group>>;
const radii:Record<AnimalSpecies,[number,number,number]> = {
    macaw:[.105,.132,.021],elephant:[.63,.92,.165],lion:[.32,.62,.072],
    giraffe:[.38,.64,.085],zebra:[.34,.62,.071]
};
const suffix={elephant:'Foot',lion:'Paw',zebra:'Hoof',giraffe:'Hoof'};
const legs=['foreLeft','foreRight','hindLeft','hindRight'];

/** One retained draw for soft body ellipses and tight foot contact. The gradients
 * also work with shadow maps disabled. Never register a shadow as a hit target. */
export function createContactShade(){
    const vertices:number[]=[],colors:number[]=[];
    function vertex(angle:number,r:number,opacity:number){
        vertices.push(Math.cos(angle)*r,0,Math.sin(angle)*r);
        colors.push(.024,.055,.033,opacity);
    }
    for(let i=0;i<14;i++){
        const a=i*Math.PI/7,b=(i+1)*Math.PI/7;
        vertex(a,0,.34);vertex(b,.55,.18);vertex(a,.55,.18);
        vertex(a,.55,.18);vertex(b,.55,.18);vertex(b,1,0);
        vertex(a,.55,.18);vertex(b,1,0);vertex(a,1,0);
    }
    const geometry=new BufferGeometry();
    geometry.setAttribute('position',new Float32BufferAttribute(vertices,3));
    geometry.setAttribute('color',new Float32BufferAttribute(colors,4));
    const material=new MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,toneMapped:false});
    const mesh=new InstancedMesh(geometry,material,14*5);
    // In focus, garden beds and foreground cutaways share a transparent pass.
    // Their depth still occludes this decal. Draw it after the ground.
    mesh.renderOrder=4;
    mesh.name='Contact shade';mesh.frustumCulled=false;mesh.visible=false;mesh.count=0;
    const position=new Vector3(),matrix=new Matrix4(),scale=new Vector3();
    let disposed=false;
    function stamp(x:number,y:number,z:number,rx:number,rz:number,yaw:number){
        if(mesh.count>=mesh.instanceMatrix.count)return;
        matrix.makeRotationY(yaw).scale(scale.set(rx,1,rz)).setPosition(x,y,z);
        mesh.setMatrixAt(mesh.count++,matrix);
    }
    function update(layers:ResidentLayers,active:HabitatKind|null,low:boolean){
        if(disposed)return;
        mesh.count=0;
        for(const species of Object.keys(speciesKinds) as AnimalSpecies[]){
            const layer=layers[species];
            if(!layer?.visible||active&&active!==speciesKinds[species])continue;
            const [w,d,r]=radii[species];
            for(const actor of layer.children){
                if(!(actor instanceof SkinnedMesh)||!actor.visible)continue;
                const {x,y,z}=actor.position;
                const ground=species==='lion'?Math.max(.0808,y+.002):.0808;
                const factor=species==='macaw'?Math.max(.28,1-(y-.079)*1.8):1;
                stamp(x,ground,z,w*factor,d*factor,actor.rotation.y);
                if(species==='macaw'||low&&!active)continue;
                for(const leg of legs){
                    const sole=actor.skeleton.getBoneByName(leg+suffix[species]);
                    if(!sole)continue;
                    position.setFromMatrixPosition(sole.matrixWorld);
                    const elevation=position.y-({elephant:.17,lion:.055,giraffe:.07,zebra:.045}[species]);
                    const contact=1-Math.max(0,elevation-ground)*8;
                    if(contact>.1)stamp(position.x,ground+.001,position.z,r*contact,1.22*r*contact,actor.rotation.y);
                }
            }
        }
        mesh.visible=mesh.count>0;
        if(mesh.visible)mesh.instanceMatrix.needsUpdate=true;
    }
    function dispose(){
        if(disposed)return;
        disposed=true;mesh.visible=false;mesh.count=0;mesh.removeFromParent();
        mesh.dispose();geometry.dispose();material.dispose();
    }
    return {mesh,update,dispose};
}
