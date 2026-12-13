import type {SpeciesId} from '../core/species.ts';
import type {Wording} from './field-notes.ts';

const region=(id:string,en:string,level:number,ground:string,sand:string,accent:string)=>({id,en,level,ground,sand,accent});
export const regions={
    rainforest:region('Hutan Hujan Indonesia','Indonesian Rainforest',11,'#759a47','#ae8a55','#417155'),
    komodoIsland:region('Pulau Komodo','Komodo Island',15,'#c7a15d','#dfbe77','#995135'),
    papua:region('Surga Burung Papua','Papua Bird Paradise',13,'#71a656','#a99754','#27697b'),
    sumatra:region('Satwa Sumatra','Sumatra Wildlife',12,'#70a052','#ac834e','#b45c36'),
    safari:region('Safari Afrika','African Safari',16,'#c6b75f','#deb572','#8c5131'),
    outback:region('Pedalaman Australia','Australian Outback',17,'#c07c48','#df9f64','#65835a'),
    polar:region('Dunia Kutub','Polar World',18,'#d0e8ef','#8fc2dd','#3e6d9d'),
    ocean:region('Dunia Laut','Ocean World',15,'#459baa','#e4ce8f','#235387'),
    petting:region('Kebun Interaksi','Petting Zoo',14,'#96b750','#d4b97a','#ad4741')
};
export type Region=keyof typeof regions;
export const gestures={
    swing:['berayun','swinging'],bask:['berjemur','basking'],swim:['berenang','swimming'],
    dive:['menyelam','diving'],glide:['meluncur','gliding'],fly:['terbang','flying'],
    display:['memamerkan bulu','displaying feathers'],hop:['melompat','hopping'],
    dig:['menggali','digging'],wallow:['berkubang','wallowing'],sprint:['berlari','running'],
    greet:['menyapa','greeting'],balance:['meniti dahan','balancing'],pounce:['menerkam mainan','pouncing on a toy'],
    forage:['mencari camilan','foraging'],stretch:['meregangkan tubuh','stretching'],
    float:['mengapung','floating'],watch:['berjaga','standing guard'],roll:['berguling','rolling'],
    checkWater:['menjelajah arus','checking the current']
} as const;
export type Gesture=keyof typeof gestures;
export type Build='ape'|'varanid'|'cat'|'penguin'|'monkey'|'ungulate'|'bear'|'bird'|'ratite'|'elephant'|
    'rhino'|'hippo'|'mongoose'|'roo'|'koala'|'seal'|'turtle'|'ray'|'fish'|'rabbit'|'pony';
type Identity=[name:string,first:string,second:string,partner:string];
type Growth=[seconds:number,pace:number,space:1|2|3,hatch:boolean];
type Movement=[body:Build,gesture:Gesture,length:number,ticks:number,reach:number];
type NaturalHistory=[source:string,url:string,id:string,en:string];
function animal(zone:Region,kind:Wording,latin:string,names:Identity,price:number,meal:Wording,trait:Wording,
    movement:Movement,growth:Growth,colors:[coat:string,belly:string,detail:string],fact:NaturalHistory){
    const [name,first,second,partner]=names;
    const [body,gesture,length,ticks,reach]=movement;
    const [seconds,pace,space,hatch]=growth;
    const [coat,belly,detail]=colors;
    const [source,url,id,en]=fact;
    return {zone,kind,latin,name,price,meal,trait,body,gesture,length,ticks,reach,coat,belly,detail,
        growth:{seconds,pace,space,hatch,first,second,partner},
        fact:{source,url,text:[id,en] as Wording}};
}
function sd(slug:string,id:string,en:string):NaturalHistory{
    return ['San Diego Zoo Wildlife Alliance','https://animals.sandiegozoo.org/animals/'+slug,id,en];
}
/** Original game art. The units, pace and family durations are fictional.
 * Zoo and conservation references only describe natural history. */
export const animals={
    orangutan:animal('rainforest',['Orangutan Kalimantan','Bornean orangutan'],'Pongo pygmaeus',
        ['Rani','Kayu','Bara','Dahan'],125,['Buah hutan','Forest fruit'],['Lincah di kanopi','Canopy acrobat'],
        ['ape','swing',1.64,132,.61],[85,20,2,false],['#a84722','#df8040','#47281c'],
        sd('orangutan','Orangutan biasanya membuat sarang baru di pohon untuk bermalam.',
            'Orangutans usually make a fresh nest up in the trees for the night.')),
    komodo:animal('komodoIsland',['Komodo','Komodo dragon'],'Varanus komodoensis',
        ['Rinca','Loh','Sita','Kelor'],140,['Daging','Meat'],['Menikmati batu hangat','Warm rock seeker'],
        ['varanid','bask',2.76,156,1.11],[64,13,2,true],['#625e43','#b49b65','#363728'],
        sd('komodo-dragon','Komodo memiliki lidah kuning bercabang dan ekor panjang yang berotot.',
            'A Komodo dragon has a forked yellow tongue and a long, muscular tail.')),
    sumatranTiger:animal('sumatra',['Harimau Sumatra','Sumatran tiger'],'Panthera tigris sumatrae',
        ['Intan','Batin','Raya','Toba'],145,['Daging','Meat'],['Pengintai senyap','Quiet stalker'],
        ['cat','pounce',2.28,114,.99],[55,11,2,false],['#e87b21','#fff1d2','#2a201d'],
        ['Zoo Atlanta','https://zooatlanta.org/animal/sumatran-tiger/',
            'Pola loreng di dahi membantu membedakan satu harimau Sumatra dari yang lain.',
            'The stripe pattern on the forehead helps identify an individual Sumatran tiger.']),
    penguin:animal('polar',['Penguin kaisar','Emperor penguin'],'Aptenodytes forsteri',
        ['Neva','Flo','Ice','Frost'],160,['Ikan','Fish'],['Penyelam ulung','Expert diver'],
        ['penguin','dive',1.3,124,.48],[43,9,1,true],['#202d43','#f7f6ed','#ffa835'],
        ['Australian Antarctic Program','https://www.antarctica.gov.au/about-antarctica/animals/penguins/emperor-penguin/',
            'Beberapa lapis bulu rapat membantu penguin kaisar menjaga tubuhnya tetap hangat.',
            'Layers of closely packed feathers help emperor penguins stay warm.']),
};
export type Wild=keyof typeof animals;
export type ResidentKind=SpeciesId|Wild;
export const wildlife=Object.keys(animals) as Wild[];
export const isWild=(v:unknown):v is Wild=>typeof v==='string'&&Object.hasOwn(animals,v);
export const wildlifeId=(kind:Wild)=>'sanctuary-'+kind;
export const habitatId=(kind:Wild)=>'range-'+kind;
export function byKind<T>(make:(kind:Wild)=>T){
    return Object.fromEntries(wildlife.map(k=>[k,make(k)])) as Record<Wild,T>;
}
export const habitats=byKind(k=>{
    const {kind:[id,en],zone,price}=animals[k],r=regions[zone];
    return {id:r.id+' · '+id,en:r.en+' · '+en,family:'facility' as const,price,width:8,depth:8};
});
