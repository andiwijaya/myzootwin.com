import {habitats} from './regions.ts';
import {collections} from './collections.ts';
import {rides} from './rides.ts';
import type {Point} from '../core/state.ts';

export type Family='path'|'garden'|'facility';
export interface Design {
    id:string;en:string;family:Family;price:number;width:number;depth:number;
}
function design(id:string,en:string,family:Family,price:number,width=1,depth=1):Design {
    return {id,en,family,price,width,depth};
}
export const catalog={
    dirt:design('Jalan tanah','Dirt path','path',2),
    stone:design('Batu alam','Flagstone','path',3),
    paver:design('Paving','Pavers','path',4),
    timber:design('Titian kayu','Boardwalk','path',4),
    dirtWide:design('Tanah lebar','Wide dirt path','path',4),
    stoneWide:design('Batu lebar','Wide flagstone','path',6),
    paverWide:design('Paving lebar','Wide pavers','path',8),
    timberWide:design('Kayu lebar','Wide boardwalk','path',8),
    river:design('Sungai','Stream','garden',3),
    bridge:design('Jembatan kayu','Timber bridge','path',12),
    rope:design('Jembatan gantung','Suspension bridge','path',18),
    border:design('Bedeng bunga','Flower bed','garden',6,2),
    palm:design('Palem kipas','Fan palm','garden',10),
    tree:design('Pohon hujan','Rain tree','garden',14,2,2),
    bush:design('Puring','Croton','garden',4),
    rocks:design('Batu sungai','River stones','garden',4),
    waterfall:design('Air terjun','Waterfall','garden',24,2,2),
    fountain:design('Air mancur teratai','Lotus fountain','garden',22,2,2),
    statue:design('Patung gajah','Elephant sculpture','garden',18),
    arch:design('Gerbang kanopi','Canopy arch','garden',19,2),
    sign:design('Papan arah','Trail sign','garden',5),
    lantern:design('Lampu rotan','Rattan lantern','garden',7),
    gazebo:design('Gazebo','Gazebo','garden',20,2,2),
    pergola:design('Pergola','Pergola','garden',18,2,2),
    bench:design('Bangku','Bench','facility',10),
    plaza:design('Plaza','Plaza','facility',32,2,2),
    picnic:design('Meja piknik','Picnic table','facility',18,2),
    bin:design('Tempat sampah','Waste bin','facility',6),
    wc:design('Toilet','Restroom','facility',20),
    prayer:design('Musala','Prayer room','facility',25,2,2),
    lounge:design('Area istirahat','Rest lounge','facility',25,2,2),
    spring:design('Air minum','Drinking water','facility',9),
    info:design('Pusat informasi','Information desk','facility',24,2),
    carpark:design('Parkir','Parking','facility',30,3,2),
    aid:design('P3K','First aid','facility',22,2,2),
    deck:design('Dek foto','Photo deck','facility',24,2,2),
    tower:design('Menara pandang','Lookout tower','facility',36,2,2),
    nursery:design('Taman asuh','Wildlife nursery','facility',160,8,8),
    fruit:design('Warung Buah Tropis','Tropical Fruit Cart','facility',60,3,2),
    iceCream:design('Kios Es Krim','Ice Cream Stand','facility',78,3,2),
    grill:design('Burger dan Kentang','Burgers & Fries','facility',105,3,2),
    coffee:design('Kedai Kopi','Coffee House','facility',90,3,2),
    court:design('Pujasera Nusantara','Island Food Court','facility',180,3,2),
    souvenir:design('Suvenir Rimba','Jungle Souvenirs','facility',115,3,2),
    studio:design('Bilik Foto','Photo Booth','facility',110,3,2),
    balloons:design('Gerobak Balon','Balloon Cart','facility',65,3,2),
    toys:design('Toko Mainan','Toy Shop','facility',92,3,2),
    ...habitats,
    ...collections,
    ...rides
} satisfies Record<string,Design>;
export type Kind=keyof typeof catalog;
export const kinds=Object.keys(catalog) as Kind[];
export interface Lot extends Point {id:number;kind:Kind;turn:number;closed?:true}
export interface Patch {remove:number[];restore:Lot[]}
export interface Layout {next:number;lots:Lot[];undo:Patch|null}
export const SWEEP_LIMIT=48,LOT_LIMIT=2400;
export const blankLayout=():Layout=>({next:1,lots:[],undo:null});
export const safe=(n:unknown,min=0,max=Number.MAX_SAFE_INTEGER-1):n is number=>
    typeof n==='number'&&Number.isSafeInteger(n)&&n>=min&&n<=max;
export const shape=(v:unknown,keys:string)=>!!v&&typeof v==='object'&&Object.getPrototypeOf(v)===Object.prototype&&
    Object.keys(v).sort().join(',')===keys;
export const tag=(p:Point)=>p.x+','+p.z;
export const sameCell=(a:Point,b:Point)=>a.x===b.x&&a.z===b.z;
export const isKind=(v:unknown):v is Kind=>typeof v==='string'&&Object.hasOwn(catalog,v);
export const step=[{x:0,z:-1},{x:1,z:0},{x:0,z:1},{x:-1,z:0}] as const;
export function dimensions(item:Pick<Lot,'turn'|'kind'>){
    const {width,depth}=catalog[item.kind];
    return item.turn%2?{width:depth,depth:width}:{width,depth};
}
export function footprint(item:Lot){
    const {width,depth}=dimensions(item),cells:Point[]=[];
    for(let x=0;x<width;x++)for(let z=0;z<depth;z++)cells.push({x:item.x+x,z:item.z+z});
    return cells;
}
/** Entry is on the front edge. The customer steps off the path into the lot. */
export function front(item:Lot){
    const {x,z,turn}=item,{width,depth}=dimensions(item);
    const midX=x+Math.floor((width-1)/2),midZ=z+Math.floor((depth-1)/2);
    return [{x:midX,z:z+depth},{x:x-1,z:midZ},{x:midX,z:z-1},{x:x+width,z:midZ}][turn]!;
}
export const price=(lots:Lot[])=>lots.reduce((sum,item)=>sum+catalog[item.kind].price,0);
export function validLot(l:Lot,next:number){
    return (shape(l,'id,kind,turn,x,z')||shape(l,'closed,id,kind,turn,x,z')&&l.closed===true)
        &&isKind(l.kind)&&(!l.closed||l.kind!=='nursery'&&catalog[l.kind].family==='facility')&&safe(l.id,1,next-1)&&safe(l.turn,0,3)
        &&safe(l.x,-72,23)&&safe(l.z,-78,25);
}

export const bridge=(kind:Kind)=>kind==='bridge'||kind==='rope';
export const broad=(kind:Kind)=>kind.endsWith('Wide');
export const street=(kind:Kind)=>catalog[kind].family==='path'&&!bridge(kind);
