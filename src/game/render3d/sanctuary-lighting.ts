import type {Sky} from '../core/park-time.ts';
import {ACESFilmicToneMapping,Color,DirectionalLight,HemisphereLight,MeshDepthMaterial,PCFShadowMap,type Mesh,type Scene,type WebGLRenderer} from 'three';

/** Original daylight art direction. Only static scenery casts; moving animals retain their authoritative animation. */
export function createSanctuaryLighting(scene:Scene,renderer:WebGLRenderer){
 // Own the public custom-depth material: Three's internal default is not released by renderer.dispose().
 const shadowDepth=new MeshDepthMaterial();shadowDepth.name='Owned sanctuary static shadow depth';
 const sky=new HemisphereLight('#cbe5e7','#65754a',1.9);
 const sun=new DirectionalLight('#fff0cf',3.2);sun.name='Sanctuary afternoon sun';sun.position.set(-6,10,8);
 sun.shadow.mapSize.set(1024,1024);sun.shadow.camera.left=-9;sun.shadow.camera.right=9;sun.shadow.camera.top=9;sun.shadow.camera.bottom=-9;sun.shadow.camera.near=.5;sun.shadow.camera.far=35;
 sun.shadow.bias=-.00015;sun.shadow.normalBias=.035;sun.shadow.autoUpdate=false;sun.shadow.camera.updateProjectionMatrix();
 const background=new Color('#e9efe4');
 scene.background=background;scene.add(sky,sun,sun.target);
 renderer.toneMapping=ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;
 renderer.shadowMap.type=PCFShadowMap;renderer.shadowMap.autoUpdate=false;
 let low:boolean|undefined,disposed=false,refreshRequests=0;
 function invalidate(){if(disposed||low!==false)return;scene.traverse(object=>{const mesh=object as Mesh;if(mesh.isMesh&&mesh.castShadow)mesh.customDepthMaterial=shadowDepth;});renderer.shadowMap.needsUpdate=true;sun.shadow.needsUpdate=true;refreshRequests++;}
 function setLowGraphics(value:boolean){if(disposed||value===low)return;low=value;renderer.shadowMap.enabled=!value;sun.castShadow=!value;if(value){renderer.shadowMap.needsUpdate=false;sun.shadow.needsUpdate=false;}else invalidate();}
 // Keep the directional key on the same side of the map all day. Changing
 // colour and intensity never requires re-rendering the static shadow atlas.
 const afternoon=sky.color.clone(),daylight=sun.color.clone(),soil=sky.groundColor.clone();
 const blue=new Color('#c1dbff'),amber=new Color('#ff9e5e'),indigo=new Color('#a4bff8');
 const lavender=new Color('#ebb79d'),rain=new Color('#b4cfe5'),moss=new Color('#807f6b');
 const dusk=new Color('#687ea8'),dark=new Color('#192849');
 let key='',outside=true;
 function illuminate(s:Sky,visible=true){
    if(disposed)return;
    const n=visible?s.night:0,w=visible?s.warmth:0,c=visible?s.cloud:0;
    const next=n+'/'+w+'/'+c;
    if(next===key&&outside===visible)return;
    key=next;outside=visible;
    sky.color.copy(afternoon).lerp(lavender,w*.76).lerp(rain,c*.48).lerp(indigo,n);
    sky.groundColor.copy(soil).lerp(moss,c*.33).lerp(dusk,n);
    sky.intensity=1.9+(.25*c-.2*w)*(1-n)+.46*n;
    sun.color.copy(daylight).lerp(amber,w*.85).lerp(rain,c*.6).lerp(blue,n);
    sun.intensity=(3.2-w*.48-c*1.26)*(1-n)+1.62*n;
    background.set('#e9efe4').lerp(lavender,w).lerp(rain,c).lerp(dark,n);
    renderer.toneMappingExposure=1.08-.04*w-.14*n;
 }
 return {sun,sky,illuminate,setLowGraphics,invalidate,
  dispose(){if(disposed)return;disposed=true;sun.castShadow=false;renderer.shadowMap.enabled=false;renderer.shadowMap.needsUpdate=false;sun.shadow.dispose();shadowDepth.dispose();sun.shadow.map=null;sun.shadow.mapPass=null;scene.remove(sky,sun,sun.target);},
  inspect:()=>({sunShadowEnabled:!disposed&&low===false,staticShadowMapSize:1024,staticShadowRefreshRequests:refreshRequests,sunShadowMapAllocated:!disposed&&sun.shadow.map!==null,sanctuaryLightingDisposed:disposed}),
 };
}
