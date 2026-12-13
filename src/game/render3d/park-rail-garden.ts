import {Group,Mesh,MeshLambertMaterial,type BufferGeometry} from 'three';
import {sculpt} from './park-sculpt.ts';
import {footprint,tag,type Lot} from '../park/catalog.ts';
import type {Alignment} from '../park/railway.ts';

type Builder=ReturnType<typeof sculpt>;
const bark='#885331',honey='#cc9252';
function palm(b:Builder,x:number,z:number,seed:number){
    const height=1.38+.68*Math.sin(seed*.47)**2,lean=.18*Math.sin(seed);
    const offset=.13*Math.cos(seed);
    b.oval('#709355',x-.14,.024,z+.07,.77,.01,.5);
    for(let j=0;j<5;j++){
        const u=j/5,v=u+.2;
        b.beam(j%2?honey:bark,x+lean*u*u,height*u,z+offset*u,x+lean*v*v,height*v,z+offset*v,.107-u*.039,.105-v*.04);
    }
    const a=x+lean,c=z+offset;
    for(let j=0;j<9;j++)b.leaf(['#35885c','#569447','#86ac41'][j%3],a,height,c,j*2.396+seed,j<6?1.13:.794,j<6?-.24:.41,.199);
    for(let j=0;j<3;j++)b.oval('#e18d24',a+.093*Math.cos(j*2.09),height-.075,c+.099*Math.sin(j*2.09),.079,.126,.079);
}
function fern(b:Builder,x:number,z:number,i:number){
    const paint=i%2?'#b6c841':'#76ab59';
    for(let j=0;j<5;j++)b.leaf(j%2?paint:'#388566',x,.044,z,j*2.4+i,.31+j*.026,.148+j*.046,.104);
    if(i%3!==0){
        b.beam('#427749',x,.078,z,x,.416,z,.017);
        b.oval(i%2?'#ed6643':'#ffcc48',x,.417,z,.099,.146,.098);
    }
}
function pond(b:Builder,x:number,z:number){
    for(const [i,c] of ['#7c9b4f','#e5be7d','#4eaa99','#72d2bd','#329d9c'].entries()){
        const size=[1,.925,.849,.768,.61][i];
        b.oval(c,x+i*.047,.027+.019*i,z,2.647*size,.023,1.867*size,-.212);
    }
    for(let i=0;i<9;i++){
        const u=x+.857*Math.cos(i*2.128)+.38,v=z+.871*Math.sin(i*2.128);
        b.drum('#7aab42',u,.129,v,i%2 ? .202 : .138,.02);
        if(i%2)b.oval('#ffac9e',u,.188,v,.077,.096,.077);
        if(i%3===0)b.box('#bde9cd',u-.256,.129,v+.038,.234,.009,.056,.18);
    }
    for(let j=0;j<5;j++){
        const u=x+j*.39-.75,v=z-1.411;
        b.oval(j%2?'#7a847a':'#9c9c86',u,.177,v,.434,.338+Math.sin(j*.7)*.246,.303,j);
        fern(b,u-.227,v+.261,j);
    }
}
/** Trackside wild plants are visual only. Every edit can reclaim their
 * ground, including their canopy. No new lots, charges or path blockers. */
export function createRailGarden(){
    const group=new Group(),material=new MeshLambertMaterial({vertexColors:true});
    group.name='Railway gardens';
    let mesh:Mesh<BufferGeometry,MeshLambertMaterial>|undefined,previous='';
    function clear(){
        if(mesh){mesh.geometry.dispose();group.clear();mesh=undefined}
        previous='';
    }
    function sync(line:Alignment|undefined,revision:string,read:()=>Lot[]){
        if(!line){clear();return}
        if(previous===revision)return;
        clear();previous=revision;
        const busy=new Set(line.cells.keys()),b=sculpt();
        for(const stop of line.stops)busy.add(tag(stop.door));
        for(const lot of read())for(const p of footprint(lot))busy.add(tag(p));
        function room(x:number,z:number,w:number,d:number){
            if(x-w< -24||x+w>0||z-d<0||z+d>26)return false;
            for(let i=Math.floor(x-w);i<=Math.floor(x+w);i++)for(let j=Math.floor(z-d);j<=Math.floor(z+d);j++){
                if(busy.has(i+','+j))return false;
            }
            return true;
        }
        const x=(Math.max(-20,Math.min(...line.steps.map(k=>k.x)))-2.5)/2,z=16.9;
        const water=room(x,z,2.85,2.128);
        if(water)pond(b,x,z);
        let seed=67,count=water?1:0;
        const roll=()=>{seed=seed*16807%2147483647;return seed/2147483647};
        const trees:{x:number;z:number}[]=[];
        for(let i=0;i<122;i++){
            const u=-23.5+20.8*roll(),v=.28+25.3*roll(),tall=i<29;
            if(v>7&&v<12&&u>-12||water&&Math.hypot((u-x)*.79,v-z)<(tall?2.7:1.92))continue;
            if(!room(u,v,tall?1.39:.51,tall?1.39:.51))continue;
            if(tall){
                if(trees.some(t=>Math.hypot(t.x-u,t.z-v)<2.31))continue;
                trees.push({x:u,z:v});palm(b,u,v,i);
            }else{
                if(i%4===1)b.oval(i%3?'#819272':'#a89c77',u,.123,v,.359,.304,.337,i);
                else fern(b,u,v,i);
            }
            count++;
        }
        if(count){
            mesh=new Mesh(b.finish(),material);mesh.name='Wild palms and lily pool';group.add(mesh);
        }
    }
    return {group,sync,clear,dispose(){clear();material.dispose()}};
}
