import {
    Bone,Box3,BufferGeometry,Color,Euler,Float32BufferAttribute,Quaternion,Skeleton,
    SkinnedMesh,Sphere,Uint16BufferAttribute,Vector3,type MeshLambertMaterial
} from 'three';
import type {Wild} from '../park/regions.ts';

/** Draw directly in bind space. One indexed, vertex-coloured skin per animal.
 * Each joint has its own local origin. Overlapping muscle volumes meet at the
 * pivot so that a bent wrist, folded wing or a jaw can move independently. */
export function skin(kind:Wild,fine:boolean,male=false){
    const vertices:number[]=[],normals:number[]=[],swatches:number[]=[],indices:number[]=[];
    const links:number[]=[],weights:number[]=[];
    const bones=new Map<string,Bone>(),order:Bone[]=[];
    let current=0;
    function joint(name:string,parent='root'){
        if(!bones.has(name)){
            const link=new Bone();
            link.name=name;
            if(name!=='root')bones.get(parent)!.add(link);
            order.push(link);bones.set(name,link);
        }
        const result=bones.get(name)!;
        current=order.indexOf(result);
        return result;
    }
    const root=joint('root');
    const axis=new Quaternion(),temp=new Vector3(),unit=new Vector3(),rgb=new Color();
    function volume(color:string,x:number,y:number,z:number,w:number,h:number,d:number,
        taper:number,quality:number,tube=false){
        const horizontal=fine?[8,12,18,28][quality]:[5,6,8,10][quality];
        const vertical=tube?1:fine?[5,7,11,16][quality]:[3,4,5,6][quality];
        const offset=vertices.length/3;
        rgb.set(color);
        for(let j=0;j<=vertical;j++){
            const v=Math.PI*(j/vertical-.5),b=Math.sin(v),r=tube?1:Math.cos(v);
            const slope=1+b*taper;
            for(let i=0;i<horizontal;i++){
                const t=i*Math.PI*2/horizontal,s=Math.sin(t),c=Math.cos(t);
                temp.set(w*r*s*slope,h*b,d*r*c*slope).applyQuaternion(axis);
                vertices.push(x+temp.x,y+temp.y,z+temp.z);
                unit.set(r*s/w,((tube?0:b)-taper*r*r/slope)/h,r*c/d).normalize().applyQuaternion(axis);
                normals.push(unit.x,unit.y,unit.z);
                const shade=.93+.07*unit.y;
                swatches.push(rgb.r*shade,rgb.g*shade,rgb.b*shade);
                links.push(current,0,0,0);weights.push(1,0,0,0);
                if(j===vertical)continue;
                const a=offset+j*horizontal+i,next=offset+j*horizontal+(i+1)%horizontal;
                if(tube||j)indices.push(a,next,a+horizontal);
                if(tube||j+1<vertical)indices.push(next,next+horizontal,a+horizontal);
            }
        }
    }
    const angles=new Euler();
    function oval(color:string,x:number,y:number,z:number,w:number,h:number,d:number,
        pitch=0,roll=0,yaw=0,taper=0,quality=1){
        axis.setFromEuler(angles.set(pitch,yaw,roll,'YXZ'));
        volume(color,x,y,z,w,h,d,taper,quality);
    }
    const up=new Vector3(0,1,0);
    function stripe(color:string,x:number,y:number,z:number,X:number,Y:number,Z:number,r:number,end=.001){
        const dx=X-x,dy=Y-y,dz=Z-z;
        axis.setFromUnitVectors(up,unit.set(dx,dy,dz).normalize());
        const w=(r+end)*.5;
        volume(color,(x+X)/2,(y+Y)/2,(z+Z)/2,w,Math.hypot(dx,dy,dz)/2,w,(end-r)/(end+r),0,true);
    }
    /** Connect adjacent fur panels at exactly the same vertices. The
     * taper of each marking follows the flank all the way to the spine. */
    function tigerCoat(coat:string,belly:string,ink:string){
        const slices=fine?40:18;
        function edge(i:number,v:number){
            if(i===0||i===23)return i===0?-.648:.648;
            const n=Math.floor((i-1)/2),theta=Math.abs(v);
            const end=1.475+.57*(.5+.5*Math.sin(n*2.18));
            const u=Math.max(0,Math.min(1,theta/end));
            const drift=Math.sin(v*3.22+n*1.192)*.018*Math.sin(v);
            const width=(.023+.006*Math.sin(n*4))*(1-u*u);
            return -.521+.1034*n+drift+(i%2?-width:width);
        }
        for(let b=0;b<23;b++){
            const first=vertices.length/3;
            for(let j=0;j<=slices;j++){
                const t=(2*j/slices-1)*Math.PI;
                for(let i=0;i<2;i++){
                    const z=edge(b+i,t),r=Math.sqrt(Math.max(0,1-(z/.648)**2));
                    const h=r*(1+.245*Math.sin(z*5.17)**2);
                    const x=Math.sin(t)*h*.243,y=Math.cos(t)*h*.232;
                    vertices.push(x,y+.014-.039*z,z);
                    unit.set(x/.059,y/.054,z/.419).normalize();
                    normals.push(unit.x,unit.y,unit.z);
                    rgb.set(b%2?ink:y<-.153?belly:coat).multiplyScalar(.908+.092*unit.y);
                    swatches.push(rgb.r,rgb.g,rgb.b);
                    links.push(current,0,0,0);weights.push(1,0,0,0);
                }
                if(j<slices){
                    const a=first+2*j;
                    indices.push(a,a+1,a+2,a+1,a+3,a+2);
                }
            }
        }
    }
    // Rings share vertices at the joints. The changing cross-section
    // gives the bat ray one continuous leading edge, even in mid-stroke.
    function pectoral(side:number,top:string,under:string){
        const count=fine?22:10,first=vertices.length/3;
        for(let j=0;j<=8;j++){
            const u=j/8,r=Math.pow(1-u,.775),chord=.396*r,height=.089*r;
            joint('fin'+side+'_'+j);
            for(let m=0;m<count;m++){
                const t=2*Math.PI*m/count,v=Math.sin(t),c=Math.cos(t);
                vertices.push(0,height*c,chord*v);
                unit.set(.116*side,c,v*.225).normalize();
                normals.push(unit.x,unit.y,unit.z);
                rgb.set(c<-.23?under:top).multiplyScalar(.917+.072*unit.y+.118*u);
                swatches.push(rgb.r,rgb.g,rgb.b);
                links.push(current,0,0,0);weights.push(1,0,0,0);
                if(j===8)continue;
                const a=first+j*count+m,b=first+j*count+(m+1)%count;
                if(side>0)indices.push(a,b,a+count,a+count,b,b+count);
                else indices.push(a,a+count,b,a+count,b+count,b);
            }
        }
    }
    function finish(material:MeshLambertMaterial){
        const g=new BufferGeometry();
        g.setAttribute('position',new Float32BufferAttribute(vertices,3));
        g.setAttribute('color',new Float32BufferAttribute(swatches,3));
        g.setAttribute('normal',new Float32BufferAttribute(normals,3));
        g.setAttribute('skinIndex',new Uint16BufferAttribute(links,4));
        g.setAttribute('skinWeight',new Float32BufferAttribute(weights,4));
        g.setIndex(indices);
        const mesh=new SkinnedMesh(g,material);
        mesh.name=kind;mesh.add(root);mesh.updateMatrixWorld(true);
        const skeleton=new Skeleton(order);mesh.bind(skeleton);
        // Conservative local culling bounds cover the overhead rope and dive.
        mesh.boundingSphere=new Sphere(new Vector3(0,1,0),3.6);
        mesh.boundingBox=new Box3(new Vector3(-1,-.1,-2),new Vector3(1,3,2));
        const get=(name:string)=>bones.get(name)!;
        return {kind,fine,male,bones,get,mesh,skeleton,dispose(){g.dispose();skeleton.dispose()}};
    }
    return {kind,fine,male,joint,oval,stripe,tigerCoat,pectoral,finish};
}
export type Sculpt=ReturnType<typeof skin>;
export type Puppet=ReturnType<Sculpt['finish']>;
