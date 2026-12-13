import type {GardenReward} from '../park/collections.ts';
import {sculpt} from './park-sculpt.ts';

const tau=2*Math.PI;
const earth='#74472a',bark='#985937',wood='#c1894c',mint='#92c843',sun='#ffce44';
const greens=['#629837','#489149','#187058','#369456','#86b847'];
export const baubles=Array.from({length:9},(_,i)=>{
    const a=i*2.4,r=i===8?0:.59+i%3*.079;
    return {x:r*Math.cos(a),y:1.15+.145*i,z:r*Math.sin(a)};
});
/** One vertex-colour batch for each decorative design. Light positions
 * are shared by the day geometry and the instanced dusk highlights. */
export function botanicalModel(kind:GardenReward){
    const {drum,oval,beam,box,leaf,shade,finish}=sculpt();
    function flower(x:number,y:number,z:number,tint:string,r:number,tips=5){
        for(let i=0;i<tips;i++){
            const a=tau*i/tips;
            oval(tint,x+Math.cos(a)*.57*r,y,z+Math.sin(a)*.57*r,.54*r,.28*r,.39*r,-a);
        }
        drum(sun,x,y+.165*r,z,r*.35,r*.35,r*.23,7);
    }
    function rosette(x:number,y:number,z:number,r:number,n=8){
        for(let i=0;i<n;i++)leaf(greens[i%5],x,y,z,i*tau/n,r,.16+r*.21*(i%3),r*.24);
    }
    switch(kind){
        case 'banyan':
        case 'baobab':
        case 'gum':{
            shade(1.39);
            const fig=kind==='banyan',giant=kind==='baobab',h=giant?1.93:1.45;
            const timber=giant?'#b07251':fig?bark:'#ddc9a7';
            const radius=giant?.46:fig?.27:.13;
            drum(timber,0,h*.5,0,radius*1.23,h,radius*.81);
            for(let i=0;i<7;i++){
                const a=i*tau/7,u=Math.cos(a),v=Math.sin(a),reach=.74+.11*(i%2);
                const x=u*reach,z=v*reach,tip=h+.45+.23*Math.sin(i*3.7);
                beam(timber,0,h*.47,0,u*(radius+.36),.056,v*(radius+.36),radius*.47,.045);
                beam(timber,0,h*.8,0,x*.53,tip-.36,z*.53,radius*.52,.086);
                beam(timber,x*.53,tip-.36,z*.53,x,tip,z,.086,.052);
                oval(giant?'#87ad36':fig?greens[i%5]:['#448d72','#67a67c','#98bd65'][i%3],
                    x,tip+.14,z,giant?.5:.65,fig?.56:giant?.29:.41,.57,-a);
                if(fig){
                    beam('#8c5e39',x,tip,z,x*.93,.04,z,.038,.07);
                    beam(earth,x*.84,tip,z*.84,x*.82,.3+.21*(i%4),z*.82,.026,.009);
                    rosette(x,.05,z,.34,5);
                }else if(!giant){
                    for(let j=-1;j<=1;j++)oval(['#ff926e','#ee5a49','#f43160'][j+1],
                        x+.34*u-.17*j*v,tip+.24+j*.14,z+.34*v+.17*j*u,.143,.12,.143);
                }
            }
            oval(fig?'#6ead34':giant?'#9dbe3c':'#78ae73',0,h+1,0,.86,fig?.62:.43,.85);
            break;
        }
        case 'rafflesia':
            drum('#645332',0,.075,0,.83,.15,.88);
            rosette(0,.12,0,.97,16);
            for(let i=0;i<5;i++){
                const a=tau*i/5,u=Math.cos(a),v=Math.sin(a);
                oval('#e74b2a',u*.5,.37,v*.5,.47,.215,.344,-a);
                for(let j=-1;j<=1;j++)oval('#ffcd8a',u*.56+v*.131*j,.565-Math.abs(j)*.022,v*.56-u*.131*j,.047,.031,.047);
                oval('#ff9844',u*.745,.536,v*.745,.053,.026,.053);
            }
            drum('#b12d17',0,.481,0,.32,.268,.36);
            drum('#f7ac54',0,.605,0,.318,.056,.27);
            drum('#541d18',0,.634,0,.211,.012);
            break;
        case 'pandan':
            for(let i=0;i<6;i++){
                const a=i*tau/6;
                beam(bark,.49*Math.cos(a),.045,.49*Math.sin(a),0,.88,0,.043,.112);
            }
            drum('#826242',0,1.11,0,.107,.72);
            for(let i=0;i<23;i++)leaf(greens[i%5],0,1.27+i*.016,0,i*2.4,.91-i*.028,i*.067-.61,.103);
            for(const d of [-1,1]){
                beam('#618735',0,1.52,0,d*.37,1.35,.33,.034);
                oval('#d9381b',d*.37,1.157,.33,.16,.357,.15);
                oval('#ff873c',d*.37,1.25,.46,.078,.164,.04);
            }
            break;
        case 'sunflowers':
            box(bark,0,.122,0,1.96,.22,.83);
            box(earth,0,.233,0,1.84,.044,.71);
            for(let i=0;i<7;i++){
                const x=-.78+.26*i,z=i%2?.17:-.13,h=.87+.19*Math.cos(i*4);
                beam('#567d34',x,.21,z,x,h,z,.019);
                for(const d of [-1,1])leaf(greens[i%5],x,h-.33,z,d<0?3:0,.19,.105,.076);
                for(let j=0;j<10;j++){
                    const a=tau*j/10;
                    oval(j%2?sun:'#ffae18',x+.119*Math.cos(a),h+.119*Math.sin(a),z,.072,.073,.038);
                }
                oval('#783c20',x,h,z+.015,.108,.108,.059);
            }
            break;
        case 'seaFan':
            drum('#197f94',0,.23,0,.76,.46,.63);
            drum('#f8cb76',0,.437,0,.673,.076);
            rosette(0,.442,0,.82,11);
            for(let i=-4;i<=4;i++){
                const a=i*.281,x=.82*Math.sin(a),y=1.12+.86*Math.cos(a);
                const z=.11*Math.sin(i*4);
                beam('#cb504d',0,.446,0,x*.54,y*.68,z,.113,.052);
                beam('#ff775b',x*.54,y*.68,z,x,y,z,.054,.024);
                for(const j of [-1,1])beam('#ffa092',x*.71,y*.792,z,x+.13*j,y-.081,z+j*.073,.029,.018);
                oval('#ffba61',x,y,z,.054,.089,.054);
            }
            break;
        case 'fir':
            shade(1);
            drum(earth,0,.51,0,.157,1.02,.11);
            for(let i=0;i<4;i++){
                const r=.94-.146*i,y=.53+.398*i;
                drum(i%2?'#206353':'#297561',0,y+.43,0,r,.86,.06,9);
                drum(i%2?'#d9f8ff':'#fffaf0',0,y+.56,0,r*.817,.79,.016,9);
            }
            for(const d of [-1,1])oval('#c6e1ec',d*.43,.107,.32,.46,.21,.519);
            break;
        case 'pavilion':
            for(const x of [-1,1])for(const z of [-1,1]){
                drum(bark,x,.94,z,.09,1.84,.063);
                drum(wood,x,.23,z,.14,.41);
                beam(wood,x,1.34,z,x*.47,1.84,z,.049);
                beam(wood,x,1.34,z,x,1.84,z*.47,.049);
                beam(earth,x,1.86,z,0,2.79,0,.081);
                oval('#fff296',x,1.667,z,.12,.2,.12);
            }
            for(let i=0;i<4;i++){
                const y=1.81+.222*i;
                const r=2.02-i*.38;
                drum(i%2?'#ed9f45':'#bc5037',0,y+.118,0,r,.236,r-.389,4,Math.PI/4);
                drum(i%2?'#a44322':'#fcdd88',0,y,0,r,.045,r,4,Math.PI/4);
            }
            drum('#e1792d',0,2.86,0,.51,.38,.014,4,Math.PI/4);
            oval(sun,0,3.09,0,.09,.136,.09);
            for(const d of [-1,1])for(let i=-2;i<=2;i++){
                const v=i*.47;
                box('#f8ce63',v,1.731,d*1.36,.193,.129,.193,Math.PI/4);
                box('#f8ce63',d*1.36,1.731,v,.193,.129,.193,Math.PI/4);
            }
            break;
        case 'photoFrame':
            box('#df974b',0,1.736,0,1.83,.16,.14);
            box('#df974b',0,.381,0,1.83,.18,.14);
            for(const d of [-1,1]){
                box('#dd974d',d*.827,.935,0,.154,1.74,.14);
                box('#82401d',d*.827,.117,0,.285,.21,.628);
                for(let i=0;i<6;i++){
                    const y=.57+i*.218;
                    oval(greens[i%5],d*.837,y,.07,.131,.192,.11);
                    flower(d*.79,y+.086,.143,i%2?'#fff1ff':'#f373b9',.144);
                }
                flower(d*.605,1.82,.076,'#ae489d',.176);
            }
            break;
        case 'fireflies':
            drum('#594861',0,.14,0,.54,.28,.49);
            drum('#753930',0,.98,0,.118,1.71,.073);
            for(const {x,y,z} of baubles){
                beam('#804c35',0,y*.62,0,x,y,z,.076,.034);
                oval('#fdbf3d',x,y,z,.158,.205,.158);
                oval('#fffcc5',x,y+.065,z,.157,.14,.157);
            }
            rosette(0,.22,0,.62);
            break;
        case 'moonGarden':
            drum('#42677b',0,.14,0,1.46,.27,1.44,16);
            drum('#efb753',0,.265,0,1.464,.071,1.45,16);
            drum('#23849c',0,.29,0,1.34,.048,1.34,16);
            for(let i=0;i<8;i++){
                const x=.938*Math.cos(i*tau/8),z=.938*Math.sin(i*tau/8);
                oval(i%2?mint:'#5da363',x,.324,z,.368,.076,.329);
                if(i%2)flower(x,.463,z,'#ffabbd',.289,8);
            }
            for(let i=0;i<20;i++){
                const inner=i%2===1;
                leaf(inner?'#fffce1':'#cfbaff',0,.32,0,i*tau/20,inner?.411:.742,inner?.79:.49,.175);
            }
            drum('#ecbd44',0,.623,0,.082,.64,.118);
            oval('#fff6ae',0,1.101,0,.319,.317,.319);
            break;
    }
    return finish();
}
