import {recipe,type ShopKind} from '../park/menu.ts';
import {sculpt} from './park-sculpt.ts';
import {wares} from './park-market-goods.ts';

const cream='#fff1c9',teak='#73402b',bronze='#d68e45',blue='#30445c',gold='#ffba32',glass='#8de1e2';
const paint={
    iceCream:['#47bfba','#ff8dab'],grill:['#d44735','#ffae1d'],coffee:['#1b7055','#b2764b'],
    court:['#ae3526','#dea54d'],studio:['#524e9a','#e47d7b'],souvenir:['#277f60','#c39055'],
    balloons:['#e83372','#3ebbd7'],toys:['#447dc7','#f6893f']
} as const;
export function arcadeModel(kind:Exclude<ShopKind,'fruit'>){
    const b=sculpt(),{box,drum,oval,beam,leaf}=b;
    const [colour,trim]=paint[kind],food=!recipe(kind,0).kept,x=-.52;
    // Common deck, cash tray and pickup point. Leave the front aisle free.
    box('#b58152',0,.065,0,2.94,.09,1.94);
    for(let i=0;i<6;i++)for(let j=0;j<4;j++)
        box((i+j)%2?'#f5d9a1':'#eac487',i*.483-1.2075,.115,j*.478-.717,.467,.025,.46);
    const cart=kind==='balloons'||kind==='iceCream';
    box(colour,x,cart ? .597:.468,-.315,1.526,cart ? .48:.739,.806);
    box(cream,x,.848,-.315,1.66,.077,.885);
    box(trim,x,.903,-.315,1.621,.039,.861);
    box('#42434a',-.147,.948,.011,.185,.044,.153);
    if(cart){
        for(const i of [-1,1]){
            const a=x+i*.557;
            beam('#393238',a,.326,.072,a,.326,.168,.203);
            beam(cream,a,.326,.168,a,.326,.195,.154);
            beam(trim,a,.326,.196,a,.326,.21,.084);
        }
    }else{
        for(let j=0;j<6;j++)box(j%2?trim:colour,x-.63+j*.25,.47,.097,.21,.579,.043);
        box(teak,x,.183,.122,1.538,.079,.1);
    }
    if(food){
        drum(teak,.82,.241,.356,.074,.22);
        drum(colour,.82,.377,.356,.219,.083);
        drum(teak,.82,.406,-.253,.081,.562);
        if(kind==='court')box(bronze,.82,.732,-.253,1.159,.09,.617);
        else drum(bronze,.82,.732,-.253,.365,.09);
        drum(cream,.82,.787,-.253,.133,.024);
        drum(trim,1.023,.842,-.414,.059,.152,.084);
    }else if(kind!=='studio'){
        // Collection pedestal with paired merchandise at the garden edge.
        drum(teak,.965,.298,-.38,.212,.336);
        drum(trim,.965,.486,-.38,.413,.066);
        if(kind==='balloons'){
            for(let i=0;i<3;i++)wares(b,i===1?'heart':'balloon',.74+.15*i,.515,-.56+i*.17,.69+i*.21);
        }else for(const i of [0,1])
            wares(b,recipe(kind,i).goods,.795+.34*i,kind==='souvenir'&&!i ? .915:.565,-.38,1.42);
    }

    if(kind==='court'){
        // A pair of tiled pavilions over a row of serving bowls.
        for(const a of [-1.32,.241,1.32])drum(teak,a,1.019,-.781,.066,1.802);
        for(const a of [-.61,.71]){
            for(let j=0;j<4;j++){
                box(j%2?'#d65737':'#af3527',a,1.866+j*.11,-.39,1.445-.196*j,.139,1.227-.256*j);
                box(gold,a,1.81+j*.11,-.39,1.455-.196*j,.029,1.234-.256*j);
            }
            for(const i of [-1,1]){
                drum(gold,a+.45*i,2.25,-.385,.064,.191,.035);
                oval(colour,a+.45*i,1.669,.156,.098,.174,.102);
                drum(gold,a+.45*i,1.505,.156,.028,.081);
            }
        }
        for(let j=0;j<4;j++)wares(b,j%2?'rice':'noodles',-1.091+j*.357,.939,-.24,1.16);
        wares(b,'rice',0,2.258,-.371,2.74);
    }else if(kind==='balloons'){
        for(let i=0;i<5;i++){
            const a=x-.619+i*.31,k=i%2?'heart':'balloon';
            const tint=[gold,'#45b790','#e85484','#ff7a32','#675aca'][i];
            beam(cream,x-.23,.928,-.34,a,1.75+i%2*.37,-.413,.013);
            oval(tint,a,1.993+i%2*.37,-.413,.255,.318,.242);
            oval(cream,a-.085,2.088+i%2*.37,-.211,.056,.088,.027);
            if(i===0||i===3)wares(b,k,a-.141,.937,-.08,.69);
        }
    }else if(kind==='studio'){
        box(colour,x,1.389,-.741,1.624,1.172,.193);
        box(trim,x,1.937,-.271,1.761,.208,1.286);
        box(cream,x,1.812,.317,1.76,.052,.144);
        for(let i=0;i<4;i++)drum(i%2?'#9e3954':'#d9506a',x-.72+i*.126,1.34,.132,.084,.978);
        box(blue,x+.24,1.369,-.454,.479,.347,.233);
        beam(cream,x+.24,1.352,-.344,x+.24,1.352,-.181,.144);
        beam(blue,x+.24,1.352,-.18,x+.24,1.352,-.135,.103);
        oval(glass,x+.24,1.35,-.119,.068,.068,.068);
        box(cream,x+.336,1.589,-.414,.209,.107,.113);
        box(blue,x,2.224,-.317,.979,.478,.475);
        box(blue,x+.076,2.51,-.315,.306,.095,.207);
        beam(cream,x,2.226,-.092,x,2.226,.052,.209);
        beam(glass,x,2.226,.06,x,2.226,.088,.152);
        box(teak,.9,.984,-.59,.924,1.738,.126);
        for(const i of [-1,1])wares(b,i<0?'print':'strip',.94+.197*i,.61,-.477,2.13);
        for(let i=-2;i<=2;i++)oval(gold,.9+i*.151,1.643,-.469,.052,.052,.052);
    }else{
        for(const i of [-1,1])drum(teak,x+.711*i,1.367,-.663,.048,.946);
        if(kind==='iceCream'){
            for(let j=-3;j<=3;j++){
                const c=j%2?cream:trim;
                box(c,x+j*.25,1.738,-.357,.251,.116,1.123);
                oval(c,x+j*.25,1.657,.189,.133,.121,.041);
                oval(['#f1c74a','#b17cbc','#fd9eb2','#a2d972'][Math.abs(j)],x+j*.189,1.02,-.276,.129,.124,.128);
            }
            box(glass,x,1.009,-.064,1.481,.15,.04);
            wares(b,'scoop',x,1.896,-.366,2.2);
        }else if(kind==='grill'){
            box(blue,x,1.746,-.316,1.852,.261,1.197);
            box(colour,x,1.727,.297,1.873,.127,.085);
            box(blue,-1.151,1.993,-.48,.236,.502,.26);
            box('#809295',-1.151,2.228,-.48,.273,.061,.297);
            box('#576263',x-.21,.981,-.337,.904,.112,.48);
            for(let j=0;j<6;j++)box(blue,x-.573+.141*j,1.049,-.337,.071,.033,.438);
            wares(b,'burger',x-.146,1.071,-.325);
            wares(b,'fries',x+.483,.978,-.231,1.27);
            wares(b,'burger',x+.074,1.948,-.353,3.13);
        }else if(kind==='coffee'){
            for(let i=-4;i<=4;i++)box(i%2?colour:'#438f6d',x+i*.197,1.796,-.347,.186,.129,1.187);
            box(teak,x,1.689,.232,1.813,.154,.084);
            box(blue,-.977,1.161,-.35,.443,.464,.414);
            box('#bbced1',-.977,1.233,-.126,.483,.105,.102);
            drum('#734834',-.977,1.494,-.355,.124,.201,.162);
            for(const a of [-.607,-.276,.053])wares(b,'latte',a,.956,-.297,1.314);
            wares(b,'latte',x,1.9,-.33,3.75);
            for(const i of [-1,1]){
                beam(cream,x+i*.088,2.461,-.307,x+i*.087+.041,2.552,-.307,.025);
                beam(cream,x+i*.087+.041,2.552,-.307,x+i*.088-.02,2.66,-.307,.024,.009);
            }
        }else{
            const bag=kind==='souvenir';
            box(teak,x,1.308,-.723,1.61,.886,.112);
            box(cream,x,1.82,-.357,1.797,.122,1.218);
            for(let i=0;i<4;i++)box(i%2?colour:trim,x,1.938+i*.112,-.375,1.72-.387*i,.13,1.09-.223*i);
            for(let i=-1;i<=1;i++){
                wares(b,bag?(i?'tote':'cap'):(i?'bear':'pinwheel'),x+.402*i,bag&&i?1.382:1.004,-.284,1.26);
                oval(i?trim:colour,x+.405*i,1.733,.197,.139,.171,.062);
            }
            if(bag){
                for(let i=0;i<5;i++)leaf(i%2?'#7faa3d':'#2d9161',x,2.322,-.365,i*1.257,.566,.278,.172);
            }else wares(b,'bear',x,2.226,-.381,1.895);
        }
    }
    return b.finish();
}
