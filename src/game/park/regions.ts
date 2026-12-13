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
    proboscis:animal('rainforest',['Bekantan','Proboscis monkey'],'Nasalis larvatus',
        ['Enau','Asri','Alur','Bakau'],128,['Pucuk daun','Leaf shoots'],['Peniti dahan','Branch walker'],
        ['monkey','balance',1.41,133,.56],[67,14,2,false],['#bd6734','#e6ca90','#652f23'],
        ['Mandai Wildlife Reserve','https://www.mandai.com/en/singapore-zoo/animals-and-zones/proboscis-monkey.html',
            'Hidung besar bekantan jantan membantu memperkuat suaranya di hutan.',
            'The large nose of a male proboscis monkey helps its calls resonate in the forest.']),
    tapir:animal('rainforest',['Tapir Asia','Malayan tapir'],'Tapirus indicus',
        ['Embun','Biji','Embun Pagi','Meranti'],138,['Daun dan buah','Leaves and fruit'],['Penyuka sungai','River explorer'],
        ['ungulate','swim',1.85,141,1.024],[82,16,2,false],['#292d3a','#e5e5db','#151b27'],
        sd('tapir','Hidung dan bibir atas tapir menyatu membentuk belalai pendek yang lentur.',
            'A tapir’s nose and upper lip form a short, flexible trunk.')),
    sunBear:animal('rainforest',['Beruang madu','Sun bear'],'Helarctos malayanus',
        ['Madu','Manis','Rotan','Lebah'],136,['Buah dan serangga','Fruit and insects'],['Pencari madu','Honey hunter'],
        ['bear','forage',1.45,119,.802],[71,15,2,false],['#312724','#ffc25f','#785036'],
        sd('sun-bear','Lidah panjang beruang madu dapat menjangkau madu dan serangga di dalam pohon.',
            'The sun bear uses its long tongue to reach honey and insects inside trees.')),
    komodo:animal('komodoIsland',['Komodo','Komodo dragon'],'Varanus komodoensis',
        ['Rinca','Loh','Sita','Kelor'],140,['Daging','Meat'],['Menikmati batu hangat','Warm rock seeker'],
        ['varanid','bask',2.76,156,1.11],[64,13,2,true],['#625e43','#b49b65','#363728'],
        sd('komodo-dragon','Komodo memiliki lidah kuning bercabang dan ekor panjang yang berotot.',
            'A Komodo dragon has a forked yellow tongue and a long, muscular tail.')),
    rusa:animal('komodoIsland',['Rusa Timor','Timor deer'],'Rusa timorensis',
        ['Soka','Timur','Lontar','Pandan'],124,['Rumput','Grass'],['Telinga waspada','Alert ears'],
        ['ungulate','watch',1.73,132,.927],[69,13,2,false],['#936340','#e8d5aa','#453730'],
        ['Animal Diversity Web · University of Michigan','https://animaldiversity.org/accounts/Rusa_timorensis/',
            'Rusa Timor bertelinga lebar. Pejantan dewasa memiliki ranggah bercabang tiga.',
            'Timor deer have broad ears. A mature male grows antlers with three tines.']),
    paradise:animal('papua',['Cenderawasih besar','Greater bird of paradise'],'Paradisaea apoda',
        ['Sagu','Mutiara','Aru','Cahaya'],145,['Buah dan serangga','Fruit and insects'],['Penjelajah dahan','Bough explorer'],
        ['bird','balance',.932,112,.31],[36,8,1,true],['#733b33','#ffca35','#1d8c74'],
        ['Australian Museum','https://australian.museum/about/history/exhibitions/birds-of-paradise/greater-bird-of-paradise/',
            'Saat memikat betina, jantan mengangkat bulu panjang di sisi badan hingga melewati punggungnya.',
            'During courtship, a male lifts his long flank plumes up and over his back.']),
    cassowary:animal('papua',['Kasuari gelambir ganda','Southern cassowary'],'Casuarius casuarius',
        ['Nuri','Pinang','Raja','Wamena'],152,['Buah hutan','Forest fruit'],['Pelari rimba','Forest runner'],
        ['ratite','sprint',1.78,129,.792],[53,11,2,true],['#20232b','#285cb4','#e94945'],
        sd('southern-cassowary','Kasuari tidak bisa terbang. Di atas kepalanya ada struktur serupa helm yang disebut balung.',
            'A cassowary cannot fly. The helmet-like structure on its head is called a casque.')),
    cockatoo:animal('papua',['Kakatua koki','Sulphur-crested cockatoo'],'Cacatua galerita',
        ['Awan Putih','Kapur','Surya Pagi','Jeruk'],131,['Biji dan buah','Seeds and fruit'],['Jambul ekspresif','Expressive crest'],
        ['bird','fly',.75,116,.307],[39,9,1,true],['#eeeedd','#ffda36','#3d4351'],
        ['Australian Museum','https://australian.museum/learn/animals/birds/sulphur-crested-cockatoo/',
            'Selain berjambul kuning, kakatua koki memiliki semburat kuning di bawah sayap putihnya.',
            'As well as a bright yellow crest, this cockatoo has a yellow tint beneath its white wings.']),
    sumatranTiger:animal('sumatra',['Harimau Sumatra','Sumatran tiger'],'Panthera tigris sumatrae',
        ['Intan','Batin','Raya','Toba'],145,['Daging','Meat'],['Pengintai senyap','Quiet stalker'],
        ['cat','pounce',2.28,114,.99],[55,11,2,false],['#e87b21','#fff1d2','#2a201d'],
        ['Zoo Atlanta','https://zooatlanta.org/animal/sumatran-tiger/',
            'Pola loreng di dahi membantu membedakan satu harimau Sumatra dari yang lain.',
            'The stripe pattern on the forehead helps identify an individual Sumatran tiger.']),
    sumatranElephant:animal('sumatra',['Gajah Sumatra','Sumatran elephant'],'Elephas maximus sumatranus',
        ['Way','Akasia','Damar','Kambas'],166,['Daun dan rumput','Leaves and grass'],['Penyuka kubangan','Mud pool fan'],
        ['elephant','wallow',2.272,159,1.21],[99,20,3,false],['#90837d','#dd9c87','#544953'],
        ['World Wildlife Fund','https://www.worldwildlife.org/species/elephant/asian-elephant/sumatran-elephant/',
            'Gajah Sumatra membantu menyebarkan biji berbagai tumbuhan saat menjelajahi hutan.',
            'Sumatran elephants disperse the seeds of plants as they travel through the forest.']),
    penguin:animal('polar',['Penguin kaisar','Emperor penguin'],'Aptenodytes forsteri',
        ['Neva','Flo','Ice','Frost'],160,['Ikan','Fish'],['Penyelam ulung','Expert diver'],
        ['penguin','dive',1.3,124,.48],[43,9,1,true],['#202d43','#f7f6ed','#ffa835'],
        ['Australian Antarctic Program','https://www.antarctica.gov.au/about-antarctica/animals/penguins/emperor-penguin/',
            'Beberapa lapis bulu rapat membantu penguin kaisar menjaga tubuhnya tetap hangat.',
            'Layers of closely packed feathers help emperor penguins stay warm.']),
    rhino:animal('safari',['Badak putih','White rhinoceros'],'Ceratotherium simum',
        ['Batu','Kali','Mika','Kapuk'],165,['Rumput pendek','Short grass'],['Pencari lumpur','Mud bather'],
        ['rhino','wallow',2.5,151,1.294],[91,20,3,false],['#837a72','#a0978c','#e6d2a5'],
        sd('white-rhinoceros','Bibir lebar berbentuk persegi membantu badak putih memotong rumput pendek.',
            'A white rhino clips short grass with its wide, square lip.')),
    hippo:animal('safari',['Kuda nil','Hippopotamus'],'Hippopotamus amphibius',
        ['Lumpur','Riak','Lili','Laguna'],158,['Rumput','Grass'],['Perendam tenang','Quiet pool lover'],
        ['hippo','float',2.34,148,1.141],[82,16,3,false],['#87646c','#cf908b','#553d4b'],
        sd('hippo','Mata, telinga, dan lubang hidung kuda nil tetap di atas air ketika tubuhnya terendam.',
            'A hippo can keep its eyes, ears and nostrils above water as its body sinks below.')),
    cheetah:animal('safari',['Citah (cheetah)','Cheetah'],'Acinonyx jubatus',
        ['Kilat','Cepat','Angin','Badai'],152,['Daging','Meat'],['Pelari cepat','Sprinter'],
        ['cat','sprint',2.08,103,.919],[51,11,2,false],['#d89236','#fff3d1','#342422'],
        sd('cheetah','Ekor citah yang panjang membantu mengarahkan tubuh ketika berlari kencang.',
            'A cheetah steers with its long tail as it runs.')),
    meerkat:animal('safari',['Meerkat','Meerkat'],'Suricata suricatta',
        ['Titik','Pasir','Biji Sawi','Bintik'],123,['Serangga','Insects'],['Penjaga bukit','Hilltop sentinel'],
        ['mongoose','watch',.987,121,.427],[39,9,1,false],['#c6925c','#f4deac','#59372c'],
        sd('meerkat','Meerkat bergantian berdiri menjaga kelompok saat yang lain mencari makan.',
            'Meerkats take turns standing guard while the rest of the group looks for food.')),
    kangaroo:animal('outback',['Kanguru merah','Red kangaroo'],'Osphranter rufus',
        ['Bindi','Kerikil','Kantil','Waru'],147,['Rumput dan pucuk','Grass and shoots'],['Pelompat jauh','Distance hopper'],
        ['roo','hop',2.136,112,.724],[63,15,2,false],['#9c8371','#f3dec0','#64392a'],
        ['Australian Museum','https://australian.museum/learn/animals/mammals/red-kangaroo/',
            'Kanguru merah jantan sering berwarna merah jingga, sedangkan betina sering berwarna kelabu kebiruan.',
            'Male red kangaroos often have rusty orange fur. Females are often blue-grey.']),
    koala:animal('outback',['Koala','Koala'],'Phascolarctos cinereus',
        ['Euka','Willow','Kuncup','Pepper'],153,['Daun eukaliptus','Eucalyptus leaves'],['Pemanjat dahan','Branch climber'],
        ['koala','balance',.85,152,.482],[59,15,1,false],['#807f85','#fbf2dc','#23252d'],
        sd('koala','Dua ibu jari pada setiap tangan koala membantu mencengkeram dahan.',
            'Two opposable thumbs on each hand help a koala grip branches.')),
    emu:animal('outback',['Emu','Emu'],'Dromaius novaehollandiae',
        ['Lari','Bulu','Rumbai','Oka'],129,['Biji dan buah','Seeds and fruit'],['Pelari padang','Plains runner'],
        ['ratite','sprint',1.853,109,.725],[48,9,2,true],['#735745','#5d9ea4','#322c29'],
        ['Australian Museum','https://australian.museum/learn/animals/birds/emu/',
            'Setiap kaki emu memiliki tiga jari yang semuanya menghadap ke depan.',
            'All three toes on each emu foot point forward.']),
    seal:animal('polar',['Anjing laut biasa','Harbor seal'],'Phoca vitulina',
        ['Buih','Butir','Putih','Beku'],150,['Ikan','Fish'],['Penyusur es','Ice explorer'],
        ['seal','swim',1.82,126,.748],[67,14,2,false],['#78858a','#cfdbd8','#485161'],
        ['NOAA Fisheries','https://www.fisheries.noaa.gov/species/harbor-seal',
            'Anjing laut biasa bergerak di darat dengan meliukkan badan seperti ulat.',
            'On land, a harbor seal moves in a wave like a caterpillar.']),
    polarBear:animal('polar',['Beruang kutub','Polar bear'],'Ursus maritimus',
        ['Salju','Aurora','Gletser','Kutub'],182,['Ikan dan daging','Fish and meat'],['Penjelajah air','Cold water swimmer'],
        ['bear','swim',2.523,155,1.271],[87,19,3,false],['#f1e7ce','#fff9eb','#272738'],
        sd('polar-bear','Tonjolan kecil pada bantalan telapak kaki beruang kutub diduga membantu mencengkeram es.',
            'Tiny bumps on a polar bear’s paw pads may help it keep its grip on ice.')),
    turtle:animal('ocean',['Penyu hijau','Green sea turtle'],'Chelonia mydas',
        ['Karang','Koral','Intan Laut','Cove'],139,['Lamun dan alga','Seagrass and algae'],['Penyelam karang','Reef diver'],
        ['turtle','dive',1.53,149,.754],[55,18,2,true],['#467c67','#f3d291','#344b41'],
        ['NOAA Fisheries','https://www.fisheries.noaa.gov/species/green-turtle',
            'Makanan utama penyu hijau dewasa adalah lamun dan alga.',
            'Adult green sea turtles feed mainly on seagrass and algae.']),
    ray:animal('ocean',['Pari kelelawar','Bat ray'],'Myliobatis californica',
        ['Ombak','Biru Laut','Bintang Laut','Tanjung'],156,['Kerang','Clams'],['Pelayang laguna','Lagoon glider'],
        ['ray','glide',1.94,136,.457],[50,12,2,false],['#344362','#e3e9dd','#192a43'],
        ['Monterey Bay Aquarium','https://www.montereybayaquarium.org/animals-the-ocean/animals-a-to-z/bat-ray',
            'Pari kelelawar mengepakkan sirip dada untuk membuka pasir dan menemukan kerang.',
            'A bat ray fans the sand with its large fins to uncover clams.']),
    clownfish:animal('ocean',['Ikan badut','Clown anemonefish'],'Amphiprion ocellaris',
        ['Jingga','Tiram','Kecil','Sinar'],108,['Plankton','Plankton'],['Tetangga anemon','Anemone neighbour'],
        ['fish','float',.745,103,.342],[34,7,1,true],['#f26426','#fffce9','#251d2a'],
        ['Aquarium of the Pacific','https://www.aquariumofpacific.org/onlinelearningcenter/species/clown_anemonefish',
            'Ikan badut hidup di antara tentakel beberapa jenis anemon laut.',
            'Clown anemonefish live among the tentacles of certain sea anemones.']),
    rabbit:animal('petting',['Kelinci domestik','Domestic rabbit'],'Oryctolagus cuniculus',
        ['Kapas','Lompat','Kembang','Rumput'],93,['Rumput kering','Hay'],['Pelompat mungil','Little hopper'],
        ['rabbit','hop',.775,107,.365],[35,7,1,false],['#d0a178','#fff4d6','#985044'],
        ['Zoo Zürich','https://zoo.ch/en/conservation/animal-and-plant-encyclopedia/domestic-rabbit',
            'Kelinci domestik memiliki kaki belakang yang kuat dan ekor pendek berbulu halus.',
            'A domestic rabbit has powerful hind legs and a small, fluffy tail.']),
    goat:animal('petting',['Kambing','Goat'],'Capra hircus',
        ['Kacang','Buncis','Polong','Kedelai'],112,['Daun dan ranting','Leafy twigs'],['Suka memanjat','Rock climber'],
        ['ungulate','stretch',1.195,116,.709],[47,10,2,false],['#c4915b','#f8e8c0','#493329'],
        ['Smithsonian’s National Zoo','https://nationalzoo.si.edu/animals/goat',
            'Pupil mata kambing berbentuk persegi panjang yang melebar ke samping.',
            'A goat’s eyes have horizontal, rectangular pupils.']),
    sheep:animal('petting',['Domba','Sheep'],'Ovis aries',
        ['Wol','Perca','Kain','Rajut'],116,['Rumput','Grass'],['Tenang bersama','Flock follower'],
        ['ungulate','forage',1.286,131,.748],[49,10,2,false],['#ede0bd','#fff4d6','#504040'],
        ['Zoo Idaho','https://zooidaho.org/animals/fact-sheets/sheep/',
            'Domba memiliki naluri berkelompok yang kuat dan dapat stres jika terpisah dari kawanannya.',
            'Sheep have a strong flocking instinct. Being separated from the flock can cause stress.']),
    pony:animal('petting',['Kuda poni Shetland','Shetland pony'],'Equus caballus',
        ['Kayumanis','Jahe','Gula','Pala'],127,['Rumput kering','Hay'],['Pelari kecil','Paddock trotter'],
        ['pony','sprint',1.76,122,.916],[64,13,2,false],['#a65432','#fff0cc','#492d2b'],
        ['Highland Wildlife Park','https://www.highlandwildlifepark.org.uk/animals/animal-inhabitants/shetland-ponies',
            'Pada musim dingin, poni Shetland menumbuhkan dua lapis bulu tebal untuk menahan hujan dan hawa dingin.',
            'A thick winter coat in two layers protects Shetland ponies from rain and cold.']),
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

/** The second adult shares the lot and consumes servings at the other
 * half of the circuit. Individual identities survive reserve and relocation. */
export const companions:Partial<Record<Wild,string>>={
    proboscis:'Mahakam',rusa:'Cendana',paradise:'Pelangi',
    meerkat:'Duri',kangaroo:'Merah',clownfish:'Merjan',rabbit:'Cokelat',goat:'Kopi',sheep:'Syal',pony:'Kakao'
};
export const companionId=(kind:Wild)=>'companion-'+kind;
export const residentOf=(kind:Wild,id:string)=>wildlifeId(kind)===id||companionId(kind)===id;
export const hasPair=(k:Wild)=>Object.hasOwn(companions,k);
