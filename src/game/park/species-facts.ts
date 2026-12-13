import {animals,byKind,type ResidentKind} from './regions.ts';
import type {Wording} from './field-notes.ts';

export interface Fact {text:Wording;source:string;url:string}
const sanDiego=(animal:string,...text:[string,string]):Fact=>({
    text,source:'San Diego Zoo Wildlife Alliance',url:'https://animals.sandiegozoo.org/animals/'+animal
});
const smithsonian=(animal:string,...text:[string,string]):Fact=>({
    text,source:'Smithsonian’s National Zoo',url:'https://nationalzoo.si.edu/animals/'+animal
});

export const facts:Record<ResidentKind,Fact>={
    ...byKind(k=>animals[k].fact),
    'ara-ararauna':sanDiego('macaw',
        'Makaw memegang makanan dengan jari kakinya. Paruhnya yang melengkung bisa memecah biji keras.',
        'A macaw grips food with its toes and cracks tough seeds with its curved beak.'),
    'elephas-maximus':smithsonian('asian-elephant',
        'Saat minum, gajah Asia mengisap air dengan belalai lalu menyemprotkannya ke mulut.',
        'An Asian elephant draws water into its trunk and squirts it into its mouth to drink.'),
    'panthera-leo':smithsonian('lion',
        'Singa betina yang berkerabat sering hidup bersama dan membesarkan anak dalam satu kelompok.',
        'Related lionesses often live together and raise their cubs in the same pride.'),
    'giraffa-sp':sanDiego('giraffe',
        'Jerapah menggunakan lidah panjang dan bibir lentur untuk memetik daun di antara duri.',
        'A giraffe reaches between thorns to pick leaves with its long tongue and flexible lips.'),
    'equus-quagga':sanDiego('zebra',
        'Peneliti dapat mengenali tiap zebra dari pola belangnya yang berbeda.',
        'Researchers can tell zebras apart by their individual stripe patterns.')
};
