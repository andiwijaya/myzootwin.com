import type {Sculpt} from './wildlife-rig.ts';

export const sides=[-1,1] as const;
const eye='#201e22',glint='#fffef3';
export function gaze(s:Sculpt,x:number,y:number,z:number,rad:number,iris:string,angle=0){
    const {joint,oval,fine}=s;
    for(const i of sides){
        const u=i*Math.sin(angle),v=Math.cos(angle);
        joint('head');
        oval(eye,x*i,y,z,rad*1.13,rad,rad*.8,0,0,angle*i);
        joint('eyes','head');
        oval(iris,x*i+rad*u*.39,y,z+rad*v*.39,rad,rad*.91,rad*.73,0,0,angle*i);
        oval(eye,x*i+rad*u*.76,y,z+rad*v*.76,rad*.79,rad*.81,rad*.5,0,0,angle*i);
        if(fine)oval(glint,x*i+rad*(u*1.19-.16),y+rad*.246,z+rad*(v*1.2+.045),rad*.24,rad*.24,rad*.21);
    }
    joint('head');
}
