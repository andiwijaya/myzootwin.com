/** Garden rewards stay available after sale. Each is a design licence,
 * never a cash payment or a lot created implicitly in an existing park. */
function design(level:number,id:string,en:string,price:number,width=2,depth=2){
    return {level,id,en,family:'garden' as const,price,width,depth};
}
export const collections={
    banyan:design(11,'Beringin akar','Curtain fig',26,3,3),
    rafflesia:design(12,'Rafflesia raksasa','Giant rafflesia',11),
    pandan:design(13,'Pandan buah merah','Red fruit pandan',12),
    sunflowers:design(14,'Kebun bunga matahari','Sunflower patch',9,2,1),
    seaFan:design(15,'Patung kipas laut','Sea fan sculpture',17),
    baobab:design(16,'Baobab','Baobab',23,3,3),
    gum:design(17,'Eukaliptus berbunga','Flowering gum',18,3,3),
    fir:design(18,'Cemara salju','Snowy fir',16),
    pavilion:design(21,'Tenda batik plaza','Batik plaza tent',27,3,3),
    photoFrame:design(28,'Bingkai anggrek','Orchid photo frame',17,2,1),
    fireflies:design(29,'Pohon kunang-kunang','Firefly tree',20),
    moonGarden:design(30,'Kolam bunga bulan','Moon garden pool',32,3,3)
} as const;
export type GardenReward=keyof typeof collections;
export const isReward=(k:unknown):k is GardenReward=>typeof k==='string'&&Object.hasOwn(collections,k);
