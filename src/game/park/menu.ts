import type {Need,Vitals} from './amenities.ts';
import type {Kind,Lot} from './catalog.ts';
import type {Role} from './parties.ts';

export type Goods='coconut'|'corn'|'scoop'|'pop'|'burger'|'fries'|'latte'|'cocoa'|'rice'|'noodles'|
    'tote'|'cap'|'print'|'strip'|'balloon'|'heart'|'bear'|'pinwheel';
function product(goods:Goods,id:string,en:string,need:Need,points:number,kept=false){
    return {goods,id,en,need,points,kept};
}
const menus={
    fruit:[product('coconut','Es kelapa','Iced coconut','hydration',54),product('corn','Jagung bakar','Grilled corn','satiety',49)],
    iceCream:[product('scoop','Es krim stroberi','Strawberry cone','joy',41),product('pop','Es mangga','Mango ice pop','hydration',38)],
    grill:[product('burger','Burger keju','Cheeseburger','satiety',66),product('fries','Kentang renyah','Crispy fries','energy',45)],
    coffee:[product('latte','Kopi susu','Milk coffee','energy',53),product('cocoa','Cokelat hangat','Hot chocolate','comfort',51)],
    court:[product('rice','Nasi goreng','Fried rice','satiety',78),product('noodles','Mi kuah','Noodle soup','comfort',67)],
    souvenir:[product('tote','Tas daun','Leaf tote','joy',58,true),product('cap','Topi rimba','Jungle cap','comfort',49,true)],
    studio:[product('print','Cetak potret','Portrait print','joy',62,true),product('strip','Foto beruntun','Photo strip','fun',56,true)],
    balloons:[product('balloon','Balon langit','Sky balloon','fun',47,true),product('heart','Balon hati','Heart balloon','joy',43,true)],
    toys:[product('bear','Boneka beruang','Teddy bear','comfort',54,true),product('pinwheel','Kincir pelangi','Rainbow pinwheel','fun',64,true)]
} satisfies Partial<Record<Kind,ReturnType<typeof product>[]>>;
export const response={
    fruit:['Segar sekali!','So refreshing!'],iceCream:['Dingin dan manis!','So sweet and cold!'],
    grill:['Lapar hilang!','That hit the spot!'],coffee:['Hangat, enak sekali.','Warm and delicious.'],
    court:['Senang bisa makan di sini.','What a nice place to eat.'],souvenir:['Oleh-oleh dari kebun!','A keepsake from the zoo!'],
    studio:['Hasil fotoku bagus!','I love my picture!'],balloons:['Balonku terbang tinggi!','Look how high it floats!'],
    toys:['Aku ingin main lagi!','I want to play some more!']
} as const satisfies Record<keyof typeof menus,readonly [string,string]>;
// Lower scores get first refusal. Preferences never override need, budget or a closed counter.
const favourites:Record<Role,keyof typeof menus>={
    photographer:'studio',traveler:'souvenir',child:'balloons',student:'iceCream',family:'toys',naturalist:'coffee'
};
export const affinity=(role:Role,k:ShopKind)=>favourites[role]===k?22:0;
export const suitable=(role:Role,k:ShopKind,i:number)=>role!=='child'||recipe(k,i).goods!=='latte';
export const effectNames={
    joy:['Bahagia','Happiness'],fun:['Hiburan','Fun'],comfort:['Nyaman','Comfort'],satiety:['Kenyang','Fullness'],
    hydration:['Hidrasi','Hydration'],energy:['Energi','Energy'],hygiene:['Kebersihan','Hygiene'],relief:['Lega','Relief']
} as const satisfies Record<Need,readonly [string,string]>;
export type ShopKind=keyof typeof menus;
export const shops=Object.keys(menus) as ShopKind[];
export const isShop=(k:unknown):k is ShopKind=>typeof k==='string'&&Object.hasOwn(menus,k);
export type Branch=Lot&{kind:ShopKind};
export const isBranch=(l:Lot):l is Branch=>isShop(l.kind);
export function recipe(k:ShopKind,i:number){return menus[k][i]}
export const choices=(k:ShopKind)=>menus[k].length;
const terms=(level:number,price:number,cost:number,places:number,duration:number)=>({level,price,cost,places,duration});
export const termsFor={
    fruit:terms(3,5,2,2,58),iceCream:terms(4,6,2,1,47),grill:terms(5,9,4,2,73),coffee:terms(6,7,3,1,53),
    court:terms(21,13,6,3,86),souvenir:terms(7,12,5,2,49),studio:terms(8,10,3,1,65),
    balloons:terms(7,5,1,2,41),toys:terms(9,8,3,2,54)
} satisfies Record<ShopKind,ReturnType<typeof terms>>;
export const charge=(k:ShopKind,value:boolean)=>termsFor[k].price-(value?1:0);
export const menuWanted=(v:Vitals,k:ShopKind,i:number)=>v[recipe(k,i).need]<72;
export const ORDER_TICK=12,HANDOFF_TICK=24,PACK=6,MAX_STOCK=30,MOVE_FEE=8;
export const productName=(k:ShopKind,i:number,lang:'en'|'id')=>recipe(k,i)[lang];
export const labelFor={
    closed:['Tutup','Closed'],
    satisfied:['Kebutuhan cukup','Already satisfied'],
    unsuitable:['Pilihan lain lebih cocok','Prefers another item'],
    wallet:['Uang tamu kurang','Over budget'],
    cost:['Cadangan perawatan','Care reserve'],
    stock:['Stok kosong','Empty stock'],
    full:['Antrean penuh','Queue full'],
    far:['Terlalu jauh','Long detour'],
    cancel:['Batal','Cancelled']
} as const;
export type Rejection=keyof typeof labelFor;
export const reasons=Object.keys(labelFor) as Rejection[];
