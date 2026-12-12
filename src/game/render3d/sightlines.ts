import {Material, SkinnedMesh, Vector3, Vector4, type Camera, type Group, type Object3D} from 'three';
import type {AnimalSpecies} from './glb/articulation.ts';
import type {HabitatKind} from '../core/species.ts';
import {speciesKinds,type ResidentLayers} from './contact-shade.ts';

const targets:Record<AnimalSpecies,[string,number][]> = {
    macaw:[['body',.19],['head',.166]],
    elephant:[['body',.96],['head',.74],['trunk7',.32]],
    lion:[['body',.43],['head',.38]],
    giraffe:[['body',.57],['neckUpper',.30],['head',.38]],
    zebra:[['body',.58],['head',.38]]
};

// Both points are in camera space. The camera looks down negative Z.
export function coverAt(point:Vector3,target:Vector4){
    if(target.w<=0||point.z-target.z<=.45*target.w)return 1;
    const d=Math.hypot(point.x-target.x,point.y-target.y)/target.w;
    const f=Math.max(0,Math.min(1,(d-.74)/.26));
    return .10+.90*f*f*(3-2*f);
}

const common=`
varying vec3 vCreekView;
uniform vec4 creekSubjects[9];
uniform int creekCount;
`;
const fragment=`
if(creekCount>0){
    float cover=1.0;
    for(int i=0;i<9;++i){
        if(i>=creekCount) break;
        vec4 subject=creekSubjects[i];
        vec3 dp=vCreekView-subject.xyz;
        if(dp.z>.45*subject.w){
            float radius=length(dp.xy)/subject.w;
            cover=min(cover,.10+.90*smoothstep(.74,1.,radius));
        }
    }
    // Screen-door coverage avoids sorting the two rails of a single merged mesh.
    if(cover<1.0 && fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))>=cover) discard;
}
`;

export function createSightlines(){
    const subjects=Array.from({length:9},()=>new Vector4());
    const count={value:0},point=new Vector3();
    let disposed=false;
    const owned=new Map<Material,()=>void>();
    function protect(material:Material){
        if(disposed||owned.has(material))return;
        const compile=material.onBeforeCompile,key=material.customProgramCacheKey;
        const cache=key.call(material);
        function detach(){
            material.removeEventListener('dispose',detach);
            material.onBeforeCompile=compile;
            material.customProgramCacheKey=key;
            material.needsUpdate=true;
            owned.delete(material);
        }
        material.onBeforeCompile=(shader,renderer)=>{
            compile.call(material,shader,renderer);
            shader.uniforms.creekSubjects={value:subjects};
            shader.uniforms.creekCount=count;
            shader.vertexShader='varying vec3 vCreekView;\n'+shader.vertexShader
                .replace('#include <project_vertex>','#include <project_vertex>\nvCreekView=mvPosition.xyz;');
            shader.fragmentShader=common+shader.fragmentShader
                .replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\n'+fragment);
        };
        material.customProgramCacheKey=()=>cache+'-creek-view-1';
        material.addEventListener('dispose',detach);
        owned.set(material,detach);
        material.needsUpdate=true;
    }
    function track(root?:Group){
        root?.traverse(o=>{
            const material=(o as Object3D&{material?:Material|Material[]}).material;
            if(Array.isArray(material))material.forEach(protect);
            else if(material)protect(material);
        });
    }
    function update(camera:Camera,layers:ResidentLayers,kind:HabitatKind|null,edit:boolean){
        count.value=0;
        if(disposed||!kind||edit)return;
        for(const species of Object.keys(speciesKinds) as AnimalSpecies[]){
            if(speciesKinds[species]!==kind)continue;
            for(const actor of layers[species]?.children??[]){
                if(!(actor instanceof SkinnedMesh)||!actor.visible)continue;
                for(const [name,radius] of targets[species]){
                    const bone=actor.skeleton.getBoneByName(name);
                    if(!bone||count.value>=subjects.length)continue;
                    point.setFromMatrixPosition(bone.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
                    subjects[count.value++].set(point.x,point.y,point.z,radius);
                }
            }
        }
    }
    function dispose(){
        if(disposed)return;
        disposed=true;count.value=0;
        for(const detach of owned.values())detach();
    }
    return {protect,track,update,dispose,inspect:()=>({subjects:count.value,materials:owned.size,disposed})};
}
