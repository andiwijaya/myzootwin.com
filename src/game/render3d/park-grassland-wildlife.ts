import type {Sculpt} from './wildlife-rig.ts';
import {animals} from '../park/regions.ts';
import {gaze,sides} from './wildlife-eyes.ts';

const ivory='#fff6de',black='#241f28';
function rhino(s:Sculpt){
    const {joint,oval,stripe}=s,{coat,belly,detail}=animals.rhino;
    joint('body');
    oval(coat,0,0,-.051,.429,.432,.747,.034,0,0,0,3);
    oval('#8a8079',0,.056,.257,.411,.492,.522,.28,0,0,0,2);
    oval(coat,0,.015,-.411,.406,.446,.429,-.05,0,0,0,2);
    for(const i of sides){
        oval('#6b635e',.263*i,.061,.418,.087,.342,.194,.247,-.28*i);
        oval('#9e9181',.261*i,.078,.431,.089,.342,.179,.254,-.28*i);
    }
    joint('head');
    oval(coat,0,.056,-.05,.279,.293,.374,.132,0,0,0,3);
    oval('#928579',0,-.037,.222,.229,.223,.297,.265,0,0,0,2);
    oval(coat,0,-.092,.398,.247,.132,.167,.073,0,0,.012,2);
    for(const i of sides){
        oval(coat,i*.173,.306,-.173,.081,.154,.068,-.37,-.476*i);
        oval('#5e4f4c',i*.177,.312,-.127,.053,.092,.041,-.39,-.476*i);
        oval('#4d4642',i*.152,-.081,.505,.051,.029,.029,.234,.19*i,.581*i);
        oval('#85776d',i*.239,.125,.068,.057,.043,.12,.251);
    }
    stripe('#b89d70',0,.031,.353,0,.305,.382,.103,.055);
    stripe(detail,0,.303,.381,0,.591,.321,.056,.006);
    stripe(detail,0,.156,.169,0,.434,.119,.092,.007);
    gaze(s,.247,.094,.123,.035,'#b2754f',.96);
    joint('jaw','head');
    oval(belly,0,-.19,.236,.223,.096,.277);
}
function hippo(s:Sculpt){
    const {joint,oval}=s,{coat,belly,detail}=animals.hippo;
    joint('body');
    oval(coat,0,-.022,-.096,.461,.424,.671,-.05,0,0,.093,3);
    oval('#8f6a70',0,.031,.133,.421,.425,.542,0,0,0,0,3);
    oval(belly,0,-.201,.051,.402,.264,.543,-.035);
    joint('head');
    oval(coat,0,.027,0,.34,.307,.317,.08,0,0,0,3);
    oval('#b18282',0,-.031,.267,.389,.187,.227,.18,0,0,.017,3);
    for(const i of sides){
        oval(coat,.256*i,.327,-.126,.062,.096,.047,-.187,-.581*i);
        oval(belly,.26*i,.336,-.103,.039,.063,.033,-.196,-.48*i);
        oval(coat,.206*i,.207,.079,.122,.132,.133);
        oval('#b17b7b',.181*i,.098,.373,.095,.065,.086,-.42);
        oval(detail,.181*i,.136,.419,.049,.031,.046,-.52);
        for(let j=0;j<6;j++)oval('#875d63',i*(.173+(j%3)*.054),.022-.043*(j%2),.452-.025*(j%3),.014,.015,.014);
    }
    gaze(s,.232,.226,.194,.046,'#a25e4a',.6);
    joint('jaw','head');
    oval(detail,0,-.143,.241,.357,.081,.203);
    oval('#95616b',0,-.191,.222,.349,.111,.234);
    for(const i of sides)oval(ivory,i*.259,-.131,.396,.055,.081,.039,.167,0,0,-.345);
}
function cheetah(s:Sculpt){
    const {joint,oval,stripe,fine}=s,{coat,belly,detail}=animals.cheetah;
    joint('body');
    oval(coat,0,.013,0,.179,.177,.502,-.025,0,0,0,3);
    oval(coat,0,-.025,.248,.18,.219,.247,-.134,0,0,0,2);
    oval(coat,0,.011,-.286,.171,.17,.222);
    oval(belly,0,-.116,.168,.141,.144,.297,-.314);
    for(const i of sides)for(let j=0;j<10;j++){
        const z=-.365+.08*j;
        for(let a=0;a<(fine?5:3);a++){
            const t=.12+(a+.17*Math.sin(j*2+a))*1.96/(fine?5:3);
            const r=Math.sqrt(Math.max(.31,1-z*z*3.72));
            const w=.023+.008*Math.sin(j*3+a*2);
            oval(detail,i*Math.sin(t)*(.123+.056*r),.006+Math.cos(t)*.167*r,z+.017*Math.sin(j+a),w,w*.931,w*.947);
        }
    }
    joint('head');
    oval(coat,0,.009,0,.152,.159,.168,.133,0,0,0,3);
    oval(belly,0,-.061,.117,.123,.086,.104,.193);
    for(const i of sides){
        oval(detail,.114*i,.115,-.059,.062,.073,.041,0,-.43*i);
        oval('#e2c67e',.114*i,.113,-.038,.047,.05,.032,.01,-.43*i);
        stripe(detail,.072*i,.022,.133,.096*i,-.081,.179,.012,.016);
        oval(belly,.07*i,.044,.129,.041,.023,.026);
        for(let j=0;j<10;j++){
            const a=j*.622;
            oval(detail,.079*i+.04*i*Math.cos(a),.092+.039*Math.sin(a),.099-.033*Math.sin(a)-.022*Math.cos(a),.012,.013,.014);
        }
    }
    oval(black,0,-.043,.211,.054,.031,.03,0,0,0,.281);
    gaze(s,.079,.017,.136,.028,'#f89e24',.463);
    joint('jaw','head');oval(belly,0,-.12,.125,.079,.048,.077);
}
function meerkat(s:Sculpt){
    const {joint,oval,male}=s,{coat,belly,detail}=animals.meerkat;
    joint('body');
    oval(coat,0,.022,0,.108,.11,.245,.146,0,0,0,3);
    oval(belly,0,-.041,.041,.099,.073,.206,.192);
    for(let j=0;j<5;j++){
        const z=-.166+.058*j;
        oval(male?'#86502d':'#a17043',0,.104+.037*Math.sin(2.7+j*.71),z,.09,.028,.018,.135);
    }
    joint('head');
    oval(male?'#b27d42':coat,0,.021,-.007,.112,.107,.123,.19,0,0,0,3);
    oval(belly,0,-.036,.065,.082,.069,.099,.314,0,0,-.108,2);
    for(const i of sides){
        oval(detail,.103*i,.014,-.021,.035,.041,.029);
        oval(detail,.056*i,.027,.079,.048,.048,.043);
        oval(belly,.054*i,.066,.069,.056,.021,.035);
    }
    oval(black,0,-.023,.154,.026,.023,.025);
    gaze(s,.064,.028,.113,.022,'#b96a3e',.457);
    joint('jaw','head');oval(ivory,0,-.078,.097,.049,.024,.044);
}
function kangaroo(s:Sculpt){
    const {joint,oval,male}=s,{belly,detail}=animals.kangaroo;
    const fur=male?'#bb6437':'#928783';
    joint('body');
    oval(fur,0,.051,-.011,.219,.262,.389,-.825,0,0,-.148,3);
    oval(fur,0,-.039,-.126,.243,.256,.248,.111);
    oval(belly,0,-.028,.121,.177,.161,.315,-.806);
    if(!male)oval('#c8b49e',0,-.073,.177,.164,.109,.097,-.152);
    joint('head');
    oval(fur,0,0,0,.135,.158,.17,.085,0,0,0,3);
    oval('#b89b7a',0,-.047,.133,.101,.092,.12,.349);
    for(const i of sides){
        oval(fur,i*.089,.161,-.067,.066,.174,.049,-.348,-.26*i,.09*i,-.346);
        oval('#e6b49d',i*.089,.173,-.034,.044,.138,.032,-.35,-.244*i,.09*i,-.361);
        oval(belly,i*.086,-.021,.095,.047,.046,.079,.291);
        oval(detail,i*.091,.086,.086,.048,.018,.037);
    }
    oval(black,0,-.051,.228,.064,.043,.036);
    gaze(s,.113,.029,.09,.029,'#a75728',.842);
    joint('jaw','head');oval(belly,0,-.129,.123,.074,.04,.104,.216);
}
function koala(s:Sculpt){
    const {joint,oval}=s,{coat,belly,detail}=animals.koala;
    joint('body');oval(coat,0,0,-.046,.202,.197,.296,.408,0,0,0,3);
    oval(belly,0,-.051,.035,.168,.173,.232,.494);
    joint('head');
    oval(coat,0,.021,0,.217,.18,.19,0,0,0,0,3);
    oval(belly,0,-.071,.113,.106,.078,.085);
    for(const i of sides){
        oval(coat,i*.187,.099,-.014,.126,.131,.079,0,-.199*i);
        oval('#d5aeaa',i*.192,.101,.025,.072,.079,.047,0,-.137*i);
        for(let j=0;j<9;j++){
            const t=j*.534-.622;
            oval(j%2?'#afacac':'#c6c5ba',i*(.189+.093*Math.cos(t)),.104+.103*Math.sin(t),.014,.039,.038,.043);
        }
    }
    oval(detail,0,-.013,.189,.063,.115,.061,0,0,0,-.137,3);
    oval('#555765',-.018,.028,.237,.021,.042,.011);
    gaze(s,.097,.021,.169,.028,'#8b513e',.461);
    joint('jaw','head');oval('#544440',0,-.112,.153,.045,.017,.019);
}
function emu(s:Sculpt){
    const {joint,oval,stripe}=s,{coat,belly,detail}=animals.emu;
    joint('body');
    oval(coat,0,0,-.044,.287,.291,.518,.207,0,0,0,3);
    for(const i of sides)for(let j=0;j<16;j++){
        const t=j/15;
        oval(['#624637','#866850','#947967','#5a423a'][j%4],
            i*(.119+.128*Math.sin(Math.PI*t)),.061-.133*t,-.483+.785*t,.056,.234,.116,.522,0,0,.327);
    }
    joint('neck');oval('#40535b',0,-.164,0,.079,.289,.084);
    joint('head');
    oval(detail,0,.008,-.021,.108,.112,.167,.019,0,0,0,2);
    oval(belly,0,-.062,-.058,.074,.144,.098,.038);
    for(let j=0;j<9;j++)oval(detail,(j%3-1)*.043,.085-.009*j,-.061-.016*j,.036,.093,.047,-.322*j);
    stripe('#61443b',0,.015,.051,0,-.024,.257,.069,.016);
    gaze(s,.101,.026,.065,.032,'#cd6f29',1.052);
    joint('jaw','head');oval('#59413a',0,-.039,.139,.049,.024,.105,.18);
}
export const grasslands={rhino,hippo,cheetah,meerkat,kangaroo,koala,emu};
