import {Vector3, BufferGeometry, Color, Float32BufferAttribute} from 'three';

export type XYZ = [number, number, number];
const tau=Math.PI*2;

/** Stable seed for dressing, eye movement and sound. Never step the save's PRNG. */
export function variation(label:string){
    let seed=2166136261;
    for(let i=0;i<label.length;i++)seed=Math.imul(seed^label.charCodeAt(i),16777619);
    return (seed>>>0)/4294967296;
}

/** All shapes in a bed share one immutable buffer. Linear vertex paint joins
 * adjacent ground samples and keeps a sharp ridge where a leaf is folded. */
export class Garden {
    private points:number[]=[];
    private colors:number[]=[];
    private paints=new Map<string,Color>();
    private color(value:Color|string){
        if(typeof value!=='string')return value;
        let c=this.paints.get(value);
        if(!c){c=new Color(value);this.paints.set(value,c);}
        return c;
    }
    face(a:XYZ,b:XYZ,c:XYZ,ink:Color|string,bInk=ink,cInk=ink){
        this.points.push(...a,...b,...c);
        for(const tint of [ink,bInk,cInk]){
            const tone=this.color(tint);
            this.colors.push(tone.r,tone.g,tone.b);
        }
    }
    // Ring order in the X,Z plane is clockwise when viewed from above.
    oval(x:number,y:number,z:number,rx:number,rz:number,ink:string,outer=ink,yaw=0,n=11){
        const co=Math.cos(yaw),si=Math.sin(yaw);
        const point=(i:number):XYZ=>{
            const u=rx*Math.cos(i*tau/n),v=rz*Math.sin(i*tau/n);
            return [x+u*co-v*si,y,z+v*co+u*si];
        };
        for(let i=0;i<n;i++)this.face([x,y,z],point(i+1),point(i),ink,outer,outer);
    }
    mound(x:number,y:number,z:number,rx:number,h:number,rz:number,ink:string,turn=0,n=7){
        const low=this.color(ink).clone().multiplyScalar(.65);
        const mid=this.color(ink),sun=mid.clone().multiplyScalar(1.17);
        const ring=(i:number,v:number,r:number,offset=0):XYZ=>{
            const t=turn+i*tau/n+offset;
            return [x+Math.cos(t)*rx*r,y+h*v,z+Math.sin(t)*rz*r];
        };
        for(let i=0;i<n;i++){
            const a=ring(i,0,.84),b=ring(i+1,0,.84);
            const c=ring(i,.47,1,.14),d=ring(i+1,.47,1,.14);
            const e=ring(i,.88,.65),f=ring(i+1,.88,.65);
            this.face(a,c,b,low,mid,low);this.face(c,d,b,mid,mid,low);
            this.face(c,e,d,mid,sun,mid);this.face(e,f,d,sun,sun,mid);
            this.face(e,[x-.13*rx,y+h,z+.15*rz],f,sun);
        }
    }
    leaf(x:number,y:number,z:number,yaw:number,width:number,radius:number,rise:number,down:number,base:string,tip:string){
        const dx=Math.cos(yaw),dz=Math.sin(yaw);
        const a:XYZ=[x,y,z],b:XYZ=[x+dx*radius*.58,y+rise,z+dz*radius*.58];
        const c:XYZ=[x+dx*radius,y+rise-down,z+dz*radius];
        const l:XYZ=[b[0]+dz*width,b[1]-width*.52,b[2]-dx*width];
        const r:XYZ=[b[0]-dz*width,b[1]-width*.52,b[2]+dx*width];
        const folded=this.color(tip).clone().multiplyScalar(.68);
        this.face(a,b,l,base,tip,folded);this.face(a,r,b,base,folded,tip);
        this.face(l,b,c,folded,tip,tip);this.face(b,r,c,tip,folded,tip);
    }
    rosette(x:number,y:number,z:number,size:number,start:number,bloom=false){
        for(let i=0;i<8;i++){
            const s=size*(1-i*.058);
            this.leaf(x,y,z,start+i*2.4,s*.24,s,s*(.88+i*.12),s*.46,
                i%2?'#175841':'#24704e',i%3?'#70b65a':'#bbd755');
        }
        if(bloom)for(let i=0;i<5;i++)
            this.leaf(x,y+size*.44,z,start+i*2.4,size*.11,size*.25,size*(.85+i*.052),0,'#ca401d',i%2?'#ff8a32':'#ffd65c');
    }
    grass(x:number,y:number,z:number,s:number,start:number,dry=false){
        for(let i=0;i<7;i++) {
            const a=start+i*2.4,dx=Math.cos(a),dz=Math.sin(a),r=s*(i%3+1)/6;
            this.face([x-dz*s*.09,y,z+dx*s*.09],[x+dz*s*.09,y,z-dx*s*.09],
                [x+dx*r,y+s*(1-i*.072),z+dz*r],dry?'#8b6231':'#2c6544',dry?'#966323':'#397645',dry?'#ffcf56':'#c4dc66');
        }
    }
    stem(from:XYZ,to:XYZ,w:number,tip:number,ink:string,n=6){
        const axis=new Vector3().fromArray(to).sub(new Vector3().fromArray(from)).normalize();
        const i=new Vector3(0,Math.abs(axis.y)<.9?1:0,Math.abs(axis.y)<.9?0:1).cross(axis).normalize();
        const j=axis.clone().cross(i);
        const edge=(a:XYZ,r:number,k:number):XYZ=>new Vector3().fromArray(a)
            .addScaledVector(i,r*Math.cos(tau*k/n)).addScaledVector(j,r*Math.sin(tau*k/n)).toArray();
        const end=this.color(ink).clone().multiplyScalar(1.22);
        for(let k=0;k<n;k++){
            const a=edge(from,w,k),b=edge(from,w,k+1),c=edge(to,tip,k),d=edge(to,tip,k+1);
            this.face(a,b,c,ink,ink,end);this.face(c,b,d,end,ink,end);
            this.face(to,c,d,end);this.face(from,b,a,ink);
        }
    }
    board(x:number,y:number,z:number,w:number,h:number,d:number,ink:string){
        const corner=(i:number,y:number):XYZ=>[x+(i%4<2?-w:w)/2,y,z+([0,3].includes(i%4)?-d:d)/2];
        for(let i=0;i<4;i++){
            const a=corner(i,y),b=corner(i+1,y),c=corner(i,y+h),e=corner(i+1,y+h);
            const shade=this.color(ink).clone().multiplyScalar(.78);
            this.face(a,b,c,shade);this.face(b,e,c,shade);
            this.face([x,y+h,z],c,e,ink);
        }
    }
    get vertices(){return this.points.length/3;}
    buffer(){
        const g=new BufferGeometry();
        g.setAttribute('position',new Float32BufferAttribute(this.points,3));
        g.setAttribute('color',new Float32BufferAttribute(this.colors,3));
        g.computeVertexNormals();
        g.computeBoundingBox();
        g.computeBoundingSphere();
        return g;
    }
}
