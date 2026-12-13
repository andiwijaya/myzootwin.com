import {animals,byKind} from './regions.ts';
import { safe,shape,type Kind } from './catalog.ts';

export const needKeys=['comfort','energy','fun','joy','hydration','satiety','hygiene','relief'] as const;
export type Need=typeof needKeys[number];
export type Vitals=Record<Need,number>;
export const condition=(amount:number):Vitals=>({
    comfort:amount,energy:amount,fun:amount,joy:amount,hydration:amount,satiety:amount,hygiene:amount,relief:amount
});
export const validCondition=(v:Vitals)=>shape(v,[...needKeys].sort().join(','))&&needKeys.every(k=>safe(v[k],0,100));
const effect=(need:Need,points:number,duration:number,id:string,en:string)=>({need,points,duration,id,en});
const facilities={
    bench:effect('energy',24,36,'Duduk sejenak','Rest on the bench'),
    plaza:effect('fun',18,38,'Menikmati plaza','Enjoy the plaza'),
    picnic:effect('comfort',24,46,'Bersantai di meja','Relax at the table'),
    bin:effect('hygiene',34,18,'Membuang sampah','Dispose of litter'),
    wc:effect('relief',55,32,'Menggunakan toilet','Use the restroom'),
    prayer:effect('joy',28,48,'Beribadah','Visit the prayer room'),
    lounge:effect('energy',42,52,'Berteduh','Rest in the shade'),
    spring:effect('hydration',48,24,'Minum air','Drink water'),
    info:effect('comfort',27,26,'Membaca peta','Read the map'),
    carpark:effect('comfort',20,32,'Mengambil barang','Collect belongings'),
    aid:effect('energy',33,40,'Beristirahat di P3K','Rest at first aid'),
    deck:effect('joy',27,38,'Berfoto','Take a photo'),
    tower:effect('fun',36,56,'Melihat panorama','Enjoy the view')
} satisfies Partial<Record<Kind,ReturnType<typeof effect>>>;
export const amenities={...facilities,...byKind(k=>effect('joy',30,45,
    'Mengamati '+animals[k].kind[0],'Watching '+animals[k].kind[1]))};
export type Amenity=keyof typeof amenities;
export const isAmenity=(v:unknown):v is Amenity=>typeof v==='string'&&Object.hasOwn(amenities,v);
export const amenityList=Object.keys(facilities) as Amenity[];
export function benefit(v:Vitals,k:Amenity){
    const spec=amenities[k];
    return v[spec.need]>=85?0:Math.min(spec.points,100-v[spec.need]);
}
export function receive(v:Vitals,k:Amenity){
    const change=benefit(v,k);
    v[amenities[k].need]+=change;
    return change;
}
