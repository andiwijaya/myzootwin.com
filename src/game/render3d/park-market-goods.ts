import type {Goods} from '../park/menu.ts';
import {sculpt} from './park-sculpt.ts';

const vanilla='#fff8dc',melon='#ee535f',caramel='#de8a37',lemon='#ffcd3c',teal='#199397',navy='#234556';
type Shape=ReturnType<typeof sculpt>;

/** The same product appears in the display case, on the marquee and in
 * the guest's hand. Each piece is baked into the parent batch. */
export function wares(b:Shape,kind:Goods,X=0,Y=0,Z=0,s=1){
    const box=(c:string,x:number,y:number,z:number,w:number,h:number,d:number)=>
        b.box(c,X+s*x,Y+s*y,Z+s*z,w*s,h*s,d*s);
    const oval=(c:string,x:number,y:number,z:number,w:number,h=w,d=w)=>
        b.oval(c,X+s*x,Y+s*y,Z+s*z,w*s,h*s,d*s);
    const drum=(c:string,x:number,y:number,z:number,r:number,h:number,t=r)=>
        b.drum(c,X+s*x,Y+s*y,Z+s*z,r*s,h*s,t*s);
    const beam=(c:string,x:number,y:number,z:number,a:number,d:number,e:number,r:number)=>
        b.beam(c,X+s*x,Y+s*y,Z+s*z,X+s*a,Y+s*d,Z+s*e,r*s);
    switch(kind){
        case 'coconut':
            oval('#78b837',0,.05,0,.118,.122,.118);
            drum(vanilla,0,.123,0,.086,.023);
            beam(melon,0,.127,0,0,.24,-.056,.011);
            break;
        case 'corn':
            drum('#f9b523',0,.081,0,.062,.232,.052);
            for(const y of [.03,.08,.13])drum('#ffdd5a',0,y,0,.064,.026);
            oval('#6ca348',.034,.016,0,.062,.123,.052);
            break;
        case 'scoop':
            drum(caramel,0,.048,0,.016,.184,.085);
            drum('#ffc976',0,.12,0,.083,.028,.089);
            oval('#ff7d9f',0,.186,0,.109,.097,.109);
            oval(vanilla,0,.258,0,.074);
            oval(melon,.017,.322,0,.031);
            break;
        case 'pop':
            box('#ffdea3',0,.049,0,.033,.13,.027);
            box('#ff9c22',0,.153,0,.124,.148,.057);
            box(lemon,0,.227,0,.115,.035,.056);
            for(const i of [-1,1])box(lemon,.024*i,.164,.029,.015,.091,.007);
            break;
        case 'burger':
            drum(caramel,0,.012,0,.104,.044,.116);
            drum('#632e20',0,.059,0,.117,.047);
            box(lemon,0,.085,0,.213,.015,.213);
            drum('#72b52f',0,.1,0,.124,.019);
            drum(melon,0,.119,0,.104,.018);
            oval('#ffb54b',0,.131,0,.137,.072,.137);
            for(const x of [-.057,0,.057])oval(vanilla,x,.19-Math.abs(x)*.29,.019,.014,.005,.007);
            break;
        case 'fries':
            drum(melon,0,.053,0,.047,.131,.083);
            drum(vanilla,0,.081,0,.073,.017,.078);
            for(let i=-2;i<=2;i++)beam(i%2?lemon:'#ffaf22',i*.02,.115,i%2*.016,i*.035,.213+i%2*.032,i%2*.03,.016);
            break;
        case 'latte':
        case 'cocoa':
            drum(kind==='latte'?vanilla:teal,0,.065,0,.065,.143,.087);
            drum('#79472d',0,.137,0,.08,.007);
            oval(vanilla,.01,.14,.012,.049,.011,.038);
            for(const i of [-1,1])beam(vanilla,.067,.068+.046*i,0,.121,.079+.034*i,0,.013);
            drum(vanilla,.121,.079,0,.014,.078);
            oval(kind==='latte'?teal:lemon,0,.067,.076,.033,.035,.011);
            break;
        case 'rice':
        case 'noodles':
            drum(kind==='rice'?vanilla:melon,0,.038,0,.062,.091,.136);
            drum(teal,0,.081,0,.139,.021,.145);
            oval(kind==='rice'?'#e79c56':'#ffdf8f',0,.083,0,.135,.068,.135);
            for(let i=0;i<4;i++)oval(i%2?'#6caa37':melon,Math.cos(i*1.57)*.063,.133,Math.sin(i*1.57)*.063,.029,.017,.022);
            if(kind==='rice'){
                oval(vanilla,0,.145,0,.072,.014,.058);
                oval(lemon,0,.159,0,.033,.02,.033);
            }else for(const i of [-1,1])beam(caramel,.04,.111,.015*i,.172,.259,.041*i,.009);
            break;
        case 'tote':
            box('#f6c16c',0,-.159,0,.263,.22,.112);
            for(const i of [-1,1])beam(teal,.089*i,-.065,0,0,.021,0,.013);
            oval(teal,0,-.154,.058,.052,.078,.012);
            beam(vanilla,-.029,-.22,.071,.022,-.1,.071,.005);
            break;
        case 'cap':
            drum('#236d63',0,.058,0,.129,.094,.083);
            oval('#6bb857',0,.016,.101,.125,.021,.111);
            drum(lemon,0,.116,0,.024,.014);
            break;
        case 'print':
        case 'strip':{
            const width=kind==='print' ? .222:.121,n=kind==='print'?1:3;
            box(vanilla,0,.101,0,width,.254,.022);
            for(let i=0;i<n;i++){
                const y=.022+.195*(i+.5)/n;
                box(i%2?teal:'#5886ac',0,y,0,width-.027,.18/n,.027);
                oval(i%2?lemon:'#edaa78',0,y,0,.055/n,.061/n,.036);
                oval(melon,0,y+.037/n,0,.062/n,.024/n,.039);
            }
            break;
        }
        case 'heart':
        case 'balloon':
            beam(vanilla,0,0,0,.23,.76,.066,.006);
            if(kind==='balloon')oval('#149cec',.239,.94,.066,.207,.263,.207);
            else{
                for(const i of [-1,1])oval(melon,.24+i*.104,1.024,.066,.153,.155,.135);
                drum(melon,.24,.879,.066,.017,.219,.226);
            }
            drum(lemon,.23,.723,.066,.029,.038,.009);
            oval(vanilla,.176,1.037,.204,.036,.056,.026);
            break;
        case 'bear':
            oval(caramel,0,.047,0,.101,.117,.087);
            oval('#aa6435',0,.175,0,.126,.112,.103);
            for(const i of [-1,1]){
                oval(caramel,.088*i,.262,0,.053);
                oval(navy,.044*i,.189,.091,.012);
                oval(caramel,.096*i,.071,0,.048,.051,.049);
            }
            oval(vanilla,0,.145,.081,.056,.043,.044);
            oval(navy,0,.157,.123,.017);
            break;
        case 'pinwheel':
            drum(caramel,0,.11,0,.013,.273);
            [melon,teal,lemon,'#855cc3'].forEach((c,i)=>{
                const u=Math.sin(i*Math.PI/2),v=Math.cos(i*Math.PI/2);
                beam(c,0,.245,.029,u*.115,.245+v*.115,.029,.042);
                oval(c,.101*u-.047*v,.245+.101*v+.047*u,.028,.052,.052,.034);
            });
            oval(vanilla,0,.245,.056,.033);
    }
}
export function handheld(kind:Goods){
    const b=sculpt();wares(b,kind);return b.finish();
}
