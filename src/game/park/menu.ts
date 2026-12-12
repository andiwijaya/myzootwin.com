import type {Need,Vitals} from './amenities.ts';
import type {Kind,Lot} from './catalog.ts';

function product(id:string,en:string,need:Need,points:number){
    return {id,en,need,points};
}
const menus={
    fruit:[product('Es kelapa','Iced coconut','hydration',54),product('Jagung bakar','Grilled corn','satiety',49)]
} satisfies Partial<Record<Kind,ReturnType<typeof product>[]>>;
export type ShopKind=keyof typeof menus;
export const shops=Object.keys(menus) as ShopKind[];
export const isShop=(k:unknown):k is ShopKind=>typeof k==='string'&&Object.hasOwn(menus,k);
export type Branch=Lot&{kind:ShopKind};
export const isBranch=(l:Lot):l is Branch=>isShop(l.kind);
export function recipe(k:ShopKind,i:number){return menus[k][i]}
export const choices=(k:ShopKind)=>menus[k].length;
const terms=(level:number,price:number,cost:number,places:number,duration:number)=>({level,price,cost,places,duration});
export const termsFor={
    fruit:terms(3,5,2,2,58)
} satisfies Record<ShopKind,ReturnType<typeof terms>>;
export const charge=(k:ShopKind,value:boolean)=>termsFor[k].price-(value?1:0);
export const menuWanted=(v:Vitals,k:ShopKind,i:number)=>v[recipe(k,i).need]<72;
export const ORDER_TICK=12,HANDOFF_TICK=24,PACK=6,MAX_STOCK=30,MOVE_FEE=8;
export const productName=(k:ShopKind,i:number,lang:'en'|'id')=>recipe(k,i)[lang];
export const labelFor={
    closed:['Tutup','Closed'],
    satisfied:['Kebutuhan cukup','Already satisfied'],
    wallet:['Uang tamu kurang','Over budget'],
    cost:['Cadangan perawatan','Care reserve'],
    stock:['Stok kosong','Empty stock'],
    full:['Antrean penuh','Queue full'],
    far:['Terlalu jauh','Long detour'],
    cancel:['Batal','Cancelled']
} as const;
export type Rejection=keyof typeof labelFor;
export const reasons=Object.keys(labelFor) as Rejection[];
