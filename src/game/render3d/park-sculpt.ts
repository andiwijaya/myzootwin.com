import { BoxGeometry,Color,CylinderGeometry,IcosahedronGeometry,Quaternion,Vector3 } from 'three';
import { Batch } from './tropical-diorama.ts';

export function sculpt(){
    const b=new Batch();
    const box=(tint:string,x:number,y:number,z:number,w:number,h:number,d:number,angle=0)=>
        b.add(new BoxGeometry(1,1,1),tint,[x,y,z],[w,h,d],angle);
    const oval=(tint:string,x:number,y:number,z:number,w:number,h:number,d:number,angle=0)=>
        b.add(new IcosahedronGeometry(1,0),tint,[x,y,z],[w,h,d],angle);
    const drum=(tint:string,x:number,y:number,z:number,r:number,h:number,top=r,sides=10,yaw=0)=>
        b.add(new CylinderGeometry(top,r,h,sides),tint,[x,y,z],[1,1,1],yaw);
    const up=new Vector3(0,1,0);
    const beam=(tint:string,x:number,y:number,z:number,X:number,Y:number,Z:number,r:number,end=r)=>{
        const d=new Vector3(X-x,Y-y,Z-z),tube=new CylinderGeometry(end,r,d.length(),6);
        tube.applyQuaternion(new Quaternion().setFromUnitVectors(up,d.normalize()));
        b.add(tube,tint,[(x+X)/2,(y+Y)/2,(z+Z)/2]);
    };
    const leaf=(color:string,x:number,y:number,z:number,angle:number,len:number,rise:number,width:number)=>{
        const u=Math.cos(angle),v=Math.sin(angle);
        const at=(t:number,h:number,w:number)=>[x+t*u-w*v,y+h,z+t*v+w*u];
        const base=at(0,0,0),mid=at(len*.52,rise*.74+.07,0),tip=at(len,rise,0);
        const left=at(len*.48,rise*.65,width),right=at(len*.48,rise*.65,-width);
        for(const tri of [[base,left,mid],[mid,left,tip],[mid,right,base],[mid,tip,right]]){
            b.triangle(tri,color);b.triangle(tri.reverse(),color);
        }
    };
    // Soft contact at the root, batched with the tree. Keep the patch
    // inside its footprint and below the plan overlay.
    const shade=(r:number)=>{
        const ring=(i:number)=>{
            const a=-i*Math.PI/5;
            return [r*(Math.cos(a)*.94+.04),.031,r*(Math.sin(a)*.75-.07)];
        };
        const dark=new Color('#375936'),light=new Color('#8db365');
        const first=b.positions.length/9;
        for(let i=0;i<10;i++){
            b.positions.push(0,.031,0,...ring(i),...ring(i+1));
            b.normals.push(0,1,0,0,1,0,0,1,0);
            b.colors.push(dark.r,dark.g,dark.b,light.r,light.g,light.b,light.r,light.g,light.b);
        }
        b.ranges.push({first,count:10,id:b.owner});
    };
    return {box,oval,beam,drum,leaf,shade,finish:()=>b.geometry()};
}
