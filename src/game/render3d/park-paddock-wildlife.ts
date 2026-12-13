import type {Sculpt} from './wildlife-rig.ts';
import {animals} from '../park/regions.ts';
import {gaze,sides} from './wildlife-eyes.ts';

const brown='#523630',pink='#ecaaa6',black='#241d2a';
function rabbit(s:Sculpt){
    const {joint,oval,stripe,male}=s,{coat,belly}=animals.rabbit;
    const fur=male?'#926456':coat;
    joint('body');
    oval(fur,0,.035,-.028,.144,.162,.236,.038,0,0,.026,3);
    oval(belly,0,-.013,.032,.137,.139,.187,.086);
    oval(belly,0,.047,-.239,.072,.077,.079);
    joint('head');
    oval(fur,0,.014,0,.126,.139,.138,.13,0,0,0,3);
    oval(belly,0,.056,.113,.041,.092,.027,-.076);
    for(const i of sides){
        oval(belly,.035*i,-.029,.099,.058,.056,.059);
        for(let j=0;j<4;j++)stripe('#fbf5dc',i*.045,-.023,.146,i*(.146+.012*j),.013-.024*j,.136-.01*j,.003,.001);
        joint('ear'+i,'head');
        oval(fur,i*.079,.192,-.057,.051,.174,.043,-.26,-.244*i,0,-.208,2);
        oval(pink,i*.08,.201,-.026,.033,.123,.027,-.26,-.248*i,0,-.179,2);
        joint('head');
    }
    oval(pink,0,-.007,.149,.023,.016,.012,0,0,0,.285);
    gaze(s,.092,.026,.099,.028,'#ad6a36',.682);
    joint('jaw','head');oval('#854e4a',0,-.065,.125,.027,.022,.024);
}
function goat(s:Sculpt){
    const {joint,oval,stripe,male}=s,{coat,belly}=animals.goat;
    joint('body');
    oval(coat,0,.013,-.017,.18,.201,.374,.03,0,0,0,3);
    oval(belly,0,-.063,-.021,.172,.162,.33,.051);
    oval(belly,0,.083,-.356,.054,.125,.043,-.702);
    oval(brown,0,.146,-.019,.063,.079,.323);
    joint('head');
    oval(coat,0,-.007,.008,.139,.159,.17,.307,0,0,0,3);
    oval(belly,0,-.035,.139,.109,.093,.102,.254);
    oval(belly,0,.052,.13,.051,.092,.04,-.246);
    oval(brown,0,-.064,.222,.063,.044,.033);
    for(const i of sides){
        const h=male?.215:.132;
        stripe('#584430',i*.075,.101,-.033,.113*i,.113+h*.567,-.086,.036,.027);
        stripe('#976c4b',i*.113,.113+h*.567,-.086,.129*i,.127+h,-.207,.027,.005);
        oval(brown,.161*i,.082,-.052,.103,.049,.043,-.229,.221*i,.219*i);
        oval('#e9bc8d',.163*i,.08,-.034,.09,.033,.026,-.132,.221*i,.213*i);
        oval(brown,.11*i,.018,.077,.041,.057,.051,.394);
        oval('#f3b857',i*.136,.029,.097,.026,.026,.024);
    }
    joint('eyes','head');
    for(const i of sides){
        oval(black,i*.152,.026,.111,.022,.008,.013,0,0,.906*i);
        if(s.fine)oval(belly,i*.153,.038,.116,.006,.006,.009);
    }
    joint('jaw','head');oval(belly,0,-.117,.108,.071,.049,.091);
    if(male)oval(brown,0,-.19,.127,.047,.108,.048,.184,0,0,.507);
}
function sheep(s:Sculpt){
    const {joint,oval,stripe,male}=s,{coat,belly,detail}=animals.sheep;
    joint('body');
    oval(coat,0,.012,0,.238,.257,.417,0,0,0,0,3);
    for(let j=0;j<(s.fine?70:37);j++){
        const count=s.fine?70:37,v=(j+.5)/count*2-1,t=2.4*j,r=Math.sqrt(1-v*v);
        const w=s.fine?.087:.109;
        oval(j%4?coat:belly,.191*r*Math.cos(t),.055+.187*r*Math.sin(t),v*.381,w,w,w);
    }
    oval(belly,0,-.114,-.394,.074,.125,.061,.219);
    joint('head');
    oval(detail,0,-.014,.028,.146,.171,.178,.356,0,0,0,3);
    oval('#594141',0,-.082,.147,.108,.088,.102,.205);
    for(const i of sides){
        oval(detail,i*.186,.069,-.034,.112,.051,.046,0,-.251*i);
        oval('#322833',i*.038,-.067,.237,.019,.016,.01);
        if(male)for(let n=0;n<9;n++){
            const arc=(u:number)=>[i*(.157+.009*u),.052+.097*Math.cos(.596*u),-.05-.102*Math.sin(.596*u)] as const;
            stripe('#b68c55',...arc(n),...arc(n+1),.045-n*.004,.041-n*.004);
        }
    }
    for(let j=0;j<10;j++)oval(j%3?belly:coat,.116*Math.sin(j*2.4),.127+(j%3)*.029,.103*Math.cos(j*2.4),.076,.071,.071);
    gaze(s,.109,.029,.138,.031,'#b58347',.738);
    joint('jaw','head');oval('#5a4545',0,-.142,.119,.084,.048,.081);
}
function pony(s:Sculpt){
    const {joint,oval,male}=s,{coat,belly,detail}=animals.pony;
    const mane=male?'#5c3024':'#f3c581';
    joint('body');
    oval(coat,0,.012,-.015,.248,.266,.526,.026,0,0,.089,3);
    oval(coat,0,.044,-.289,.263,.286,.285);
    oval(coat,0,.024,.265,.254,.255,.281);
    for(const i of sides)oval(belly,i*.212,.051,.039,.059,.187,.112,-.2,.089*i);
    joint('neck');
    for(let j=0;j<8;j++)oval(mane,.047,-.032-j*.041,.147,.148,.076,.055,.161,-.261,-.051*j);
    joint('head');
    oval(coat,0,.014,-.016,.176,.198,.214,.214,0,0,0,3);
    oval(coat,0,-.063,.114,.127,.141,.189,.561,0,0,-.04,2);
    oval('#6b4741',0,-.139,.219,.121,.097,.107,.445);
    oval(belly,0,.014,.158,.034,.152,.05,.642);
    for(const i of sides){
        oval(detail,i*.064,-.126,.298,.023,.017,.026);
        oval(coat,i*.103,.199,-.05,.047,.117,.042,.046,-.331*i,0,-.411);
        oval('#bc8474',i*.106,.203,-.026,.033,.081,.024,.046,-.331*i);
    }
    for(let j=-3;j<=3;j++)oval(mane,j*.036,.156,.049+.027*Math.cos(j),.042,.056,.167,.415,0,-.081*j,-.21);
    gaze(s,.146,.046,.109,.036,'#b3733a',.852);
    joint('jaw','head');oval('#855143',0,-.202,.134,.099,.059,.127,.411);
}
export const paddock={rabbit,goat,sheep,pony};
